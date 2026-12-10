'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Store } from 'lucide-react'

export default function ResetPassword() {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  const handleReset = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()

    const { error } = await supabase.auth.updateUser({ password })

    setLoading(false)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess(true)
    setTimeout(() => {
      router.push('/login')
    }, 2000)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7EFE0] px-4 py-10">
      <div className="w-full max-w-md mb-5 flex items-center justify-between">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6055] hover:text-[#A6472F] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to login
        </Link>
        <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[#241F1C]">
          <Store className="w-3.5 h-3.5 text-[#A6472F]" />
          BazarHQ
        </span>
      </div>

      <div className="w-full max-w-md bg-[#FFFDF8] rounded-3xl shadow-xl border border-[#E3D2B4] overflow-hidden animate-fade-up">
        <div className="h-1.5 bg-gradient-to-r from-[#A6472F] via-[#C96B4B] to-[#E3D2B4]" />
        <div className="px-8 py-8">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold mb-2">
            Account Security
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#241F1C] mb-1.5">
            Set a new password
          </h1>
          <p className="text-sm text-[#6B6055] mb-6">
            Choose a strong password of at least 6 characters.
          </p>

          {success ? (
            <div className="flex items-center gap-2.5 text-sm text-[#4B6350] bg-[#4B6350]/10 border border-[#4B6350]/20 px-4 py-3 rounded-xl">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Password updated. Redirecting to login...</span>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#5B5347] mb-1.5">
                  New password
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
                    className="w-full bg-[#FBF6EC] border border-[#DDCBAE] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/15 outline-none rounded-xl pl-10 pr-11 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90]"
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
                className="w-full bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-semibold text-sm py-3 rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                {loading ? 'Updating...' : 'Update password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
