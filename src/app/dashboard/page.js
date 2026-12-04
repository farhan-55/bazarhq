'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'

export default function Overview() {
  const [shop, setShop] = useState(null)
  const [productCount, setProductCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [publishError, setPublishError] = useState(null)
  const [publishing, setPublishing] = useState(false)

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

      const { count } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('shop_id', data.id)

      setShop(data)
      setProductCount(count || 0)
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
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
    <div className="min-h-screen bg-[#F7EFE0] px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-medium">
          BazarHQ · Dashboard
        </p>

        <h1 className="text-[28px] font-semibold text-[#241F1C] mt-2 mb-6">
          {shop.name}
        </h1>

        <div className="bg-[#FBF6EC] rounded-2xl shadow-md border border-[#E3D2B4] px-6 py-5 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <a
              href={`/shop/${shop.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#A6472F] font-medium hover:underline"
            >
              /shop/{shop.slug}
            </a>

            <div className="mt-3">
              <span
                className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                  shop.is_published
                    ? 'bg-green-100 text-green-700'
                    : 'bg-[#E3D2B4] text-[#6B6055]'
                }`}
              >
                {shop.is_published ? 'Published' : 'Not Published'}
              </span>
            </div>
          </div>

          <button
            onClick={handleTogglePublish}
            disabled={publishing}
            className={`px-5 py-2.5 rounded-lg font-medium transition disabled:opacity-50 ${
              shop.is_published
                ? 'bg-[#E3D2B4] text-[#5B5347] hover:bg-[#DCC8A7]'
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

        {publishError && (
          <p className="mb-6 text-sm text-[#A6472F] bg-[#A6472F]/10 px-4 py-2.5 rounded-xl">
            {publishError}
          </p>
        )}

        {/* Onboarding Progress Checklist (M1) */}
        <div className="bg-[#FBF6EC] rounded-2xl shadow-md border border-[#E3D2B4] p-5 sm:p-6 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-semibold text-[#241F1C]">
                Store Setup Checklist
              </h2>
              <p className="text-xs text-[#6B6055]">
                {completedSteps} of {onboardingSteps.length} steps completed
              </p>
            </div>
            <span className="text-sm font-semibold text-[#A6472F]">
              {progressPercent}%
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-[#E3D2B4]/70 overflow-hidden mb-4">
            <div
              className="h-full rounded-full bg-[#A6472F] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="space-y-2">
            {onboardingSteps.map((step) => (
              <div
                key={step.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E3D2B4]/80 bg-white/50 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      step.done
                        ? 'bg-green-100 text-green-700'
                        : 'bg-[#E3D2B4] text-[#5B5347]'
                    }`}
                  >
                    {step.done ? '✓' : ''}
                  </span>
                  <span
                    className={`text-sm ${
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
                      className="text-xs font-medium text-[#A6472F] hover:underline shrink-0"
                    >
                      {step.cta} →
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={step.action}
                      className="text-xs font-medium text-[#A6472F] hover:underline shrink-0 disabled:opacity-50"
                    >
                      {step.cta} →
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Link
            href="/dashboard/products"
            className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] shadow-md p-6 hover:border-[#A6472F] transition"
          >
            <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
              📦 Products
            </h2>

            <p className="text-sm text-[#6B6055]">
              Add, edit and manage products in your store.
            </p>
          </Link>

          <Link
            href="/dashboard/orders"
            className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] shadow-md p-6 hover:border-[#A6472F] transition"
          >
            <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
              🛒 Orders
            </h2>

            <p className="text-sm text-[#6B6055]">
              View customer orders and update their status.
            </p>
          </Link>

          <Link
            href="/dashboard/payments"
            className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] shadow-md p-6 hover:border-[#A6472F] transition"
          >
            <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
              💳 Payments
            </h2>

            <p className="text-sm text-[#6B6055]">
              Configure COD, bKash, Nagad, Rocket, and SSLCommerz.
            </p>
          </Link>

          <Link
            href="/dashboard/analytics"
            className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] shadow-md p-6 hover:border-[#A6472F] transition"
          >
            <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
              📈 Analytics
            </h2>

            <p className="text-sm text-[#6B6055]">
              Monitor visitors, sales and shop performance.
            </p>
          </Link>

          <Link
            href="/dashboard/settings"
            className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] shadow-md p-6 hover:border-[#A6472F] transition"
          >
            <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
              ⚙️ Settings
            </h2>

            <p className="text-sm text-[#6B6055]">
              Update your shop information, banner and branding.
            </p>
          </Link>

          <Link
            href="/dashboard/theme-studio"
            className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] shadow-md p-6 hover:border-[#A6472F] transition"
          >
            <h2 className="text-lg font-semibold text-[#241F1C] mb-2">
              🎨 Theme Studio
            </h2>

            <p className="text-sm text-[#6B6055]">
              Customize your storefront colors, typography, and layout blocks.
            </p>
          </Link>
        </div>
      </div>
    </div>
  )
}
