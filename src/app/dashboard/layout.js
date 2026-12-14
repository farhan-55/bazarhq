'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Palette,
  Plus,
  Settings,
  ShoppingBag,
  Store,
  UserCircle,
  X,
} from 'lucide-react'

const NAV_SECTIONS = [
  {
    title: 'Commerce',
    items: [
      { label: 'Overview', href: '/dashboard', exact: true, icon: LayoutDashboard },
      { label: 'Products', href: '/dashboard/products', exact: false, icon: Package },
      { label: 'Orders', href: '/dashboard/orders', exact: false, icon: ShoppingBag },
      { label: 'Payments', href: '/dashboard/payments', exact: false, icon: CreditCard },
      { label: 'Analytics', href: '/dashboard/analytics', exact: false, icon: BarChart3 },
    ],
  },
  {
    title: 'Storefront',
    items: [
      { label: 'Theme Studio', href: '/dashboard/theme-studio', exact: false, icon: Palette },
      { label: 'Settings', href: '/dashboard/settings', exact: false, icon: Settings },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { label: 'Notifications', href: '/dashboard/notifications', exact: false, icon: Bell },
      { label: 'Account', href: '/dashboard/account', exact: false, icon: UserCircle },
    ],
  },
]

const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items)
const DISMISSED_KEY = 'bazarhq_dismissed_announcements'

export default function DashboardLayout({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [statusLoading, setStatusLoading] = useState(true)
  const [suspension, setSuspension] = useState(null)
  const [shopInfo, setShopInfo] = useState(null)
  const [announcements, setAnnouncements] = useState([])
  const [dismissedIds, setDismissedIds] = useState([])
  const [dismissedKey, setDismissedKey] = useState(null)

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

      const userDismissedKey = `${DISMISSED_KEY}_${user.id}`
      setDismissedKey(userDismissedKey)
      try {
        const parsed = JSON.parse(localStorage.getItem(userDismissedKey) || '[]')
        setDismissedIds(Array.isArray(parsed) ? parsed : [])
      } catch {
        setDismissedIds([])
      }

      const [{ data: profile }, { data: activeAnns }, { data: shopData }] = await Promise.all([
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
        supabase
          .from('shops')
          .select('name, slug, is_published')
          .eq('owner_id', user.id)
          .maybeSingle(),
      ])

      if (!active) return

      if (profile?.is_suspended) {
        setSuspension({
          reason:
            profile.suspension_reason ||
            'Your account has been suspended by platform administration.',
        })
      }
      setShopInfo(shopData || null)
      setAnnouncements(activeAnns || [])
      setStatusLoading(false)
    }

    loadMerchantStatus()
    return () => {
      active = false
    }
  }, [pathname])

  const dismissAnnouncement = (id) => {
    const next = [...new Set([...dismissedIds, id])]
    setDismissedIds(next)
    if (dismissedKey) localStorage.setItem(dismissedKey, JSON.stringify(next))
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

  const activeNav = ALL_NAV_ITEMS.find((item) => isActive(item))
  const pageTitle = activeNav?.label || 'Dashboard'

  if (statusLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <div className="flex flex-col items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-[#A6472F] text-[#FBF6EC] flex items-center justify-center animate-pulse shadow-md">
            <Store className="w-5 h-5" />
          </span>
          <p className="text-xs font-medium tracking-wider uppercase text-[#8A7C63]">
            Loading workspace...
          </p>
        </div>
      </div>
    )
  }

  if (suspension) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4">
        <div className="w-full max-w-md bg-[#FFFDF8] rounded-3xl shadow-xl border border-[#E3D2B4] px-8 py-9 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
            BazarHQ · Account Suspended
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#241F1C]">
            Your merchant account is suspended
          </h1>
          <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-800 mb-1">
              Reason
            </p>
            <p className="text-sm text-red-700">{suspension.reason}</p>
          </div>
          <p className="text-xs text-[#6B6055] leading-relaxed">
            Your storefront has been unpublished and dashboard actions are restricted. Contact platform support for reinstatement.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] font-semibold text-sm py-2.5 rounded-xl transition-colors cursor-pointer"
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

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#241F1C] text-[#FBF6EC]">
      {/* Brand Header */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link
          href="/dashboard"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5"
        >
          <span className="w-8 h-8 rounded-xl bg-[#A6472F] text-[#FBF6EC] flex items-center justify-center shadow-sm">
            <Store className="w-4 h-4" />
          </span>
          <div>
            <p className="font-display text-base font-semibold leading-none">BazarHQ</p>
            <p className="text-[10px] tracking-[0.16em] uppercase text-[#B8AA90] mt-1">
              Merchant
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="lg:hidden text-[#B8AA90] hover:text-[#FBF6EC] w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A7C63]">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon
                const active = isActive(item)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? 'bg-[#A6472F] text-[#FBF6EC] shadow-sm'
                        : 'text-[#D2C2A8] hover:bg-white/8 hover:text-[#FBF6EC]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#FBF6EC]' : 'text-[#9C8D74]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Shop Card & Sign Out */}
      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        {shopInfo && (
          <div className="rounded-xl bg-white/6 border border-white/10 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <p className="text-xs font-semibold text-[#FBF6EC] truncate">
                {shopInfo.name}
              </p>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                  shopInfo.is_published
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {shopInfo.is_published ? 'Live' : 'Draft'}
              </span>
            </div>
            <a
              href={`/shop/${shopInfo.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-mono text-[#D2C2A8] hover:text-white transition-colors truncate max-w-full"
            >
              <span className="truncate">/shop/{shopInfo.slug}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#B8AA90] hover:bg-white/8 hover:text-[#FBF6EC] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F7EFE0] print:bg-white">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-30 border-r border-[#3A332C] print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/45 backdrop-blur-xs z-40 lg:hidden print:hidden"
        />
      )}

      {/* Mobile Slide-Over Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full w-64 z-50 transform transition-transform duration-200 lg:hidden print:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64 print:pl-0 flex flex-col min-h-screen">
        {/* Sticky Top Utility Bar */}
        <header className="sticky top-0 z-20 h-16 glass-cream border-b border-[#E3D2B4] px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="lg:hidden text-[#241F1C] w-9 h-9 flex items-center justify-center rounded-xl bg-[#FBF6EC] border border-[#E3D2B4] hover:border-[#A6472F] transition-colors"
              aria-label="Toggle menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#8A7C63] font-semibold hidden sm:block">
                Merchant Studio
              </p>
              <h2 className="text-sm sm:text-base font-semibold text-[#241F1C] truncate">
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {shopInfo && (
              <a
                href={`/shop/${shopInfo.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#5B5347] hover:text-[#A6472F] bg-[#FFFDF8] border border-[#E3D2B4] hover:border-[#A6472F]/50 px-3 py-1.5 rounded-xl transition-all"
              >
                <span>View Shop</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <Link
              href="/dashboard/products/new"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] px-3 sm:px-3.5 py-2 rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Product</span>
              <span className="sm:hidden">Product</span>
            </Link>
            <Link
              href="/dashboard/notifications"
              aria-label="Notifications"
              className="w-9 h-9 rounded-xl bg-[#FFFDF8] border border-[#E3D2B4] hover:border-[#A6472F]/50 text-[#5B5347] hover:text-[#A6472F] flex items-center justify-center transition-colors"
            >
              <Bell className="w-4 h-4" />
            </Link>
          </div>
        </header>

        {/* Platform Announcements */}
        {visibleAnnouncements.length > 0 && (
          <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 space-y-2.5 print:hidden">
            {visibleAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="bg-[#FFFDF8] border border-[#A6472F]/35 rounded-2xl px-4 py-3.5 flex items-start justify-between gap-3 shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center shrink-0 mt-0.5">
                    <Megaphone className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#A6472F]">
                      Announcement · {ann.title}
                    </p>
                    <p className="text-sm text-[#241F1C] mt-0.5">{ann.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAnnouncement(ann.id)}
                  aria-label="Dismiss announcement"
                  className="text-[#8A7C63] hover:text-[#241F1C] p-1 rounded-lg hover:bg-[#F7EFE0] shrink-0 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  )
}
