'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import {
  BANGLADESH_DISTRICTS,
  MFS_METHODS,
  PAYMENT_METHOD_LABELS,
  isValidBdPhone,
  normalizeBdPhone,
  normalizePaymentConfig,
} from '@/utils/payments'
import { getCartItemKey } from '@/utils/products'

const STEPS = [
  { num: 1, label: 'Delivery' },
  { num: 2, label: 'Payment' },
  { num: 3, label: 'Review' },
]

export default function Checkout() {
  const { slug } = useParams()
  const router = useRouter()

  const [cart, setCart] = useState([])
  const [shop, setShop] = useState(null)
  const [accent, setAccent] = useState('#A6472F')
  const [loaded, setLoaded] = useState(false)

  const [step, setStep] = useState(1)

  // Step 1: Delivery
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [district, setDistrict] = useState('Dhaka')
  const [address, setAddress] = useState('')
  const [deliveryNote, setDeliveryNote] = useState('')

  // Step 2: Payment
  const [paymentMethod, setPaymentMethod] = useState('')
  const [transactionId, setTransactionId] = useState('')
  const [sslAuthorized, setSslAuthorized] = useState(false)
  const [sslRef, setSslRef] = useState('')

  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [placedOrder, setPlacedOrder] = useState(null)
  const [copiedId, setCopiedId] = useState(false)

  const cartKey = `cart_${slug}`

  useEffect(() => {
    const load = async () => {
      const existingCart = JSON.parse(localStorage.getItem(cartKey) || '[]')

      if (existingCart.length === 0) {
        router.push(`/shop/${slug}`)
        return
      }

      const supabase = createClient()

      const { data: shopData } = await supabase
        .from('shops')
        .select('id, name, slug, theme_color, theme_config, payment_config')
        .eq('slug', slug)
        .eq('is_published', true)
        .single()

      if (!shopData) {
        router.push(`/shop/${slug}`)
        return
      }

      const accentColor =
        shopData.theme_config?.palette?.accent || shopData.theme_color
      if (accentColor) {
        setAccent(accentColor)
      }

      const existingTotal = existingCart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      )
      const pCfg = normalizePaymentConfig(shopData.payment_config)
      const codEligible =
        pCfg.cod.enabled &&
        (pCfg.cod.max_amount == null || existingTotal <= Number(pCfg.cod.max_amount))

      const firstEnabled = codEligible
        ? 'cod'
        : pCfg.bkash.enabled
        ? 'bkash'
        : pCfg.nagad.enabled
        ? 'nagad'
        : pCfg.rocket.enabled
        ? 'rocket'
        : pCfg.sslcommerz.enabled
        ? 'sslcommerz'
        : ''

      setShop(shopData)
      setPaymentMethod(firstEnabled)
      setCart(existingCart)
      setLoaded(true)
    }

    load()
  }, [cartKey, router, slug])

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const paymentConfig = normalizePaymentConfig(shop?.payment_config)
  const codMax =
    paymentConfig.cod.max_amount != null && paymentConfig.cod.max_amount !== ''
      ? Number(paymentConfig.cod.max_amount)
      : null
  const codDisabledByLimit = codMax !== null && total > codMax

  const handleNextStep1 = (e) => {
    e.preventDefault()
    setError(null)

    if (!name.trim()) {
      setError('Please enter your full name.')
      return
    }
    if (!isValidBdPhone(phone)) {
      setError('Please enter a valid 11-digit Bangladeshi phone number (01XXXXXXXXX).')
      return
    }
    if (!district) {
      setError('Please select your district.')
      return
    }
    if (!address.trim()) {
      setError('Please enter your full delivery address.')
      return
    }

    setStep(2)
  }

  const handleNextStep2 = (e) => {
    e.preventDefault()
    setError(null)

    if (!paymentMethod) {
      setError('Please select a payment method.')
      return
    }
    if (paymentMethod === 'cod' && codDisabledByLimit) {
      setError(`Cash on Delivery is unavailable for orders above Tk ${codMax}.`)
      return
    }
    if (['bkash', 'nagad', 'rocket'].includes(paymentMethod)) {
      if (!transactionId.trim() || transactionId.trim().length < 4) {
        setError(
          `Please enter your ${PAYMENT_METHOD_LABELS[paymentMethod]} Transaction ID.`
        )
        return
      }
    }
    if (paymentMethod === 'sslcommerz' && !sslAuthorized) {
      setError('Please complete the SSLCommerz Sandbox payment authorization first.')
      return
    }

    setStep(3)
  }

  const handleSimulateSsl = () => {
    setError(null)
    const ref = `SSL-${Date.now().toString().slice(-6)}`
    setSslRef(ref)
    setSslAuthorized(true)
  }

  const handlePlaceOrder = async () => {
    setSubmitting(true)
    setError(null)

    const supabase = createClient()
    const normalizedPhone = normalizeBdPhone(phone)
    const txId =
      paymentMethod === 'sslcommerz'
        ? sslRef
        : ['bkash', 'nagad', 'rocket'].includes(paymentMethod)
        ? transactionId.trim()
        : null

    const { data, error: rpcError } = await supabase.rpc('place_order', {
      p_shop_slug: slug,
      p_customer_name: name.trim(),
      p_customer_phone: normalizedPhone,
      p_district: district,
      p_delivery_address: address.trim(),
      p_delivery_note: deliveryNote.trim() || null,
      p_payment_method: paymentMethod,
      p_transaction_id: txId,
      p_items: cart.map((item) => ({
        product_id: item.id,
        quantity: item.quantity,
        selected_variant: item.selected_variant || null,
      })),
    })

    setSubmitting(false)

    if (rpcError || !data?.order_id) {
      setError(rpcError?.message || 'Could not place order. Please try again.')
      return
    }

    localStorage.removeItem(cartKey)
    window.dispatchEvent(new Event('bazarhq-cart-updated'))

    setPlacedOrder({
      id: data.order_id,
      phone: normalizedPhone,
      paymentMethod: data.payment_method || paymentMethod,
      paymentStatus: data.payment_status || 'pending',
      total: Number(data.total_amount ?? total),
    })
  }

  const copyOrderId = async () => {
    if (!placedOrder?.id) return
    try {
      await navigator.clipboard.writeText(placedOrder.id)
      setCopiedId(true)
      setTimeout(() => setCopiedId(false), 2000)
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  if (placedOrder) {
    return (
      <div
        style={{
          backgroundColor: `color-mix(in srgb, ${accent} 10%, #FDF9F0)`,
        }}
        className="min-h-screen flex items-center justify-center px-4 py-10"
      >
        <div className="bg-[#FBF6EC] rounded-2xl shadow-xl border border-[#E3D2B4] px-6 sm:px-8 py-9 max-w-md w-full text-center">
          <p className="text-3xl mb-2">🎉 Order placed!</p>
          <p className="text-sm text-[#6B6055] mb-5">
            Thank you, <strong>{name}</strong>. Your order from{' '}
            <strong>{shop.name}</strong> has been received.
          </p>

          <div className="bg-white/70 border border-[#E3D2B4] rounded-xl p-4 mb-6 text-left space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#8A7C63]">Order ID</span>
              <button
                type="button"
                onClick={copyOrderId}
                className="text-xs font-medium hover:underline"
                style={{ color: accent }}
              >
                {copiedId ? 'Copied!' : 'Copy ID'}
              </button>
            </div>
            <p className="text-xs font-mono break-all text-[#241F1C] bg-[#F7EFE0] px-2.5 py-2 rounded-lg">
              {placedOrder.id}
            </p>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-[#8A7C63]">Payment</span>
              <span className="font-medium text-[#241F1C]">
                {PAYMENT_METHOD_LABELS[placedOrder.paymentMethod]} (
                {placedOrder.paymentStatus === 'pending_verification'
                  ? 'Pending verification'
                  : placedOrder.paymentStatus === 'paid'
                  ? 'Paid'
                  : 'Cash on Delivery'}
                )
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8A7C63]">Total</span>
              <span className="font-semibold" style={{ color: accent }}>
                Tk {placedOrder.total.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <Link
              href={`/shop/${slug}/track?orderId=${placedOrder.id}&phone=${encodeURIComponent(
                placedOrder.phone
              )}`}
              style={{ backgroundColor: accent }}
              className="w-full text-[#FBF6EC] font-medium px-5 py-3 rounded-lg transition-opacity hover:opacity-90"
            >
              Track Your Order
            </Link>
            <Link
              href={`/shop/${slug}`}
              className="text-sm text-[#8A7C63] hover:text-[#241F1C] py-2"
            >
              Back to shop
            </Link>
          </div>
        </div>
      </div>
    )
  }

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
          backgroundColor: `color-mix(in srgb, ${accent} 18%, #FBF6EC)`,
        }}
        className="border-b border-[#E3D2B4] px-4 sm:px-6 py-4 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <Link
            href={`/shop/${slug}/cart`}
            className="text-sm text-[#8A7C63] hover:text-[var(--accent)]"
          >
            Back to cart
          </Link>
          <Link
            href={`/shop/${slug}`}
            className="text-sm text-[#8A7C63] hover:text-[var(--accent)]"
          >
            Shop home
          </Link>
        </div>
        <span className="text-xs font-medium text-[#5B5347]">{shop?.name}</span>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-2xl font-semibold text-[#241F1C] mb-5">Checkout</h1>

        {/* 3-Step Indicator */}
        <div className="flex items-center gap-2 mb-8">
          {STEPS.map((s, idx) => {
            const isActive = step === s.num
            const isCompleted = step > s.num
            return (
              <div key={s.num} className="flex items-center flex-1 last:flex-none">
                <button
                  type="button"
                  disabled={!isCompleted}
                  onClick={() => isCompleted && setStep(s.num)}
                  className="flex items-center gap-2 text-left disabled:cursor-default"
                >
                  <span
                    className="w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 transition-colors"
                    style={
                      isActive || isCompleted
                        ? { backgroundColor: accent, color: '#FBF6EC' }
                        : { backgroundColor: '#E3D2B4', color: '#5B5347' }
                    }
                  >
                    {isCompleted ? '✓' : s.num}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-medium ${
                      isActive ? 'text-[#241F1C]' : 'text-[#8A7C63]'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <div className="flex-1 h-px bg-[#DDCBAE] mx-2 sm:mx-3" />
                )}
              </div>
            )
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main Step Card */}
          <div className="lg:col-span-2 bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 sm:p-6">
            {step === 1 && (
              <form onSubmit={handleNextStep1} className="space-y-4">
                <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
                  1. Delivery Information
                </h2>

                <div>
                  <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                    Full name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="e.g. Ayesha Rahman"
                    className="w-full bg-transparent border-b-2 border-[#DDCBAE] focus:border-[var(--accent)] outline-none py-2 text-[#241F1C]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                      Phone number (01XXXXXXXXX) *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      placeholder="017XXXXXXXX"
                      className="w-full bg-transparent border-b-2 border-[#DDCBAE] focus:border-[var(--accent)] outline-none py-2 text-[#241F1C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                      District *
                    </label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      required
                      className="w-full bg-transparent border-b-2 border-[#DDCBAE] focus:border-[var(--accent)] outline-none py-2 text-[#241F1C]"
                    >
                      {BANGLADESH_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                    Full delivery address *
                  </label>
                  <textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                    rows={3}
                    placeholder="House, road, area, landmarks"
                    className="w-full bg-transparent border-b-2 border-[#DDCBAE] focus:border-[var(--accent)] outline-none py-2 text-[#241F1C] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                    Delivery note (optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder="e.g. Call before arriving"
                    className="w-full bg-transparent border-b-2 border-[#DDCBAE] focus:border-[var(--accent)] outline-none py-2 text-[#241F1C]"
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  style={{ backgroundColor: accent }}
                  className="w-full text-[#FBF6EC] font-medium py-3 rounded-lg transition-opacity hover:opacity-90"
                >
                  Continue to Payment
                </button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={handleNextStep2} className="space-y-4">
                <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
                  2. Payment Method
                </h2>

                <div className="space-y-3">
                  {paymentConfig.cod.enabled && (
                    <label
                      className={`block rounded-xl border p-4 cursor-pointer transition-colors ${
                        codDisabledByLimit
                          ? 'opacity-60 cursor-not-allowed bg-white/30 border-[#E3D2B4]'
                          : paymentMethod === 'cod'
                          ? 'border-[var(--accent)] bg-white/80'
                          : 'border-[#E3D2B4] bg-white/40 hover:border-[#DDCBAE]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="cod"
                            disabled={codDisabledByLimit}
                            checked={paymentMethod === 'cod'}
                            onChange={() => {
                              setError(null)
                              setPaymentMethod('cod')
                            }}
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#241F1C]">
                              Cash on Delivery (COD)
                            </p>
                            <p className="text-xs text-[#6B6055]">
                              {codDisabledByLimit
                                ? `Unavailable for orders above Tk ${codMax}`
                                : 'Pay cash upon receiving your order.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </label>
                  )}

                  {MFS_METHODS.filter((m) => paymentConfig[m.key]?.enabled).map(
                    (mfs) => {
                      const cfg = paymentConfig[mfs.key]
                      const selected = paymentMethod === mfs.key
                      return (
                        <div
                          key={mfs.key}
                          className={`rounded-xl border p-4 transition-colors ${
                            selected
                              ? 'border-[var(--accent)] bg-white/80'
                              : 'border-[#E3D2B4] bg-white/40 hover:border-[#DDCBAE]'
                          }`}
                        >
                          <label className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="radio"
                              name="paymentMethod"
                              value={mfs.key}
                              checked={selected}
                              onChange={() => {
                                setError(null)
                                setPaymentMethod(mfs.key)
                              }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: mfs.accent }}
                            />
                            <div>
                              <p className="text-sm font-semibold text-[#241F1C]">
                                {mfs.label}
                              </p>
                              <p className="text-xs text-[#6B6055]">
                                Pay via {mfs.label} and enter your Transaction ID
                              </p>
                            </div>
                          </label>

                          {selected && (
                            <div className="mt-3 pt-3 border-t border-[#E3D2B4] space-y-3">
                              <div className="bg-[#F7EFE0] rounded-lg px-3.5 py-2.5 text-xs text-[#241F1C] space-y-1">
                                {cfg.number && (
                                  <p>
                                    {mfs.label} Number:{' '}
                                    <span className="font-mono font-semibold">
                                      {cfg.number}
                                    </span>
                                  </p>
                                )}
                                <p className="text-[#6B6055]">
                                  {cfg.instructions || mfs.defaultInstructions}
                                </p>
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-[#5B5347] mb-1">
                                  Transaction ID (TrxID) *
                                </label>
                                <input
                                  type="text"
                                  value={transactionId}
                                  onChange={(e) => setTransactionId(e.target.value)}
                                  placeholder="e.g. 9G7H2K1M8P"
                                  className="w-full bg-white border border-[#DDCBAE] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    }
                  )}

                  {paymentConfig.sslcommerz.enabled && (
                    <div
                      className={`rounded-xl border p-4 transition-colors ${
                        paymentMethod === 'sslcommerz'
                          ? 'border-[var(--accent)] bg-white/80'
                          : 'border-[#E3D2B4] bg-white/40 hover:border-[#DDCBAE]'
                      }`}
                    >
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="sslcommerz"
                          checked={paymentMethod === 'sslcommerz'}
                          onChange={() => {
                            setError(null)
                            setPaymentMethod('sslcommerz')
                          }}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-[#241F1C]">
                              SSLCommerz
                            </p>
                            <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">
                              {paymentConfig.sslcommerz.sandbox !== false
                                ? 'Sandbox'
                                : 'Online'}
                            </span>
                          </div>
                          <p className="text-xs text-[#6B6055]">
                            Cards, Mobile Banking & Net Banking
                          </p>
                        </div>
                      </label>

                      {paymentMethod === 'sslcommerz' && (
                        <div className="mt-3 pt-3 border-t border-[#E3D2B4]">
                          {sslAuthorized ? (
                            <div className="bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5 text-xs text-green-800 flex items-center justify-between">
                              <span>
                                Sandbox payment authorized (Ref:{' '}
                                <strong className="font-mono">{sslRef}</strong>)
                              </span>
                              <span>✓</span>
                            </div>
                          ) : (
                            <div className="bg-[#F7EFE0] rounded-lg px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <p className="text-xs text-[#5B5347]">
                                Simulated SSLCommerz gateway for Tk {total.toFixed(2)}.
                              </p>
                              <button
                                type="button"
                                onClick={handleSimulateSsl}
                                style={{ backgroundColor: accent }}
                                className="text-xs font-medium text-[#FBF6EC] px-3.5 py-2 rounded-lg shrink-0 hover:opacity-90"
                              >
                                Authorize Test Payment
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {error && (
                  <p className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg">
                    {error}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setStep(1)
                    }}
                    className="px-5 py-3 rounded-lg bg-[#E3D2B4] text-[#5B5347] font-medium text-sm hover:bg-[#DDCBAE]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    style={{ backgroundColor: accent }}
                    className="flex-1 text-[#FBF6EC] font-medium py-3 rounded-lg transition-opacity hover:opacity-90"
                  >
                    Review Order
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <h2 className="text-lg font-semibold text-[#241F1C]">
                  3. Review & Place Order
                </h2>

                <div className="rounded-xl border border-[#E3D2B4] bg-white/60 p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8A7C63]">
                      Delivery Details
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-medium hover:underline"
                      style={{ color: accent }}
                    >
                      Edit
                    </button>
                  </div>
                  <p className="text-sm font-medium text-[#241F1C]">{name}</p>
                  <p className="text-xs text-[#5B5347]">{normalizeBdPhone(phone)}</p>
                  <p className="text-xs text-[#5B5347]">
                    {district} — {address}
                  </p>
                  {deliveryNote && (
                    <p className="text-xs text-[#8A7C63]">Note: {deliveryNote}</p>
                  )}
                </div>

                <div className="rounded-xl border border-[#E3D2B4] bg-white/60 p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8A7C63]">
                      Payment Method
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-medium hover:underline"
                      style={{ color: accent }}
                    >
                      Edit
                    </button>
                  </div>
                  <p className="text-sm font-medium text-[#241F1C]">
                    {PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod}
                  </p>
                  {['bkash', 'nagad', 'rocket'].includes(paymentMethod) && (
                    <p className="text-xs text-[#5B5347]">
                      TrxID: <span className="font-mono font-semibold">{transactionId}</span>{' '}
                      (will be verified by merchant)
                    </p>
                  )}
                  {paymentMethod === 'sslcommerz' && (
                    <p className="text-xs text-green-700">
                      Sandbox Authorized (Ref: <span className="font-mono">{sslRef}</span>)
                    </p>
                  )}
                </div>

                {error && (
                  <p className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg">
                    {error}
                  </p>
                )}

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setStep(2)}
                    className="px-5 py-3 rounded-lg bg-[#E3D2B4] text-[#5B5347] font-medium text-sm hover:bg-[#DDCBAE] disabled:opacity-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handlePlaceOrder}
                    style={{ backgroundColor: accent }}
                    className="flex-1 text-[#FBF6EC] font-medium py-3 rounded-lg transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? 'Placing order...' : `Place Order (Tk ${total.toFixed(2)})`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Persistent Order Summary */}
          <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 lg:sticky lg:top-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#8A7C63] mb-4">
              Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)} items)
            </h2>

            <div className="space-y-3 mb-4 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={getCartItemKey(item)} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[#241F1C] truncate">{item.name}</p>
                    {item.selected_variant && (
                      <p className="text-[11px] text-[#8A7C63]">{item.selected_variant}</p>
                    )}
                    <p className="text-xs text-[#8A7C63]">
                      Tk {item.price} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-medium text-[#241F1C] shrink-0">
                    Tk {(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E3D2B4] pt-3 flex items-center justify-between">
              <span className="font-medium text-[#241F1C]">Total</span>
              <span className="text-xl font-semibold" style={{ color: accent }}>
                Tk {total.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
