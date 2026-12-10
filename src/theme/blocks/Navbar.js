'use client'

import { useEffect, useState } from "react"
import Link from "next/link"
import { useStorefront } from "../StorefrontContext"
import { Search, ShoppingBag, Truck, X } from "lucide-react"

export default function Navbar({ shop, slug, props }) {
  const logoUrl = props?.logoUrl
  const showSearch = props?.showSearch !== false
  const { searchQuery, setSearchQuery, cartCount } = useStorefront()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-30 border-b px-4 sm:px-6 transition-all duration-200 backdrop-blur-md ${
        scrolled ? "py-2.5 shadow-warm-md" : "py-3.5 shadow-xs"
      }`}
      style={{
        backgroundColor: scrolled
          ? "color-mix(in srgb, var(--color-surface) 94%, transparent)"
          : "color-mix(in srgb, var(--color-surface) 88%, transparent)",
        borderColor: "var(--color-border)",
      }}
    >
      <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3 sm:gap-6">
        <Link href={`/shop/${slug}`} className="flex items-center gap-2.5 shrink-0 group">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={shop.name}
              className="h-9 w-9 rounded-xl object-cover shadow-xs border transition-transform group-hover:scale-105"
              style={{ borderColor: "var(--color-border)" }}
            />
          ) : (
            <span
              className="h-9 w-9 rounded-xl flex items-center justify-center text-white font-semibold text-sm shadow-xs transition-transform group-hover:scale-105"
              style={{ backgroundColor: "var(--color-accent)" }}
            >
              {(shop.name || "S").charAt(0).toUpperCase()}
            </span>
          )}
          <span
            className="text-base sm:text-lg font-semibold tracking-tight"
            style={{ color: "var(--color-text)" }}
          >
            {shop.name}
          </span>
        </Link>

        <div className="ml-auto sm:order-3 flex items-center gap-2.5 sm:gap-3 shrink-0">
          <Link
            href={`/shop/${slug}/track`}
            className="btn-tactile inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 py-2 rounded-xl border"
            style={{
              color: "var(--color-text)",
              borderColor: "var(--color-border)",
              backgroundColor: "var(--color-bg)",
            }}
          >
            <Truck className="w-3.5 h-3.5" style={{ color: "var(--color-muted)" }} />
            <span className="hidden sm:inline">Track Order</span>
            <span className="sm:hidden">Track</span>
          </Link>

          <Link
            href={`/shop/${slug}/cart`}
            className="btn-tactile inline-flex items-center gap-2 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl text-white shadow-warm-sm relative"
            style={{ backgroundColor: "var(--color-accent)" }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center bg-white/25 text-white leading-none">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </div>

        {showSearch && (
          <div className="w-full sm:w-auto sm:flex-1 sm:max-w-md sm:order-2 relative">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
              style={{ color: "var(--color-muted)" }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products in this shop..."
              aria-label="Search this shop"
              className="w-full rounded-xl border pl-10 pr-9 py-2 text-sm outline-none transition-all"
              style={{
                backgroundColor: "var(--color-bg)",
                borderColor: "var(--color-border)",
                color: "var(--color-text)",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 hover:opacity-75 cursor-pointer"
                style={{ color: "var(--color-muted)" }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
