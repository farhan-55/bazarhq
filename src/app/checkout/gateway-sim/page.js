'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { formatCurrency } from '@/utils/format'
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react'

const PAYMENT_CHANNELS = [
  { id: 'bKash', label: 'bKash Mobile Wallet', badge: '#D12053' },
  { id: 'Nagad', label: 'Nagad MFS', badge: '#EE4023' },
  { id: 'VISA / MasterCard', label: 'Cards (VISA / MasterCard)', badge: '#1D4ED8' },
  { id: 'DBBL Net Banking', label: 'Net Banking', badge: '#0F766E' },
]

function GatewayCheckoutContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const orderId = searchParams.get('order_id') || ''
  const simToken = searchParams.get('token') || ''

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedChannel, setSelectedChannel] = useState('bKash')
  const [processing, setProcessing] = useState(null)

  useEffect(() => {
    const loadOrder = async () => {
      if (!orderId) {
        setError('Missing order reference in payment session.')
        setLoading(false)
        return
      }

      try {
        const res = await fetch(
          `/api/payments/sslcommerz/init?order_id=${encodeURIComponent(orderId)}&token=${encodeURIComponent(simToken)}`,
          { cache: 'no-store' }
        )
        const json = await res.json()
        if (!res.ok || !json?.order) {
          setError(json?.error || 'Could not load payment session.')
          setLoading(false)
          return
        }
        setOrder(json.order)
      } catch (err) {
        setError(err?.message || 'Failed to load payment session.')
      } finally {
        setLoading(false)
      }
    }

    loadOrder()
  }, [orderId, simToken])

  const submitOutcome = async (endpoint, actionKey) => {
    setProcessing(actionKey)
    setError(null)
    try {
      const res = await fetch(`${endpoint}?format=json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          order_id: orderId,
          sim_token: simToken,
          card_type: selectedChannel,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json?.redirectUrl) {
        setError(json?.error || 'Payment authorization failed.')
        setProcessing(null)
        return
      }
      router.push(json.redirectUrl)
    } catch (err) {
      setError(err?.message || 'Network error while completing payment.')
      setProcessing(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6EDE0] flex items-center justify-center px-4">
        <div className="flex items-center gap-2.5 text-sm text-[#6B6055]">
          <Lock className="w-4 h-4 text-[#A6472F] animate-pulse" />
          <span>Connecting to secure payment gateway...</span>
        </div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F6EDE0] flex items-center justify-center px-4">
        <div className="bg-[#FFFDF9] border border-[#E4D3B6] shadow-warm-md rounded-3xl p-7 max-w-md w-full text-center space-y-3">
          <p className="text-sm font-semibold text-red-700">{error || 'Invalid payment session.'}</p>
          <Link
            href="/"
            className="inline-block text-xs font-semibold text-[#A6472F] hover:underline"
          >
            Return to BazarHQ
          </Link>
        </div>
      </div>
    )
  }

  const formattedAmount = formatCurrency(order.total_amount || 0, { forceDecimals: true })

  return (
    <div className="min-h-screen bg-[#F6EDE0] py-10 px-4 flex items-center justify-center">
      <div className="max-w-lg w-full bg-[#FFFDF9] border border-[#E4D3B6] rounded-3xl shadow-warm-lg overflow-hidden">
        <div
          className="text-[#FFFDF9] px-6 py-5 flex items-center justify-between gap-3"
          style={{
            background: 'linear-gradient(135deg, #1E1916 0%, #2C221E 65%, #7C331F 100%)',
          }}
        >
          <div>
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#E4D3B6] flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              SSLCommerz · Secure Payment Gateway
            </p>
            <h1 className="font-display text-xl font-semibold mt-0.5">{order.shop_name}</h1>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            SSL Encrypted
          </span>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-[#FBF6EC] border border-[#E4D3B6] rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#8A7C63]">Payable Total</span>
              <span className="text-2xl font-bold text-[#A6472F]">{formattedAmount}</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E4D3B6]/70">
              <span className="text-[#8A7C63]">Order Reference</span>
              <span className="font-mono text-[#241F1C]">{order.order_id}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8A7C63]">Customer</span>
              <span className="text-[#241F1C] font-medium">
                {order.customer_name} ({order.customer_phone})
              </span>
            </div>
          </div>

          {order.payment_status === 'paid' ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-3">
              <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" />
              <p className="text-sm font-semibold text-emerald-900">
                Payment completed ({order.transaction_id}).
              </p>
              <Link
                href={`/shop/${order.shop_slug}/track?orderId=${order.order_id}&phone=${encodeURIComponent(
                  order.customer_phone || ''
                )}&gateway=paid`}
                className="btn-tactile inline-block bg-[#A6472F] text-[#FFFDF9] text-sm font-semibold px-5 py-2.5 rounded-xl shadow-warm-sm"
              >
                View Order Tracker
              </Link>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8A7C63] mb-2.5">
                  Choose Payment Method
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PAYMENT_CHANNELS.map((ch) => {
                    const active = selectedChannel === ch.id
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setSelectedChannel(ch.id)}
                        className={`text-left px-3.5 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                          active
                            ? 'border-[#A6472F] bg-[#FFFDF9] shadow-warm-sm text-[#241F1C]'
                            : 'border-[#E4D3B6] bg-[#FBF6EC]/70 text-[#5B5347] hover:border-[#DFCCA8]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ch.badge }}
                        />
                        <span>{ch.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={Boolean(processing)}
                  onClick={() =>
                    submitOutcome('/api/payments/sslcommerz/success', 'success')
                  }
                  className="btn-tactile w-full bg-[#2F6B4F] hover:bg-[#24543E] disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl text-sm shadow-warm-sm cursor-pointer"
                >
                  {processing === 'success'
                    ? 'Authorizing payment...'
                    : `Complete Payment ${formattedAmount} via ${selectedChannel}`}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() =>
                      submitOutcome('/api/payments/sslcommerz/fail', 'fail')
                    }
                    className="py-2.5 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {processing === 'fail' ? 'Processing...' : 'Payment Declined'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() =>
                      submitOutcome('/api/payments/sslcommerz/cancel', 'cancel')
                    }
                    className="py-2.5 px-3 rounded-xl border border-[#E4D3B6] bg-[#FBF6EC] hover:bg-[#EFE3CF] disabled:opacity-50 text-[#5B5347] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {processing === 'cancel' ? 'Cancelling...' : 'Cancel & Return to Shop'}
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#8A7C63] text-center leading-relaxed flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2F6B4F]" />
                <span>256-bit encrypted checkout powered by BazarHQ Pay</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function GatewayCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6EDE0] flex items-center justify-center">
          <p className="text-sm text-[#8A7C63]">Loading secure payment gateway...</p>
        </div>
      }
    >
      <GatewayCheckoutContent />
    </Suspense>
  )
}
