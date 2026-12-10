'use client'

import { useStorefront } from "../StorefrontContext"
import { getDiscountInfo, isLowStock } from "@/utils/products"
import SpotlightCard from "@/components/ui/SpotlightCard"
import { ArrowRight, PackageOpen } from "lucide-react"

export default function ProductGrid({ products, slug, props }) {
  const { searchQuery, selectedCategory, clearFilters } = useStorefront()
  const columns = props?.columns || 4
  const colClass =
    { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" }[columns] ||
    "sm:grid-cols-4"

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
          className="rounded-3xl border px-8 py-14 text-center shadow-warm-sm"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
          }}
        >
          <PackageOpen
            className="w-8 h-8 mx-auto mb-3 opacity-60"
            style={{ color: "var(--color-muted)" }}
          />
          <p className="font-medium" style={{ color: "var(--color-text)" }}>
            No products available yet.
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--color-muted)" }}>
            Check back soon for new arrivals.
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div
          className="rounded-3xl border px-8 py-14 text-center shadow-warm-sm"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
          }}
        >
          <p className="mb-3 font-medium" style={{ color: "var(--color-muted)" }}>
            No products match your search{selectedCategory ? ` in "${selectedCategory}"` : ""}.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-semibold underline cursor-pointer"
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
              <SpotlightCard
                key={product.id}
                href={`/shop/${slug}/product/${product.id}`}
                spotlightColor="color-mix(in srgb, var(--color-accent) 18%, transparent)"
                className="card-interactive group rounded-2xl shadow-warm-sm hover:shadow-warm-lg block"
                style={{
                  backgroundColor: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="flex flex-col h-full">
                  <div className="aspect-[4/5] overflow-hidden relative">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center text-sm"
                        style={{
                          backgroundColor: "var(--color-border)",
                          color: "var(--color-muted)",
                        }}
                      >
                        No image
                      </div>
                    )}
                    {lowStock && (
                      <span
                        className="absolute top-3 left-3 text-[10px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full shadow-sm"
                        style={{
                          backgroundColor: "var(--color-bg)",
                          color: "var(--color-accent)",
                        }}
                      >
                        Low stock
                      </span>
                    )}
                    {hasDiscount && (
                      <span
                        className="absolute top-3 right-3 text-[10px] font-semibold px-2.5 py-1 rounded-full shadow-sm text-white"
                        style={{ backgroundColor: "var(--color-accent)" }}
                      >
                        -{discountPercent}%
                      </span>
                    )}
                  </div>
                  <div className="px-4 py-4 flex-1 flex flex-col justify-between">
                    <div>
                      {product.category && (
                        <p
                          className="text-[10px] font-semibold uppercase tracking-wider mb-1"
                          style={{ color: "var(--color-muted)" }}
                        >
                          {product.category}
                        </p>
                      )}
                      <h3
                        className="font-semibold text-sm leading-snug mb-2 line-clamp-1"
                        style={{ color: "var(--color-text)" }}
                      >
                        {product.name}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <p
                          className="text-base font-bold tracking-tight"
                          style={{ color: "var(--color-accent)" }}
                        >
                          <span
                            className="text-xs font-medium mr-0.5"
                            style={{ color: "var(--color-muted)" }}
                          >
                            ৳
                          </span>
                          {product.price}
                        </p>
                        {hasDiscount && (
                          <span
                            className="text-xs line-through"
                            style={{ color: "var(--color-muted)" }}
                          >
                            ৳{product.compare_at_price}
                          </span>
                        )}
                      </div>
                      <ArrowRight
                        className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0"
                        style={{ color: "var(--color-accent)" }}
                      />
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
