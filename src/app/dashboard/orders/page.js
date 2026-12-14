'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_META } from '@/utils/payments'
import { formatCurrency } from '@/utils/format'
import { Search, X } from 'lucide-react'

const STATUS_COLORS = {
  pending: 'bg-[#E3D2B4] text-[#5B5347]',
  confirmed: 'bg-blue-100 text-blue-700',
  shipped: 'bg-yellow-100 text-yellow-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
}

const NEXT_STATUSES = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

function formatDate(iso) {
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

export default function OrdersList() {
  const [shop, setShop] = useState(null)
  const [orders, setOrders] = useState([])
  const [orderItems, setOrderItems] = useState({})
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [cancellingOrderId, setCancellingOrderId] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [updatingId, setUpdatingId] = useState(null)
  const [invoiceOrder, setInvoiceOrder] = useState(null)
  const [loadingInvoice, setLoadingInvoice] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const router = useRouter()

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return orders.filter((o) => {
      const matchesStatus = statusFilter === 'all' || o.status === statusFilter
      const matchesQuery =
        !q ||
        o.customer_name?.toLowerCase().includes(q) ||
        o.customer_phone?.toLowerCase().includes(q) ||
        o.id?.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [orders, searchQuery, statusFilter])

  useEffect(() => {
    const loadOrders = async () => {
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      const { data: shopData } = await supabase
        .from('shops')
        .select('id, name, slug, contact_phone')
        .eq('owner_id', user.id)
        .single()

      if (!shopData) {
        setLoading(false)
        return
      }

      setShop(shopData)

      const { data } = await supabase
        .from('orders')
        .select('*')
        .eq('shop_id', shopData.id)
        .order('created_at', { ascending: false })

      setOrders(data || [])
      setLoading(false)
    }

    loadOrders()
  }, [router])

  const fetchItemsForOrder = async (orderId) => {
    if (orderItems[orderId]) return orderItems[orderId]
    const supabase = createClient()
    const { data } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId)

    const items = data || []
    setOrderItems((prev) => ({ ...prev, [orderId]: items }))
    return items
  }

  const toggleExpand = async (orderId) => {
    if (expandedId === orderId) {
      setExpandedId(null)
      return
    }
    setExpandedId(orderId)
    await fetchItemsForOrder(orderId)
  }

  const openInvoice = async (order) => {
    setLoadingInvoice(true)
    const items = await fetchItemsForOrder(order.id)
    setLoadingInvoice(false)
    setInvoiceOrder({ order, items })
  }

  const updateStatus = async (order, newStatus, reason = null) => {
    if (newStatus === 'cancelled' && reason === null) {
      setCancellingOrderId(order.id)
      setCancelReason(order.cancellation_reason || '')
      return
    }

    setUpdatingId(order.id)
    const supabase = createClient()
    const existingTimeline = Array.isArray(order.status_timeline)
      ? order.status_timeline
      : []
    const nextTimeline = [
      ...existingTimeline,
      { status: newStatus, timestamp: new Date().toISOString() },
    ]

    const payload = {
      status: newStatus,
      status_timeline: nextTimeline,
      ...(newStatus === 'cancelled' ? { cancellation_reason: reason || null } : {}),
    }

    const { error } = await supabase
      .from('orders')
      .update(payload)
      .eq('id', order.id)

    setUpdatingId(null)
    setCancellingOrderId(null)

    if (!error) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, ...payload } : o))
      )
    }
  }

  const updatePaymentStatus = async (orderId, nextPaymentStatus) => {
    setUpdatingId(orderId)
    const supabase = createClient()

    const { error } = await supabase
      .from('orders')
      .update({ payment_status: nextPaymentStatus })
      .eq('id', orderId)

    setUpdatingId(null)

    if (!error) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, payment_status: nextPaymentStatus } : o
        )
      )
    }
  }

  return (
    <div className="print:bg-white px-4 sm:px-6 py-8 sm:py-10 print:p-0">
      <div className={`max-w-5xl mx-auto ${invoiceOrder ? 'print:hidden' : ''}`}>
        <div className="mb-7">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
            Order Management
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1">
            Incoming orders
          </h1>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4]" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-[#FFFDF8] rounded-3xl border border-[#E3D2B4] px-8 py-14 text-center shadow-xs">
            <p className="text-[#6B6055] font-medium">No orders yet.</p>
            <p className="text-xs text-[#8A7C63] mt-1">
              Incoming customer orders will appear here automatically.
            </p>
          </div>
        ) : (
          <>
            {/* Interactive Orders Search & Status Filter Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {[
                  { id: 'all', label: `All (${orders.length})` },
                  { id: 'pending', label: 'Pending' },
                  { id: 'confirmed', label: 'Confirmed' },
                  { id: 'shipped', label: 'Shipped' },
                  { id: 'delivered', label: 'Delivered' },
                  { id: 'cancelled', label: 'Cancelled' },
                ].map((tab) => {
                  const active = statusFilter === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#241F1C] text-[#FFFDF9] shadow-warm-sm'
                          : 'bg-[#FFFDF9] border border-[#E4D3B6] text-[#5B5347] hover:border-[#A6472F]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, phone or ID..."
                  className="w-full bg-[#FFFDF9] border border-[#DFCCA8] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/20 outline-none rounded-xl pl-10 pr-9 py-2 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear order search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#241F1C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] px-8 py-12 text-center shadow-warm-sm">
                <p className="text-sm text-[#6B6055]">No orders match your filter.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const paymentMethod = order.payment_method || 'cod'
                  const paymentStatus = order.payment_status || 'pending'
                  const payMeta =
                    PAYMENT_STATUS_META[paymentStatus] || PAYMENT_STATUS_META.pending
                  const isMfs = ['bkash', 'nagad', 'rocket'].includes(paymentMethod)

                  return (
                    <div
                      key={order.id}
                      className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm hover:shadow-warm-md transition-shadow p-5 sm:p-6"
                    >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#241F1C]">{order.customer_name}</p>
                      <p className="text-sm text-[#6B6055]">{order.customer_phone}</p>
                      <p className="text-[11px] font-mono text-[#8A7C63] mt-0.5">
                        #{order.id}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-[#A6472F]">
                        {formatCurrency(order.total_amount, { forceDecimals: true })}
                      </p>
                      <span
                        className={`inline-block text-xs px-2.5 py-0.5 rounded-full font-medium capitalize ${
                          STATUS_COLORS[order.status] || STATUS_COLORS.pending
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-[#6B6055] mt-2">
                    {order.district ? `${order.district} — ` : ''}
                    {order.delivery_address}
                  </p>
                  {order.delivery_note && (
                    <p className="text-xs text-[#8A7C63] mt-1">
                      Note: {order.delivery_note}
                    </p>
                  )}

                  <div className="mt-3 pt-3 border-t border-[#E3D2B4]/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-medium px-2.5 py-1 rounded-lg border ${
                          paymentMethod === 'sslcommerz'
                            ? 'bg-blue-50 text-blue-700 border-blue-200 font-semibold'
                            : 'text-[#241F1C] bg-[#F7EFE0] border-[#E3D2B4]'
                        }`}
                      >
                        {PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod}
                      </span>
                      <span className={`px-2.5 py-1 rounded-full font-medium ${payMeta.badge}`}>
                        {payMeta.label}
                      </span>
                      {order.transaction_id && (
                        <span className="font-mono text-[#5B5347] bg-white/70 border border-[#E3D2B4] px-2 py-0.5 rounded">
                          TrxID: {order.transaction_id}
                        </span>
                      )}
                      {order.payment_gateway_meta?.card_type && (
                        <span className="text-[#6B6055]">
                          ({order.payment_gateway_meta.card_type})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {paymentMethod === 'cod' && paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => updatePaymentStatus(order.id, 'paid')}
                          className="text-xs bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-medium px-3 py-1.5 rounded-lg transition-colors"
                        >
                          Mark Payment Collected
                        </button>
                      )}

                      {isMfs && paymentStatus === 'pending_verification' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => updatePaymentStatus(order.id, 'paid')}
                            className="text-xs bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-medium px-3 py-1.5 rounded-lg transition-colors"
                          >
                            Verify Payment
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => updatePaymentStatus(order.id, 'failed')}
                            className="text-xs bg-[#E3D2B4] hover:bg-[#DDCBAE] disabled:opacity-50 text-[#5B5347] font-medium px-2.5 py-1.5 rounded-lg transition-colors"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {order.status === 'cancelled' && order.cancellation_reason && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mt-3">
                      Cancellation reason: {order.cancellation_reason}
                    </p>
                  )}

                  {cancellingOrderId === order.id && (
                    <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 space-y-2">
                      <label className="block text-xs font-medium text-red-800">
                        Reason for cancellation (optional)
                      </label>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="e.g. Out of stock or customer requested cancellation"
                        className="w-full bg-white border border-red-200 rounded-lg px-3 py-1.5 text-sm text-[#241F1C] outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => updateStatus(order, 'cancelled', cancelReason)}
                          className="text-xs bg-[#A6472F] text-white font-medium px-3 py-1.5 rounded-lg"
                        >
                          Confirm cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancellingOrderId(null)}
                          className="text-xs text-[#5B5347] px-2 py-1.5"
                        >
                          Back
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 mt-4">
                    <select
                      value={order.status}
                      disabled={updatingId === order.id}
                      onChange={(e) => updateStatus(order, e.target.value)}
                      className="text-sm border border-[#DDCBAE] rounded-lg px-3 py-1.5 bg-transparent text-[#241F1C]"
                    >
                      <option value={order.status}>{order.status}</option>
                      {(NEXT_STATUSES[order.status] || []).map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => toggleExpand(order.id)}
                      className="text-sm text-[#8A7C63] hover:text-[#A6472F]"
                    >
                      {expandedId === order.id ? 'Hide items' : 'View items'}
                    </button>

                    <button
                      type="button"
                      disabled={loadingInvoice}
                      onClick={() => openInvoice(order)}
                      className="ml-auto text-xs font-medium bg-[#E3D2B4] hover:bg-[#DDCBAE] text-[#241F1C] px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Download / Print Invoice
                    </button>
                  </div>

                  {expandedId === order.id && (
                    <div className="mt-4 pt-4 border-t border-[#E3D2B4] space-y-2">
                      {(orderItems[order.id] || []).map((item) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-[#241F1C]">
                            {item.product_name}
                            {item.selected_variant ? ` (${item.selected_variant})` : ''} ×{' '}
                            {item.quantity}
                          </span>
                          <span className="text-[#6B6055] font-medium">
                            {formatCurrency(Number(item.price) * item.quantity, { forceDecimals: true })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Print-ready Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-4 sm:p-8 print:static print:bg-white print:p-0">
          <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-2xl border border-[#E3D2B4] p-6 sm:p-10 print:shadow-none print:border-0 print:rounded-none print:max-w-none print:p-6">
            {/* Modal Controls (hidden when printing) */}
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#E5E5E5] print:hidden">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8A7C63]">
                Invoice Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-[#A6472F] hover:bg-[#7C331F] text-white text-xs sm:text-sm font-medium px-4 py-2 rounded-lg"
                >
                  Print / Save as PDF
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceOrder(null)}
                  className="bg-[#E3D2B4] hover:bg-[#DDCBAE] text-[#241F1C] text-xs sm:text-sm font-medium px-4 py-2 rounded-lg"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Printable Invoice Body */}
            <div className="text-[#111111] space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-5">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">
                    {shop?.name || 'BazarHQ Merchant'}
                  </h2>
                  {shop?.slug && (
                    <p className="text-xs text-gray-500 mt-0.5">/shop/{shop.slug}</p>
                  )}
                  {shop?.contact_phone && (
                    <p className="text-xs text-gray-500">Phone: {shop.contact_phone}</p>
                  )}
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs uppercase tracking-widest text-gray-500 font-semibold">
                    Order Invoice
                  </p>
                  <p className="text-xs font-mono text-gray-800 mt-1">
                    {invoiceOrder.order.id}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Date: {formatDate(invoiceOrder.order.created_at)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500 font-semibold mb-1.5">
                    Billed & Shipped To
                  </p>
                  <p className="font-semibold">{invoiceOrder.order.customer_name}</p>
                  <p className="text-gray-600">{invoiceOrder.order.customer_phone}</p>
                  <p className="text-gray-600 mt-1">
                    {invoiceOrder.order.district ? `${invoiceOrder.order.district} — ` : ''}
                    {invoiceOrder.order.delivery_address}
                  </p>
                  {invoiceOrder.order.delivery_note && (
                    <p className="text-xs text-gray-500 mt-1">
                      Note: {invoiceOrder.order.delivery_note}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500 font-semibold mb-1.5">
                    Payment & Status
                  </p>
                  <p className="text-gray-800">
                    Method:{' '}
                    <span className="font-medium">
                      {PAYMENT_METHOD_LABELS[invoiceOrder.order.payment_method || 'cod'] ||
                        invoiceOrder.order.payment_method}
                    </span>
                  </p>
                  <p className="text-gray-800">
                    Payment Status:{' '}
                    <span className="font-medium capitalize">
                      {(invoiceOrder.order.payment_status || 'pending').replace(/_/g, ' ')}
                    </span>
                  </p>
                  {invoiceOrder.order.transaction_id && (
                    <p className="text-xs font-mono text-gray-700 mt-0.5">
                      TrxID: {invoiceOrder.order.transaction_id}
                    </p>
                  )}
                  <p className="text-gray-800 mt-0.5">
                    Order Status:{' '}
                    <span className="font-medium capitalize">
                      {invoiceOrder.order.status}
                    </span>
                  </p>
                </div>
              </div>

              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5 text-right">Unit Price</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {invoiceOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900">{item.product_name}</p>
                          {item.selected_variant && (
                            <p className="text-xs text-gray-500">{item.selected_variant}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-700">
                          {formatCurrency(item.price, { forceDecimals: true })}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-700">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-gray-900">
                          {formatCurrency(Number(item.price) * item.quantity, { forceDecimals: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(() => {
                const subtotal = invoiceOrder.items.reduce(
                  (sum, it) => sum + Number(it.price) * it.quantity,
                  0
                )
                return (
                  <div className="flex justify-end">
                    <div className="w-full sm:w-64 space-y-1.5 text-sm">
                      <div className="flex justify-between text-gray-600">
                        <span>Subtotal</span>
                        <span>{formatCurrency(subtotal, { forceDecimals: true })}</span>
                      </div>
                      <div className="flex justify-between font-bold text-base border-t border-gray-200 pt-2">
                        <span>Total</span>
                        <span>{formatCurrency(invoiceOrder.order.total_amount, { forceDecimals: true })}</span>
                      </div>
                    </div>
                  </div>
                )
              })()}

              <p className="text-center text-xs text-gray-400 pt-4 border-t border-gray-100">
                Thank you for shopping with {shop?.name || 'us'} · Powered by BazarHQ
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
