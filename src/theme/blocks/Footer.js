import Link from "next/link"

export default function Footer({ shop, slug }) {
  const shopSlug = slug || shop?.slug

  return (
    <div
      className="border-t px-6 py-10 mt-4"
      style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface)" }}
    >
      <div className="max-w-6xl mx-auto text-center space-y-2">
        <p className="text-sm font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
          {shop.name}
        </p>
        {shopSlug && (
          <p className="text-xs">
            <Link
              href={`/shop/${shopSlug}/track`}
              className="font-medium hover:underline"
              style={{ color: "var(--color-accent)" }}
            >
              Track Order
            </Link>
          </p>
        )}
        <p className="text-xs" style={{ color: "var(--color-muted)" }}>
          Powered by BazarHQ
        </p>
      </div>
    </div>
  )
}
