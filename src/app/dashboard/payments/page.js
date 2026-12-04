'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import {
  DEFAULT_PAYMENT_CONFIG,
  MFS_METHODS,
  isValidBdPhone,
  maskCredential,
  normalizeBdPhone,
  normalizePaymentConfig,
} from '@/utils/payments'

export default function PaymentsPage() {
  const [shop, setShop] = useState(null)
  const [config, setConfig] = useState(DEFAULT_PAYMENT_CONFIG)
  const [editingSecret, setEditingSecret] = useState({})
  const [draftSecrets, setDraftSecrets] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const router = useRouter()

  useEffect(() => {
    const loadShop = async () => {
      const supabase = createClient()
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        router.push('/login')
        return
      }

      const { data: shopData, error: shopError } = await supabase
        .from('shops')
        .select('id, name, payment_config')
        .eq('owner_id', user.id)
        .single()

      if (shopError || !shopData) {
        setError('No shop found. Please create one first.')
        setLoading(false)
        return
      }

      setShop(shopData)
      setConfig(normalizePaymentConfig(shopData.payment_config))
      setLoading(false)
    }

    loadShop()
  }, [router])

  const enabledCount = [
    config.cod.enabled,
    config.bkash.enabled,
    config.nagad.enabled,
    config.rocket.enabled,
    config.sslcommerz.enabled,
  ].filter(Boolean).length

  const toggleMethod = (key) => {
    setError(null)
    setSuccess(null)
    const currentlyEnabled = Boolean(config[key]?.enabled)
    if (currentlyEnabled && enabledCount <= 1) {
      setError('At least one payment method must remain enabled.')
      return
    }
    setConfig((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !currentlyEnabled },
    }))
  }

  const startEditSecret = (fieldKey) => {
    setEditingSecret((prev) => ({ ...prev, [fieldKey]: true }))
    setDraftSecrets((prev) => ({ ...prev, [fieldKey]: '' }))
  }

  const cancelEditSecret = (fieldKey) => {
    setEditingSecret((prev) => ({ ...prev, [fieldKey]: false }))
    setDraftSecrets((prev) => {
      const next = { ...prev }
      delete next[fieldKey]
      return next
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const nextConfig = normalizePaymentConfig(config)

    for (const mfs of MFS_METHODS) {
      const secretKey = `${mfs.key}_number`
      const effectiveNumber = editingSecret[secretKey]
        ? draftSecrets[secretKey] || ''
        : nextConfig[mfs.key].number

      if (nextConfig[mfs.key].enabled && !isValidBdPhone(effectiveNumber)) {
        setError(`Enter a valid 11-digit Bangladeshi ${mfs.label} number (01XXXXXXXXX).`)
        return
      }
      if (effectiveNumber) {
        nextConfig[mfs.key].number = normalizeBdPhone(effectiveNumber)
      } else if (editingSecret[secretKey]) {
        nextConfig[mfs.key].number = ''
      }
    }

    if (editingSecret.ssl_store_id) {
      nextConfig.sslcommerz.store_id = (draftSecrets.ssl_store_id || '').trim()
    }
    if (editingSecret.ssl_store_passwd) {
      nextConfig.sslcommerz.store_passwd = (draftSecrets.ssl_store_passwd || '').trim()
    }

    const totalEnabled = [
      nextConfig.cod.enabled,
      nextConfig.bkash.enabled,
      nextConfig.nagad.enabled,
      nextConfig.rocket.enabled,
      nextConfig.sslcommerz.enabled,
    ].filter(Boolean).length

    if (totalEnabled === 0) {
      setError('At least one payment method must be enabled.')
      return
    }

    if (nextConfig.cod.max_amount !== null && nextConfig.cod.max_amount !== '') {
      const parsedMax = Number(nextConfig.cod.max_amount)
      if (Number.isNaN(parsedMax) || parsedMax < 0) {
        setError('COD maximum order amount must be a valid positive number.')
        return
      }
      nextConfig.cod.max_amount = parsedMax
    } else {
      nextConfig.cod.max_amount = null
    }

    setSaving(true)
    const supabase = createClient()
    const configToSave = { ...nextConfig, configured: true }

    const { data, error: saveError } = await supabase
      .from('shops')
      .update({ payment_config: configToSave })
      .eq('id', shop.id)
      .select('id, name, payment_config')
      .single()

    setSaving(false)

    if (saveError) {
      setError(saveError.message)
      return
    }

    setShop(data)
    setConfig(normalizePaymentConfig(data.payment_config))
    setEditingSecret({})
    setDraftSecrets({})
    setSuccess('Payment settings saved. Sensitive credentials are masked.')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  if (!shop) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4">
        <div className="bg-[#FBF6EC] rounded-2xl shadow-xl border border-[#E3D2B4] px-8 py-8 max-w-sm text-center">
          <p className="text-[#A6472F] mb-4">{error}</p>
          <Link
            href="/create-shop"
            className="inline-block bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] font-medium px-5 py-2.5 rounded-lg transition-colors"
          >
            Create Shop
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F7EFE0] px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/dashboard"
          className="inline-block text-sm text-[#8A7C63] hover:text-[#A6472F] mb-4"
        >
          Back to dashboard
        </Link>

        <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-medium">
          BazarHQ - Payments
        </p>
        <h1 className="text-[26px] font-semibold text-[#241F1C] mb-1">
          Payment methods
        </h1>
        <p className="text-sm text-[#6B6055] mb-6">
          Choose which payment options customers can use at checkout. At least one method must stay active.
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          {/* Cash on Delivery */}
          <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold text-[#241F1C]">Cash on Delivery (COD)</h2>
                <p className="text-xs text-[#6B6055] mt-0.5">
                  Customers pay cash when the order is delivered.
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleMethod('cod')}
                aria-pressed={config.cod.enabled}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  config.cod.enabled
                    ? 'bg-green-100 text-green-700 border border-green-300'
                    : 'bg-[#E3D2B4] text-[#5B5347]'
                }`}
              >
                {config.cod.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {config.cod.enabled && (
              <div className="mt-4 pt-4 border-t border-[#E3D2B4]/70">
                <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                  Maximum COD order amount in Tk (optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={config.cod.max_amount ?? ''}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      cod: {
                        ...prev.cod,
                        max_amount: e.target.value === '' ? null : e.target.value,
                      },
                    }))
                  }
                  placeholder="No limit"
                  className="w-full sm:w-64 bg-white/60 border border-[#DDCBAE] focus:border-[#A6472F] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
                />
              </div>
            )}
          </div>

          {/* MFS Methods: bKash, Nagad, Rocket */}
          {MFS_METHODS.map((mfs) => {
            const methodCfg = config[mfs.key]
            const secretKey = `${mfs.key}_number`
            const hasSavedNumber = Boolean(methodCfg.number)
            const isEditingNumber = editingSecret[secretKey] || !hasSavedNumber

            return (
              <div
                key={mfs.key}
                className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: mfs.accent }}
                    />
                    <div>
                      <h2 className="font-semibold text-[#241F1C]">{mfs.label}</h2>
                      <p className="text-xs text-[#6B6055]">
                        Manual TrxID verification by merchant
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleMethod(mfs.key)}
                    aria-pressed={methodCfg.enabled}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      methodCfg.enabled
                        ? 'bg-green-100 text-green-700 border border-green-300'
                        : 'bg-[#E3D2B4] text-[#5B5347]'
                    }`}
                  >
                    {methodCfg.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                {methodCfg.enabled && (
                  <div className="mt-4 pt-4 border-t border-[#E3D2B4]/70 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                        {mfs.label} Merchant / Personal Number
                      </label>
                      {isEditingNumber ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="tel"
                            value={
                              editingSecret[secretKey]
                                ? draftSecrets[secretKey] ?? ''
                                : methodCfg.number
                            }
                            onChange={(e) => {
                              const val = e.target.value
                              if (editingSecret[secretKey]) {
                                setDraftSecrets((prev) => ({ ...prev, [secretKey]: val }))
                              } else {
                                setConfig((prev) => ({
                                  ...prev,
                                  [mfs.key]: { ...prev[mfs.key], number: val },
                                }))
                              }
                            }}
                            placeholder="01XXXXXXXXX"
                            className="flex-1 bg-white/60 border border-[#DDCBAE] focus:border-[#A6472F] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
                          />
                          {hasSavedNumber && (
                            <button
                              type="button"
                              onClick={() => cancelEditSecret(secretKey)}
                              className="text-xs text-[#8A7C63] hover:text-[#241F1C] px-2 py-1.5"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between bg-white/60 border border-[#DDCBAE] rounded-lg px-3 py-2">
                          <span className="text-sm font-mono text-[#241F1C]">
                            {maskCredential(methodCfg.number)}
                          </span>
                          <button
                            type="button"
                            onClick={() => startEditSecret(secretKey)}
                            className="text-xs font-medium text-[#A6472F] hover:underline"
                          >
                            Change
                          </button>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                        Customer instructions (optional)
                      </label>
                      <input
                        type="text"
                        value={methodCfg.instructions || ''}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            [mfs.key]: { ...prev[mfs.key], instructions: e.target.value },
                          }))
                        }
                        placeholder={mfs.defaultInstructions}
                        className="w-full bg-white/60 border border-[#DDCBAE] focus:border-[#A6472F] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          {/* SSLCommerz */}
          <div className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-[#241F1C]">SSLCommerz</h2>
                  <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">
                    {config.sslcommerz.sandbox !== false ? 'Sandbox' : 'Live'}
                  </span>
                </div>
                <p className="text-xs text-[#6B6055] mt-0.5">
                  Card, net banking & mobile gateway (Demo/Sandbox supported).
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleMethod('sslcommerz')}
                aria-pressed={config.sslcommerz.enabled}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  config.sslcommerz.enabled
                    ? 'bg-green-100 text-green-700 border border-green-300'
                    : 'bg-[#E3D2B4] text-[#5B5347]'
                }`}
              >
                {config.sslcommerz.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {config.sslcommerz.enabled && (
              <div className="mt-4 pt-4 border-t border-[#E3D2B4]/70 space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#5B5347]">
                  <input
                    type="checkbox"
                    checked={config.sslcommerz.sandbox !== false}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        sslcommerz: { ...prev.sslcommerz, sandbox: e.target.checked },
                      }))
                    }
                  />
                  Enable Demo / Sandbox mode
                </label>

                <div>
                  <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                    Store ID (optional in Sandbox)
                  </label>
                  {editingSecret.ssl_store_id || !config.sslcommerz.store_id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={
                          editingSecret.ssl_store_id
                            ? draftSecrets.ssl_store_id ?? ''
                            : config.sslcommerz.store_id
                        }
                        onChange={(e) => {
                          const val = e.target.value
                          if (editingSecret.ssl_store_id) {
                            setDraftSecrets((prev) => ({ ...prev, ssl_store_id: val }))
                          } else {
                            setConfig((prev) => ({
                              ...prev,
                              sslcommerz: { ...prev.sslcommerz, store_id: val },
                            }))
                          }
                        }}
                        placeholder="e.g. bazarhq_sandbox"
                        className="flex-1 bg-white/60 border border-[#DDCBAE] focus:border-[#A6472F] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
                      />
                      {config.sslcommerz.store_id && (
                        <button
                          type="button"
                          onClick={() => cancelEditSecret('ssl_store_id')}
                          className="text-xs text-[#8A7C63] hover:text-[#241F1C] px-2 py-1.5"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-white/60 border border-[#DDCBAE] rounded-lg px-3 py-2">
                      <span className="text-sm font-mono text-[#241F1C]">
                        {maskCredential(config.sslcommerz.store_id)}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditSecret('ssl_store_id')}
                        className="text-xs font-medium text-[#A6472F] hover:underline"
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
                    Store Password (optional in Sandbox)
                  </label>
                  {editingSecret.ssl_store_passwd || !config.sslcommerz.store_passwd ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={
                          editingSecret.ssl_store_passwd
                            ? draftSecrets.ssl_store_passwd ?? ''
                            : config.sslcommerz.store_passwd
                        }
                        onChange={(e) => {
                          const val = e.target.value
                          if (editingSecret.ssl_store_passwd) {
                            setDraftSecrets((prev) => ({ ...prev, ssl_store_passwd: val }))
                          } else {
                            setConfig((prev) => ({
                              ...prev,
                              sslcommerz: { ...prev.sslcommerz, store_passwd: val },
                            }))
                          }
                        }}
                        placeholder="Enter store password"
                        className="flex-1 bg-white/60 border border-[#DDCBAE] focus:border-[#A6472F] rounded-lg px-3 py-2 text-sm text-[#241F1C] outline-none"
                      />
                      {config.sslcommerz.store_passwd && (
                        <button
                          type="button"
                          onClick={() => cancelEditSecret('ssl_store_passwd')}
                          className="text-xs text-[#8A7C63] hover:text-[#241F1C] px-2 py-1.5"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-white/60 border border-[#DDCBAE] rounded-lg px-3 py-2">
                      <span className="text-sm font-mono text-[#241F1C]">
                        {maskCredential(config.sslcommerz.store_passwd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditSecret('ssl_store_passwd')}
                        className="text-xs font-medium text-[#A6472F] hover:underline"
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-[#A6472F] bg-[#A6472F]/10 px-4 py-2.5 rounded-xl">
              {error}
            </p>
          )}
          {success && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-2.5 rounded-xl">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-medium px-6 py-2.5 rounded-lg transition-colors"
          >
            {saving ? 'Saving...' : 'Save payment settings'}
          </button>
        </form>
      </div>
    </div>
  )
}
