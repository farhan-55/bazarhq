'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { SHOP_TEMPLATES } from '@/utils/templates'
import { getThemeConfigForTemplate } from '@/theme/presets'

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
    <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4 py-8">
      <div className="w-full max-w-md bg-[#FBF6EC] rounded-2xl shadow-xl border border-[#E3D2B4] px-8 py-8">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-medium mb-3">
          BazarHQ · Setup
        </p>
        <h1 className="text-[28px] leading-tight text-[#241F1C] mb-1 font-semibold">
          Name your shop
        </h1>
        <p className="text-sm text-[#6B6055] mb-6">
          This becomes your shop&apos;s web address.
        </p>

        <form onSubmit={handleCreateShop} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#5B5347] mb-1.5">
              Shop name
            </label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => handleNameChange(e.target.value)}
              required
              placeholder="Rahim's Leather"
              className="w-full bg-transparent border-b-2 border-[#DDCBAE] focus:border-[#A6472F] outline-none py-2 text-[#241F1C] placeholder:text-[#B8AA90] transition-colors"
            />
          </div>

          {slug && (
            <p className="text-xs text-[#8A7C63]">
              Your shop URL:{' '}
              <span className="font-medium text-[#A6472F]">
                /shop/{slug}
              </span>
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-[#5B5347] mb-2">
              Starter template
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SHOP_TEMPLATES.map((template) => {
                const active = selectedTemplate === template.slug
                return (
                  <button
                    key={template.slug}
                    type="button"
                    onClick={() => setSelectedTemplate(active ? '' : template.slug)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-[#A6472F] bg-[#A6472F]/10 text-[#241F1C] font-semibold'
                        : 'border-[#E3D2B4] bg-white/50 text-[#5B5347] hover:border-[#A6472F]/60'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: template.color }}
                    />
                    <span className="truncate">{template.name}</span>
                  </button>
                )
              })}
            </div>
            <p className="text-[11px] text-[#8A7C63] mt-1.5">
              You can customize colors, fonts, and layout anytime in Theme Studio.
            </p>
          </div>

          {error && (
            <p className="text-sm text-[#A6472F] bg-[#A6472F]/10 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !slug}
            className="w-full bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-medium tracking-wide py-2.5 rounded-lg transition-colors"
          >
            {loading ? 'Creating shop…' : 'Create shop'}
          </button>
        </form>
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
