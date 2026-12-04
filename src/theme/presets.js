export const PRESETS = [
  {
    id: "warm-market",
    name: "Heritage",
    description: "Warm terracotta and cream, artisan market feel.",
    palette: { accent: "#A6472F", background: "#FDF9F0", surface: "#FBF6EC", border: "#E3D2B4", text: "#241F1C", muted: "#8A7C63" },
    font: "system",
  },
  {
    id: "minimal-mono",
    name: "Minimal Mono",
    description: "Black, white, one accent. Clean and spacious.",
    palette: { accent: "#3B4C6B", background: "#FFFFFF", surface: "#F7F7F7", border: "#E5E5E5", text: "#111111", muted: "#6B6B6B" },
    font: "system",
  },
  {
    id: "boutique",
    name: "Boutique",
    description: "Soft pastels, rounded, editorial.",
    palette: { accent: "#B0708A", background: "#FDF6F8", surface: "#FFFFFF", border: "#F0DDE3", text: "#2E2226", muted: "#8C7278" },
    font: "system",
  },
  {
    id: "market-bold",
    name: "Market Bold",
    description: "High contrast, bright accent, dense grid.",
    palette: { accent: "#E0472C", background: "#111111", surface: "#1B1B1B", border: "#333333", text: "#FAFAFA", muted: "#A0A0A0" },
    font: "system",
  },
]

export const BLOCK_CATALOG = [
  { type: "navbar", label: "Navbar (logo, search, cart)", defaultProps: { showSearch: true } },
  { type: "hero", label: "Hero image", defaultProps: {} },
  { type: "category-strip", label: "Category pills", defaultProps: {} },
  { type: "promo-banner", label: "Promo banner", defaultProps: { heading: "Special offer", subheading: "Check out what's new" } },
  { type: "product-grid", label: "Product grid", defaultProps: { columns: 4 } },
  { type: "footer", label: "Footer", defaultProps: {} },
]

function makeBlocks(types) {
  return types.map((type, i) => {
    const entry = BLOCK_CATALOG.find((b) => b.type === type)
    return {
      id: `${type}-${i}`,
      type,
      order: i,
      enabled: true,
      props: entry ? { ...entry.defaultProps } : {},
    }
  })
}

export const LAYOUT_PRESETS = [
  {
    id: "classic",
    name: "Classic Storefront",
    description: "Navbar, hero banner, categories, then products.",
    blocks: makeBlocks(["navbar", "hero", "category-strip", "product-grid", "footer"]),
  },
  {
    id: "minimal-grid",
    name: "Minimal Grid",
    description: "Straight to the products, no hero.",
    blocks: makeBlocks(["navbar", "product-grid", "footer"]),
  },
  {
    id: "boutique-showcase",
    name: "Boutique Showcase",
    description: "Hero, a promo banner, then products.",
    blocks: makeBlocks(["navbar", "hero", "promo-banner", "product-grid", "footer"]),
  },
  {
    id: "category-first",
    name: "Category First",
    description: "Categories up top before the hero.",
    blocks: makeBlocks(["navbar", "category-strip", "hero", "product-grid", "footer"]),
  },
]

export function getDefaultLayout() {
  const defaultLayout = LAYOUT_PRESETS[0]
  return {
    layoutPreset: defaultLayout.id,
    blocks: defaultLayout.blocks.map((b) => ({ ...b, props: { ...b.props } })),
  }
}

export function buildThemeConfig(preset, layoutId = "classic", fontOverride) {
  const layoutPreset = LAYOUT_PRESETS.find((lp) => lp.id === layoutId) || LAYOUT_PRESETS[0]
  return {
    preset: preset.id,
    palette: { ...preset.palette },
    font: fontOverride || preset.font,
    layout: {
      layoutPreset: layoutPreset.id,
      blocks: layoutPreset.blocks.map((b) => ({ ...b, props: { ...b.props } })),
    },
  }
}

const TEMPLATE_PRESET_MAP = {
  fashion: {
    presetId: "warm-market",
    layoutId: "boutique-showcase",
    font: "serif",
    accent: "#A6472F",
  },
  electronics: {
    presetId: "minimal-mono",
    layoutId: "minimal-grid",
    font: "system",
    accent: "#3B4C6B",
  },
  grocery: {
    presetId: "warm-market",
    layoutId: "category-first",
    font: "system",
    accent: "#4B6350",
    paletteOverrides: {
      accent: "#4B6350",
      background: "#F8FAF7",
      surface: "#FFFFFF",
      border: "#D9E4D8",
      text: "#1D2A1F",
      muted: "#667A68",
    },
  },
  handicrafts: {
    presetId: "boutique",
    layoutId: "boutique-showcase",
    font: "serif",
    accent: "#A67C2E",
    paletteOverrides: {
      accent: "#A67C2E",
      background: "#FCF8EF",
      surface: "#FFFFFF",
      border: "#EADDC2",
      text: "#2B2418",
      muted: "#877657",
    },
  },
  food: {
    presetId: "warm-market",
    layoutId: "classic",
    font: "system",
    accent: "#8C3B3B",
    paletteOverrides: {
      accent: "#8C3B3B",
      background: "#FDF8F5",
      surface: "#FFFFFF",
      border: "#EAD4CC",
      text: "#291B1B",
      muted: "#856767",
    },
  },
}

export function getThemeConfigForTemplate(templateSlug) {
  const mapping = TEMPLATE_PRESET_MAP[templateSlug]
  if (!mapping) {
    const fallbackPreset = PRESETS[0]
    return {
      themeColor: fallbackPreset.palette.accent,
      themeConfig: buildThemeConfig(fallbackPreset),
    }
  }

  const basePreset = PRESETS.find((p) => p.id === mapping.presetId) || PRESETS[0]
  const themeConfig = buildThemeConfig(basePreset, mapping.layoutId, mapping.font)
  if (mapping.paletteOverrides) {
    themeConfig.palette = { ...themeConfig.palette, ...mapping.paletteOverrides }
  }

  return {
    themeColor: mapping.accent,
    themeConfig,
  }
}
