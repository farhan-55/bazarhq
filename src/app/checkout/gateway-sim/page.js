'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'

const SIM_CHANNELS = [
  { id: 'bKash', label: 'bKash Mobile Wallet', badge: '#D12053' },
  { id: 'Nagad', label: 'Nagad MFS', badge: '#EE4023' },
  { id: 'VISA / MasterCard', label: 'Cards (VISA / MasterCard)', badge: '#1D4ED8' },
  { id: 'DBBL Net Banking', label: 'Net Banking', badge: '#0F766E' },
]

function GatewaySimContent() {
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
        setError('Missing order_id in payment session.')
        setLoading(false)
        return
      }

      try {
        const res = await fetch(
          `/api/payments/sslcommerz/init?order_id=${encodeURIComponent(orderId)}`,
          { cache: 'no-store' }
        )
        const json = await res.json()
        if (!res.ok || !json?.order) {
          setError(json?.error || 'Could not load gateway order session.')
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
  }, [orderId])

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
        setError(json?.error || 'Gateway callback failed.')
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
      <div className="min-h-screen bg-[#F7EFE0] flex items-center justify-center px-4">
        <p className="text-sm text-[#8A7C63]">Connecting to SSLCommerz Sandbox Simulator...</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F7EFE0] flex items-center justify-center px-4">
        <div className="bg-[#FBF6EC] border border-[#E3D2B4] rounded-2xl p-6 max-w-md w-full text-center space-y-3">
          <p className="text-sm font-semibold text-red-700">{error || 'Invalid payment session.'}</p>
          <Link
            href="/"
            className="inline-block text-xs font-medium text-[#A6472F] hover:underline"
          >
            Return to BazarHQ
          </Link>
        </div>
      </div>
    )
  }

  const amount = Number(order.total_amount || 0).toFixed(2)

  return (
    <div className="min-h-screen bg-[#F7EFE0] py-10 px-4 flex items-center justify-center">
      <div className="max-w-lg w-full bg-[#FBF6EC] border border-[#E3D2B4] rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-[#241F1C] text-[#FBF6EC] px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#E3D2B4]">
              SSLCommerz · Built-In Sandbox Simulator
            </p>
            <h1 className="text-lg font-semibold mt-0.5">{order.shop_name}</h1>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">
            Demo Fallback
          </span>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-white/80 border border-[#E3D2B4] rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#8A7C63]">Payable Total</span>
              <span className="text-2xl font-bold text-[#A6472F]">Tk {amount}</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E3D2B4]/70">
              <span className="text-[#8A7C63]">Order ID</span>
              <span className="font-mono text-[#241F1C]">{order.order_id}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8A7C63]">Customer</span>
              <span className="text-[#241F1C]">
                {order.customer_name} ({order.customer_phone})
              </span>
            </div>
          </div>

          {order.payment_status === 'paid' ? (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center space-y-3">
              <p className="text-sm font-semibold text-green-800">
                This order has already been paid ({order.transaction_id}).
              </p>
              <Link
                href={`/shop/${order.shop_slug}/track?orderId=${order.order_id}&phone=${encodeURIComponent(
                  order.customer_phone || ''
                )}&gateway=paid`}
                className="inline-block bg-[#A6472F] text-[#FBF6EC] text-sm font-medium px-5 py-2.5 rounded-lg"
              >
                View Order Tracker
              </Link>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8A7C63] mb-2.5">
                  Select Test Payment Channel
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SIM_CHANNELS.map((ch) => {
                    const active = selectedChannel === ch.id
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setSelectedChannel(ch.id)}
                        className={`text-left px-3.5 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                          active
                            ? 'border-[#A6472F] bg-white shadow-sm text-[#241F1C]'
                            : 'border-[#E3D2B4] bg-white/40 text-[#5B5347] hover:border-[#DDCBAE]'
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
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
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
                  className="w-full bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
                >
                  {processing === 'success'
                    ? 'Authorizing payment...'
                    : `Authorize & Pay Tk ${amount} via ${selectedChannel}`}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() =>
                      submitOutcome('/api/payments/sslcommerz/fail', 'fail')
                    }
                    className="py-2.5 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-semibold transition-colors"
                  >
                    {processing === 'fail' ? 'Processing...' : 'Simulate Failure'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() =>
                      submitOutcome('/api/payments/sslcommerz/cancel', 'cancel')
                    }
                    className="py-2.5 px-3 rounded-xl border border-[#E3D2B4] bg-[#E3D2B4]/60 hover:bg-[#E3D2B4] disabled:opacity-50 text-[#5B5347] text-xs font-semibold transition-colors"
                  >
                    {processing === 'cancel' ? 'Cancelling...' : 'Cancel & Return'}
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#8A7C63] text-center leading-relaxed">
                Demo fallback active because <code className="font-mono">SSLCOMMERZ_STORE_ID</code>{' '}
                / <code className="font-mono">SSLCOMMERZ_STORE_PASSWD</code> are not set in env.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function GatewaySimPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7EFE0] flex items-center justify-center">
          <p className="text-sm text-[#8A7C63]">Loading gateway simulator...</p>
        </div>
      }
    >
      <GatewaySimContent />
    </Suspense>
  )
}
