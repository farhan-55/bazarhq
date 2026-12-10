'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { formatCurrency } from '@/utils/format'
import SpotlightCard from '@/components/ui/SpotlightCard'
import { AlertTriangle, Bell, Package, ShoppingBag } from 'lucide-react'

function timeAgo(dateString) {
  const seconds = Math.floor((new Date() - new Date(dateString)) / 1000)

  if (seconds < 60) return 'just now'

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export default function Notifications() {
  const [loading, setLoading] = useState(true)
  const [noShop, setNoShop] = useState(false)
  const [orderNotifs, setOrderNotifs] = useState([])
  const [stockNotifs, setStockNotifs] = useState([])

  useEffect(() => {
    const loadNotifications = async () => {
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setLoading(false)
        return
      }

      const { data: shop } = await supabase
        .from('shops')
        .select('id')
        .eq('owner_id', user.id)
        .single()

      if (!shop) {
        setNoShop(true)
        setLoading(false)
        return
      }

      const { data: orders } = await supabase
        .from('orders')
        .select('id, customer_name, total_amount, created_at')
        .eq('shop_id', shop.id)
        .order('created_at', { ascending: false })
        .limit(20)

      setOrderNotifs(orders || [])

      const { data: products } = await supabase
        .from('products')
        .select('id, name, stock_quantity')
        .eq('shop_id', shop.id)
        .eq('status', 'active')
        .lte('stock_quantity', 5)
        .order('stock_quantity', { ascending: true })

      setStockNotifs(products || [])
      setLoading(false)
    }

    loadNotifications()
  }, [])

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-3 animate-pulse">
        <div className="h-8 w-44 bg-[#E4D3B6]/70 rounded-xl" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-[#FFFDF9] border border-[#E4D3B6] rounded-2xl" />
        ))}
      </div>
    )
  }

  if (noShop) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] px-8 py-8 text-center shadow-warm-sm">
          <p className="text-[#6B6055]">No shop found. Please create one first.</p>
        </div>
      </div>
    )
  }

  const hasAnyNotifs = orderNotifs.length > 0 || stockNotifs.length > 0

  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-3xl mx-auto">
        <div className="mb-7">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
            Activity Feed
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1">
            Notifications
          </h1>
        </div>

        {!hasAnyNotifs ? (
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] px-8 py-14 text-center shadow-warm-sm">
            <Bell className="w-8 h-8 text-[#B8AA90] mx-auto mb-3" />
            <p className="text-[#241F1C] font-medium">No notifications yet.</p>
            <p className="text-xs text-[#8A7C63] mt-1">
              New orders and low-stock alerts will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-7">
            {stockNotifs.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold text-[#8A7C63] uppercase tracking-[0.16em] mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#A6472F]" />
                  Stock alerts
                </h2>

                <div className="space-y-2.5">
                  {stockNotifs.map((product) => (
                    <SpotlightCard
                      key={product.id}
                      spotlightColor="rgba(166, 71, 47, 0.12)"
                      className="bg-[#FFFDF9] rounded-2xl border border-[#A6472F]/30 shadow-warm-sm px-4 py-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center shrink-0">
                            <Package className="w-4 h-4" />
                          </span>
                          <p className="text-sm text-[#241F1C]">
                            {product.stock_quantity === 0 ? (
                              <>
                                <span className="font-semibold">{product.name}</span>{' '}
                                is out of stock
                              </>
                            ) : (
                              <>
                                <span className="font-semibold">{product.name}</span>{' '}
                                is running low — only {product.stock_quantity} left
                              </>
                            )}
                          </p>
                        </div>

                        <Link
                          href={`/dashboard/products/${product.id}/edit`}
                          className="text-xs font-semibold text-[#A6472F] hover:underline whitespace-nowrap shrink-0"
                        >
                          Update stock
                        </Link>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              </div>
            )}

            {orderNotifs.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold text-[#8A7C63] uppercase tracking-[0.16em] mb-3 flex items-center gap-2">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#2F6B4F]" />
                  Recent orders
                </h2>

                <div className="space-y-2.5">
                  {orderNotifs.map((order) => (
                    <SpotlightCard
                      key={order.id}
                      spotlightColor="rgba(47, 107, 79, 0.1)"
                      className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm px-4 py-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] flex items-center justify-center shrink-0">
                            <ShoppingBag className="w-4 h-4" />
                          </span>
                          <p className="text-sm text-[#241F1C] truncate">
                            New order from{' '}
                            <span className="font-semibold">{order.customer_name}</span>{' '}
                            — <span className="font-semibold text-[#A6472F]">{formatCurrency(order.total_amount)}</span>
                          </p>
                        </div>

                        <span className="text-xs text-[#8A7C63] whitespace-nowrap shrink-0">
                          {timeAgo(order.created_at)}
                        </span>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
