'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { PAYMENT_METHOD_LABELS } from '@/utils/payments'
import { isLowStock } from '@/utils/products'
import { downloadCsv, toCsvString } from '@/utils/csv'
import { formatCurrency } from '@/utils/format'

const ALL_PAYMENT_METHODS = ['cod', 'bkash', 'nagad', 'rocket', 'sslcommerz']
const ALL_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']

const STATUS_BADGE = {
  pending: 'bg-[#E3D2B4] text-[#5B5347]',
  confirmed: 'bg-blue-100 text-blue-700',
  shipped: 'bg-yellow-100 text-yellow-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
}

function toIsoDate(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const get = (type) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export default function Analytics() {
  const [loading, setLoading] = useState(true)
  const [noShop, setNoShop] = useState(false)
  const [orders, setOrders] = useState([])
  const [orderItems, setOrderItems] = useState([])
  const [products, setProducts] = useState([])

  const [rangePreset, setRangePreset] = useState('30d')
  const [hoveredDay, setHoveredDay] = useState(null)
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 29)
    return toIsoDate(d)
  })
  const [endDate, setEndDate] = useState(() => toIsoDate(new Date()))
  const router = useRouter()

  useEffect(() => {
    const loadAnalytics = async () => {
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data: shop } = await supabase
        .from('shops')
        .select('id')
        .eq('owner_id', user.id)
        .single()

      if (!shop) {
        setNoShop(true)
        setLoading(false)
        return
      }

      const [{ data: ordersData }, { data: productsData }] = await Promise.all([
        supabase
          .from('orders')
          .select('*')
          .eq('shop_id', shop.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('products')
          .select('id, name, stock_quantity, low_stock_threshold, status')
          .eq('shop_id', shop.id)
          .neq('status', 'archived')
          .order('stock_quantity', { ascending: true }),
      ])

      const loadedOrders = ordersData || []
      setOrders(loadedOrders)
      setProducts(productsData || [])

      const orderIds = loadedOrders.map((o) => o.id)
      if (orderIds.length > 0) {
        const { data: itemsData } = await supabase
          .from('order_items')
          .select('order_id, product_id, product_name, price, quantity')
          .in('order_id', orderIds)
        setOrderItems(itemsData || [])
      }

      setLoading(false)
    }

    loadAnalytics()
  }, [router])

  const handlePresetChange = (preset) => {
    setRangePreset(preset)
    const today = new Date()
    const end = toIsoDate(today)
    if (preset === '7d') {
      const start = new Date(today)
      start.setDate(start.getDate() - 6)
      setStartDate(toIsoDate(start))
      setEndDate(end)
    } else if (preset === '30d') {
      const start = new Date(today)
      start.setDate(start.getDate() - 29)
      setStartDate(toIsoDate(start))
      setEndDate(end)
    }
  }

  const {
    todayRevenue,
    weekRevenue,
    monthRevenue,
    thirtyDayData,
    filteredOrders,
    filteredRevenue,
    paymentBreakdown,
    statusBreakdown,
    topProducts,
    lowStockProducts,
  } = useMemo(() => {
    const now = new Date()
    const todayKey = toIsoDate(now)
    const weekStartKey = toIsoDate(new Date(now.getTime() - 6 * 86400000))
    const monthKey = todayKey.slice(0, 7)

    let todayRev = 0
    let weekRev = 0
    let monthRev = 0

    // 30-day revenue trend map (always last 30 days, excluding cancelled)
    const dayMap = {}
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000)
      const key = toIsoDate(d)
      dayMap[key] = { date: key.slice(5), fullDate: key, revenue: 0, orders: 0 }
    }

    orders.forEach((order) => {
      if (order.status === 'cancelled' || order.payment_status !== 'paid') return
      const amount = parseFloat(order.total_amount || 0)
      const created = new Date(order.created_at)

      const dayKey = toIsoDate(created)
      if (dayKey === todayKey) todayRev += amount
      if (dayKey >= weekStartKey && dayKey <= todayKey) weekRev += amount
      if (dayKey.startsWith(monthKey)) monthRev += amount
      if (dayMap[dayKey]) {
        dayMap[dayKey].revenue += amount
        dayMap[dayKey].orders += 1
      }
    })

    // Filtered orders for breakdowns, top products, and CSV exports
    const filtered = orders.filter((order) => {
      if (rangePreset === 'all') return true
      const createdDate = toIsoDate(new Date(order.created_at))
      if (startDate && createdDate < startDate) return false
      if (endDate && createdDate > endDate) return false
      return true
    })

    const activeFilteredOrders = filtered.filter(
      (o) => o.status !== 'cancelled' && o.payment_status === 'paid'
    )
    const fRevenue = activeFilteredOrders.reduce(
      (sum, o) => sum + parseFloat(o.total_amount || 0),
      0
    )

    const payMap = {}
    ALL_PAYMENT_METHODS.forEach((m) => {
      payMap[m] = { method: m, revenue: 0, count: 0 }
    })
    activeFilteredOrders.forEach((o) => {
      const m = o.payment_method || 'cod'
      if (!payMap[m]) payMap[m] = { method: m, revenue: 0, count: 0 }
      payMap[m].revenue += parseFloat(o.total_amount || 0)
      payMap[m].count += 1
    })

    const statMap = {}
    ALL_STATUSES.forEach((s) => {
      statMap[s] = 0
    })
    filtered.forEach((o) => {
      const s = o.status || 'pending'
      statMap[s] = (statMap[s] || 0) + 1
    })

    const activeOrderIdSet = new Set(activeFilteredOrders.map((o) => o.id))
    const productStats = {}
    orderItems.forEach((item) => {
      if (!activeOrderIdSet.has(item.order_id)) return
      const key = item.product_name || 'Unknown'
      if (!productStats[key]) {
        productStats[key] = { name: key, units: 0, revenue: 0 }
      }
      productStats[key].units += Number(item.quantity || 0)
      productStats[key].revenue +=
        parseFloat(item.price || 0) * Number(item.quantity || 0)
    })

    const sortedTopProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
      .slice(0, 6)

    const lowStockList = products.filter((p) => isLowStock(p))

    return {
      todayRevenue: todayRev,
      weekRevenue: weekRev,
      monthRevenue: monthRev,
      thirtyDayData: Object.values(dayMap),
      filteredOrders: filtered,
      filteredRevenue: fRevenue,
      paymentBreakdown: Object.values(payMap),
      statusBreakdown: ALL_STATUSES.map((s) => ({ status: s, count: statMap[s] || 0 })),
      topProducts: sortedTopProducts,
      lowStockProducts: lowStockList,
    }
  }, [orders, orderItems, products, rangePreset, startDate, endDate])

  const handleExportOrdersCsv = () => {
    const headers = [
      'order_id',
      'created_at',
      'customer_name',
      'customer_phone',
      'district',
      'delivery_address',
      'status',
      'payment_method',
      'payment_status',
      'transaction_id',
      'total_amount',
    ]
    const rows = filteredOrders.map((o) => ({
      order_id: o.id,
      created_at: o.created_at,
      customer_name: o.customer_name,
      customer_phone: o.customer_phone,
      district: o.district || '',
      delivery_address: o.delivery_address,
      status: o.status,
      payment_method: o.payment_method || 'cod',
      payment_status: o.payment_status || 'pending',
      transaction_id: o.transaction_id || '',
      total_amount: Number(o.total_amount || 0).toFixed(2),
    }))
    const csv = toCsvString(headers, rows)
    const label = rangePreset === 'all' ? 'all-time' : `${startDate}_to_${endDate}`
    downloadCsv(`bazarhq-orders-${label}.csv`, csv)
  }

  const handleExportRevenueSummaryCsv = () => {
    const dailyTotals = {}
    filteredOrders.forEach((o) => {
      const dateKey = toIsoDate(new Date(o.created_at))
      if (!dailyTotals[dateKey]) {
        dailyTotals[dateKey] = {
          date: dateKey,
          total_orders: 0,
          cancelled_orders: 0,
          active_orders: 0,
          gross_revenue_tk: 0,
        }
      }
      dailyTotals[dateKey].total_orders += 1
      if (o.status === 'cancelled') {
        dailyTotals[dateKey].cancelled_orders += 1
      } else {
        dailyTotals[dateKey].active_orders += 1
        dailyTotals[dateKey].gross_revenue_tk += parseFloat(o.total_amount || 0)
      }
    })

    const headers = [
      'date',
      'total_orders',
      'active_orders',
      'cancelled_orders',
      'gross_revenue_tk',
    ]
    const rows = Object.values(dailyTotals)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        ...r,
        gross_revenue_tk: r.gross_revenue_tk.toFixed(2),
      }))
    const csv = toCsvString(headers, rows)
    const label = rangePreset === 'all' ? 'all-time' : `${startDate}_to_${endDate}`
    downloadCsv(`bazarhq-revenue-summary-${label}.csv`, csv)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  if (noShop) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4">
        <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] px-8 py-8 text-center">
          <p className="text-[#6B6055]">No shop found. Please create one first.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
              Analytics &amp; Reports
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1">
              Store Performance
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              disabled={filteredOrders.length === 0}
              className="bg-[#FFFDF8] border border-[#DDCBAE] hover:border-[#A6472F]/60 disabled:opacity-50 text-[#241F1C] text-xs font-medium px-3.5 py-2 rounded-xl transition-colors shadow-2xs cursor-pointer"
            >
              Export Orders CSV
            </button>
            <button
              type="button"
              onClick={handleExportRevenueSummaryCsv}
              disabled={filteredOrders.length === 0}
              className="bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              Export Revenue Summary CSV
            </button>
          </div>
        </div>

        {/* Period Revenue Cards (excluding cancelled orders) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm px-5 py-5">
            <p className="text-xs font-medium text-[#8A7C63] mb-1">Today&apos;s Revenue</p>
            <p className="text-2xl font-semibold text-[#241F1C]">
              {formatCurrency(todayRevenue, { forceDecimals: true })}
            </p>
          </div>
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm px-5 py-5">
            <p className="text-xs font-medium text-[#8A7C63] mb-1">This Week (7d)</p>
            <p className="text-2xl font-semibold text-[#241F1C]">
              {formatCurrency(weekRevenue, { forceDecimals: true })}
            </p>
          </div>
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm px-5 py-5">
            <p className="text-xs font-medium text-[#8A7C63] mb-1">This Month</p>
            <p className="text-2xl font-semibold text-[#A6472F]">
              {formatCurrency(monthRevenue, { forceDecimals: true })}
            </p>
          </div>
        </div>

        {/* 30-Day Revenue Trend Chart (Lightweight CSS/SVG) */}
        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-semibold text-[#241F1C]">
                30-Day Revenue Trend (Excl. Cancelled)
              </h2>
              <p className="text-xs text-[#8A7C63]">
                {hoveredDay
                  ? `${hoveredDay.fullDate}: ${formatCurrency(hoveredDay.revenue, { forceDecimals: true })} (${hoveredDay.orders} order${hoveredDay.orders === 1 ? '' : 's'})`
                  : 'Hover or tap any day to inspect daily revenue'}
              </p>
            </div>
            <span className="text-xs text-[#8A7C63]">Daily gross revenue (৳)</span>
          </div>

          {(() => {
            const maxRev = Math.max(...thirtyDayData.map((d) => d.revenue), 1)
            return (
              <div className="space-y-2">
                <div className="h-44 flex items-end gap-1 sm:gap-1.5 border-b border-l border-[#E3D2B4] px-2 pt-4 pb-1 bg-white/40 rounded-tr-xl">
                  {thirtyDayData.map((d) => {
                    const heightPct = d.revenue > 0 ? Math.max(6, Math.round((d.revenue / maxRev) * 100)) : 2
                    const isHovered = hoveredDay?.fullDate === d.fullDate
                    return (
                      <button
                        key={d.fullDate}
                        type="button"
                        onMouseEnter={() => setHoveredDay(d)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onFocus={() => setHoveredDay(d)}
                        onClick={() => setHoveredDay(d)}
                        title={`${d.fullDate}: ${formatCurrency(d.revenue, { forceDecimals: true })} (${d.orders} orders)`}
                        className="flex-1 h-full flex items-end justify-center group cursor-pointer focus:outline-none"
                      >
                        <span
                          className={`w-full rounded-t transition-all ${
                            d.revenue > 0
                              ? isHovered
                                ? 'bg-[#7C331F]'
                                : 'bg-[#A6472F]'
                              : 'bg-[#E3D2B4]/60'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </button>
                    )
                  })}
                </div>
                <div className="flex justify-between text-[10px] text-[#8A7C63] px-1">
                  <span>{thirtyDayData[0]?.date}</span>
                  <span>{thirtyDayData[14]?.date}</span>
                  <span>{thirtyDayData[29]?.date}</span>
                </div>
              </div>
            )
          })()}
        </div>

        {/* Date Range Filter Bar for Breakdowns & Exports */}
        <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#5B5347] mr-1">Filter range:</span>
            {[
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All Time' },
              { id: 'custom', label: 'Custom' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetChange(p.id)}
                className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                  rangePreset === p.id
                    ? 'bg-[#A6472F] text-[#FBF6EC]'
                    : 'bg-[#F7EFE0] text-[#5B5347] border border-[#E3D2B4] hover:border-[#A6472F]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {rangePreset !== 'all' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setRangePreset('custom')
                  setStartDate(e.target.value)
                }}
                className="bg-white/70 border border-[#DDCBAE] rounded-lg px-2.5 py-1.5 text-[#241F1C]"
              />
              <span className="text-[#8A7C63]">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setRangePreset('custom')
                  setEndDate(e.target.value)
                }}
                className="bg-white/70 border border-[#DDCBAE] rounded-lg px-2.5 py-1.5 text-[#241F1C]"
              />
            </div>
          )}
        </div>

        {/* Breakdowns: Payment Method & Order Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[#241F1C]">Revenue by Payment Method</h2>
              <span className="text-xs font-semibold text-[#A6472F]">
                {formatCurrency(filteredRevenue, { forceDecimals: true })}
              </span>
            </div>

            <div className="space-y-3">
              {paymentBreakdown.map((item) => {
                const pct =
                  filteredRevenue > 0
                    ? Math.round((item.revenue / filteredRevenue) * 100)
                    : 0
                return (
                  <div key={item.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#241F1C]">
                        {PAYMENT_METHOD_LABELS[item.method] || item.method} ({item.count})
                      </span>
                      <span className="text-[#5B5347]">
                        {formatCurrency(item.revenue, { forceDecimals: true })} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E3D2B4]/60 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#A6472F]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[#241F1C]">Orders by Status</h2>
              <span className="text-xs text-[#8A7C63]">
                {filteredOrders.length} total
              </span>
            </div>

            <div className="space-y-2.5">
              {statusBreakdown.map((item) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between bg-[#FBF6EC]/70 border border-[#E4D3B6] rounded-xl px-3.5 py-2.5"
                >
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-medium capitalize ${
                      STATUS_BADGE[item.status] || STATUS_BADGE.pending
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="text-sm font-semibold text-[#241F1C]">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Products & Low Stock Alerts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5">
            <h2 className="font-semibold text-[#241F1C] mb-4">Top-Selling Products</h2>
            {topProducts.length === 0 ? (
              <p className="text-sm text-[#8A7C63]">No sales data in this range.</p>
            ) : (
              <div className="space-y-2.5">
                {topProducts.map((p, idx) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between bg-[#FBF6EC]/70 border border-[#E4D3B6] rounded-xl px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#241F1C] truncate">
                        {idx + 1}. {p.name}
                      </p>
                      <p className="text-xs text-[#8A7C63]">{p.units} unit(s) sold</p>
                    </div>
                    <span className="text-sm font-semibold text-[#A6472F] shrink-0 ml-3">
                      {formatCurrency(p.revenue, { forceDecimals: true })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5">
            <h2 className="font-semibold text-[#241F1C] mb-4">Low Stock Alerts</h2>
            {lowStockProducts.length === 0 ? (
              <p className="text-sm text-[#8A7C63]">All products are well stocked.</p>
            ) : (
              <div className="space-y-2">
                {lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#241F1C] truncate">
                        {p.name}
                      </p>
                      <p className="text-xs text-red-700">
                        {p.stock_quantity === 0
                          ? 'Out of stock'
                          : `${p.stock_quantity} left (alert ≤ ${p.low_stock_threshold ?? 5})`}
                      </p>
                    </div>
                    <Link
                      href={`/dashboard/products/${p.id}/edit`}
                      className="text-xs font-medium text-[#A6472F] hover:underline shrink-0"
                    >
                      Restock
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
