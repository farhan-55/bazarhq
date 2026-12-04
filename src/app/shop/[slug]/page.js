import Link from "next/link"
import { createClient } from "@/utils/supabase/server"
import { notFound } from "next/navigation"
import StorefrontRenderer from "@/theme/StorefrontRenderer"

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
      <Link
        href="/"
        className="block bg-[#FBF6EC] border-b border-[#E3D2B4] px-6 py-2 text-xs text-[#8A7C63] hover:text-[#241F1C] font-medium"
      >
        ← BazarHQ
      </Link>

      <StorefrontRenderer
        shop={shop}
        products={products || []}
        themeConfig={shop.theme_config || {}}
      />
    </>
  )
}
