'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { validateEmailAddress } from '@/utils/validation'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Store,
} from 'lucide-react'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [resetError, setResetError] = useState(null)
  const [resetLoading, setResetLoading] = useState(false)
  const router = useRouter()

  const handleLogin = async (e) => {
    e.preventDefault()
    setError(null)

    const emailCheck = validateEmailAddress(email, { allowReservedDomains: true })
    if (!emailCheck.valid) {
      setError(emailCheck.error)
      return
    }

    setLoading(true)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: emailCheck.email,
      password,
    })

    setLoading(false)

    if (error) {
      setError(error.message)
      return
    }

    router.push('/dashboard')
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setResetError(null)

    const emailCheck = validateEmailAddress(resetEmail, { allowReservedDomains: true })
    if (!emailCheck.valid) {
      setResetError(emailCheck.error)
      return
    }

    setResetLoading(true)

    const supabase = createClient()

    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(emailCheck.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    setResetLoading(false)
    if (resetErr) {
      setResetError(resetErr.message)
      return
    }
    setResetSent(true)
  }

  return (
    <div className="min-h-screen bg-[#F7EFE0] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <div
        className="hidden lg:flex lg:col-span-5 flex-col justify-between p-12 text-[#FBF6EC] relative overflow-hidden"
        style={{
          background:
            'linear-gradient(155deg, #241F1C 0%, #3E2720 55%, #7C331F 100%)',
        }}
      >
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-xl bg-[#A6472F] text-[#FBF6EC] flex items-center justify-center shadow-md">
              <Store className="w-4 h-4" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">
              BazarHQ
            </span>
          </Link>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <p className="text-xs uppercase tracking-[0.2em] text-[#E3D2B4]/80 font-semibold">
            Merchant Workspace
          </p>
          <h2 className="font-display text-4xl leading-tight font-semibold">
            Run your entire online store from one calm place.
          </h2>
          <p className="text-sm text-[#E3D2B4]/85 leading-relaxed">
            Manage products, track bKash &amp; COD orders, customize your storefront blocks, and monitor daily growth effortlessly.
          </p>

          <div className="space-y-3 pt-2">
            {[
              'Instant storefront updates with Theme Studio',
              'Real-time order notifications & printable invoices',
              'Built-in bKash, Nagad, Rocket & SSLCommerz support',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-sm text-[#F7EFE0]/90">
                <CheckCircle2 className="w-4 h-4 text-[#E5B88B] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#E3D2B4]/60">
          BazarHQ · Crafted for modern Bangladeshi commerce
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center px-4 sm:px-8 py-10 relative">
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
                Merchant Sign In
              </p>

              <h1 className="font-display text-3xl leading-tight text-[#241F1C] mb-1.5">
                Welcome back
              </h1>
              <p className="text-sm text-[#6B6055] mb-7">
                Log in to manage your shop, products, and orders.
              </p>

              <form onSubmit={handleLogin} noValidate className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#5B5347] mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="you@example.com"
                      className="w-full bg-[#FBF6EC] border border-[#DDCBAE] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/15 outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#5B5347]">
                      Password
                    </label>
                    {!showReset && (
                      <button
                        type="button"
                        onClick={() => setShowReset(true)}
                        className="text-xs font-medium text-[#8A7C63] hover:text-[#A6472F] transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="Enter your password"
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
                  <span>{loading ? 'Logging in...' : 'Log in'}</span>
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>

              {showReset && (
                <div className="mt-5 pt-5 border-t border-[#E3D2B4]">
                  {resetSent ? (
                    <p className="text-xs text-[#4B6350] bg-[#4B6350]/10 border border-[#4B6350]/20 px-3.5 py-2.5 rounded-xl">
                      If an account exists for that email, a reset link has been sent.
                    </p>
                  ) : (
                    <form onSubmit={handleResetPassword} noValidate className="space-y-3">
                      <p className="text-xs font-semibold text-[#5B5347]">
                        Reset your password
                      </p>
                      <input
                        type="email"
                        value={resetEmail}
                        onChange={(e) => {
                          setResetEmail(e.target.value)
                          if (resetError) setResetError(null)
                        }}
                        required
                        placeholder="Enter your account email"
                        className="w-full bg-[#FBF6EC] border border-[#DDCBAE] focus:border-[#A6472F] outline-none rounded-xl px-3.5 py-2 text-sm text-[#241F1C] placeholder:text-[#B8AA90]"
                      />
                      {resetError && (
                        <p className="text-xs text-[#A6472F]">{resetError}</p>
                      )}
                      <div className="flex items-center gap-3">
                        <button
                          type="submit"
                          disabled={resetLoading}
                          className="text-xs font-semibold bg-[#2B2420] text-[#FBF6EC] px-3.5 py-1.5 rounded-lg hover:bg-[#3A332C] disabled:opacity-50"
                        >
                          {resetLoading ? 'Sending...' : 'Send reset link'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReset(false)}
                          className="text-xs text-[#8A7C63] hover:text-[#241F1C]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              <p className="text-xs text-[#8A7C63] text-center mt-7">
                Don&apos;t have a shop yet?{' '}
                <Link href="/signup" className="text-[#A6472F] font-semibold hover:underline">
                  Create one for free
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
