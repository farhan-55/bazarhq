'use client'

import Link from "next/link"
import { useStorefront } from "../StorefrontContext"

export default function Navbar({ shop, slug, props }) {
  const logoUrl = props?.logoUrl
  const showSearch = props?.showSearch !== false
  const { searchQuery, setSearchQuery, cartCount } = useStorefront()

  return (
    <div
      className="border-b px-4 sm:px-6 py-3.5 shadow-sm"
      style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}
    >
      <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3 sm:gap-6">
        <Link href={`/shop/${slug}`} className="flex items-center gap-2.5 shrink-0">
          {logoUrl ? (
            <img src={logoUrl} alt={shop.name} className="h-9 w-9 rounded-full object-cover shadow-sm" />
          ) : null}
          <span
            className="text-base sm:text-lg font-semibold tracking-tight uppercase"
            style={{ color: "var(--color-text)", letterSpacing: "0.02em" }}
          >
            {shop.name}
          </span>
        </Link>

        <div className="ml-auto sm:order-3 flex items-center gap-4 shrink-0">
          <Link
            href={`/shop/${slug}/track`}
            className="text-xs sm:text-sm font-medium hover:underline"
            style={{ color: "var(--color-muted)" }}
          >
            Track Order
          </Link>

          <Link
            href={`/shop/${slug}/cart`}
            className="text-sm font-medium flex items-center gap-1.5 relative"
            style={{ color: "var(--color-accent)" }}
          >
            <span className="relative inline-flex items-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 1.9-4.797 2.253-7.42a1.125 1.125 0 00-1.087-1.34H5.106M14.25 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm-8.25 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
              </svg>
              {cartCount > 0 && (
                <span
                  className="-top-2 -right-2.5 absolute min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white leading-none"
                  style={{ backgroundColor: "var(--color-accent)" }}
                >
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </span>
            <span>Cart</span>
          </Link>
        </div>

        {showSearch && (
          <div className="w-full sm:w-auto sm:flex-1 sm:max-w-md sm:order-2 relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
              style={{ color: "var(--color-muted)" }}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search this shop..."
              aria-label="Search this shop"
              className="w-full rounded-full border pl-9 pr-8 py-2 text-sm outline-none transition-colors"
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
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold hover:opacity-75"
                style={{ color: "var(--color-muted)" }}
              >
                ✕
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
