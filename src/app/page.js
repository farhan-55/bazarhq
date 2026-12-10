'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { SHOP_TEMPLATES } from '@/utils/templates'
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Layers,
  Palette,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react'

const FEATURES = [
  {
    icon: Zap,
    title: '5-Minute Launch',
    desc: 'Pick a curated template, add your products, and publish your storefront URL immediately.',
  },
  {
    icon: CreditCard,
    title: 'Local Payments Ready',
    desc: 'Accept Cash on Delivery, bKash, Nagad, Rocket, and SSLCommerz out of the box.',
  },
  {
    icon: Palette,
    title: 'Visual Theme Studio',
    desc: 'Customize color palettes, typography, banners, and layout blocks with live preview.',
  },
  {
    icon: BarChart3,
    title: 'Order & Sales Analytics',
    desc: 'Track revenue trends, payment splits, low-stock alerts, and printable invoices.',
  },
]

const TEMPLATE_ACCENT_SOFT = {
  fashion: '#FDF2EF',
  electronics: '#EEF2F7',
  grocery: '#EFF4F0',
  handicrafts: '#F9F3E6',
  food: '#F9EEEE',
}

export default function Home() {
  const [shops, setShops] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    const loadShops = async () => {
      const supabase = createClient()

      const { data } = await supabase
        .from('shops')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })

      setShops(data || [])
      setLoading(false)
    }

    loadShops()
  }, [])

  const filteredShops = shops.filter((shop) =>
    shop.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-[#F7EFE0] text-[#241F1C]">
      {/* Sticky Frosted Navbar */}
      <header className="sticky top-0 z-40 glass-cream border-b border-[#E3D2B4]/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-xl bg-[#A6472F] text-[#FBF6EC] flex items-center justify-center shadow-sm group-hover:bg-[#7C331F] transition-colors">
              <Store className="w-4 h-4" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight text-[#241F1C]">
              BazarHQ
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B5347]">
            <a href="#features" className="hover:text-[#A6472F] transition-colors">
              Features
            </a>
            <a href="#templates" className="hover:text-[#A6472F] transition-colors">
              Templates
            </a>
            <a href="#shops" className="hover:text-[#A6472F] transition-colors">
              Live Shops
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-[#5B5347] hover:text-[#241F1C] px-3 py-2 rounded-lg hover:bg-[#E3D2B4]/40 transition-colors"
            >
              Login
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] text-sm font-medium px-4 py-2 rounded-xl shadow-sm hover:shadow transition-all"
            >
              <span>Start Selling</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E3D2B4]/80">
        <div
          className="absolute inset-0 pointer-events-none opacity-65 bg-editorial-grid"
          aria-hidden="true"
        />
        <div
          className="absolute -top-28 right-0 w-[480px] h-[480px] rounded-full pointer-events-none opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(166,71,47,0.22) 0%, rgba(227,210,180,0) 70%)',
          }}
          aria-hidden="true"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 text-center lg:text-left animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FBF6EC] border border-[#E3D2B4] shadow-xs text-xs font-medium text-[#7C331F] mb-6">
              <Sparkles className="w-3.5 h-3.5 text-[#A6472F]" />
              <span>Modern Storefront Platform · Made for Bangladesh</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] text-[#241F1C] leading-[1.12] tracking-tight mb-5">
              আপনার পছন্দের{' '}
              <span className="italic text-[#A6472F]">অনলাইন শপ</span> খুলুন
            </h1>

            <p className="text-base sm:text-lg text-[#6B6055] leading-relaxed mb-8 max-w-xl mx-auto lg:mx-0">
              কয়েক মিনিটেই নিজের ব্র্যান্ডেড ই-কমার্স স্টোর তৈরি করুন। কোনো technical জ্ঞান লাগবে না—প্রোডাক্ট, পেমেন্ট ও অর্ডার ম্যানেজ করুন এক জায়গা থেকেই।
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 mb-8">
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] font-semibold px-7 py-3.5 rounded-xl shadow-md hover:shadow-lg transition-all"
              >
                <span>বিনামূল্যে শুরু করুন</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#templates"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#FBF6EC] hover:bg-white text-[#241F1C] font-medium px-6 py-3.5 rounded-xl border border-[#DDCBAE] hover:border-[#A6472F]/50 shadow-xs transition-all"
              >
                <Layers className="w-4 h-4 text-[#A6472F]" />
                <span>টেমপ্লেট দেখুন</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs font-medium text-[#6B6055]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4B6350]" />
                bKash, Nagad &amp; COD ready
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4B6350]" />
                Custom Theme Studio
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4B6350]" />
                Live Order Tracking
              </span>
            </div>
          </div>

          {/* Interactive Storefront Bento Preview */}
          <div className="lg:col-span-6 relative">
            <div className="relative mx-auto max-w-lg">
              {/* Main Browser Mockup */}
              <div className="bg-[#FFFDF8] rounded-3xl border border-[#E3D2B4] shadow-2xl overflow-hidden">
                {/* Browser Top Chrome */}
                <div className="bg-[#FBF6EC] border-b border-[#E3D2B4] px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E08A79]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E5C178]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8AB18F]" />
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#F7EFE0] border border-[#E3D2B4] text-[11px] font-mono text-[#6B6055]">
                    bazarhq.app/shop/deshi-loom
                  </div>
                  <ShoppingBag className="w-4 h-4 text-[#A6472F]" />
                </div>

                {/* Storefront Hero Banner */}
                <div className="p-4 sm:p-5 space-y-4">
                  <div
                    className="rounded-2xl p-5 text-[#FBF6EC] relative overflow-hidden"
                    style={{
                      background:
                        'linear-gradient(135deg, #2B2420 0%, #5B3124 55%, #A6472F 100%)',
                    }}
                  >
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3D2B4] mb-1">
                      Handcrafted Collection
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold mb-1.5">
                      Deshi Loom Studio
                    </h3>
                    <p className="text-xs text-[#F0E4D0]/85 max-w-xs mb-3">
                      Jamdanis, handloom kurtas &amp; artisanal leather goods delivered across Bangladesh.
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-[#FBF6EC] text-[#241F1C] px-3 py-1 rounded-full">
                      Shop Now <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>

                  {/* Mini Product Cards */}
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { name: 'Terracotta Silk Saree', price: '৳3,450', tag: '-15%', tone: '#EAD2C7' },
                      { name: 'Heritage Leather Tote', price: '৳2,890', tag: 'Popular', tone: '#E5DEC9' },
                      { name: 'Nakshi Woven Shawl', price: '৳1,950', tag: 'New', tone: '#DCE3DA' },
                    ].map((item) => (
                      <div
                        key={item.name}
                        className="rounded-xl border border-[#E3D2B4]/90 bg-[#FBF6EC] p-2.5"
                      >
                        <div
                          className="aspect-[4/3] rounded-lg mb-2 relative flex items-end p-1.5"
                          style={{ backgroundColor: item.tone }}
                        >
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-white/90 text-[#241F1C]">
                            {item.tag}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-[#241F1C] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] font-bold text-[#A6472F] mt-0.5">
                          {item.price}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Floating Order Toast */}
              <div className="hidden sm:flex items-center gap-3 bg-[#2B2420] text-[#FBF6EC] rounded-2xl px-4 py-3 shadow-xl border border-[#493E37] absolute -bottom-5 -left-6">
                <span className="w-9 h-9 rounded-xl bg-[#4B6350] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-[#FBF6EC]" />
                </span>
                <div>
                  <p className="text-xs font-semibold">New bKash Order · ৳2,890</p>
                  <p className="text-[11px] text-[#D2C2A8]">Dhaka · Just now</p>
                </div>
              </div>

              {/* Floating Revenue Metric */}
              <div className="hidden sm:flex items-center gap-2.5 bg-[#FFFDF8] text-[#241F1C] rounded-2xl px-3.5 py-2.5 shadow-lg border border-[#E3D2B4] absolute -top-4 -right-4">
                <span className="w-8 h-8 rounded-lg bg-[#A6472F]/12 text-[#A6472F] flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#8A7C63] font-semibold">
                    Monthly Sales
                  </p>
                  <p className="text-xs font-bold text-[#241F1C]">
                    ৳1,42,500 <span className="text-[#4B6350]">+34%</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props Strip */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <div
                key={feat.title}
                className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 hover:border-[#A6472F]/50 hover:shadow-md transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-[#241F1C] mb-1.5">{feat.title}</h3>
                <p className="text-sm text-[#6B6055] leading-relaxed">{feat.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Curated Templates Section */}
      <section id="templates" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A7C63] font-semibold mb-2">
              Starter Templates
            </p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#241F1C]">
              একটা টেমপ্লেট বেছে নিন
            </h2>
          </div>
          <p className="text-sm text-[#6B6055] max-w-sm">
            যেকোনো একটা দিয়ে শুরু করুন—পরে Theme Studio থেকে রঙ, ফন্ট ও লেআউট ইচ্ছামতো পরিবর্তন করা যাবে।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SHOP_TEMPLATES.map((template) => {
            const softBg = TEMPLATE_ACCENT_SOFT[template.slug] || '#F7EFE0'
            return (
              <div
                key={template.slug}
                className="group bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col"
              >
                {/* Visual Mini Storefront Wireframe */}
                <div
                  className="p-4 border-b border-[#E3D2B4]/80"
                  style={{ backgroundColor: softBg }}
                >
                  <div className="bg-[#FFFDF8] rounded-xl border border-[#E3D2B4]/80 overflow-hidden shadow-xs">
                    <div
                      className="h-1.5 w-full"
                      style={{ backgroundColor: template.color }}
                    />
                    <div className="px-3 py-2 flex items-center justify-between border-b border-[#F0E4D0]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#241F1C]">
                        {template.name} Store
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: template.color }}
                      />
                    </div>
                    <div className="p-2.5 space-y-2">
                      <div
                        className="h-9 rounded-lg flex items-center px-2.5"
                        style={{
                          background: `linear-gradient(120deg, ${template.color}22, ${template.color}0D)`,
                        }}
                      >
                        <div className="space-y-1">
                          <div
                            className="h-1.5 w-16 rounded-full"
                            style={{ backgroundColor: template.color }}
                          />
                          <div className="h-1 w-10 rounded-full bg-[#D5C19E]" />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[1, 2, 3].map((tile) => (
                          <div
                            key={tile}
                            className="h-9 rounded-md bg-[#F7EFE0] border border-[#E3D2B4]/60"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="font-semibold text-lg text-[#241F1C]">
                        {template.name}
                      </h3>
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-[#E3D2B4] bg-white/70 text-[#5B5347]"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: template.color }}
                        />
                        Preset
                      </span>
                    </div>

                    <p className="text-sm text-[#6B6055] mb-5 leading-relaxed">
                      {template.tagline}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E3D2B4]/70">
                    <a
                      href={`/shop/${template.demoSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B6055] hover:text-[#241F1C] transition-colors"
                    >
                      <span>Demo দেখুন</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <Link
                      href={`/signup?template=${template.slug}`}
                      style={{ backgroundColor: template.color }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-white px-3.5 py-2 rounded-lg shadow-xs hover:opacity-90 transition-opacity"
                    >
                      <span>এই টেমপ্লেট নিন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Live Shops Directory */}
      <section
        id="shops"
        className="border-t border-[#E3D2B4]/80 bg-[#FBF6EC]/60 py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A7C63] font-semibold mb-2">
                Live Marketplace
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-3xl sm:text-4xl text-[#241F1C]">
                  চলমান শপগুলো ঘুরে দেখুন
                </h2>
                {!loading && (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#F7EFE0] border border-[#E3D2B4] text-[#6B6055]">
                    {shops.length} {shops.length === 1 ? 'Shop' : 'Shops'} Live
                  </span>
                )}
              </div>
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search shops by name..."
                className="w-full bg-[#FFFDF8] border border-[#DDCBAE] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/15 outline-none rounded-xl pl-10 pr-9 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear shop search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#241F1C]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 animate-pulse"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-11 h-11 rounded-xl bg-[#E3D2B4]/70" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-32 bg-[#E3D2B4]/70 rounded" />
                      <div className="h-3 w-24 bg-[#E3D2B4]/50 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredShops.length === 0 ? (
            <div className="bg-[#FFFDF8] rounded-2xl border border-[#E3D2B4] px-8 py-14 text-center">
              <Store className="w-8 h-8 text-[#B8AA90] mx-auto mb-3" />
              <p className="text-[#5B5347] font-medium mb-1">
                {shops.length === 0
                  ? 'No shops published yet.'
                  : 'No shops match your search.'}
              </p>
              <p className="text-xs text-[#8A7C63]">
                {shops.length === 0
                  ? 'Be the first merchant to launch a storefront on BazarHQ.'
                  : 'Try clearing your search filter.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredShops.map((shop) => {
                const accent =
                  shop.theme_config?.palette?.accent || shop.theme_color || '#A6472F'
                const initial = (shop.name || 'S').charAt(0).toUpperCase()
                return (
                  <Link
                    key={shop.id}
                    href={`/shop/${shop.slug}`}
                    className="group bg-[#FFFDF8] rounded-2xl border border-[#E3D2B4] p-5 hover:border-[#A6472F] hover:shadow-lg transition-all flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl text-white font-display text-lg font-semibold flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: accent }}
                      >
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[#241F1C] truncate group-hover:text-[#A6472F] transition-colors">
                          {shop.name}
                        </h3>
                        <p className="text-xs font-mono text-[#8A7C63] truncate mt-0.5">
                          /shop/{shop.slug}
                        </p>
                      </div>
                    </div>

                    <span className="w-8 h-8 rounded-lg bg-[#F7EFE0] text-[#6B6055] group-hover:bg-[#A6472F] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Launch Banner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div
          className="rounded-3xl px-6 py-10 sm:px-12 sm:py-14 text-[#FBF6EC] flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl"
          style={{
            background: 'linear-gradient(135deg, #2B2420 0%, #4A2B22 55%, #A6472F 100%)',
          }}
        >
          <div className="text-center md:text-left">
            <p className="text-xs uppercase tracking-[0.2em] text-[#E3D2B4] font-semibold mb-2">
              Ready to launch?
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold mb-2">
              আজই আপনার অনলাইন ব্যবসা শুরু করুন
            </h2>
            <p className="text-sm text-[#F0E4D0]/85 max-w-lg">
              মিনিটের মধ্যে শপ সেটআপ করুন, প্রোডাক্ট যোগ করুন এবং কাস্টমারদের সাথে শেয়ার করুন।
            </p>
          </div>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 bg-[#FBF6EC] hover:bg-white text-[#241F1C] font-semibold px-7 py-3.5 rounded-xl shadow-md shrink-0 transition-all"
          >
            <span>Create Your Shop</span>
            <ArrowRight className="w-4 h-4 text-[#A6472F]" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E3D2B4] bg-[#FBF6EC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B6055]">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#A6472F] text-[#FBF6EC] flex items-center justify-center">
              <Store className="w-3.5 h-3.5" />
            </span>
            <span className="font-display text-sm font-semibold text-[#241F1C]">
              BazarHQ
            </span>
            <span className="text-[#8A7C63]">· Built for modern merchants</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-[#A6472F] transition-colors">
              Merchant Login
            </Link>
            <Link href="/signup" className="hover:text-[#A6472F] transition-colors">
              Open a Shop
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
