'use client'

import { useStorefront } from "../StorefrontContext"

export default function CategoryStrip({ products }) {
  const { selectedCategory, setSelectedCategory } = useStorefront()
  const categories = [...new Set((products || []).map((p) => p.category).filter(Boolean))]

  if (categories.length === 0) return null

  return (
    <div
      className="border-b"
      style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-bg)" }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSelectedCategory(null)}
          className="btn-tactile text-xs font-semibold uppercase tracking-wide px-4 py-2 rounded-full shadow-2xs shrink-0 cursor-pointer"
          style={
            selectedCategory === null
              ? {
                  color: "#FFFFFF",
                  backgroundColor: "var(--color-accent)",
                  border: "1px solid var(--color-accent)",
                }
              : {
                  color: "var(--color-text)",
                  backgroundColor: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                }
          }
        >
          All
        </button>
        {categories.map((cat) => {
          const active = selectedCategory === cat
          return (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(active ? null : cat)}
              className="btn-tactile text-xs font-semibold uppercase tracking-wide px-4 py-2 rounded-full shadow-2xs shrink-0 cursor-pointer"
              style={
                active
                  ? {
                      color: "#FFFFFF",
                      backgroundColor: "var(--color-accent)",
                      border: "1px solid var(--color-accent)",
                    }
                  : {
                      color: "var(--color-text)",
                      backgroundColor: "var(--color-surface)",
                      border: "1px solid var(--color-border)",
                    }
              }
            >
              {cat}
            </button>
          )
        })}
      </div>
    </div>
  )
}
