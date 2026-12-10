'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { SHOP_TEMPLATES } from '@/utils/templates'
import SpotlightCard from '@/components/ui/SpotlightCard'
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Layers,
  Menu,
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
    spotlight: 'rgba(166, 71, 47, 0.14)',
  },
  {
    icon: CreditCard,
    title: 'Local Payments Ready',
    desc: 'Accept Cash on Delivery, bKash, Nagad, Rocket, and SSLCommerz out of the box.',
    spotlight: 'rgba(47, 107, 79, 0.14)',
  },
  {
    icon: Palette,
    title: 'Visual Theme Studio',
    desc: 'Customize color palettes, typography, banners, and layout blocks with live preview.',
    spotlight: 'rgba(184, 125, 36, 0.14)',
  },
  {
    icon: BarChart3,
    title: 'Order & Sales Analytics',
    desc: 'Track revenue trends, payment splits, low-stock alerts, and printable invoices.',
    spotlight: 'rgba(59, 76, 107, 0.14)',
  },
]

const HERO_DEMOS = [
  {
    id: 'fashion',
    label: 'Fashion',
    shopName: 'Deshi Loom Studio',
    slug: 'deshi-loom',
    badge: 'Handcrafted Collection',
    subtitle: 'Jamdanis, handloom kurtas & artisanal leather goods delivered nationwide.',
    accent: '#A6472F',
    gradient: 'linear-gradient(135deg, #1E1916 0%, #5B3124 52%, #A6472F 100%)',
    toastTitle: 'New bKash Order · ৳3,450',
    toastMeta: 'Dhaka · Just now',
    revenue: '৳1,42,500',
    growth: '+34%',
    products: [
      { name: 'Terracotta Silk Saree', price: '৳3,450', tag: '-15%', bg: '#F4DFD7', shape: 'dress' },
      { name: 'Heritage Leather Tote', price: '৳2,890', tag: 'Popular', bg: '#EFE6D5', shape: 'bag' },
      { name: 'Nakshi Woven Shawl', price: '৳1,950', tag: 'New', bg: '#E3EBE4', shape: 'scarf' },
    ],
  },
  {
    id: 'electronics',
    label: 'Electronics',
    shopName: 'Dhaka Tech Hub',
    slug: 'dhaka-tech',
    badge: 'Flagship Audio & Gear',
    subtitle: 'Minimalist accessories, wireless audio, and smart desk essentials.',
    accent: '#3B4C6B',
    gradient: 'linear-gradient(135deg, #151922 0%, #26334A 55%, #3B4C6B 100%)',
    toastTitle: 'SSLCommerz Paid · ৳6,200',
    toastMeta: 'Chattogram · 2m ago',
    revenue: '৳3,18,000',
    growth: '+48%',
    products: [
      { name: 'Studio ANC Earbuds', price: '৳4,200', tag: 'Top Rated', bg: '#E4EAF3', shape: 'audio' },
      { name: 'GaN 65W Fast Dock', price: '৳2,150', tag: '-10%', bg: '#EAECEF', shape: 'dock' },
      { name: 'Mechanical Keycap Set', price: '৳1,850', tag: 'In Stock', bg: '#E2E9EE', shape: 'keys' },
    ],
  },
  {
    id: 'handicrafts',
    label: 'Handicrafts',
    shopName: 'Mati & Cane Collective',
    slug: 'mati-cane',
    badge: 'Artisan Studio',
    subtitle: 'Terracotta ceramics, cane baskets, and natural home decor from local makers.',
    accent: '#9E7124',
    gradient: 'linear-gradient(135deg, #241D15 0%, #574122 55%, #9E7124 100%)',
    toastTitle: 'Nagad Verified · ৳1,650',
    toastMeta: 'Sylhet · 5m ago',
    revenue: '৳94,800',
    growth: '+29%',
    products: [
      { name: 'Kiln Clay Tea Set', price: '৳1,650', tag: 'Handmade', bg: '#F3EAD7', shape: 'pot' },
      { name: 'Sylheti Cane Tray', price: '৳1,180', tag: 'Eco', bg: '#EAE4D3', shape: 'tray' },
      { name: 'Brass Table Lamp', price: '৳2,600', tag: 'Limited', bg: '#F2E7D8', shape: 'lamp' },
    ],
  },
]

const TEMPLATE_ACCENT_SOFT = {
  fashion: '#FDF2EF',
  electronics: '#EEF2F7',
  grocery: '#EFF4F0',
  handicrafts: '#F9F3E6',
  food: '#F9EEEE',
}

function MiniProductArt({ shape, accent }) {
  return (
    <svg
      viewBox="0 0 64 48"
      className="w-10 h-8 opacity-85 group-hover/tile:scale-110 transition-transform duration-300"
      fill="none"
      aria-hidden="true"
    >
      {shape === 'dress' || shape === 'scarf' ? (
        <>
          <path
            d="M22 10L32 15L42 10L47 20L41 23V39H23V23L17 20L22 10Z"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M27 12L32 17L37 12" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : shape === 'bag' || shape === 'tray' ? (
        <>
          <rect
            x="17"
            y="18"
            width="30"
            height="21"
            rx="4"
            fill={accent}
            fillOpacity="0.2"
            stroke={accent}
            strokeWidth="1.8"
          />
          <path
            d="M25 18V14C25 10.686 27.686 8 31 8H33C36.314 8 39 10.686 39 14V18"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      ) : shape === 'audio' || shape === 'dock' || shape === 'keys' ? (
        <>
          <rect
            x="16"
            y="13"
            width="32"
            height="22"
            rx="6"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="1.8"
          />
          <circle cx="26" cy="24" r="4" stroke={accent} strokeWidth="1.6" />
          <circle cx="38" cy="24" r="4" stroke={accent} strokeWidth="1.6" />
        </>
      ) : (
        <>
          <path
            d="M24 14H40L44 26C44 33 38.5 38 32 38C25.5 38 20 33 20 26L24 14Z"
            fill={accent}
            fillOpacity="0.2"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M26 10H38" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

export default function Home() {
  const [shops, setShops] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [shopSort, setShopSort] = useState('newest')
  const [activeDemoId, setActiveDemoId] = useState('fashion')
  const [activeTemplateFilter, setActiveTemplateFilter] = useState('all')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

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

  const activeDemo = useMemo(
    () => HERO_DEMOS.find((d) => d.id === activeDemoId) || HERO_DEMOS[0],
    [activeDemoId]
  )

  const filteredTemplates = useMemo(() => {
    if (activeTemplateFilter === 'all') return SHOP_TEMPLATES
    return SHOP_TEMPLATES.filter((t) => t.slug === activeTemplateFilter)
  }, [activeTemplateFilter])

  const filteredShops = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = shops.filter(
      (shop) =>
        shop.name?.toLowerCase().includes(q) || shop.slug?.toLowerCase().includes(q)
    )
    if (shopSort === 'az') {
      return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }
    return list
  }, [shops, search, shopSort])

  return (
    <div className="min-h-screen text-[#241F1C]">
      {/* Sticky Frosted Navbar */}
      <header className="sticky top-0 z-40 glass-cream border-b border-[#E4D3B6]/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-xl bg-[#A6472F] text-[#FFFDF9] flex items-center justify-center shadow-warm-sm group-hover:bg-[#84331F] transition-colors">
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

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center text-sm font-medium text-[#5B5347] hover:text-[#241F1C] px-3.5 py-2 rounded-xl hover:bg-[#E4D3B6]/40 transition-colors"
            >
              Login
            </Link>
            <Link
              href="/signup"
              className="btn-tactile inline-flex items-center gap-1.5 bg-[#A6472F] hover:bg-[#84331F] text-[#FFFDF9] text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-warm-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6472F]/35"
            >
              <span>Start Selling</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              className="md:hidden w-10 h-10 rounded-xl bg-[#FFFDF9] border border-[#E4D3B6] flex items-center justify-center text-[#241F1C]"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-[#E4D3B6] bg-[#FFFDF9] px-4 py-4 space-y-2">
            <a
              href="#features"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-medium text-[#241F1C] hover:bg-[#F6EDE0]"
            >
              Features
            </a>
            <a
              href="#templates"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-medium text-[#241F1C] hover:bg-[#F6EDE0]"
            >
              Templates
            </a>
            <a
              href="#shops"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-medium text-[#241F1C] hover:bg-[#F6EDE0]"
            >
              Live Shops
            </a>
            <Link
              href="/login"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-[#A6472F] hover:bg-[#F6EDE0]"
            >
              Merchant Login
            </Link>
          </div>
        )}
      </header>

      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E4D3B6]">
        <div
          className="absolute inset-0 pointer-events-none opacity-65 bg-editorial-grid"
          aria-hidden="true"
        />
        <div
          className="absolute -top-32 right-0 w-[520px] h-[520px] rounded-full pointer-events-none opacity-55 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(166,71,47,0.22) 0%, rgba(228,211,182,0) 72%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 -left-24 w-[380px] h-[380px] rounded-full pointer-events-none opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(184,125,36,0.18) 0%, rgba(228,211,182,0) 70%)',
          }}
          aria-hidden="true"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Hero Copy */}
          <div className="lg:col-span-6 text-center lg:text-left animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] border border-[#E4D3B6] shadow-warm-sm text-xs font-medium text-[#84331F] mb-6">
              <Sparkles className="w-3.5 h-3.5 text-[#A6472F]" />
              <span>Studio-Grade Storefronts · Made for Bangladesh</span>
            </div>

            <h1 className="font-display text-[clamp(2.15rem,4.4vw,3.45rem)] font-semibold text-[#241F1C] leading-[1.18] tracking-tight mb-5">
              আপনার পছন্দের{' '}
              <span className="relative inline-block text-[#A6472F] px-1">
                অনলাইন শপ
                <span
                  className="absolute left-0 right-0 bottom-1 h-2 bg-[#A6472F]/15 -z-10 rounded-full"
                  aria-hidden="true"
                />
              </span>{' '}
              খুলুন
            </h1>

            <p className="text-base sm:text-lg text-[#6B6055] leading-relaxed mb-8 max-w-xl mx-auto lg:mx-0">
              কয়েক মিনিটেই নিজের ব্র্যান্ডেড ই-কমার্স স্টোর তৈরি করুন। কোনো technical জ্ঞান লাগবে না—প্রোডাক্ট, পেমেন্ট ও অর্ডার ম্যানেজ করুন এক জায়গা থেকেই।
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 mb-8">
              <Link
                href="/signup"
                className="btn-tactile group w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 bg-[#A6472F] hover:bg-[#84331F] text-[#FFFDF9] font-semibold px-7 py-3 rounded-xl shadow-warm-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6472F]/35"
              >
                <span>বিনামূল্যে শুরু করুন</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <a
                href="#templates"
                className="btn-tactile w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 bg-[#FFFDF9] hover:bg-white text-[#241F1C] font-medium px-6 py-3 rounded-xl border border-[#DFCCA8] hover:border-[#A6472F]/60 shadow-warm-sm"
              >
                <Layers className="w-4 h-4 text-[#A6472F]" />
                <span>টেমপ্লেট দেখুন</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2.5 text-xs font-medium text-[#5B5347]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2F6B4F]" />
                bKash, Nagad &amp; COD ready
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2F6B4F]" />
                Custom Theme Studio
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2F6B4F]" />
                Live Order Tracking
              </span>
            </div>
          </div>

          {/* Interactive Hero Storefront Preview */}
          <div className="lg:col-span-6 relative">
            <div className="mx-auto max-w-lg space-y-3.5">
              {/* Live Preview Switcher Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF9]/90 border border-[#E4D3B6] rounded-2xl px-3 py-2 shadow-warm-sm">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A7C63] px-1">
                  Interactive Preview
                </span>
                <div className="flex items-center gap-1">
                  {HERO_DEMOS.map((demo) => {
                    const active = demo.id === activeDemo.id
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => setActiveDemoId(demo.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'text-[#FFFDF9] shadow-xs'
                            : 'text-[#6B6055] hover:text-[#241F1C] hover:bg-[#F6EDE0]'
                        }`}
                        style={active ? { backgroundColor: demo.accent } : undefined}
                      >
                        {demo.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Browser Mockup Frame with Cursor Spotlight */}
              <SpotlightCard
                spotlightColor={`${activeDemo.accent}22`}
                className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] shadow-warm-lg"
              >
                {/* Browser Chrome */}
                <div className="bg-[#FBF6EC] border-b border-[#E4D3B6] px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DF8673]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E3BD6D]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#7FAD86]" />
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#F6EDE0] border border-[#E4D3B6] text-[11px] font-mono text-[#6B6055] truncate">
                    bazarhq.app/shop/{activeDemo.slug}
                  </div>
                  <ShoppingBag className="w-4 h-4 shrink-0" style={{ color: activeDemo.accent }} />
                </div>

                {/* Storefront Interior */}
                <div className="p-4 sm:p-5 space-y-4">
                  <div
                    className="rounded-2xl p-5 text-[#FFFDF9] relative overflow-hidden transition-all duration-300"
                    style={{ background: activeDemo.gradient }}
                  >
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#E4D3B6] mb-1">
                      {activeDemo.badge}
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold mb-1.5">
                      {activeDemo.shopName}
                    </h3>
                    <p className="text-xs text-[#F6EDE0]/85 max-w-xs mb-3.5 leading-relaxed">
                      {activeDemo.subtitle}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-[#FFFDF9] text-[#241F1C] px-3.5 py-1.5 rounded-full shadow-xs">
                      Shop Collection <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>

                  {/* Interactive Mini Product Tiles */}
                  <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                    {activeDemo.products.map((item) => (
                      <div
                        key={item.name}
                        className="group/tile rounded-xl border border-[#E4D3B6] bg-[#FBF6EC] p-2.5 hover:border-[#A6472F]/60 hover:bg-[#FFFDF9] hover:-translate-y-0.5 transition-all"
                      >
                        <div
                          className="aspect-[4/3] rounded-lg mb-2 relative flex items-center justify-center overflow-hidden"
                          style={{ backgroundColor: item.bg }}
                        >
                          <MiniProductArt shape={item.shape} accent={activeDemo.accent} />
                          <span className="absolute bottom-1.5 left-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-white/95 text-[#241F1C] shadow-2xs">
                            {item.tag}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-[#241F1C] truncate">
                          {item.name}
                        </p>
                        <p
                          className="text-[11px] font-bold mt-0.5"
                          style={{ color: activeDemo.accent }}
                        >
                          {item.price}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </SpotlightCard>

              {/* Clean Non-Overlapping Live Metrics Dock Below Frame */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-3 bg-[#1E1916] text-[#FFFDF9] rounded-2xl px-4 py-3 shadow-warm-md border border-[#3B302A]">
                  <span className="w-9 h-9 rounded-xl bg-[#2F6B4F] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-[#FFFDF9]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{activeDemo.toastTitle}</p>
                    <p className="text-[11px] text-[#CEBEA5] truncate">{activeDemo.toastMeta}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2.5 bg-[#FFFDF9] text-[#241F1C] rounded-2xl px-4 py-3 shadow-warm-sm border border-[#E4D3B6]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${activeDemo.accent}18`,
                        color: activeDemo.accent,
                      }}
                    >
                      <TrendingUp className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-[#8A7C63] font-semibold">
                        Monthly Sales
                      </p>
                      <p className="text-xs font-bold text-[#241F1C] truncate">
                        {activeDemo.revenue}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#2F6B4F] bg-[#2F6B4F]/10 px-2 py-0.5 rounded-full shrink-0">
                    {activeDemo.growth}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props Strip with Cursor Spotlight */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <SpotlightCard
                key={feat.title}
                spotlightColor={feat.spotlight}
                className="card-interactive bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] hover:border-[#A6472F]/50 shadow-warm-sm hover:shadow-warm-md p-5 sm:p-6"
              >
                <div className="w-10 h-10 rounded-xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-[#241F1C] mb-1.5">{feat.title}</h3>
                <p className="text-sm text-[#6B6055] leading-relaxed">{feat.desc}</p>
              </SpotlightCard>
            )
          })}
        </div>
      </section>

      {/* Curated Templates Section */}
      <section id="templates" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A7C63] font-semibold mb-2">
              Starter Templates
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#241F1C]">
              একটা টেমপ্লেট বেছে নিন
            </h2>
          </div>
          <p className="text-sm text-[#6B6055] max-w-sm">
            যেকোনো একটা দিয়ে শুরু করুন—পরে Theme Studio থেকে রঙ, ফন্ট ও লেআউট ইচ্ছামতো পরিবর্তন করা যাবে।
          </p>
        </div>

        {/* Dynamic Template Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6">
          <button
            type="button"
            onClick={() => setActiveTemplateFilter('all')}
            className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer ${
              activeTemplateFilter === 'all'
                ? 'bg-[#241F1C] text-[#FFFDF9] shadow-warm-sm'
                : 'bg-[#FFFDF9] border border-[#E4D3B6] text-[#5B5347] hover:border-[#A6472F]'
            }`}
          >
            All Templates ({SHOP_TEMPLATES.length})
          </button>
          {SHOP_TEMPLATES.map((t) => {
            const active = activeTemplateFilter === t.slug
            return (
              <button
                key={t.slug}
                type="button"
                onClick={() => setActiveTemplateFilter(t.slug)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'text-[#FFFDF9] shadow-warm-sm'
                    : 'bg-[#FFFDF9] border border-[#E4D3B6] text-[#5B5347] hover:border-[#A6472F]'
                }`}
                style={active ? { backgroundColor: t.color } : undefined}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: active ? '#FFFDF9' : t.color }}
                />
                <span>{t.name}</span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTemplates.map((template) => {
            const softBg = TEMPLATE_ACCENT_SOFT[template.slug] || '#F6EDE0'
            return (
              <SpotlightCard
                key={template.slug}
                spotlightColor={`${template.color}20`}
                className="card-interactive bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] hover:border-[#A6472F]/50 shadow-warm-sm hover:shadow-warm-lg flex flex-col"
              >
                {/* Visual Mini Storefront Wireframe */}
                <div
                  className="p-4 border-b border-[#E4D3B6]/80"
                  style={{ backgroundColor: softBg }}
                >
                  <div className="bg-[#FFFDF9] rounded-xl border border-[#E4D3B6]/80 overflow-hidden shadow-xs">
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
                          background: `linear-gradient(120deg, ${template.color}24, ${template.color}0D)`,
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
                            className="h-9 rounded-md bg-[#F6EDE0] border border-[#E4D3B6]/70"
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
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-[#E4D3B6] bg-[#FBF6EC] text-[#5B5347]">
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

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E4D3B6]/70">
                    <a
                      href={`/shop/${template.demoSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B6055] hover:text-[#241F1C] py-1.5 transition-colors"
                    >
                      <span>Demo দেখুন</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <Link
                      href={`/signup?template=${template.slug}`}
                      style={{ backgroundColor: template.color }}
                      className="btn-tactile inline-flex items-center gap-1.5 text-xs font-semibold text-white px-4 py-2.5 rounded-xl shadow-xs"
                    >
                      <span>এই টেমপ্লেট নিন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </SpotlightCard>
            )
          })}
        </div>
      </section>

      {/* Live Shops Directory */}
      <section
        id="shops"
        className="border-t border-[#E4D3B6] bg-[#FBF6EC]/75 py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A7C63] font-semibold mb-2">
                Live Marketplace
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#241F1C]">
                  চলমান শপগুলো ঘুরে দেখুন
                </h2>
                {!loading && (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#FFFDF9] border border-[#E4D3B6] text-[#2F6B4F] inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2F6B4F] animate-pulse" />
                    {shops.length} {shops.length === 1 ? 'Shop' : 'Shops'} Live
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <div className="flex items-center gap-1 bg-[#FFFDF9] border border-[#E4D3B6] rounded-xl p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShopSort('newest')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    shopSort === 'newest'
                      ? 'bg-[#241F1C] text-[#FFFDF9]'
                      : 'text-[#6B6055] hover:text-[#241F1C]'
                  }`}
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => setShopSort('az')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    shopSort === 'az'
                      ? 'bg-[#241F1C] text-[#FFFDF9]'
                      : 'text-[#6B6055] hover:text-[#241F1C]'
                  }`}
                >
                  A–Z
                </button>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search shops by name or slug..."
                  className="w-full bg-[#FFFDF9] border border-[#DFCCA8] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/20 outline-none rounded-xl pl-10 pr-9 py-2.5 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear shop search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#241F1C] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] p-5 animate-pulse"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-11 h-11 rounded-xl bg-[#E4D3B6]/70" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-32 bg-[#E4D3B6]/70 rounded" />
                      <div className="h-3 w-24 bg-[#E4D3B6]/50 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredShops.length === 0 ? (
            <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] px-8 py-14 text-center shadow-warm-sm">
              <Store className="w-8 h-8 text-[#B8AA90] mx-auto mb-3" />
              <p className="text-[#241F1C] font-medium mb-1">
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
                  <SpotlightCard
                    key={shop.id}
                    href={`/shop/${shop.slug}`}
                    spotlightColor={`${accent}20`}
                    className="card-interactive group bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] hover:border-[#A6472F] shadow-warm-sm hover:shadow-warm-md p-5 block"
                  >
                    <div className="flex items-center justify-between gap-4">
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

                      <span className="w-9 h-9 rounded-xl bg-[#F6EDE0] text-[#6B6055] group-hover:bg-[#A6472F] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                        <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    </div>
                  </SpotlightCard>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Dark Espresso Launch Banner with Rim Lighting */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <SpotlightCard
          spotlightColor="rgba(217, 119, 87, 0.22)"
          className="rounded-3xl px-6 py-10 sm:px-12 sm:py-14 text-[#FFFDF9] shadow-warm-lg border border-[#49372E]"
          style={{
            background: 'linear-gradient(135deg, #1E1916 0%, #2C221E 52%, #7C331F 100%)',
          }}
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-center md:text-left">
              <p className="text-xs uppercase tracking-[0.2em] text-[#E4D3B6] font-semibold mb-2">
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
              className="btn-tactile inline-flex items-center gap-2 bg-[#FFFDF9] hover:bg-white text-[#241F1C] font-semibold px-7 py-3.5 rounded-xl shadow-warm-md shrink-0"
            >
              <span>Create Your Shop</span>
              <ArrowRight className="w-4 h-4 text-[#A6472F]" />
            </Link>
          </div>
        </SpotlightCard>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E4D3B6] bg-[#FBF6EC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B6055]">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#A6472F] text-[#FFFDF9] flex items-center justify-center">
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
