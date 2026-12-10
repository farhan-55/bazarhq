import Link from "next/link"
import { Store } from "lucide-react"

export default function Footer({ shop, slug }) {
  const shopSlug = slug || shop?.slug

  return (
    <footer
      className="border-t px-6 py-10 mt-8"
      style={{
        borderColor: "var(--color-border)",
        backgroundColor: "var(--color-surface)",
      }}
    >
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-semibold"
            style={{ backgroundColor: "var(--color-accent)" }}
          >
            <Store className="w-3.5 h-3.5" />
          </span>
          <p
            className="text-sm font-semibold tracking-tight"
            style={{ color: "var(--color-text)" }}
          >
            {shop.name}
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs">
          {shopSlug && (
            <Link
              href={`/shop/${shopSlug}/track`}
              className="font-semibold hover:underline"
              style={{ color: "var(--color-accent)" }}
            >
              Track Order
            </Link>
          )}
          <span style={{ color: "var(--color-muted)" }}>Powered by BazarHQ</span>
        </div>
      </div>
    </footer>
  )
}
