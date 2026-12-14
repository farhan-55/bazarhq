'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { SHOP_TEMPLATES } from '@/utils/templates'
import { validateEmailAddress, validatePassword } from '@/utils/validation'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  Store,
} from 'lucide-react'

function SignupForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [confirmationEmail, setConfirmationEmail] = useState(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()

  const templateSlug = searchParams.get('template') || ''
  const selectedTemplate = SHOP_TEMPLATES.find((t) => t.slug === templateSlug)

  useEffect(() => {
    if (selectedTemplate) {
      localStorage.setItem('bazarhq_pending_template', selectedTemplate.slug)
    }
  }, [selectedTemplate])

  const handleSignup = async (e) => {
    e.preventDefault()
    setError(null)

    const emailCheck = validateEmailAddress(email)
    if (!emailCheck.valid) {
      setError(emailCheck.error)
      return
    }

    const passwordCheck = validatePassword(password)
    if (!passwordCheck.valid) {
      setError(passwordCheck.error)
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailCheck.email,
          password: passwordCheck.password,
        }),
      })
      const json = await res.json()

      if (!res.ok) {
        setLoading(false)
        setError(json?.error || 'Could not create account. Please try again.')
        return
      }

      setLoading(false)

      if (json?.requiresEmailConfirmation) {
        setConfirmationEmail(emailCheck.email)
        return
      }

      const nextUrl = selectedTemplate
        ? `/create-shop?template=${encodeURIComponent(selectedTemplate.slug)}`
        : '/create-shop'
      router.refresh()
      router.push(nextUrl)
    } catch {
      setLoading(false)
      setError('Network error while creating account. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-[#F7EFE0] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div
        className="hidden lg:flex lg:col-span-5 flex-col justify-between p-12 text-[#FBF6EC] relative overflow-hidden"
        style={{
          background:
            'linear-gradient(155deg, #241F1C 0%, #3E2720 55%, #A6472F 100%)',
        }}
      >
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#A6472F] text-[#FBF6EC] flex items-center justify-center shadow-md border border-white/15">
              <Store className="w-4 h-4" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">
              BazarHQ
            </span>
          </Link>
        </div>

        <div className="space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-[#F7EFE0]">
            <Sparkles className="w-3.5 h-3.5 text-[#E5B88B]" />
            <span>Step 1 of 2 · Create Account</span>
          </div>
          <h2 className="font-display text-4xl leading-tight font-semibold">
            Launch your storefront in under five minutes.
          </h2>
          <p className="text-sm text-[#E3D2B4]/90 leading-relaxed">
            Pick a designer template, customize your brand colors, and start receiving orders from anywhere in Bangladesh.
          </p>
        </div>

        <p className="text-xs text-[#E3D2B4]/65">
          No credit card required · Instant setup
        </p>
      </div>

      {/* Right Signup Form */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center px-4 sm:px-8 py-10">
        <div className="w-full max-w-md mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6055] hover:text-[#A6472F] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>
          <span className="lg:hidden font-display text-base font-semibold text-[#241F1C]">
            BazarHQ
          </span>
        </div>

        <div className="w-full max-w-md animate-fade-up">
          <div className="bg-[#FFFDF8] rounded-3xl shadow-xl border border-[#E3D2B4] overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-[#A6472F] via-[#C96B4B] to-[#E3D2B4]" />

            <div className="px-7 sm:px-9 pt-8 pb-9">
              <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold mb-2">
                Merchant Registration
              </p>

              <h1 className="font-display text-3xl leading-tight text-[#241F1C] mb-1.5">
                Open your shop
              </h1>
              <p className="text-sm text-[#6B6055] mb-6">
                Start selling online in a few minutes.
              </p>

              {selectedTemplate && (
                <div className="mb-6 flex items-center justify-between gap-2.5 bg-[#FBF6EC] border border-[#E3D2B4] rounded-xl px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                      style={{ backgroundColor: selectedTemplate.color }}
                    />
                    <p className="text-xs text-[#5B5347]">
                      Template:{' '}
                      <span className="font-semibold text-[#241F1C]">
                        {selectedTemplate.name}
                      </span>
                    </p>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8A7C63]">
                    Pre-selected
                  </span>
                </div>
              )}

              {confirmationEmail ? (
                <div className="space-y-4 bg-[#4B6350]/10 border border-[#4B6350]/25 rounded-2xl p-5">
                  <div className="flex items-start gap-2.5 text-sm text-[#2F6B4F]">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Check your inbox to verify your email</p>
                      <p className="text-xs text-[#5B5347] mt-1 leading-relaxed">
                        We sent a confirmation link to{' '}
                        <span className="font-semibold text-[#241F1C]">
                          {confirmationEmail}
                        </span>
                        . Open the link to activate your merchant account and set up your shop.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A6472F] hover:underline"
                  >
                    Go to login
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSignup} noValidate className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#5B5347] mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (error) setError(null)
                      }}
                      required
                      placeholder="you@example.com"
                      className="w-full bg-[#FBF6EC] border border-[#DDCBAE] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/15 outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B5347] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      className="w-full bg-[#FBF6EC] border border-[#DDCBAE] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/15 outline-none rounded-xl pl-10 pr-11 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#A6472F] p-1"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="text-sm text-[#A6472F] bg-[#A6472F]/10 border border-[#A6472F]/20 px-3.5 py-2.5 rounded-xl">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-semibold text-sm py-3 rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
                >
                  <span>{loading ? 'Creating account...' : 'Create account'}</span>
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
              )}

              <p className="text-xs text-[#8A7C63] text-center mt-7">
                Already have a shop?{' '}
                <Link href="/login" className="text-[#A6472F] font-semibold hover:underline">
                  Log in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Signup() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
          <p className="text-[#8A7C63]">Loading...</p>
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  )
}
