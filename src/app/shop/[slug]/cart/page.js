'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { getCartItemKey, normalizeVariants } from '@/utils/products'
import { resolveProductImage } from '@/utils/media'
import { formatCurrency } from '@/utils/format'
import ProductImageFallback from '@/components/ui/ProductImageFallback'
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'

function readCart(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    localStorage.removeItem(key)
    return []
  }
}

function reconcileItem(item, product) {
  const variants = normalizeVariants(product.variants)
  let maxStock = Number(product.stock_quantity || 0)
  let price = Number(product.price || 0)
  if (variants.length) {
    const selected = new Map(String(item.selected_variant || '').split(', ').map((p) => {
      const at = p.indexOf(': ')
      return at > 0 ? [p.slice(0, at), p.slice(at + 2)] : ['', '']
    }))
    const options = variants.map((group) =>
      group.options.find((option) => option.value === selected.get(group.name))
    )
    if (options.some((option) => !option)) return null
    maxStock = Math.min(maxStock, ...options.map((option) => Number(option.stock || 0)))
    options.forEach((option) => {
      if (option.price !== null && option.price !== undefined) price = Number(option.price)
    })
  }
  if (maxStock <= 0) return null
  return { ...item, name: product.name, price, maxStock, quantity: Math.min(item.quantity, maxStock) }
}

export default function Cart() {
  const { slug } = useParams()
  const [cart, setCart] = useState([])
  const [accent, setAccent] = useState('#A6472F')
  const [loaded, setLoaded] = useState(false)

  const cartKey = `cart_${slug}`

  useEffect(() => {
    const load = async () => {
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

      const existingCart = readCart(cartKey)
      const ids = [...new Set(existingCart.map((item) => item.id).filter(Boolean))]
      let nextCart = []
      if (shop && ids.length) {
        const { data: products } = await supabase
          .from('products')
          .select('id, name, price, stock_quantity, variants, status')
          .eq('shop_id', shop.id)
          .eq('status', 'active')
          .in('id', ids)
        const byId = new Map((products || []).map((product) => [product.id, product]))
        nextCart = existingCart
          .map((item) => byId.has(item.id) ? reconcileItem(item, byId.get(item.id)) : null)
          .filter(Boolean)
      }
      localStorage.setItem(cartKey, JSON.stringify(nextCart))
      setCart(nextCart)
      setLoaded(true)
    }

    load()
  }, [cartKey, slug])

  const updateQuantity = (itemKey, newQuantity) => {
    if (newQuantity < 1) return
    const updatedCart = cart.map((item) =>
      getCartItemKey(item) === itemKey
        ? { ...item, quantity: Math.min(newQuantity, item.maxStock || newQuantity) }
        : item
    )
    setCart(updatedCart)
    localStorage.setItem(cartKey, JSON.stringify(updatedCart))
    window.dispatchEvent(new Event('bazarhq-cart-updated'))
  }

  const removeItem = (itemKey) => {
    const updatedCart = cart.filter((item) => getCartItemKey(item) !== itemKey)
    setCart(updatedCart)
    localStorage.setItem(cartKey, JSON.stringify(updatedCart))
    window.dispatchEvent(new Event('bazarhq-cart-updated'))
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7EFE0]">
        <p className="text-[#8A7C63]">Loading...</p>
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
        style={{ backgroundColor: `color-mix(in srgb, ${accent} 14%, #FFFDF9)` }}
        className="border-b border-[#E4D3B6] px-4 sm:px-6 py-4 flex items-center justify-between gap-4 backdrop-blur-md"
      >
        <Link
          href={`/shop/${slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B5347] hover:text-[var(--accent)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continue shopping</span>
        </Link>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#8A7C63]">
          Shopping Cart
        </span>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <h1 className="font-display text-3xl font-semibold text-[#241F1C] mb-6">Your cart</h1>

        {cart.length === 0 ? (
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] shadow-warm-sm px-8 py-14 text-center">
            <ShoppingBag className="w-8 h-8 text-[#B8AA90] mx-auto mb-3" />
            <p className="text-[#241F1C] font-medium mb-2">Your cart is empty.</p>
            <p className="text-xs text-[#8A7C63] mb-5">
              Discover items in this shop and add them to your cart.
            </p>
            <Link
              href={`/shop/${slug}`}
              className="btn-tactile inline-flex items-center gap-1.5 text-sm font-semibold text-white px-5 py-2.5 rounded-xl shadow-warm-sm"
              style={{ backgroundColor: accent }}
            >
              <span>Browse products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3 mb-6">
              {cart.map((item) => {
                const itemKey = getCartItemKey(item)
                const imgSrc = resolveProductImage(item)
                return (
                  <div
                    key={itemKey}
                    className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-4 flex items-center gap-4"
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={item.name}
                        className="w-16 h-16 object-cover rounded-xl border border-[#E4D3B6] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#E4D3B6] shrink-0">
                        <ProductImageFallback name={item.name} compact />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-[#241F1C] truncate">{item.name}</h3>
                      {item.selected_variant && (
                        <p className="text-xs text-[#8A7C63] mt-0.5">{item.selected_variant}</p>
                      )}
                      <p className="text-sm font-bold mt-1" style={{ color: accent }}>
                        {formatCurrency(item.price)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 bg-[#FBF6EC] border border-[#E4D3B6] rounded-xl p-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(itemKey, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 rounded-lg text-[#5B5347] hover:bg-[#E4D3B6]/60 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold text-[#241F1C]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(itemKey, item.quantity + 1)}
                        disabled={item.quantity >= (item.maxStock || Infinity)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 rounded-lg text-[#5B5347] hover:bg-[#E4D3B6]/60 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(itemKey)}
                      aria-label="Remove item"
                      className="p-2 rounded-xl text-[#8A7C63] hover:text-[#A6472F] hover:bg-[#A6472F]/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm p-5 flex items-center justify-between mb-5">
              <span className="font-medium text-[#5B5347]">Order Total</span>
              <span className="text-2xl font-bold" style={{ color: accent }}>
                {formatCurrency(total, { forceDecimals: true })}
              </span>
            </div>

            <Link
              href={`/shop/${slug}/checkout`}
              style={{ backgroundColor: accent }}
              className="btn-tactile flex items-center justify-center gap-2 w-full text-[#FFFDF9] font-semibold py-3.5 rounded-xl shadow-warm-md"
            >
              <span>Proceed to checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
