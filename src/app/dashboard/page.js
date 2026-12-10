'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import SpotlightCard from '@/components/ui/SpotlightCard'
import {
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react'

const QUICK_ACTIONS = [
  {
    href: '/dashboard/products',
    title: 'Products',
    desc: 'Add, edit, import CSV, and manage inventory in your store.',
    icon: Package,
    tint: 'bg-[#A6472F]/10 text-[#A6472F]',
  },
  {
    href: '/dashboard/orders',
    title: 'Orders',
    desc: 'Review customer orders, update fulfillment, and print invoices.',
    icon: ShoppingBag,
    tint: 'bg-[#3B4C6B]/10 text-[#3B4C6B]',
  },
  {
    href: '/dashboard/payments',
    title: 'Payments',
    desc: 'Configure COD, bKash, Nagad, Rocket, and SSLCommerz.',
    icon: CreditCard,
    tint: 'bg-[#4B6350]/10 text-[#4B6350]',
  },
  {
    href: '/dashboard/analytics',
    title: 'Analytics',
    desc: 'Monitor daily revenue trends, conversion, and top items.',
    icon: BarChart3,
    tint: 'bg-[#A67C2E]/12 text-[#8C641C]',
  },
  {
    href: '/dashboard/theme-studio',
    title: 'Theme Studio',
    desc: 'Customize storefront colors, typography, and layout blocks.',
    icon: Palette,
    tint: 'bg-[#B0708A]/12 text-[#8C4D68]',
  },
  {
    href: '/dashboard/settings',
    title: 'Settings',
    desc: 'Update your shop details, hero banner, and branding.',
    icon: Settings,
    tint: 'bg-[#5B5347]/10 text-[#5B5347]',
  },
]

export default function Overview() {
  const [shop, setShop] = useState(null)
  const [productCount, setProductCount] = useState(0)
  const [orderCount, setOrderCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [publishError, setPublishError] = useState(null)
  const [publishing, setPublishing] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)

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

      const { data, error } = await supabase
        .from('shops')
        .select('*')
        .eq('owner_id', user.id)
        .single()

      if (error || !data) {
        setError('No shop found. Please create one first.')
        setLoading(false)
        return
      }

      const [{ count: pCount }, { count: oCount }] = await Promise.all([
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('shop_id', data.id),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('shop_id', data.id),
      ])

      setShop(data)
      setProductCount(pCount || 0)
      setOrderCount(oCount || 0)
      setLoading(false)
    }

    loadShop()
  }, [router])

  const handleTogglePublish = async () => {
    if (!shop) return

    setPublishing(true)
    setPublishError(null)

    const supabase = createClient()

    const { data, error: updateError } = await supabase
      .from('shops')
      .update({
        is_published: !shop.is_published,
      })
      .eq('id', shop.id)
      .select()
      .single()

    setPublishing(false)

    if (updateError) {
      setPublishError(updateError.message)
      return
    }

    if (data) {
      setShop(data)
    }
  }

  const handleCopyShopUrl = () => {
    if (!shop || typeof window === 'undefined') return
    const fullUrl = `${window.location.origin}/shop/${shop.slug}`
    navigator.clipboard?.writeText(fullUrl)
    setCopiedUrl(true)
    setTimeout(() => setCopiedUrl(false), 2000)
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-[#E3D2B4]/70 rounded-xl" />
        <div className="h-28 bg-[#FBF6EC] border border-[#E3D2B4] rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-[#FBF6EC] border border-[#E3D2B4] rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="bg-[#FFFDF8] rounded-3xl shadow-xl border border-[#E3D2B4] px-8 py-9 max-w-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center mx-auto mb-4">
            <Store className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-[#241F1C] mb-2">{error}</p>
          <p className="text-xs text-[#6B6055] mb-5">
            Set up your storefront name and template to unlock your merchant dashboard.
          </p>
          <Link
            href="/create-shop"
            className="inline-flex items-center gap-2 bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
          >
            <span>Create Shop</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  const themeCustomized = Boolean(
    shop?.theme_config?.customized ||
      shop?.hero_image_url ||
      (shop?.theme_config?.preset && shop.theme_config.preset !== 'warm-market')
  )

  const paymentConfigured = Boolean(
    shop?.payment_config?.configured ||
      shop?.payment_config?.bkash?.enabled ||
      shop?.payment_config?.nagad?.enabled ||
      shop?.payment_config?.rocket?.enabled ||
      shop?.payment_config?.sslcommerz?.enabled ||
      shop?.payment_config?.cod?.max_amount != null
  )

  const onboardingSteps = [
    {
      id: 'shop',
      label: 'Shop Created',
      done: Boolean(shop),
      href: '/create-shop',
      cta: 'Setup',
    },
    {
      id: 'theme',
      label: 'Theme Customized',
      done: themeCustomized,
      href: '/dashboard/theme-studio',
      cta: 'Customize',
    },
    {
      id: 'product',
      label: 'First Product Added',
      done: productCount > 0,
      href: '/dashboard/products/new',
      cta: 'Add Product',
    },
    {
      id: 'payment',
      label: 'Payment Method Configured',
      done: paymentConfigured,
      href: '/dashboard/payments',
      cta: 'Configure',
    },
    {
      id: 'publish',
      label: 'Shop Published',
      done: Boolean(shop?.is_published),
      action: handleTogglePublish,
      cta: 'Publish',
    },
  ]

  const completedSteps = onboardingSteps.filter((s) => s.done).length
  const progressPercent = Math.round((completedSteps / onboardingSteps.length) * 100)

  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Hero Store Status Card */}
        <div className="bg-[#FFFDF8] rounded-3xl shadow-sm border border-[#E3D2B4] overflow-hidden">
          <div className="p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
                  Active Storefront
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    shop.is_published
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-[#E3D2B4]/70 text-[#5B5347]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      shop.is_published ? 'bg-emerald-600' : 'bg-[#8A7C63]'
                    }`}
                  />
                  {shop.is_published ? 'Published Live' : 'Draft Mode'}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#241F1C] tracking-tight">
                {shop.name}
              </h1>

              <div className="flex items-center gap-2 flex-wrap pt-1">
                <a
                  href={`/shop/${shop.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-medium bg-[#FBF6EC] border border-[#E3D2B4] hover:border-[#A6472F] text-[#A6472F] px-3 py-1.5 rounded-xl transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>/shop/{shop.slug}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyShopUrl}
                  className="inline-flex items-center gap-1.5 text-xs font-medium bg-[#FBF6EC] border border-[#E3D2B4] hover:border-[#A6472F]/50 text-[#5B5347] px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/dashboard/theme-studio"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DDCBAE] bg-[#FBF6EC] hover:bg-white text-sm font-medium text-[#241F1C] transition-colors"
              >
                <Palette className="w-4 h-4 text-[#A6472F]" />
                <span>Customize</span>
              </Link>
              <button
                onClick={handleTogglePublish}
                disabled={publishing}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50 ${
                  shop.is_published
                    ? 'bg-[#E3D2B4]/80 text-[#5B5347] hover:bg-[#DCC8A7]'
                    : 'bg-[#A6472F] text-[#FBF6EC] hover:bg-[#7C331F]'
                }`}
              >
                {publishing
                  ? 'Updating...'
                  : shop.is_published
                  ? 'Unpublish'
                  : 'Publish Shop'}
              </button>
            </div>
          </div>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-[#E3D2B4] bg-[#FBF6EC]/70 divide-y sm:divide-y-0 sm:divide-x divide-[#E3D2B4]">
            <div className="px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#8A7C63]">Total Products</p>
                <p className="text-2xl font-semibold text-[#241F1C] mt-0.5">
                  {productCount}
                </p>
              </div>
              <span className="w-10 h-10 rounded-xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center">
                <Package className="w-5 h-5" />
              </span>
            </div>

            <div className="px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#8A7C63]">Total Orders</p>
                <p className="text-2xl font-semibold text-[#241F1C] mt-0.5">
                  {orderCount}
                </p>
              </div>
              <span className="w-10 h-10 rounded-xl bg-[#3B4C6B]/10 text-[#3B4C6B] flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </span>
            </div>

            <div className="px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#8A7C63]">Launch Readiness</p>
                <p className="text-2xl font-semibold text-[#241F1C] mt-0.5">
                  {progressPercent}%
                </p>
              </div>
              <span className="w-10 h-10 rounded-xl bg-[#4B6350]/10 text-[#4B6350] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
            </div>
          </div>
        </div>

        {publishError && (
          <p className="text-sm text-[#A6472F] bg-[#A6472F]/10 border border-[#A6472F]/20 px-4 py-3 rounded-xl">
            {publishError}
          </p>
        )}

        {/* Store Setup Checklist */}
        <div className="bg-[#FFFDF8] rounded-3xl shadow-sm border border-[#E3D2B4] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-semibold text-base text-[#241F1C]">
                Store Setup Checklist
              </h2>
              <p className="text-xs text-[#6B6055] mt-0.5">
                {completedSteps} of {onboardingSteps.length} steps completed
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#A6472F]/10 text-[#A6472F]">
              {progressPercent}% complete
            </span>
          </div>

          <div className="h-2 rounded-full bg-[#E3D2B4]/70 overflow-hidden mb-5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#A6472F] to-[#C96B4B] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {onboardingSteps.map((step) => (
              <div
                key={step.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                  step.done
                    ? 'border-[#E3D2B4]/70 bg-[#FBF6EC]/60'
                    : 'border-[#DDCBAE] bg-white shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      step.done
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-[#E3D2B4]/80 text-[#5B5347]'
                    }`}
                  >
                    {step.done ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#8A7C63]" />
                    )}
                  </span>
                  <span
                    className={`text-sm truncate ${
                      step.done
                        ? 'text-[#8A7C63] line-through'
                        : 'text-[#241F1C] font-medium'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>

                {!step.done &&
                  (step.href ? (
                    <Link
                      href={step.href}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#A6472F] hover:text-[#7C331F] shrink-0"
                    >
                      <span>{step.cta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={step.action}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#A6472F] hover:text-[#7C331F] shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      <span>{step.cta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>

        {/* Quick Navigation Bento Grid */}
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A7C63] mb-3.5 px-1">
            Manage Your Store
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {QUICK_ACTIONS.map((item) => {
              const Icon = item.icon
              return (
                <SpotlightCard
                  key={item.href}
                  href={item.href}
                  className="card-interactive group bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] hover:border-[#A6472F] shadow-warm-sm hover:shadow-warm-md p-5 block"
                >
                  <div className="flex flex-col justify-between gap-4 h-full">
                    <div>
                      <div className="flex items-center justify-between mb-3.5">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tint}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <ArrowRight className="w-4 h-4 text-[#B8AA90] group-hover:text-[#A6472F] group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <h3 className="text-base font-semibold text-[#241F1C] mb-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#6B6055] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </SpotlightCard>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
