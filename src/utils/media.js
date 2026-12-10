const SEEDED_SHOP_BANNERS = {
  'demo-fashion': '/images/banners/fashion-banner.jpg',
  'demo-electronics': '/images/banners/electronics-banner.jpg',
  'demo-grocery': '/images/banners/grocery-banner.jpg',
  'demo-handicrafts': '/images/banners/handicrafts-banner.jpg',
  'demo-food': '/images/banners/food-banner.jpg',
}

const SEEDED_PRODUCT_IMAGES_BY_ID = {
  '00000000-0000-0000-0000-000000001001': '/images/products/leather-wallet.jpg',
  '00000000-0000-0000-0000-000000001002': '/images/products/tangail-panjabi.jpg',
  '00000000-0000-0000-0000-000000001003': '/images/products/chelsea-boots.jpg',
  '00000000-0000-0000-0000-000000001004': '/images/products/leather-tote.jpg',
  '00000000-0000-0000-0000-000000002001': '/images/products/gan-charger.jpg',
  '00000000-0000-0000-0000-000000002002': '/images/products/mechanical-keyboard.jpg',
  '00000000-0000-0000-0000-000000002003': '/images/products/anc-earbuds.jpg',
  '00000000-0000-0000-0000-000000002004': '/images/products/laptop-stand.jpg',
  '00000000-0000-0000-0000-000000003001': '/images/products/chinigura-rice.jpg',
  '00000000-0000-0000-0000-000000003002': '/images/products/mustard-oil.jpg',
  '00000000-0000-0000-0000-000000003003': '/images/products/raw-honey.jpg',
  '00000000-0000-0000-0000-000000003004': '/images/products/red-lentils.jpg',
  '00000000-0000-0000-0000-000000004001': '/images/products/terracotta-teaset.jpg',
  '00000000-0000-0000-0000-000000004002': '/images/products/jute-basket.jpg',
  '00000000-0000-0000-0000-000000004003': '/images/products/nakshi-cushion.jpg',
  '00000000-0000-0000-0000-000000005001': '/images/products/beef-tehari.jpg',
  '00000000-0000-0000-0000-000000005002': '/images/products/puli-pitha.jpg',
  '00000000-0000-0000-0000-000000005003': '/images/products/mango-pickle.jpg',
  '00000000-0000-0000-0000-000000005004': '/images/products/chicken-bhuna.jpg',
}

const SEEDED_PRODUCT_IMAGES_BY_NAME = {
  'hand-stitched leather wallet': '/images/products/leather-wallet.jpg',
  'tangail handloom panjabi': '/images/products/tangail-panjabi.jpg',
  'suede chelsea boots': '/images/products/chelsea-boots.jpg',
  'canvas & leather tote': '/images/products/leather-tote.jpg',
  '65w gan fast charger': '/images/products/gan-charger.jpg',
  'mechanical wireless keyboard': '/images/products/mechanical-keyboard.jpg',
  'anc wireless earbuds': '/images/products/anc-earbuds.jpg',
  'aluminum laptop stand': '/images/products/laptop-stand.jpg',
  'chinigura aromatic rice (5 kg)': '/images/products/chinigura-rice.jpg',
  'cold-pressed mustard oil (1 l)': '/images/products/mustard-oil.jpg',
  'sundarbans raw honey (500 g)': '/images/products/raw-honey.jpg',
  'deshi red lentils (2 kg)': '/images/products/red-lentils.jpg',
  'terracotta tea set (4 cups)': '/images/products/terracotta-teaset.jpg',
  'braided jute wall basket': '/images/products/jute-basket.jpg',
  'nakshi kantha cushion cover': '/images/products/nakshi-cushion.jpg',
  'homemade beef tehari box': '/images/products/beef-tehari.jpg',
  'narkel puli pitha (8 pcs)': '/images/products/puli-pitha.jpg',
  'sun-dried mango pickle (400 g)': '/images/products/mango-pickle.jpg',
  'chicken bhuna & parata meal': '/images/products/chicken-bhuna.jpg',
}

export function resolveProductImage(product) {
  if (!product) return null
  if (product.image_url) return product.image_url
  if (Array.isArray(product.image_urls) && product.image_urls.length > 0) {
    return product.image_urls[0]
  }
  if (product.id && SEEDED_PRODUCT_IMAGES_BY_ID[product.id]) {
    return SEEDED_PRODUCT_IMAGES_BY_ID[product.id]
  }
  const normalizedName = String(product.name || '').trim().toLowerCase()
  if (normalizedName && SEEDED_PRODUCT_IMAGES_BY_NAME[normalizedName]) {
    return SEEDED_PRODUCT_IMAGES_BY_NAME[normalizedName]
  }
  return null
}

export function resolveProductGallery(product) {
  if (!product) return []
  if (Array.isArray(product.image_urls) && product.image_urls.length > 0) {
    return product.image_urls
  }
  const single = resolveProductImage(product)
  return single ? [single] : []
}

export function resolveShopBanner(shop) {
  if (!shop) return null
  if (shop.hero_image_url) return shop.hero_image_url
  if (shop.slug && SEEDED_SHOP_BANNERS[shop.slug]) {
    return SEEDED_SHOP_BANNERS[shop.slug]
  }
  return null
}
