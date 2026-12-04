export function getDiscountInfo(price, compareAtPrice) {
  const p = Number(price)
  const cap = Number(compareAtPrice)
  if (!cap || Number.isNaN(cap) || Number.isNaN(p) || cap <= p || p < 0) {
    return { hasDiscount: false, discountPercent: 0 }
  }
  const discountPercent = Math.round(((cap - p) / cap) * 100)
  return {
    hasDiscount: discountPercent > 0,
    discountPercent,
  }
}

export function normalizeVariants(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((g) => g && typeof g === 'object' && String(g.name || '').trim())
    .map((g) => ({
      name: String(g.name).trim(),
      options: Array.isArray(g.options)
        ? g.options
            .filter((o) => o && typeof o === 'object' && String(o.value || '').trim())
            .map((o) => ({
              value: String(o.value).trim(),
              price:
                o.price !== '' && o.price !== null && o.price !== undefined
                  ? Number(o.price)
                  : null,
              stock: Math.max(0, parseInt(o.stock, 10) || 0),
            }))
        : [],
    }))
    .filter((g) => g.options.length > 0)
}

export function computeVariantsTotalStock(variants) {
  const normalized = normalizeVariants(variants)
  if (normalized.length === 0) return null
  if (normalized.length === 1) {
    return normalized[0].options.reduce((sum, opt) => sum + (Number(opt.stock) || 0), 0)
  }
  // If multiple variant groups exist, use the minimum group total so total stock reflects bottlenecked options
  const groupTotals = normalized.map((g) =>
    g.options.reduce((sum, opt) => sum + (Number(opt.stock) || 0), 0)
  )
  return Math.min(...groupTotals)
}

export function isLowStock(product) {
  const threshold =
    product?.low_stock_threshold !== null && product?.low_stock_threshold !== undefined
      ? Number(product.low_stock_threshold)
      : 5
  const qty = Number(product?.stock_quantity ?? 0)
  return qty < threshold
}

export function getCartItemKey(item) {
  return `${item.id}::${item.selected_variant || ''}`
}

export function buildVariantLabel(variants, selections) {
  return variants
    .map((g) => `${g.name}: ${selections[g.name] || ''}`)
    .join(', ')
}
