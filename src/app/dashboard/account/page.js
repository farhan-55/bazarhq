'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { CheckCircle2, Eye, EyeOff, Lock, LogOut, Mail } from 'lucide-react'

export default function Account() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const router = useRouter()

  useEffect(() => {
    const loadUser = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      setEmail(user.email)
      setLoading(false)
    }

    loadUser()
  }, [router])

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password: newPassword })

    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }

    setMessage('Password updated successfully.')
    setNewPassword('')
  }

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 space-y-4 animate-pulse">
        <div className="h-8 w-40 bg-[#E4D3B6]/70 rounded-xl" />
        <div className="h-24 bg-[#FFFDF9] border border-[#E4D3B6] rounded-2xl" />
        <div className="h-52 bg-[#FFFDF9] border border-[#E4D3B6] rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="mb-2">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
            Merchant Security
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1">
            Account
          </h1>
        </div>

        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#8A7C63]">Signed-in Email</p>
            <p className="text-sm font-semibold text-[#241F1C] truncate mt-0.5">{email}</p>
          </div>
        </div>

        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-6">
          <h2 className="font-semibold text-base text-[#241F1C] mb-1">Change password</h2>
          <p className="text-xs text-[#6B6055] mb-5">
            Enter a new password of at least 6 characters for your merchant account.
          </p>

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                placeholder="New password"
                className="w-full bg-[#FBF6EC] border border-[#DFCCA8] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/20 outline-none rounded-xl pl-10 pr-11 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#A6472F] p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {message && (
              <p className="flex items-center gap-2 text-sm text-[#2F6B4F] bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 px-3.5 py-2.5 rounded-xl">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
              </p>
            )}
            {error && (
              <p className="text-sm text-[#A6472F] bg-[#A6472F]/10 border border-[#A6472F]/20 px-3.5 py-2.5 rounded-xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn-tactile bg-[#A6472F] hover:bg-[#84331F] disabled:opacity-50 text-[#FFFDF9] text-sm font-semibold px-5 py-2.5 rounded-xl shadow-warm-sm cursor-pointer"
            >
              {saving ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#8A7C63] hover:text-[#A6472F] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  )
}
