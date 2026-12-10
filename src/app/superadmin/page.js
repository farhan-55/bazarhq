'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Eye, EyeOff, Lock, Mail, ShieldAlert } from 'lucide-react'

function SuperAdminLoginForm() {
  const searchParams = useSearchParams()
  const deniedParam = searchParams.get('error') === 'access_denied'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(
    deniedParam
      ? 'Access denied. This account does not have Super Admin privileges.'
      : null
  )
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError || !authData.user) {
      setLoading(false)
      setError('Invalid email or password.')
      return
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .single()

    setLoading(false)

    if (profileError || !profile || profile.role !== 'super_admin') {
      await supabase.auth.signOut()
      setError('This account does not have Super Admin access.')
      return
    }

    router.push('/superadmin/dashboard')
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{
        background: 'radial-gradient(circle at 25% 15%, #2C221E 0%, #1E1916 65%, #14110F 100%)',
      }}
    >
      <div className="w-full max-w-md animate-fade-up">
        <div className="bg-[#241F1C] rounded-3xl shadow-warm-lg border border-[#3B302A] overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#A6472F] via-[#D97757] to-[#3B302A]" />
          <div className="px-8 py-9">
            <div className="flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase text-[#B8AA90] font-semibold mb-3">
              <ShieldAlert className="w-3.5 h-3.5 text-[#A6472F]" />
              <span>BazarHQ · Platform Administration</span>
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#FFFDF9] mb-1.5">
              Super Admin Sign In
            </h1>
            <p className="text-sm text-[#9C8D74] mb-7">
              Restricted access. Authorized platform operators only.
            </p>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#CEBEA5] mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="admin@bazarhq.app"
                    className="w-full bg-[#1E1916] border border-[#3B302A] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/25 outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#FFFDF9] placeholder:text-[#6B6055] transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CEBEA5] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Enter your password"
                    className="w-full bg-[#1E1916] border border-[#3B302A] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/25 outline-none rounded-xl pl-10 pr-11 py-2.5 text-sm text-[#FFFDF9] placeholder:text-[#6B6055] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#FFFDF9] p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-sm text-[#F5A9A9] bg-[#A6472F]/20 border border-[#A6472F]/35 px-3.5 py-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-tactile w-full bg-[#A6472F] hover:bg-[#84331F] disabled:opacity-50 text-[#FFFDF9] font-semibold text-sm py-3 rounded-xl shadow-warm-sm cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Log in'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SuperAdminLogin() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#1E1916]">
          <p className="text-[#8A7C63] text-sm">Loading...</p>
        </div>
      }
    >
      <SuperAdminLoginForm />
    </Suspense>
  )
}
