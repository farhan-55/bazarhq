'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'

const NAV_ITEMS = [
  { label: 'Overview', href: '/dashboard', exact: true },
  { label: 'Products', href: '/dashboard/products', exact: false },
  { label: 'Orders', href: '/dashboard/orders', exact: false },
  { label: 'Payments', href: '/dashboard/payments', exact: false },
  { label: 'Analytics', href: '/dashboard/analytics', exact: false },
  { label: 'Notifications', href: '/dashboard/notifications', exact: false },
  { label: 'Theme Studio', href: '/dashboard/theme-studio', exact: false },
  { label: 'Settings', href: '/dashboard/settings', exact: false },
  { label: 'Account', href: '/dashboard/account', exact: false },
]

const DISMISSED_KEY = 'bazarhq_dismissed_announcements'

export default function DashboardLayout({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [statusLoading, setStatusLoading] = useState(true)
  const [suspension, setSuspension] = useState(null)
  const [announcements, setAnnouncements] = useState([])
  const [dismissedIds, setDismissedIds] = useState(() => {
    if (typeof window === 'undefined') return []
    try {
      const parsed = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    let active = true
    const loadMerchantStatus = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!active) return
      if (!user) {
        setStatusLoading(false)
        return
      }

      const [{ data: profile }, { data: activeAnns }] = await Promise.all([
        supabase
          .from('profiles')
          .select('is_suspended, suspension_reason')
          .eq('id', user.id)
          .single(),
        supabase
          .from('announcements')
          .select('id, title, message, created_at')
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
      ])

      if (!active) return

      if (profile?.is_suspended) {
        setSuspension({
          reason: profile.suspension_reason || 'Your account has been suspended by platform administration.',
        })
      }
      setAnnouncements(activeAnns || [])
      setStatusLoading(false)
    }

    loadMerchantStatus()
    return () => {
      active = false
    }
  }, [])

  const dismissAnnouncement = (id) => {
    const next = [...new Set([...dismissedIds, id])]
    setDismissedIds(next)
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
  }

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const isActive = (item) => {
    if (item.exact) return pathname === item.href
    return pathname.startsWith(item.href)
  }

  if (statusLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  if (suspension) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4">
        <div className="w-full max-w-md bg-[#FBF6EC] rounded-2xl shadow-xl border border-[#E3D2B4] px-8 py-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto text-xl font-bold">
            !
          </div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-medium">
            BazarHQ - Account Suspended
          </p>
          <h1 className="text-2xl font-semibold text-[#241F1C]">
            Your merchant account is suspended
          </h1>
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-800 mb-1">
              Reason
            </p>
            <p className="text-sm text-red-700">{suspension.reason}</p>
          </div>
          <p className="text-xs text-[#6B6055]">
            Your storefront has been unpublished and dashboard actions are restricted. Contact platform support for reinstatement.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] font-medium py-2.5 rounded-lg transition-colors"
          >
            Log out
          </button>
        </div>
      </div>
    )
  }

  const visibleAnnouncements = announcements.filter(
    (ann) => !dismissedIds.includes(ann.id)
  )

  return (
    <div className="min-h-screen bg-[#F7EFE0] print:bg-white">
      <div className="bg-[#2B2420] px-4 py-3 flex items-center gap-3 print:hidden">
        <button
          onClick={() => setOpen(!open)}
          className="text-[#FBF6EC] w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#3A332C] transition-colors"
          aria-label="Toggle menu"
        >
          <span className="text-lg">{open ? 'x' : '≡'}</span>
        </button>
        <p className="text-sm text-[#FBF6EC] font-medium">BazarHQ - Merchant</p>
      </div>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/30 z-40 print:hidden"
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-[#2B2420] z-50 transform transition-transform duration-200 print:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-medium">
              BazarHQ
            </p>
            <p className="text-sm text-[#FBF6EC] font-medium mt-0.5">Merchant</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="text-[#B8AA90] hover:text-[#FBF6EC] w-8 h-8 flex items-center justify-center"
            aria-label="Close menu"
          >
            x
          </button>
        </div>

        <nav className="flex flex-col gap-1 px-3 py-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive(item)
                  ? 'bg-[#A6472F] text-[#FBF6EC]'
                  : 'text-[#B8AA90] hover:bg-[#3A332C] hover:text-[#FBF6EC]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      {visibleAnnouncements.length > 0 && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 space-y-2 print:hidden">
          {visibleAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className="bg-[#FBF6EC] border border-[#A6472F]/40 rounded-xl px-4 py-3 flex items-start justify-between gap-3 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#A6472F]">
                  Announcement · {ann.title}
                </p>
                <p className="text-sm text-[#241F1C] mt-0.5">{ann.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissAnnouncement(ann.id)}
                aria-label="Dismiss announcement"
                className="text-xs text-[#8A7C63] hover:text-[#241F1C] font-medium shrink-0 px-1.5 py-0.5"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <main className="min-w-0">{children}</main>
    </div>
  )
}
