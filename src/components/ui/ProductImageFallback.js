import {
  Cpu,
  Package,
  Shirt,
  Sparkles,
  ShoppingBasket,
  UtensilsCrossed,
} from 'lucide-react'

const CATEGORY_MAP = [
  { match: /cloth|fashion|bag|boot|wallet|shoe|apparel|textile/i, icon: Shirt, bg: 'linear-gradient(135deg, #F4DFD7 0%, #EAD2C5 100%)', fg: '#A6472F' },
  { match: /audio|charg|tech|electron|laptop|key|gadget/i, icon: Cpu, bg: 'linear-gradient(135deg, #E3EAF3 0%, #D4DFED 100%)', fg: '#3B4C6B' },
  { match: /grain|oil|honey|pulse|grocer|pantry|rice/i, icon: ShoppingBasket, bg: 'linear-gradient(135deg, #E4EDE5 0%, #D5E3D7 100%)', fg: '#4B6350' },
  { match: /potter|jute|craft|decor|art|clay/i, icon: Sparkles, bg: 'linear-gradient(135deg, #F3EAD7 0%, #E7D8BA 100%)', fg: '#9E7124' },
  { match: /meal|snack|pickle|food|kitchen|pitha|tehari/i, icon: UtensilsCrossed, bg: 'linear-gradient(135deg, #F4E1E1 0%, #EAD0D0 100%)', fg: '#8C3B3B' },
]

export default function ProductImageFallback({
  category,
  name,
  className = 'w-full h-full',
  compact = false,
}) {
  const hint = `${category || ''} ${name || ''}`
  const matched = CATEGORY_MAP.find((entry) => entry.match.test(hint))
  const Icon = matched?.icon || Package
  const bg = matched?.bg || 'linear-gradient(135deg, #F6EDE0 0%, #E7D8C0 100%)'
  const fg = matched?.fg || '#8A7C63'

  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 select-none ${className}`}
      style={{ background: bg, color: fg }}
    >
      <span
        className={`rounded-2xl bg-white/75 backdrop-blur-xs shadow-2xs flex items-center justify-center ${
          compact ? 'w-8 h-8' : 'w-12 h-12'
        }`}
      >
        <Icon className={compact ? 'w-4 h-4' : 'w-6 h-6'} />
      </span>
      {!compact && category && (
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-80 px-2 text-center">
          {category}
        </span>
      )}
    </div>
  )
}
