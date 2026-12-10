import { resolveShopBanner } from "@/utils/media"

export default function Hero({ shop, props }) {
  const heroUrl = resolveShopBanner(shop)
  if (!heroUrl) return null

  const heading = props?.heading
  const subheading = props?.subheading

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      <div
        className="w-full aspect-[21/9] sm:aspect-[3.4/1] rounded-3xl overflow-hidden relative shadow-warm-lg border"
        style={{ borderColor: "var(--color-border)" }}
      >
        <img
          src={heroUrl}
          alt={shop.name}
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
          style={{
            background:
              heading || subheading
                ? "linear-gradient(to bottom, rgba(0,0,0,0.2), rgba(0,0,0,0.6))"
                : "linear-gradient(to top, rgba(0,0,0,0.22), transparent 55%)",
          }}
        >
          {heading && (
            <h2 className="text-white text-2xl sm:text-4xl lg:text-5xl font-semibold tracking-tight drop-shadow-md max-w-2xl">
              {heading}
            </h2>
          )}
          {subheading && (
            <p className="text-white/90 text-sm sm:text-base mt-2.5 drop-shadow-md max-w-xl">
              {subheading}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
