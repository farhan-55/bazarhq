import dns from 'node:dns/promises'
import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { validateEmailAddress, validatePassword } from '@/utils/validation'

const DNS_TIMEOUT_MS = 3500
const DEFINITIVE_DNS_FAIL_CODES = new Set(['ENOTFOUND', 'ENODATA', 'ENOENT'])

async function verifyEmailDomainAcceptsMail(domain) {
  let timerId
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => {
        const timeoutErr = new Error('DNS lookup timed out')
        timeoutErr.code = 'ETIMEOUT'
        reject(timeoutErr)
      }, DNS_TIMEOUT_MS)
    })

    const records = await Promise.race([dns.resolveMx(domain), timeoutPromise])
    const validRecords = Array.isArray(records)
      ? records.filter((rec) => rec && String(rec.exchange || '').trim().length > 0)
      : []

    if (validRecords.length === 0) {
      return {
        ok: false,
        reason: `The email domain "${domain}" is not configured to receive emails.`,
      }
    }

    return { ok: true }
  } catch (err) {
    const code = err?.code || ''
    if (DEFINITIVE_DNS_FAIL_CODES.has(code)) {
      const reason =
        code === 'ENOTFOUND'
          ? `The email domain "${domain}" does not exist. Please check for typos.`
          : `The email domain "${domain}" cannot receive emails. Please use a valid email address.`
      return { ok: false, reason }
    }

    // Transient resolver/network timeout should not block valid users in restricted environments
    console.warn(`[signup] DNS MX check skipped for "${domain}":`, code || err?.message)
    return { ok: true, skipped: true }
  } finally {
    if (timerId) clearTimeout(timerId)
  }
}

export async function POST(request) {
  try {
    const body = await request.json()
    const emailCheck = validateEmailAddress(body?.email)
    if (!emailCheck.valid) {
      return NextResponse.json({ error: emailCheck.error }, { status: 400 })
    }

    const passwordCheck = validatePassword(body?.password)
    if (!passwordCheck.valid) {
      return NextResponse.json({ error: passwordCheck.error }, { status: 400 })
    }

    const domain = emailCheck.email.split('@')[1]
    const mxCheck = await verifyEmailDomainAcceptsMail(domain)
    if (!mxCheck.ok) {
      return NextResponse.json({ error: mxCheck.reason }, { status: 400 })
    }

    const supabase = await createClient()
    const { data, error } = await supabase.auth.signUp({
      email: emailCheck.email,
      password: passwordCheck.password,
    })

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status && error.status >= 400 ? error.status : 400 }
      )
    }

    // When email confirmation is enabled, Supabase returns an obfuscated user with empty identities
    // for already-registered emails instead of an error.
    if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please log in instead.' },
        { status: 409 }
      )
    }

    if (data?.user && data?.session) {
      await supabase
        .from('profiles')
        .upsert(
          {
            id: data.user.id,
            role: 'merchant',
            email: data.user.email,
          },
          { onConflict: 'id' }
        )
    }

    return NextResponse.json({
      ok: true,
      requiresEmailConfirmation: !data?.session,
      user: data?.user
        ? { id: data.user.id, email: data.user.email }
        : null,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unexpected error during signup.' },
      { status: 500 }
    )
  }
}
