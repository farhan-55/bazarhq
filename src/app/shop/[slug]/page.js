import Link from "next/link"
import { createClient } from "@/utils/supabase/server"
import { notFound } from "next/navigation"
import StorefrontRenderer from "@/theme/StorefrontRenderer"
import { resolveProductImage, resolveShopBanner } from "@/utils/media"
import { ArrowLeft, ShieldCheck } from "lucide-react"

export async function generateMetadata({ params }) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: shop } = await supabase
    .from("shops")
    .select("name, slug")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle()

  if (!shop) {
    return { title: "Store Not Found — BazarHQ" }
  }

  return {
    title: `${shop.name} — Online Store`,
    description: `Shop curated products from ${shop.name}, powered by BazarHQ.`,
  }
}

export default async function ShopStorefront({ params }) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .single()

  if (shopError || !shop) {
    notFound()
  }

  const { data: products } = await supabase
    .from("products")
    .select("*")
    .eq("shop_id", shop.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })

  const enrichedShop = {
    ...shop,
    hero_image_url: resolveShopBanner(shop),
  }

  const enrichedProducts = (products || []).map((p) => ({
    ...p,
    image_url: resolveProductImage(p),
  }))

  return (
    <>
      <div className="bg-[#1E1916] text-[#E4D3B6] px-4 sm:px-6 py-1.5 flex items-center justify-between text-[11px]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 hover:text-white font-medium transition-colors"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>BazarHQ Marketplace</span>
        </Link>
        <span className="hidden sm:inline-flex items-center gap-1 text-[#B8AA90]">
          <ShieldCheck className="w-3 h-3 text-[#2F6B4F]" />
          Verified Storefront
        </span>
      </div>

      <StorefrontRenderer
        shop={enrichedShop}
        products={enrichedProducts}
        themeConfig={shop.theme_config || {}}
      />
    </>
  )
}
