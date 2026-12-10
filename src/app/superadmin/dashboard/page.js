'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { formatCurrency } from '@/utils/format'

const PAGE_SIZE = 10

function toIsoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatDateTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return iso
  }
}

export default function SuperAdminDashboard() {
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [adminUser, setAdminUser] = useState(null)

  const [activeTab, setActiveTab] = useState('overview')

  const [profiles, setProfiles] = useState([])
  const [shops, setShops] = useState([])
  const [orders, setOrders] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [auditLogs, setAuditLogs] = useState([])

  // Health state
  const [health, setHealth] = useState({
    db: { ok: true, ms: null },
    storage: { ok: true, ms: null },
    checkedAt: null,
  })
  const [checkingHealth, setCheckingHealth] = useState(false)

  // Overview chart hover state
  const [hoveredDay, setHoveredDay] = useState(null)

  // Merchant management state
  const [merchantSearch, setMerchantSearch] = useState('')
  const [merchantFilter, setMerchantFilter] = useState('all')
  const [merchantPage, setMerchantPage] = useState(1)
  const [suspendingId, setSuspendingId] = useState(null)
  const [suspendReason, setSuspendReason] = useState('')
  const [actionBusyId, setActionBusyId] = useState(null)
  const [merchantError, setMerchantError] = useState(null)

  // Announcements state
  const [annTitle, setAnnTitle] = useState('')
  const [annMessage, setAnnMessage] = useState('')
  const [savingAnn, setSavingAnn] = useState(false)
  const [annError, setAnnError] = useState(null)

  // Audit log filters
  const [auditActionFilter, setAuditActionFilter] = useState('all')
  const [auditSearch, setAuditSearch] = useState('')

  const router = useRouter()

  const runHealthCheck = useCallback(async () => {
    setCheckingHealth(true)
    const supabase = createClient()

    const dbStart = performance.now()
    const { error: dbError } = await supabase
      .from('shops')
      .select('id', { count: 'exact', head: true })
    const dbMs = Math.round(performance.now() - dbStart)

    const storageStart = performance.now()
    const { error: storageError } = await supabase.storage
      .from('product-images')
      .list('', { limit: 1 })
    const storageMs = Math.round(performance.now() - storageStart)

    setHealth({
      db: { ok: !dbError, ms: dbMs },
      storage: { ok: !storageError, ms: storageMs },
      checkedAt: new Date().toISOString(),
    })
    setCheckingHealth(false)
  }, [])

  const loadAllData = useCallback(async () => {
    const supabase = createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/superadmin')
      return
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'super_admin') {
      setAccessDenied(true)
      setLoading(false)
      return
    }

    setAdminUser(profile)

    const [
      { data: profilesData },
      { data: shopsData },
      { data: ordersData },
      { data: announcementsData },
      { data: auditData },
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, role, is_suspended, suspension_reason, created_at')
        .order('created_at', { ascending: false }),
      // Explicitly omit payment_config so merchant payment credentials are never exposed
      supabase
        .from('shops')
        .select('id, owner_id, name, slug, is_published, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('id, shop_id, total_amount, status, created_at'),
      supabase
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
    ])

    setProfiles(profilesData || [])
    setShops(shopsData || [])
    setOrders(ordersData || [])
    setAnnouncements(announcementsData || [])
    setAuditLogs(auditData || [])
    setLoading(false)
  }, [router])

  useEffect(() => {
    let active = true
    const init = async () => {
      if (!active) return
      await loadAllData()
      if (active) await runHealthCheck()
    }
    init()
    return () => {
      active = false
    }
  }, [loadAllData, runHealthCheck])

  const {
    merchantsList,
    publishedShopsCount,
    ordersToday,
    ordersMonth,
    platformRevenue,
    thirtyDayOrders,
    topMerchants,
    profileEmailMap,
  } = useMemo(() => {
    const emailMap = {}
    profiles.forEach((p) => {
      emailMap[p.id] = p.email || 'Unknown'
    })

    const shopByOwner = {}
    shops.forEach((s) => {
      if (s.owner_id && !shopByOwner[s.owner_id]) {
        shopByOwner[s.owner_id] = s
      }
    })

    const now = new Date()
    const startOfToday = new Date(now)
    startOfToday.setHours(0, 0, 0, 0)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    let todayCnt = 0
    let monthCnt = 0
    let totalRev = 0

    const dayMap = {}
    for (let i = 29; i >= 0; i--) {
      const d = new Date(startOfToday)
      d.setDate(d.getDate() - i)
      const key = toIsoDate(d)
      dayMap[key] = { date: key.slice(5), fullDate: key, orders: 0, revenue: 0 }
    }

    const revByShop = {}
    const countByShop = {}

    orders.forEach((o) => {
      const created = new Date(o.created_at)
      if (created >= startOfToday) todayCnt += 1
      if (created >= startOfMonth) monthCnt += 1

      const isCancelled = o.status === 'cancelled'
      const amt = isCancelled ? 0 : parseFloat(o.total_amount || 0)

      if (!isCancelled) {
        totalRev += amt
        revByShop[o.shop_id] = (revByShop[o.shop_id] || 0) + amt
        countByShop[o.shop_id] = (countByShop[o.shop_id] || 0) + 1
      }

      const dayKey = toIsoDate(created)
      if (dayMap[dayKey]) {
        dayMap[dayKey].orders += 1
        dayMap[dayKey].revenue += amt
      }
    })

    const merchantProfiles = profiles.filter((p) => p.role === 'merchant')
    const combinedMerchants = merchantProfiles.map((m) => ({
      ...m,
      shop: shopByOwner[m.id] || null,
      revenue: shopByOwner[m.id] ? revByShop[shopByOwner[m.id].id] || 0 : 0,
      orderCount: shopByOwner[m.id] ? countByShop[shopByOwner[m.id].id] || 0 : 0,
    }))

    const top10 = shops
      .map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        ownerEmail: s.owner_id ? emailMap[s.owner_id] || 'Unknown' : 'Platform Demo',
        revenue: revByShop[s.id] || 0,
        orderCount: countByShop[s.id] || 0,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.orderCount - a.orderCount)
      .slice(0, 10)

    return {
      merchantsList: combinedMerchants,
      publishedShopsCount: shops.filter((s) => s.is_published).length,
      ordersToday: todayCnt,
      ordersMonth: monthCnt,
      platformRevenue: totalRev,
      thirtyDayOrders: Object.values(dayMap),
      topMerchants: top10,
      profileEmailMap: emailMap,
    }
  }, [profiles, shops, orders])

  const filteredMerchants = useMemo(() => {
    const q = merchantSearch.trim().toLowerCase()
    return merchantsList.filter((m) => {
      if (merchantFilter === 'published' && !m.shop?.is_published) return false
      if (merchantFilter === 'unpublished' && (m.is_suspended || m.shop?.is_published)) {
        return false
      }
      if (merchantFilter === 'suspended' && !m.is_suspended) return false

      if (!q) return true
      return (
        (m.email || '').toLowerCase().includes(q) ||
        (m.shop?.name || '').toLowerCase().includes(q) ||
        (m.shop?.slug || '').toLowerCase().includes(q)
      )
    })
  }, [merchantsList, merchantSearch, merchantFilter])

  const totalMerchantPages = Math.max(
    1,
    Math.ceil(filteredMerchants.length / PAGE_SIZE)
  )
  const safePage = Math.min(merchantPage, totalMerchantPages)
  const pagedMerchants = filteredMerchants.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  )

  const handleToggleSuspension = async (merchantId, suspend, reason = null) => {
    setMerchantError(null)
    if (suspend && (!reason || !reason.trim())) {
      setMerchantError('Please enter a reason for suspending this merchant.')
      return
    }

    setActionBusyId(merchantId)
    const supabase = createClient()

    const { error: rpcError } = await supabase.rpc(
      'admin_toggle_merchant_suspension',
      {
        p_merchant_id: merchantId,
        p_suspend: suspend,
        p_reason: suspend ? reason.trim() : 'Reinstated by Super Admin',
      }
    )

    setActionBusyId(null)

    if (rpcError) {
      setMerchantError(rpcError.message)
      return
    }

    setSuspendingId(null)
    setSuspendReason('')
    await loadAllData()
  }

  const logAdminAction = async (actionType, targetEntity, details) => {
    if (!adminUser?.id) return
    const supabase = createClient()
    await supabase.from('audit_logs').insert({
      admin_id: adminUser.id,
      action_type: actionType,
      target_entity: String(targetEntity),
      details,
    })
  }

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault()
    setAnnError(null)
    if (!annTitle.trim() || !annMessage.trim()) {
      setAnnError('Title and message are required.')
      return
    }

    setSavingAnn(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('announcements')
      .insert({
        title: annTitle.trim(),
        message: annMessage.trim(),
        is_active: true,
        created_by: adminUser?.id || null,
      })
      .select()
      .single()

    if (error) {
      setSavingAnn(false)
      setAnnError(error.message)
      return
    }

    await logAdminAction('announcement_created', data.id, {
      title: data.title,
    })

    setSavingAnn(false)
    setAnnTitle('')
    setAnnMessage('')
    await loadAllData()
  }

  const handleToggleAnnouncement = async (ann) => {
    const supabase = createClient()
    const nextActive = !ann.is_active
    const { error } = await supabase
      .from('announcements')
      .update({ is_active: nextActive })
      .eq('id', ann.id)

    if (!error) {
      await logAdminAction('announcement_toggled', ann.id, {
        title: ann.title,
        is_active: nextActive,
      })
      await loadAllData()
    }
  }

  const handleDeleteAnnouncement = async (ann) => {
    const supabase = createClient()
    const { error } = await supabase
      .from('announcements')
      .delete()
      .eq('id', ann.id)

    if (!error) {
      await logAdminAction('announcement_deleted', ann.id, {
        title: ann.title,
      })
      await loadAllData()
    }
  }

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase()
    return auditLogs.filter((log) => {
      if (auditActionFilter !== 'all' && log.action_type !== auditActionFilter) {
        return false
      }
      if (!q) return true
      const adminEmail = profileEmailMap[log.admin_id] || ''
      const detailsText = JSON.stringify(log.details || {}).toLowerCase()
      return (
        log.action_type.toLowerCase().includes(q) ||
        log.target_entity.toLowerCase().includes(q) ||
        adminEmail.toLowerCase().includes(q) ||
        detailsText.includes(q)
      )
    })
  }, [auditLogs, auditActionFilter, auditSearch, profileEmailMap])

  const uniqueActionTypes = [...new Set(auditLogs.map((l) => l.action_type))]

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/superadmin')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1C1917]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1C1917] px-4">
        <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-8 py-8 max-w-sm text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#FBF6EC]">Access Denied</h1>
          <p className="text-sm text-[#8A7C63]">
            This account does not have Super Admin privileges.
          </p>
          <button
            onClick={handleLogout}
            className="bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] text-sm font-medium px-5 py-2.5 rounded-lg"
          >
            Back to Super Admin Login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#1C1917] text-[#FBF6EC]">
      {/* Header */}
      <div className="bg-[#241F1C] border-b border-[#3A332C] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-medium">
            BazarHQ - Super Admin
          </p>
          <h1 className="text-lg font-semibold text-[#FBF6EC]">Platform Control Center</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-[#8A7C63] hidden sm:inline">{adminUser?.email}</span>
          <button
            onClick={handleLogout}
            className="text-sm text-[#B8AA90] hover:text-[#A6472F] transition-colors"
          >
            Log out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-[#241F1C]/60 border-b border-[#3A332C] px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto py-2.5">
          {[
            { id: 'overview', label: 'Platform Overview' },
            { id: 'merchants', label: `Merchants (${merchantsList.length})` },
            { id: 'announcements', label: `Announcements (${announcements.length})` },
            { id: 'audit', label: `Audit Logs (${auditLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#A6472F] text-[#FBF6EC]'
                  : 'text-[#B8AA90] hover:bg-[#3A332C] hover:text-[#FBF6EC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* TAB 1: PLATFORM OVERVIEW (A3) */}
        {activeTab === 'overview' && (
          <>
            {/* KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-5 py-4">
                <p className="text-xs text-[#8A7C63] mb-1">Total Merchants</p>
                <p className="text-2xl font-semibold">{merchantsList.length}</p>
                <p className="text-[11px] text-[#8A7C63] mt-1">
                  {merchantsList.filter((m) => m.is_suspended).length} suspended
                </p>
              </div>
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-5 py-4">
                <p className="text-xs text-[#8A7C63] mb-1">Published Shops</p>
                <p className="text-2xl font-semibold">{publishedShopsCount}</p>
                <p className="text-[11px] text-[#8A7C63] mt-1">
                  of {shops.length} total shops
                </p>
              </div>
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-5 py-4">
                <p className="text-xs text-[#8A7C63] mb-1">Orders (Today / Month)</p>
                <p className="text-2xl font-semibold">
                  {ordersToday} <span className="text-base text-[#8A7C63]">/ {ordersMonth}</span>
                </p>
                <p className="text-[11px] text-[#8A7C63] mt-1">
                  {orders.length} all-time orders
                </p>
              </div>
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-5 py-4">
                <p className="text-xs text-[#8A7C63] mb-1">Platform Revenue</p>
                <p className="text-2xl font-semibold text-[#E88D72]">
                  {formatCurrency(platformRevenue, { forceDecimals: true })}
                </p>
                <p className="text-[11px] text-[#8A7C63] mt-1">Excl. cancelled orders</p>
              </div>
            </div>

            {/* System Health Indicator */}
            <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#FBF6EC]">System Health</h2>
                <p className="text-xs text-[#8A7C63] mt-0.5">
                  {health.checkedAt
                    ? `Last checked ${formatDateTime(health.checkedAt)}`
                    : 'Checking connectivity...'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`text-xs px-3 py-1 rounded-full font-medium ${
                    health.db.ok
                      ? 'bg-green-900/60 text-green-300 border border-green-700/60'
                      : 'bg-red-900/60 text-red-300 border border-red-700/60'
                  }`}
                >
                  Database: {health.db.ok ? `Healthy (${health.db.ms ?? 0}ms)` : 'Degraded'}
                </span>
                <span
                  className={`text-xs px-3 py-1 rounded-full font-medium ${
                    health.storage.ok
                      ? 'bg-green-900/60 text-green-300 border border-green-700/60'
                      : 'bg-red-900/60 text-red-300 border border-red-700/60'
                  }`}
                >
                  Storage: {health.storage.ok ? `Healthy (${health.storage.ms ?? 0}ms)` : 'Degraded'}
                </span>
                <button
                  type="button"
                  disabled={checkingHealth}
                  onClick={runHealthCheck}
                  className="text-xs bg-[#3A332C] hover:bg-[#4A423A] disabled:opacity-50 text-[#FBF6EC] px-3 py-1.5 rounded-lg"
                >
                  {checkingHealth ? 'Checking...' : 'Re-check'}
                </button>
              </div>
            </div>

            {/* 30-Day Orders Trend (Lightweight CSS/SVG) */}
            <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-semibold text-[#FBF6EC]">30-Day Orders Trend</h2>
                  <p className="text-xs text-[#8A7C63]">
                    {hoveredDay
                      ? `${hoveredDay.fullDate}: ${hoveredDay.orders} order(s) · ${formatCurrency(hoveredDay.revenue, { forceDecimals: true })}`
                      : 'Hover or tap any bar to inspect daily platform volume'}
                  </p>
                </div>
                <span className="text-xs text-[#8A7C63]">Daily order count</span>
              </div>

              {(() => {
                const maxOrders = Math.max(...thirtyDayOrders.map((d) => d.orders), 1)
                return (
                  <div className="space-y-2">
                    <div className="h-44 flex items-end gap-1 sm:gap-1.5 border-b border-l border-[#3A332C] px-2 pt-4 pb-1 bg-[#1C1917]/60 rounded-tr-xl">
                      {thirtyDayOrders.map((d) => {
                        const heightPct =
                          d.orders > 0
                            ? Math.max(8, Math.round((d.orders / maxOrders) * 100))
                            : 2
                        const isHovered = hoveredDay?.fullDate === d.fullDate
                        return (
                          <button
                            key={d.fullDate}
                            type="button"
                            onMouseEnter={() => setHoveredDay(d)}
                            onMouseLeave={() => setHoveredDay(null)}
                            onFocus={() => setHoveredDay(d)}
                            onClick={() => setHoveredDay(d)}
                            title={`${d.fullDate}: ${d.orders} orders (${formatCurrency(d.revenue, { forceDecimals: true })})`}
                            className="flex-1 h-full flex items-end justify-center cursor-pointer focus:outline-none"
                          >
                            <span
                              className={`w-full rounded-t transition-all ${
                                d.orders > 0
                                  ? isHovered
                                    ? 'bg-[#E88D72]'
                                    : 'bg-[#A6472F]'
                                  : 'bg-[#3A332C]'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </button>
                        )
                      })}
                    </div>
                    <div className="flex justify-between text-[10px] text-[#8A7C63] px-1">
                      <span>{thirtyDayOrders[0]?.date}</span>
                      <span>{thirtyDayOrders[14]?.date}</span>
                      <span>{thirtyDayOrders[29]?.date}</span>
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Top 10 Merchants by Revenue */}
            <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-5">
              <h2 className="font-semibold text-[#FBF6EC] mb-4">
                Top 10 Merchants by Revenue
              </h2>
              {topMerchants.length === 0 ? (
                <p className="text-sm text-[#8A7C63]">No shops registered yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {topMerchants.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 bg-[#1C1917] border border-[#3A332C] rounded-xl px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#FBF6EC] truncate">
                          {idx + 1}. {item.name}{' '}
                          <span className="text-xs text-[#8A7C63]">(/shop/{item.slug})</span>
                        </p>
                        <p className="text-xs text-[#8A7C63]">
                          {item.ownerEmail} · {item.orderCount} active order(s)
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[#E88D72] shrink-0">
                        {formatCurrency(item.revenue, { forceDecimals: true })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* TAB 2: MERCHANT MANAGEMENT (A2) */}
        {activeTab === 'merchants' && (
          <div className="space-y-4">
            <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-4 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={merchantSearch}
                onChange={(e) => {
                  setMerchantSearch(e.target.value)
                  setMerchantPage(1)
                }}
                placeholder="Search by email, shop name, or slug..."
                className="flex-1 min-w-[200px] bg-[#1C1917] border border-[#3A332C] focus:border-[#A6472F] rounded-lg px-3.5 py-2 text-sm text-[#FBF6EC] outline-none placeholder:text-[#8A7C63]"
              />
              <select
                value={merchantFilter}
                onChange={(e) => {
                  setMerchantFilter(e.target.value)
                  setMerchantPage(1)
                }}
                className="bg-[#1C1917] border border-[#3A332C] rounded-lg px-3 py-2 text-sm text-[#FBF6EC] outline-none"
              >
                <option value="all">All merchants</option>
                <option value="published">Published shops</option>
                <option value="unpublished">Unpublished</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            {merchantError && (
              <p className="text-sm text-[#F5A9A9] bg-[#A6472F]/20 border border-[#A6472F]/40 px-4 py-2.5 rounded-xl">
                {merchantError}
              </p>
            )}

            {pagedMerchants.length === 0 ? (
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-8 py-12 text-center">
                <p className="text-[#8A7C63]">No merchants match your filters.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pagedMerchants.map((merchant) => {
                  const isSuspending = suspendingId === merchant.id
                  const busy = actionBusyId === merchant.id

                  return (
                    <div
                      key={merchant.id}
                      className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-[#FBF6EC]">
                              {merchant.shop ? merchant.shop.name : 'No shop created yet'}
                            </p>
                            {merchant.is_suspended ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-red-900/70 text-red-200 border border-red-700/60">
                                Suspended
                              </span>
                            ) : merchant.shop?.is_published ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-green-900/70 text-green-300">
                                Published
                              </span>
                            ) : (
                              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-[#3A332C] text-[#B8AA90]">
                                Unpublished
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#8A7C63] mt-0.5">
                            {merchant.email}
                            {merchant.shop ? ` · /shop/${merchant.shop.slug}` : ''}
                          </p>
                          <p className="text-xs text-[#8A7C63] mt-1">
                            Orders: {merchant.orderCount} · Revenue: Tk{' '}
                            {merchant.revenue.toFixed(2)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {merchant.shop?.is_published && (
                            <a
                              href={`/shop/${merchant.shop.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs bg-[#3A332C] hover:bg-[#4A423A] text-[#FBF6EC] font-medium px-3 py-1.5 rounded-lg"
                            >
                              View Storefront ↗
                            </a>
                          )}

                          {merchant.is_suspended ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleSuspension(merchant.id, false)}
                              className="text-xs bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-medium px-3 py-1.5 rounded-lg"
                            >
                              {busy ? 'Updating...' : 'Reinstate'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setSuspendingId(isSuspending ? null : merchant.id)
                                setSuspendReason('')
                                setMerchantError(null)
                              }}
                              className="text-xs bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-medium px-3 py-1.5 rounded-lg"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      </div>

                      {merchant.is_suspended && merchant.suspension_reason && (
                        <p className="text-xs text-red-200 bg-red-950/60 border border-red-800/60 rounded-lg px-3 py-2">
                          Suspension reason: {merchant.suspension_reason}
                        </p>
                      )}

                      {isSuspending && (
                        <div className="pt-3 border-t border-[#3A332C] space-y-2">
                          <label className="block text-xs font-medium text-[#B8AA90]">
                            Suspension reason (required — shown to merchant & recorded in audit log)
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={suspendReason}
                              onChange={(e) => setSuspendReason(e.target.value)}
                              placeholder="e.g. Policy violation or fraudulent activity"
                              className="flex-1 bg-[#1C1917] border border-[#3A332C] focus:border-[#A6472F] rounded-lg px-3 py-2 text-sm text-[#FBF6EC] outline-none"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleToggleSuspension(merchant.id, true, suspendReason)
                                }
                                className="text-xs bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-medium px-4 py-2 rounded-lg"
                              >
                                {busy ? 'Suspending...' : 'Confirm Suspend'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSuspendingId(null)}
                                className="text-xs bg-[#3A332C] text-[#B8AA90] px-3 py-2 rounded-lg"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {/* Pagination */}
            {totalMerchantPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs text-[#8A7C63]">
                <span>
                  Page {safePage} of {totalMerchantPages} ({filteredMerchants.length} merchants)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setMerchantPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg bg-[#241F1C] border border-[#3A332C] disabled:opacity-40 text-[#FBF6EC]"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalMerchantPages}
                    onClick={() =>
                      setMerchantPage((p) => Math.min(totalMerchantPages, p + 1))
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#241F1C] border border-[#3A332C] disabled:opacity-40 text-[#FBF6EC]"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BROADCAST ANNOUNCEMENTS (A4) */}
        {activeTab === 'announcements' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateAnnouncement}
              className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-5 space-y-4"
            >
              <h2 className="font-semibold text-[#FBF6EC]">
                Broadcast Platform Announcement
              </h2>
              <div>
                <label className="block text-xs font-medium text-[#B8AA90] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  required
                  placeholder="e.g. Scheduled Maintenance on Friday"
                  className="w-full bg-[#1C1917] border border-[#3A332C] focus:border-[#A6472F] rounded-lg px-3.5 py-2 text-sm text-[#FBF6EC] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8AA90] mb-1">
                  Message
                </label>
                <textarea
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  required
                  rows={3}
                  placeholder="Message shown inside all merchant dashboards..."
                  className="w-full bg-[#1C1917] border border-[#3A332C] focus:border-[#A6472F] rounded-lg px-3.5 py-2 text-sm text-[#FBF6EC] outline-none resize-none"
                />
              </div>
              {annError && (
                <p className="text-xs text-[#F5A9A9] bg-[#A6472F]/20 px-3 py-2 rounded-lg">
                  {annError}
                </p>
              )}
              <button
                type="submit"
                disabled={savingAnn}
                className="bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] text-sm font-medium px-5 py-2.5 rounded-lg"
              >
                {savingAnn ? 'Publishing...' : 'Publish Announcement'}
              </button>
            </form>

            <div className="space-y-3">
              {announcements.length === 0 ? (
                <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-8 py-10 text-center">
                  <p className="text-sm text-[#8A7C63]">No announcements created yet.</p>
                </div>
              ) : (
                announcements.map((ann) => (
                  <div
                    key={ann.id}
                    className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="space-y-1 flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-[#FBF6EC]">{ann.title}</h3>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                            ann.is_active
                              ? 'bg-green-900/70 text-green-300'
                              : 'bg-[#3A332C] text-[#8A7C63]'
                          }`}
                        >
                          {ann.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-sm text-[#B8AA90]">{ann.message}</p>
                      <p className="text-[11px] text-[#8A7C63]">
                        {formatDateTime(ann.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleAnnouncement(ann)}
                        className="text-xs bg-[#3A332C] hover:bg-[#4A423A] text-[#FBF6EC] px-3 py-1.5 rounded-lg"
                      >
                        {ann.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(ann)}
                        className="text-xs bg-red-900/50 hover:bg-red-900 text-red-200 px-3 py-1.5 rounded-lg"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: AUDIT LOG VIEWER (A3) */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] p-4 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search target, admin, or reason..."
                className="flex-1 min-w-[200px] bg-[#1C1917] border border-[#3A332C] focus:border-[#A6472F] rounded-lg px-3.5 py-2 text-sm text-[#FBF6EC] outline-none placeholder:text-[#8A7C63]"
              />
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="bg-[#1C1917] border border-[#3A332C] rounded-lg px-3 py-2 text-sm text-[#FBF6EC] outline-none"
              >
                <option value="all">All actions</option>
                {uniqueActionTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {filteredAuditLogs.length === 0 ? (
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] px-8 py-12 text-center">
                <p className="text-sm text-[#8A7C63]">No audit log entries found.</p>
              </div>
            ) : (
              <div className="bg-[#241F1C] rounded-2xl border border-[#3A332C] overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#1C1917] text-[#8A7C63] text-xs uppercase border-b border-[#3A332C]">
                    <tr>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Admin</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Details</th>
                      <th className="px-4 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3A332C]">
                    {filteredAuditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#1C1917]/40">
                        <td className="px-4 py-3">
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#3A332C] text-[#FBF6EC]">
                            {log.action_type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#B8AA90]">
                          {profileEmailMap[log.admin_id] || log.admin_id || 'System'}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-[#8A7C63]">
                          {log.target_entity}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#B8AA90]">
                          {log.details?.reason
                            ? `${log.details.merchant_email || ''} — ${log.details.reason}`
                            : JSON.stringify(log.details || {})}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#8A7C63] whitespace-nowrap">
                          {formatDateTime(log.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
