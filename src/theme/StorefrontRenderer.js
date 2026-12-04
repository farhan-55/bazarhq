'use client'

import ThemeProvider from './ThemeProvider'
import { StorefrontProvider } from './StorefrontContext'
import { BLOCK_REGISTRY } from './registry'
import { getDefaultLayout } from './presets'

export default function StorefrontRenderer({
  shop,
  products,
  themeConfig,
  fullHeight = true,
  isPreview = false,
}) {
  const cfg = themeConfig || {}
  const palette = cfg.palette || {
    accent: shop?.theme_color || '#A6472F',
  }
  const font = cfg.font || 'system'
  const layout =
    cfg.layout && Array.isArray(cfg.layout.blocks) && cfg.layout.blocks.length > 0
      ? cfg.layout
      : getDefaultLayout()

  const blocks = [...layout.blocks]
    .filter((b) => b.enabled !== false)
    .sort((a, b) => a.order - b.order)

  return (
    <ThemeProvider palette={palette} font={font} fullHeight={fullHeight}>
      <StorefrontProvider slug={shop?.slug} isPreview={isPreview}>
        {blocks.map((block) => {
          const Block = BLOCK_REGISTRY[block.type]
          if (!Block) return null

          return (
            <Block
              key={block.id}
              shop={shop}
              products={products}
              slug={shop?.slug}
              props={block.props}
            />
          )
        })}
      </StorefrontProvider>
    </ThemeProvider>
  )
}
