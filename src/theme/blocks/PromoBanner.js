import { Sparkles } from "lucide-react"

export default function PromoBanner({ props }) {
  const heading = props?.heading || "Special offer"
  const subheading = props?.subheading || "Check out what's new"
  const imageUrl = props?.imageUrl

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      <div
        className="rounded-2xl overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs px-6 py-5"
        style={{
          backgroundColor: "color-mix(in srgb, var(--color-accent) 10%, var(--color-surface))",
          border: "1px solid var(--color-border)",
        }}
      >
        <div className="flex items-center gap-4">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={heading}
              className="w-20 h-16 rounded-xl object-cover shrink-0 shadow-xs"
            />
          ) : (
            <span
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
              style={{ backgroundColor: "var(--color-accent)" }}
            >
              <Sparkles className="w-5 h-5" />
            </span>
          )}
          <div>
            <p
              className="font-semibold text-base sm:text-lg tracking-tight"
              style={{ color: "var(--color-text)" }}
            >
              {heading}
            </p>
            <p className="text-sm mt-0.5" style={{ color: "var(--color-muted)" }}>
              {subheading}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
