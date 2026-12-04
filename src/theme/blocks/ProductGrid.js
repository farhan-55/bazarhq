'use client'

import Link from "next/link"
import { useStorefront } from "../StorefrontContext"
import { getDiscountInfo, isLowStock } from "@/utils/products"

export default function ProductGrid({ products, slug, props }) {
  const { searchQuery, selectedCategory, clearFilters } = useStorefront()
  const columns = props?.columns || 4
  const colClass = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" }[columns] || "sm:grid-cols-4"

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredProducts = (products || []).filter((product) => {
    const matchesCategory =
      !selectedCategory || product.category === selectedCategory
    const matchesSearch =
      !normalizedQuery ||
      product.name?.toLowerCase().includes(normalizedQuery) ||
      product.description?.toLowerCase().includes(normalizedQuery) ||
      product.category?.toLowerCase().includes(normalizedQuery)
    return matchesCategory && matchesSearch
  })

  const hasFilters = Boolean(normalizedQuery || selectedCategory)

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {!products || products.length === 0 ? (
        <div
          className="rounded-2xl border px-8 py-12 text-center shadow-sm"
          style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}
        >
          <p style={{ color: "var(--color-muted)" }}>No products available yet.</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div
          className="rounded-2xl border px-8 py-12 text-center shadow-sm"
          style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}
        >
          <p className="mb-3" style={{ color: "var(--color-muted)" }}>
            No products match your search{selectedCategory ? ` in "${selectedCategory}"` : ""}.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-medium underline cursor-pointer"
              style={{ color: "var(--color-accent)" }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className={`grid grid-cols-2 ${colClass} gap-4 sm:gap-6`}>
          {filteredProducts.map((product) => {
            const { hasDiscount, discountPercent } = getDiscountInfo(
              product.price,
              product.compare_at_price
            )
            const lowStock = isLowStock(product) && product.stock_quantity > 0

            return (
              <Link
                key={product.id}
                href={`/shop/${slug}/product/${product.id}`}
                className="group rounded-2xl overflow-hidden bg-white shadow-sm hover:shadow-xl transition-all duration-300"
                style={{
                  backgroundColor: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="aspect-[4/5] overflow-hidden relative">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ease-out"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-sm"
                      style={{ backgroundColor: "var(--color-border)", color: "var(--color-muted)" }}
                    >
                      No image
                    </div>
                  )}
                  {lowStock && (
                    <span
                      className="absolute top-3 left-3 text-[10px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full shadow-sm"
                      style={{ backgroundColor: "var(--color-bg)", color: "var(--color-accent)" }}
                    >
                      Low stock
                    </span>
                  )}
                  {hasDiscount && (
                    <span
                      className="absolute top-3 right-3 text-[10px] font-semibold px-2 py-0.5 rounded-full shadow-sm text-white"
                      style={{ backgroundColor: "var(--color-accent)" }}
                    >
                      -{discountPercent}%
                    </span>
                  )}
                </div>
                <div className="px-4 py-4">
                  {product.category && (
                    <p
                      className="text-[10px] font-semibold uppercase tracking-wider mb-1.5"
                      style={{ color: "var(--color-muted)" }}
                    >
                      {product.category}
                    </p>
                  )}
                  <h3
                    className="font-medium text-sm leading-snug mb-2 line-clamp-1"
                    style={{ color: "var(--color-text)" }}
                  >
                    {product.name}
                  </h3>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <p className="text-base font-semibold tracking-tight" style={{ color: "var(--color-accent)" }}>
                      <span className="text-xs font-normal align-top mr-0.5" style={{ color: "var(--color-muted)" }}>Tk</span>
                      {product.price}
                    </p>
                    {hasDiscount && (
                      <span className="text-xs line-through" style={{ color: "var(--color-muted)" }}>
                        Tk {product.compare_at_price}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
