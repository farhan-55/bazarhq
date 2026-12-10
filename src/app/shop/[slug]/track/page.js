'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_META } from '@/utils/payments'
import { formatCurrency } from '@/utils/format'
import { ArrowLeft, ShoppingBag } from 'lucide-react'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const TIMELINE_STEPS = [
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
]

function formatDateTime(iso) {
  if (!iso) return null
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return iso
  }
}

function TrackOrderContent() {
  const { slug } = useParams()
  const searchParams = useSearchParams()

  const initialOrderId = searchParams.get('orderId') || ''
  const initialPhone = searchParams.get('phone') || ''
  const gatewayOutcome = searchParams.get('gateway') || ''

  const [orderId, setOrderId] = useState(initialOrderId)
  const [phone, setPhone] = useState(initialPhone)
  const [shopInfo, setShopInfo] = useState(null)
  const [accent, setAccent] = useState('#A6472F')
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(
    Boolean(initialOrderId && initialPhone)
  )
  const [retryingPayment, setRetryingPayment] = useState(false)
  const [error, setError] = useState(null)

  const performLookup = async (targetOrderId, targetPhone) => {
    const trimmedId = targetOrderId.trim()
    const trimmedPhone = targetPhone.trim()

    if (!UUID_REGEX.test(trimmedId) || trimmedPhone.length < 10) {
      setOrder(null)
      setError('Order not found. Please check your Order ID and phone number.')
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { data, error: rpcError } = await supabase.rpc('track_order', {
      p_shop_slug: slug,
      p_order_id: trimmedId,
      p_phone: trimmedPhone,
    })

    setLoading(false)

    if (rpcError || !data) {
      setOrder(null)
      setError('Order not found. Please check your Order ID and phone number.')
      return
    }

    setError(null)
    setOrder(data)
    if (data.shop?.theme_config?.palette?.accent || data.shop?.theme_color) {
      setAccent(data.shop.theme_config?.palette?.accent || data.shop.theme_color)
    }
  }

  useEffect(() => {
    let active = true
    const init = async () => {
      const supabase = createClient()
      const { data: shopData } = await supabase
        .from('shops')
        .select('name, slug, theme_color, theme_config')
        .eq('slug', slug)
        .eq('is_published', true)
        .single()

      if (active && shopData) {
        setShopInfo(shopData)
        const shopAccent =
          shopData.theme_config?.palette?.accent || shopData.theme_color
        if (shopAccent) setAccent(shopAccent)
      }

      if (active && initialOrderId && initialPhone) {
        await performLookup(initialOrderId, initialPhone)
      }
    }

    init()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    await performLookup(orderId, phone)
  }

  const handleRetryGatewayPayment = async () => {
    if (!order?.id) return
    setRetryingPayment(true)
    setError(null)
    try {
      const res = await fetch('/api/payments/sslcommerz/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id }),
      })
      const json = await res.json()
      if (!res.ok || !json?.gatewayUrl) {
        setError(json?.error || 'Could not launch SSLCommerz payment session.')
        setRetryingPayment(false)
        return
      }
      window.location.assign(json.gatewayUrl)
    } catch (err) {
      setError(err?.message || 'Failed to connect to payment gateway.')
      setRetryingPayment(false)
    }
  }

  const timelineMap = {}
  if (Array.isArray(order?.status_timeline)) {
    order.status_timeline.forEach((entry) => {
      if (entry?.status && entry?.timestamp) {
        timelineMap[entry.status] = entry.timestamp
      }
    })
  }
  if (order?.created_at && !timelineMap.pending) {
    timelineMap.pending = order.created_at
  }

  const currentStepIndex = TIMELINE_STEPS.findIndex(
    (s) => s.key === order?.status
  )
  const payMeta =
    PAYMENT_STATUS_META[order?.payment_status] || PAYMENT_STATUS_META.pending

  return (
    <div
      style={{
        '--accent': accent,
        backgroundColor: `color-mix(in srgb, ${accent} 10%, #FDF9F0)`,
      }}
      className="min-h-screen"
    >
      <div style={{ backgroundColor: accent }} className="h-1.5 w-full" />

      <div
        style={{
          backgroundColor: `color-mix(in srgb, ${accent} 14%, #FFFDF9)`,
        }}
        className="border-b border-[#E4D3B6] px-4 sm:px-6 py-4 flex items-center justify-between gap-4 backdrop-blur-md"
      >
        <Link
          href={`/shop/${slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B5347] hover:text-[var(--accent)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {shopInfo?.name || 'shop'}</span>
        </Link>
        <Link
          href={`/shop/${slug}/cart`}
          className="btn-tactile inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-1.5 rounded-xl text-white shadow-xs"
          style={{ backgroundColor: accent }}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Cart</span>
        </Link>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
          {shopInfo?.name || slug} · Order Tracking
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1 mb-6">
          Track your order
        </h1>

        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5 sm:p-6 space-y-4 mb-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                Order ID
              </label>
              <input
                type="text"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                required
                placeholder="Paste your Order ID"
                className="w-full bg-white/70 border border-[#DDCBAE] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                Phone number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="01XXXXXXXXX"
                className="w-full bg-white/70 border border-[#DDCBAE] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{ backgroundColor: accent }}
            className="w-full sm:w-auto text-[#FBF6EC] font-medium px-6 py-2.5 rounded-lg transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Looking up order...' : 'Track Order'}
          </button>
        </form>

        {order && (
          <div className="space-y-4">
            {gatewayOutcome === 'paid' && order.payment_status === 'paid' && (
              <div className="bg-green-50 border border-green-200 text-green-800 rounded-2xl px-5 py-3.5 text-sm font-medium">
                Online payment verified via SSLCommerz{order.transaction_id ? ` (TrxID: ${order.transaction_id})` : ''}.
              </div>
            )}
            {(gatewayOutcome === 'failed' || gatewayOutcome === 'cancelled') &&
              order.payment_status !== 'paid' && (
                <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl px-5 py-3.5 text-sm flex flex-wrap items-center justify-between gap-3">
                  <span>
                    {gatewayOutcome === 'cancelled'
                      ? 'Online payment was cancelled at SSLCommerz.'
                      : 'Online payment did not succeed.'}
                  </span>
                  {order.payment_method === 'sslcommerz' && order.status !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={retryingPayment}
                      onClick={handleRetryGatewayPayment}
                      className="text-xs font-semibold bg-[#A6472F] text-[#FBF6EC] px-3.5 py-2 rounded-lg hover:opacity-90 disabled:opacity-50"
                    >
                      {retryingPayment ? 'Redirecting...' : 'Retry SSLCommerz Payment'}
                    </button>
                  )}
                </div>
              )}

            {/* Status & Visual Timeline */}
            <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <p className="text-xs text-[#8A7C63]">Order ID</p>
                  <p className="text-xs font-mono text-[#241F1C]">{order.id}</p>
                </div>
                <span
                  className="text-xs font-semibold uppercase tracking-wide px-3 py-1 rounded-full"
                  style={
                    order.status === 'cancelled'
                      ? { backgroundColor: '#FEE2E2', color: '#B91C1C' }
                      : { backgroundColor: accent, color: '#FBF6EC' }
                  }
                >
                  {order.status}
                </span>
              </div>

              {order.status === 'cancelled' ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-1">
                  <p className="text-sm font-semibold text-red-800">
                    Order Cancelled
                  </p>
                  {order.cancellation_reason && (
                    <p className="text-xs text-red-700">
                      Reason: {order.cancellation_reason}
                    </p>
                  )}
                  {timelineMap.cancelled && (
                    <p className="text-[11px] text-red-600">
                      {formatDateTime(timelineMap.cancelled)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {TIMELINE_STEPS.map((stepItem, idx) => {
                    const reached =
                      currentStepIndex >= idx || Boolean(timelineMap[stepItem.key])
                    const ts = timelineMap[stepItem.key]
                    return (
                      <div
                        key={stepItem.key}
                        className={`rounded-xl border p-3 ${
                          reached
                            ? 'bg-white/80 border-[#DDCBAE]'
                            : 'bg-white/30 border-[#E3D2B4]/60 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0"
                            style={
                              reached
                                ? { backgroundColor: accent, color: '#FBF6EC' }
                                : { backgroundColor: '#E3D2B4', color: '#5B5347' }
                            }
                          >
                            {reached ? '✓' : idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-[#241F1C]">
                            {stepItem.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8A7C63] pl-7">
                          {ts ? formatDateTime(ts) : 'Waiting'}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Payment & Items */}
            <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E3D2B4]">
                <div>
                  <p className="text-xs text-[#8A7C63]">Payment method</p>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        order.payment_method === 'sslcommerz'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-[#F7EFE0] border border-[#E3D2B4] text-[#241F1C]'
                      }`}
                    >
                      {PAYMENT_METHOD_LABELS[order.payment_method] ||
                        order.payment_method}
                    </span>
                    {order.payment_gateway_meta?.card_type && (
                      <span className="text-xs text-[#6B6055]">
                        via {order.payment_gateway_meta.card_type}
                      </span>
                    )}
                  </div>
                  {order.transaction_id && (
                    <p className="text-xs font-mono text-[#6B6055] mt-1">
                      TrxID: {order.transaction_id}
                    </p>
                  )}
                  {order.payment_gateway_meta?.note && (
                    <p className="text-[11px] text-[#8A7C63] mt-0.5">
                      {order.payment_gateway_meta.note}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${payMeta.badge}`}>
                    {payMeta.label}
                  </span>
                  {order.payment_method === 'sslcommerz' &&
                    order.payment_status !== 'paid' &&
                    order.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={retryingPayment}
                        onClick={handleRetryGatewayPayment}
                        className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3 py-1 rounded-lg"
                      >
                        {retryingPayment ? 'Redirecting...' : 'Pay Now'}
                      </button>
                    )}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8A7C63] mb-2">
                  Ordered Items
                </p>
                <div className="space-y-2">
                  {(order.items || []).map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-[#241F1C]">
                        {item.product_name}
                        {item.selected_variant ? ` (${item.selected_variant})` : ''} × {item.quantity}
                      </span>
                      <span className="text-[#5B5347] font-medium">
                        {formatCurrency(Number(item.price) * item.quantity, { forceDecimals: true })}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between items-center pt-3 mt-3 border-t border-[#E4D3B6]">
                  <span className="text-sm font-semibold text-[#241F1C]">Total</span>
                  <span className="text-lg font-bold" style={{ color: accent }}>
                    {formatCurrency(order.total_amount, { forceDecimals: true })}
                  </span>
                </div>
              </div>
            </div>

            {/* Delivery & Shop Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8A7C63] mb-1">
                  Delivery Address
                </p>
                <p className="text-sm font-medium text-[#241F1C]">
                  {order.customer_name}
                </p>
                <p className="text-xs text-[#5B5347]">
                  {order.district ? `${order.district} — ` : ''}
                  {order.delivery_address}
                </p>
                {order.delivery_note && (
                  <p className="text-xs text-[#8A7C63]">Note: {order.delivery_note}</p>
                )}
              </div>

              <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8A7C63] mb-1">
                  Shop Contact
                </p>
                <p className="text-sm font-medium text-[#241F1C]">
                  {order.shop?.name}
                </p>
                {order.shop?.contact_phone && (
                  <p className="text-xs text-[#5B5347]">
                    Phone: {order.shop.contact_phone}
                  </p>
                )}
                {order.shop?.contact_email && (
                  <p className="text-xs text-[#5B5347]">
                    Email: {order.shop.contact_email}
                  </p>
                )}
                {!order.shop?.contact_phone && !order.shop?.contact_email && (
                  <p className="text-xs text-[#8A7C63]">
                    Visit shop storefront for support.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
          <p className="text-[#8A7C63]">Loading...</p>
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  )
}
