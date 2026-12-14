'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import {
  buildVariantLabel,
  getDiscountInfo,
  normalizeVariants,
} from '@/utils/products'
import { resolveProductGallery, resolveProductImage } from '@/utils/media'
import { formatCurrency } from '@/utils/format'
import ProductImageFallback from '@/components/ui/ProductImageFallback'
import { ArrowLeft, Check, ShoppingBag } from 'lucide-react'

export default function ProductDetail() {
  const { slug, id } = useParams()
  const router = useRouter()
  const [product, setProduct] = useState(null)
  const [accent, setAccent] = useState('#A6472F')
  const [activeImage, setActiveImage] = useState(null)
  const [selectedOptions, setSelectedOptions] = useState({})
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    const loadProduct = async () => {
      const supabase = createClient()

      const { data: shop } = await supabase
        .from('shops')
        .select('id, theme_color, theme_config')
        .eq('slug', slug)
        .eq('is_published', true)
        .single()

      const accentColor = shop?.theme_config?.palette?.accent || shop?.theme_color
      if (accentColor) {
        setAccent(accentColor)
      }

      if (!shop) {
        router.push(`/shop/${slug}`)
        return
      }

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .eq('shop_id', shop.id)
        .eq('status', 'active')
        .single()

      if (error || !data) {
        router.push(`/shop/${slug}`)
        return
      }

      setProduct(data)
      const images = resolveProductGallery(data)
      setActiveImage(images[0] || null)
      setLoading(false)
    }

    loadProduct()
  }, [id, slug, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
      </div>
    )
  }

  const variants = normalizeVariants(product.variants)
  const hasVariants = variants.length > 0
  const allVariantsSelected =
    !hasVariants || variants.every((g) => Boolean(selectedOptions[g.name]))

  let effectivePrice = Number(product.price)
  let effectiveStock = Number(product.stock_quantity ?? 0)

  if (hasVariants) {
    const matchedOptions = variants
      .map((g) => g.options.find((o) => o.value === selectedOptions[g.name]))
      .filter(Boolean)

    matchedOptions.forEach((opt) => {
      if (opt.price !== null && opt.price !== undefined && !Number.isNaN(Number(opt.price))) {
        effectivePrice = Number(opt.price)
      }
    })

    if (allVariantsSelected && matchedOptions.length > 0) {
      effectiveStock = Math.min(...matchedOptions.map((o) => Number(o.stock ?? 0)))
    }
  }

  const { hasDiscount, discountPercent } = getDiscountInfo(
    effectivePrice,
    product.compare_at_price
  )

  const outOfStock = effectiveStock <= 0
  const selectedVariantLabel = hasVariants && allVariantsSelected
    ? buildVariantLabel(variants, selectedOptions)
    : null

  const handleSelectOption = (groupName, value) => {
    setSelectedOptions((prev) => ({ ...prev, [groupName]: value }))
    setQuantity(1)
  }

  const handleAddToCart = () => {
    if (!allVariantsSelected || outOfStock) return
    const cartKey = `cart_${slug}`
    let existingCart = []
    try {
      const parsed = JSON.parse(localStorage.getItem(cartKey) || '[]')
      existingCart = Array.isArray(parsed) ? parsed : []
    } catch {
      localStorage.removeItem(cartKey)
    }

    const existingItemIndex = existingCart.findIndex(
      (item) =>
        item.id === product.id &&
        (item.selected_variant || null) === (selectedVariantLabel || null)
    )

    if (existingItemIndex > -1) {
      existingCart[existingItemIndex].quantity += quantity
      existingCart[existingItemIndex].price = effectivePrice
    } else {
      existingCart.push({
        id: product.id,
        name: product.name,
        price: effectivePrice,
        selected_variant: selectedVariantLabel,
        image_url: resolveProductImage(product),
        quantity,
      })
    }

    localStorage.setItem(cartKey, JSON.stringify(existingCart))
    window.dispatchEvent(new Event('bazarhq-cart-updated'))
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  const images = resolveProductGallery(product)

  const buttonDisabled = !allVariantsSelected || outOfStock
  const buttonLabel = !allVariantsSelected
    ? 'Select options'
    : outOfStock
    ? 'Out of stock'
    : added
    ? 'Added to cart'
    : 'Add to cart'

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
        style={{ backgroundColor: `color-mix(in srgb, ${accent} 14%, #FFFDF9)` }}
        className="border-b border-[#E4D3B6] px-4 sm:px-6 py-4 flex items-center justify-between backdrop-blur-md"
      >
        <Link
          href={`/shop/${slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B5347] hover:text-[var(--accent)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to shop</span>
        </Link>
        <Link
          href={`/shop/${slug}/cart`}
          className="btn-tactile inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-1.5 rounded-xl text-white shadow-xs"
          style={{ backgroundColor: accent }}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>View cart</span>
        </Link>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] shadow-warm-md p-5 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.name}
                className="w-full aspect-square object-cover rounded-2xl border border-[#E4D3B6]"
              />
            ) : (
              <div className="w-full aspect-square rounded-2xl overflow-hidden border border-[#E4D3B6]">
                <ProductImageFallback category={product.category} name={product.name} />
              </div>
            )}

            {images.length > 1 && (
              <div className="flex gap-2 mt-3">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(img)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 ${
                      activeImage === img ? 'border-[var(--accent)]' : 'border-[#E3D2B4]'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h1 className="text-2xl font-semibold text-[#241F1C] mb-2">{product.name}</h1>

            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <p className="text-2xl font-bold" style={{ color: accent }}>
                {formatCurrency(effectivePrice)}
              </p>
              {hasDiscount && (
                <>
                  <span className="text-base text-[#8A7C63] line-through">
                    {formatCurrency(product.compare_at_price)}
                  </span>
                  <span
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: accent }}
                  >
                    Save {discountPercent}%
                  </span>
                </>
              )}
            </div>

            {product.description && (
              <p className="text-[#6B6055] mb-6">{product.description}</p>
            )}

            {product.category && (
              <p className="text-xs text-[#8A7C63] mb-4">Category: {product.category}</p>
            )}

            {/* Variant selectors */}
            {hasVariants && (
              <div className="space-y-4 mb-6">
                {variants.map((group) => (
                  <div key={group.name}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#5B5347] mb-2">
                      {group.name}
                      {selectedOptions[group.name] ? `: ${selectedOptions[group.name]}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.options.map((opt) => {
                        const isSelected = selectedOptions[group.name] === opt.value
                        const optOutOfStock = Number(opt.stock ?? 0) <= 0
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectOption(group.name, opt.value)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              optOutOfStock ? 'opacity-50' : ''
                            }`}
                            style={
                              isSelected
                                ? {
                                    backgroundColor: accent,
                                    borderColor: accent,
                                    color: '#FBF6EC',
                                  }
                                : {
                                    backgroundColor: '#FBF6EC',
                                    borderColor: '#DDCBAE',
                                    color: '#241F1C',
                                  }
                            }
                          >
                            {opt.value}
                            {opt.price !== null && opt.price !== undefined ? ` (${formatCurrency(opt.price)})` : ''}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-[#8A7C63] mb-6">
              {hasVariants && !allVariantsSelected ? (
                'Select options to check availability'
              ) : outOfStock ? (
                <span className="text-red-600 font-medium">Out of stock</span>
              ) : (
                `${effectiveStock} in stock`
              )}
            </p>

            {allVariantsSelected && !outOfStock && (
              <div className="flex items-center gap-3 mb-6">
                <label className="text-sm text-[#5B5347]">Quantity</label>
                <input
                  type="number"
                  min="1"
                  max={effectiveStock}
                  value={quantity}
                  onChange={(e) => {
                    const val = Math.max(
                      1,
                      Math.min(effectiveStock, parseInt(e.target.value, 10) || 1)
                    )
                    setQuantity(val)
                  }}
                  className="w-16 bg-transparent border-b-2 border-[#DDCBAE] focus:border-[var(--accent)] outline-none py-1 text-center text-[#241F1C]"
                />
              </div>
            )}

            <button
              onClick={handleAddToCart}
              disabled={buttonDisabled}
              style={{ backgroundColor: buttonDisabled ? '#DFCCA8' : accent }}
              className="btn-tactile w-full inline-flex items-center justify-center gap-2 text-[#FFFDF9] font-semibold py-3.5 rounded-xl shadow-warm-sm disabled:cursor-not-allowed cursor-pointer"
            >
              {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
              <span>{buttonLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
