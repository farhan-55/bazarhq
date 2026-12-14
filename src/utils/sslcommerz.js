import crypto from 'node:crypto'
import { NextResponse } from 'next/server'

const SANDBOX_BASE = 'https://sandbox.sslcommerz.com'
const LIVE_BASE = 'https://securepay.sslcommerz.com'

export function getSslCommerzEnv() {
  const storeId = (process.env.SSLCOMMERZ_STORE_ID || '').trim()
  const storePasswd = (process.env.SSLCOMMERZ_STORE_PASSWD || '').trim()
  const isLive = String(process.env.SSLCOMMERZ_IS_LIVE || 'false').toLowerCase() === 'true'
  return {
    storeId,
    storePasswd,
    isLive,
    hasCredentials: Boolean(storeId && storePasswd),
    baseUrl: isLive ? LIVE_BASE : SANDBOX_BASE,
  }
}

function getSimSecret() {
  return (process.env.SSLCOMMERZ_SIM_SECRET || '').trim()
}

export function createSimToken(orderId) {
  const secret = getSimSecret()
  if (!secret) throw new Error('SSLCommerz simulator is not configured.')
  return crypto
    .createHmac('sha256', secret)
    .update(String(orderId || ''))
    .digest('hex')
}

export function verifySimToken(orderId, token) {
  if (!orderId || !token) return false
  if (!getSimSecret()) return false
  const expected = createSimToken(orderId)
  const expectedBuf = Buffer.from(expected, 'utf8')
  const actualBuf = Buffer.from(String(token), 'utf8')
  if (expectedBuf.length !== actualBuf.length) return false
  return crypto.timingSafeEqual(expectedBuf, actualBuf)
}

export function isSimulatorEnabled() {
  return process.env.NODE_ENV !== 'production' && Boolean(getSimSecret())
}

export function getRequestOrigin(request) {
  const urlOrigin = new URL(request.url).origin
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https'
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`
  }
  const host = request.headers.get('host')
  if (host) {
    const proto = urlOrigin.startsWith('https://') ? 'https' : 'http'
    return `${proto}://${host}`
  }
  return urlOrigin
}

export async function parseGatewayPayload(request) {
  const url = new URL(request.url)
  const queryData = Object.fromEntries(url.searchParams.entries())

  if (request.method === 'GET') {
    return queryData
  }

  const contentType = request.headers.get('content-type') || ''
  try {
    if (contentType.includes('application/json')) {
      const json = await request.json()
      return { ...queryData, ...(json && typeof json === 'object' ? json : {}) }
    }
    if (
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data')
    ) {
      const formData = await request.formData()
      const formObj = {}
      for (const [k, v] of formData.entries()) {
        formObj[k] = typeof v === 'string' ? v : ''
      }
      return { ...queryData, ...formObj }
    }
    const text = await request.text()
    if (text) {
      const parsed = Object.fromEntries(new URLSearchParams(text).entries())
      return { ...queryData, ...parsed }
    }
  } catch {
    // Fallback to query params if body parsing fails
  }

  return queryData
}

export function extractOrderIdFromPayload(payload) {
  return (
    payload?.order_id ||
    payload?.value_a ||
    payload?.tran_id ||
    ''
  ).trim()
}

export function buildTrackRedirectUrl(origin, result, gatewayOutcome) {
  const slug = result?.shop_slug
  const orderId = result?.order_id
  const phone = result?.customer_phone

  if (!slug || !orderId) {
    return new URL('/', origin).toString()
  }

  const target = new URL(`/shop/${slug}/track`, origin)
  target.searchParams.set('orderId', orderId)
  if (phone) {
    target.searchParams.set('phone', phone)
  }
  if (gatewayOutcome) {
    target.searchParams.set('gateway', gatewayOutcome)
  }
  return target.toString()
}

export function respondGatewayResult({ request, redirectUrl, jsonBody, status = 200 }) {
  const accept = request.headers.get('accept') || ''
  const format = new URL(request.url).searchParams.get('format')
  if (format === 'json' || accept.includes('application/json')) {
    return NextResponse.json(
      { ...jsonBody, redirectUrl },
      { status }
    )
  }
  return NextResponse.redirect(redirectUrl, 303)
}

export async function validateWithSslCommerz({ valId, expectedAmount, expectedOrderId }) {
  const env = getSslCommerzEnv()
  if (!env.hasCredentials) {
    return { ok: false, error: 'SSLCommerz credentials are not configured.' }
  }
  if (!valId) {
    return { ok: false, error: 'Missing SSLCommerz val_id.' }
  }

  const validateUrl = new URL(`${env.baseUrl}/validator/api/validationserverAPI.php`)
  validateUrl.searchParams.set('val_id', valId)
  validateUrl.searchParams.set('store_id', env.storeId)
  validateUrl.searchParams.set('store_passwd', env.storePasswd)
  validateUrl.searchParams.set('v', '1')
  validateUrl.searchParams.set('format', 'json')

  const res = await fetch(validateUrl.toString(), {
    method: 'GET',
    cache: 'no-store',
  })

  if (!res.ok) {
    return { ok: false, error: `Validation API HTTP ${res.status}` }
  }

  const data = await res.json()
  const validStatuses = ['VALID', 'VALIDATED']
  if (!validStatuses.includes(String(data?.status || '').toUpperCase())) {
    return { ok: false, error: `Gateway validation returned status: ${data?.status || 'UNKNOWN'}`, data }
  }

  if (expectedOrderId && data.tran_id && data.tran_id !== expectedOrderId && data.value_a !== expectedOrderId) {
    return { ok: false, error: 'Validated transaction does not match order ID.', data }
  }

  const paidAmount = Number(data.amount || 0)
  if (expectedAmount != null && paidAmount + 0.5 < Number(expectedAmount)) {
    return { ok: false, error: 'Validated payment amount is less than order total.', data }
  }

  return { ok: true, data }
}

export async function verifyAndFinalizeSuccess({ supabase, payload }) {
  const orderId = extractOrderIdFromPayload(payload)
  if (!orderId) {
    return { ok: false, status: 400, error: 'Missing order_id / tran_id in callback payload.' }
  }

  const { data: ctx, error: ctxError } = await supabase.rpc(
    'get_gateway_order_context',
    { p_order_id: orderId }
  )

  if (ctxError || !ctx) {
    return { ok: false, status: 404, error: ctxError?.message || 'Gateway order not found.' }
  }

  const env = getSslCommerzEnv()
  const simToken = payload?.sim_token || payload?.token || ''
  const isVerifiedSim = !env.hasCredentials && verifySimToken(orderId, simToken)

  let trxId = ''
  let gatewayMeta = {}
  let note = ''

  if (isVerifiedSim) {
    const channel = String(payload?.card_type || 'Card / MFS').trim()
    trxId = String(
      payload?.bank_tran_id ||
        payload?.trx_id ||
        `SSL-${orderId.replace(/-/g, '').slice(0, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`
    ).trim()
    gatewayMeta = {
      mode: 'express',
      card_type: channel,
      bank_tran_id: trxId,
      verified_at: new Date().toISOString(),
    }
    note = `Payment verified via SSLCommerz (${channel} · ${trxId})`
  } else if (env.hasCredentials) {
    const valId = String(payload?.val_id || '').trim()
    const validation = await validateWithSslCommerz({
      valId,
      expectedAmount: ctx.total_amount,
      expectedOrderId: orderId,
    })

    if (!validation.ok) {
      return { ok: false, status: 400, error: validation.error || 'Transaction validation failed.' }
    }

    const vData = validation.data || {}
    trxId = String(
      vData.bank_tran_id || payload?.bank_tran_id || vData.val_id || valId
    ).trim()
    gatewayMeta = {
      mode: env.isLive ? 'live' : 'sandbox',
      val_id: vData.val_id || valId,
      bank_tran_id: vData.bank_tran_id || null,
      card_type: vData.card_type || payload?.card_type || null,
      store_amount: vData.store_amount || null,
      verified_at: new Date().toISOString(),
    }
    note = `Payment verified via SSLCommerz (${gatewayMeta.card_type || 'Gateway'} · ${trxId})`
  } else {
    return {
      ok: false,
      status: 403,
      error: 'Invalid or missing gateway verification credentials/token.',
    }
  }

  const { data: finalized, error: finalizeError } = await supabase.rpc(
    'finalize_sslcommerz_payment',
    {
      p_order_id: orderId,
      p_payment_status: 'paid',
      p_transaction_id: trxId,
      p_gateway_meta: gatewayMeta,
      p_note: note,
    }
  )

  if (finalizeError || !finalized) {
    return {
      ok: false,
      status: 500,
      error: finalizeError?.message || 'Failed to finalize payment in database.',
    }
  }

  return { ok: true, status: 200, order: finalized }
}

export async function finalizeFailedGatewayOutcome({ supabase, payload, reason, note }) {
  const orderId = extractOrderIdFromPayload(payload)
  if (!orderId) {
    return { ok: false, status: 400, error: 'Missing order_id / tran_id.' }
  }

  const env = getSslCommerzEnv()
  const simToken = payload?.sim_token || payload?.token || ''
  if (!env.hasCredentials && !verifySimToken(orderId, simToken)) {
    return { ok: false, status: 403, error: 'Invalid simulator callback token.' }
  }
  if (env.hasCredentials) {
    const valId = String(payload?.val_id || '').trim()
    if (!valId) {
      return { ok: false, status: 403, error: 'Unverified gateway failure callback.' }
    }
    const validation = await validateWithSslCommerz({
      valId,
      expectedOrderId: orderId,
      expectedAmount: null,
    })
    if (!validation.ok) {
      return { ok: false, status: 403, error: validation.error }
    }
  }
  const { data: finalized, error } = await supabase.rpc(
    'finalize_sslcommerz_payment',
    {
      p_order_id: orderId,
      p_payment_status: 'failed',
      p_transaction_id: payload?.bank_tran_id || null,
      p_gateway_meta: {
        mode: env.hasCredentials ? (env.isLive ? 'live' : 'sandbox') : 'simulator',
        reason,
        error: payload?.error || null,
      },
      p_note: note,
    }
  )

  if (error || !finalized) {
    return { ok: false, status: 500, error: error?.message || 'Could not update order payment status.' }
  }

  return { ok: true, status: 200, order: finalized }
}
