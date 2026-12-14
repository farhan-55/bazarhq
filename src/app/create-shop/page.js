'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { SHOP_TEMPLATES } from '@/utils/templates'
import { getThemeConfigForTemplate } from '@/theme/presets'
import { ArrowRight, Check, Globe, Sparkles, Store } from 'lucide-react'

function CreateShopForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [shopName, setShopName] = useState('')
  const [slug, setSlug] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState(() => {
    const fromQuery = searchParams.get('template')
    const fromStorage =
      typeof window !== 'undefined'
        ? localStorage.getItem('bazarhq_pending_template')
        : null
    const candidate = fromQuery || fromStorage || ''
    return SHOP_TEMPLATES.some((t) => t.slug === candidate) ? candidate : ''
  })
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleNameChange = (value) => {
    setShopName(value)
    const generatedSlug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
    setSlug(generatedSlug)
  }

  const handleCreateShop = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      setError('You must be logged in to create a shop.')
      setLoading(false)
      return
    }

    const [{ data: existingShop }, { data: profile }] = await Promise.all([
      supabase.from('shops').select('id').eq('owner_id', user.id).maybeSingle(),
      supabase.from('profiles').select('is_suspended').eq('id', user.id).single(),
    ])
    if (profile?.is_suspended) {
      setError('Suspended merchant accounts cannot create shops.')
      setLoading(false)
      return
    }
    if (existingShop) {
      setError('Your account already has a shop.')
      setLoading(false)
      return
    }

    const { themeColor, themeConfig } = getThemeConfigForTemplate(selectedTemplate)

    const { error: insertError } = await supabase
      .from('shops')
      .insert({
        owner_id: user.id,
        name: shopName,
        slug: slug,
        theme_color: themeColor,
        theme_config: themeConfig,
      })
      .select()
      .single()

    setLoading(false)

    if (insertError) {
      if (insertError.code === '23505') {
        setError('This shop URL is already taken. Try a different name.')
      } else {
        setError(insertError.message)
      }
      return
    }

    localStorage.removeItem('bazarhq_pending_template')
    router.push('/dashboard')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4 py-10">
      <div className="w-full max-w-lg bg-[#FFFDF8] rounded-3xl shadow-xl border border-[#E3D2B4] overflow-hidden animate-fade-up">
        <div className="h-1.5 bg-gradient-to-r from-[#A6472F] via-[#C96B4B] to-[#E3D2B4]" />
        <div className="px-7 sm:px-9 py-8">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#A6472F]" />
              BazarHQ · Setup
            </span>
            <span className="text-xs font-medium text-[#6B6055] bg-[#F7EFE0] border border-[#E3D2B4] px-2.5 py-0.5 rounded-full">
              Step 2 of 2
            </span>
          </div>

          <h1 className="font-display text-3xl leading-tight text-[#241F1C] mb-1.5">
            Name your shop
          </h1>
          <p className="text-sm text-[#6B6055] mb-7">
            This becomes your shop&apos;s public identity and storefront URL.
          </p>

          <form onSubmit={handleCreateShop} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-[#5B5347] mb-1.5">
                Shop name
              </label>
              <div className="relative">
                <Store className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  required
                  placeholder="Rahim's Leather Studio"
                  className="w-full bg-[#FBF6EC] border border-[#DDCBAE] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/15 outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                />
              </div>
              {slug && (
                <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F7EFE0] border border-[#E3D2B4] text-xs text-[#6B6055]">
                  <Globe className="w-3.5 h-3.5 text-[#A6472F]" />
                  <span>Storefront URL:</span>
                  <span className="font-mono font-semibold text-[#A6472F]">
                    /shop/{slug}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5B5347] mb-2">
                Starter template
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SHOP_TEMPLATES.map((template) => {
                  const active = selectedTemplate === template.slug
                  return (
                    <button
                      key={template.slug}
                      type="button"
                      onClick={() => setSelectedTemplate(active ? '' : template.slug)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[#A6472F] bg-[#A6472F]/10 text-[#241F1C] shadow-xs'
                          : 'border-[#E3D2B4] bg-[#FBF6EC] text-[#5B5347] hover:border-[#A6472F]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: template.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{template.name}</p>
                          <p className="text-[10px] text-[#8A7C63] truncate">
                            {template.tagline}
                          </p>
                        </div>
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-[#A6472F] shrink-0" />}
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-[#8A7C63] mt-2">
                You can customize colors, fonts, and layout anytime in Theme Studio.
              </p>
            </div>

            {error && (
              <p className="text-sm text-[#A6472F] bg-[#A6472F]/10 border border-[#A6472F]/20 px-3.5 py-2.5 rounded-xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !slug}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-semibold text-sm py-3 rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
            >
              <span>{loading ? 'Creating shop…' : 'Create shop'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function CreateShop() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
          <p className="text-[#8A7C63]">Loading...</p>
        </div>
      }
    >
      <CreateShopForm />
    </Suspense>
  )
}
