import Link from "next/link"
import { createClient } from "@/utils/supabase/server"
import { notFound } from "next/navigation"
import StorefrontRenderer from "@/theme/StorefrontRenderer"
import { ArrowLeft, Store } from "lucide-react"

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

  return (
    <>
      <div className="bg-[#241F1C] text-[#E3D2B4] px-4 sm:px-6 py-2 flex items-center justify-between text-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 hover:text-white font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to BazarHQ Marketplace</span>
        </Link>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#B8AA90]">
          <Store className="w-3 h-3 text-[#A6472F]" />
          Verified Storefront
        </span>
      </div>

      <StorefrontRenderer
        shop={shop}
        products={products || []}
        themeConfig={shop.theme_config || {}}
      />
    </>
  )
}
