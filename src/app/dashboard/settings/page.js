'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { PRESETS, buildThemeConfig } from '@/theme/presets'

const THEME_COLORS = [
  { name: 'Terracotta', value: '#A6472F' },
  { name: 'Forest', value: '#4B6350' },
  { name: 'Indigo', value: '#3B4C6B' },
]

export default function Settings() {
  const [shop, setShop] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [savingTheme, setSavingTheme] = useState(false)
  const [pendingTheme, setPendingTheme] = useState(null)
  const [bannerFile, setBannerFile] = useState(null)
  const [bannerPreview, setBannerPreview] = useState(null)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [saveMessage, setSaveMessage] = useState(null)
  const router = useRouter()
  const bannerInputRef = useRef(null)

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

      if (error) {
        setError('No shop found. Please create one first.')
        setLoading(false)
        return
      }

      setShop(data)
      setLoading(false)
    }

    loadShop()
  }, [router])

  const handleBannerSelect = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setBannerFile(file)
    setBannerPreview(URL.createObjectURL(file))
  }

  const handleBannerCancel = () => {
    setBannerFile(null)
    setBannerPreview(null)
  }

  const handleBannerConfirm = async () => {
    if (!bannerFile) return

    setUploadingBanner(true)
    setSaveMessage(null)
    const supabase = createClient()

    const fileExt = bannerFile.name.split('.').pop()
    const fileName = `banner-${shop.id}-${Date.now()}.${fileExt}`

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(fileName, bannerFile)

    if (uploadError) {
      setUploadingBanner(false)
      return
    }

    const { data: publicUrlData } = supabase.storage
      .from('product-images')
      .getPublicUrl(fileName)

    const { data, error } = await supabase
      .from('shops')
      .update({ hero_image_url: publicUrlData.publicUrl })
      .eq('id', shop.id)
      .select()
      .single()

    setUploadingBanner(false)

    if (!error) {
      setShop(data)
      setBannerFile(null)
      setBannerPreview(null)
      setSaveMessage('Banner updated.')
    }
  }

  const currentAccent =
    shop?.theme_config?.palette?.accent || shop?.theme_color || '#A6472F'

  const handleThemeConfirm = async () => {
    if (!pendingTheme) return
    setSavingTheme(true)
    setSaveMessage(null)
    const supabase = createClient()

    const baseConfig =
      shop.theme_config && Object.keys(shop.theme_config).length > 0
        ? shop.theme_config
        : buildThemeConfig(PRESETS[0])

    const updatedThemeConfig = {
      ...baseConfig,
      customized: true,
      palette: {
        ...(baseConfig.palette || PRESETS[0].palette),
        accent: pendingTheme,
      },
    }

    const { data, error } = await supabase
      .from('shops')
      .update({
        theme_color: pendingTheme,
        theme_config: updatedThemeConfig,
      })
      .eq('id', shop.id)
      .select()
      .single()

    setSavingTheme(false)

    if (!error) {
      setShop(data)
      setPendingTheme(null)
      setSaveMessage('Storefront color updated.')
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
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0] px-4">
        <div className="bg-[#FBF6EC] rounded-2xl shadow-xl border border-[#E3D2B4] px-8 py-8 max-w-sm text-center">
          <p className="text-[#A6472F]">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
          Storefront Branding
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1 mb-6">
          Shop settings
        </h1>

        {saveMessage && (
          <p className="mb-5 text-sm text-[#2F6B4F] bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 px-4 py-2.5 rounded-xl">
            {saveMessage}
          </p>
        )}

        <div className="bg-[#FFFDF9] rounded-2xl shadow-warm-sm border border-[#E4D3B6] px-6 py-6 mb-6">
          <h2 className="font-semibold text-[#241F1C] mb-1">Shop banner</h2>
          <p className="text-sm text-[#6B6055] mb-4">
            Shown at the top of your storefront page.
          </p>

          {bannerPreview ? (
            <div>
              <img
                src={bannerPreview}
                alt="Banner preview"
                className="w-full h-36 object-cover rounded-xl mb-3 border border-[#E4D3B6]"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleBannerConfirm}
                  disabled={uploadingBanner}
                  className="btn-tactile bg-[#A6472F] hover:bg-[#84331F] disabled:opacity-50 text-[#FFFDF9] text-sm font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  {uploadingBanner ? 'Saving...' : 'Confirm banner'}
                </button>
                <button
                  onClick={handleBannerCancel}
                  disabled={uploadingBanner}
                  className="bg-[#FBF6EC] border border-[#E4D3B6] hover:border-[#A6472F]/50 text-[#5B5347] text-sm font-medium px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div>
              {shop.hero_image_url && (
                <img
                  src={shop.hero_image_url}
                  alt="Shop banner"
                  className="w-full h-36 object-cover rounded-xl mb-4 border border-[#E4D3B6]"
                />
              )}
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                onChange={handleBannerSelect}
                className="hidden"
              />
              <button
                onClick={() => bannerInputRef.current.click()}
                className="btn-tactile bg-[#FBF6EC] border border-[#DFCCA8] hover:border-[#A6472F] text-[#241F1C] text-sm font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
              >
                {shop.hero_image_url ? 'Change banner' : 'Upload banner'}
              </button>
            </div>
          )}
        </div>

        <div className="bg-[#FFFDF9] rounded-2xl shadow-warm-sm border border-[#E4D3B6] px-6 py-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="font-semibold text-[#241F1C] mb-1">Shop accent color</h2>
              <p className="text-sm text-[#6B6055]">
                Quickly update your storefront accent color, synced with Theme Studio.
              </p>
            </div>
            <Link
              href="/dashboard/theme-studio"
              className="text-xs font-medium text-[#A6472F] hover:underline whitespace-nowrap"
            >
              Open Theme Studio →
            </Link>
          </div>

          <div className="flex gap-4 mb-4">
            {THEME_COLORS.map((color) => (
              <button
                key={color.value}
                onClick={() => setPendingTheme(color.value)}
                className="flex flex-col items-center gap-1.5"
              >
                <span
                  style={{ backgroundColor: color.value }}
                  className={`w-10 h-10 rounded-full border-2 ${
                    (pendingTheme || currentAccent) === color.value
                      ? 'border-[#241F1C]'
                      : 'border-transparent'
                  }`}
                />
                <span className="text-xs text-[#8A7C63]">{color.name}</span>
              </button>
            ))}
          </div>

          {pendingTheme && pendingTheme !== currentAccent && (
            <div className="flex gap-3">
              <button
                onClick={handleThemeConfirm}
                disabled={savingTheme}
                className="bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                {savingTheme ? 'Saving...' : 'Confirm color'}
              </button>
              <button
                onClick={() => setPendingTheme(null)}
                disabled={savingTheme}
                className="bg-[#E3D2B4] hover:bg-[#DDCBAE] text-[#5B5347] text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
