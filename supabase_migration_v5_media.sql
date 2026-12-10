-- =============================================================================
-- BazarHQ - Migration v5 Media Backfill (Idempotent)
-- Populates authentic product photography & hero banners for the 5 starter shops
-- and 19 seeded catalog products. Safe to re-run in Supabase SQL Editor.
-- =============================================================================

UPDATE public.shops
SET hero_image_url = CASE slug
  WHEN 'demo-fashion' THEN '/images/banners/fashion-banner.jpg'
  WHEN 'demo-electronics' THEN '/images/banners/electronics-banner.jpg'
  WHEN 'demo-grocery' THEN '/images/banners/grocery-banner.jpg'
  WHEN 'demo-handicrafts' THEN '/images/banners/handicrafts-banner.jpg'
  WHEN 'demo-food' THEN '/images/banners/food-banner.jpg'
  ELSE hero_image_url
END
WHERE slug IN ('demo-fashion', 'demo-electronics', 'demo-grocery', 'demo-handicrafts', 'demo-food')
  AND (hero_image_url IS NULL OR hero_image_url = '');

UPDATE public.products
SET
  image_url = CASE id::text
    WHEN '00000000-0000-0000-0000-000000001001' THEN '/images/products/leather-wallet.jpg'
    WHEN '00000000-0000-0000-0000-000000001002' THEN '/images/products/tangail-panjabi.jpg'
    WHEN '00000000-0000-0000-0000-000000001003' THEN '/images/products/chelsea-boots.jpg'
    WHEN '00000000-0000-0000-0000-000000001004' THEN '/images/products/leather-tote.jpg'
    WHEN '00000000-0000-0000-0000-000000002001' THEN '/images/products/gan-charger.jpg'
    WHEN '00000000-0000-0000-0000-000000002002' THEN '/images/products/mechanical-keyboard.jpg'
    WHEN '00000000-0000-0000-0000-000000002003' THEN '/images/products/anc-earbuds.jpg'
    WHEN '00000000-0000-0000-0000-000000002004' THEN '/images/products/laptop-stand.jpg'
    WHEN '00000000-0000-0000-0000-000000003001' THEN '/images/products/chinigura-rice.jpg'
    WHEN '00000000-0000-0000-0000-000000003002' THEN '/images/products/mustard-oil.jpg'
    WHEN '00000000-0000-0000-0000-000000003003' THEN '/images/products/raw-honey.jpg'
    WHEN '00000000-0000-0000-0000-000000003004' THEN '/images/products/red-lentils.jpg'
    WHEN '00000000-0000-0000-0000-000000004001' THEN '/images/products/terracotta-teaset.jpg'
    WHEN '00000000-0000-0000-0000-000000004002' THEN '/images/products/jute-basket.jpg'
    WHEN '00000000-0000-0000-0000-000000004003' THEN '/images/products/nakshi-cushion.jpg'
    WHEN '00000000-0000-0000-0000-000000005001' THEN '/images/products/beef-tehari.jpg'
    WHEN '00000000-0000-0000-0000-000000005002' THEN '/images/products/puli-pitha.jpg'
    WHEN '00000000-0000-0000-0000-000000005003' THEN '/images/products/mango-pickle.jpg'
    WHEN '00000000-0000-0000-0000-000000005004' THEN '/images/products/chicken-bhuna.jpg'
    ELSE image_url
  END,
  image_urls = CASE id::text
    WHEN '00000000-0000-0000-0000-000000001001' THEN ARRAY['/images/products/leather-wallet.jpg']
    WHEN '00000000-0000-0000-0000-000000001002' THEN ARRAY['/images/products/tangail-panjabi.jpg']
    WHEN '00000000-0000-0000-0000-000000001003' THEN ARRAY['/images/products/chelsea-boots.jpg']
    WHEN '00000000-0000-0000-0000-000000001004' THEN ARRAY['/images/products/leather-tote.jpg']
    WHEN '00000000-0000-0000-0000-000000002001' THEN ARRAY['/images/products/gan-charger.jpg']
    WHEN '00000000-0000-0000-0000-000000002002' THEN ARRAY['/images/products/mechanical-keyboard.jpg']
    WHEN '00000000-0000-0000-0000-000000002003' THEN ARRAY['/images/products/anc-earbuds.jpg']
    WHEN '00000000-0000-0000-0000-000000002004' THEN ARRAY['/images/products/laptop-stand.jpg']
    WHEN '00000000-0000-0000-0000-000000003001' THEN ARRAY['/images/products/chinigura-rice.jpg']
    WHEN '00000000-0000-0000-0000-000000003002' THEN ARRAY['/images/products/mustard-oil.jpg']
    WHEN '00000000-0000-0000-0000-000000003003' THEN ARRAY['/images/products/raw-honey.jpg']
    WHEN '00000000-0000-0000-0000-000000003004' THEN ARRAY['/images/products/red-lentils.jpg']
    WHEN '00000000-0000-0000-0000-000000004001' THEN ARRAY['/images/products/terracotta-teaset.jpg']
    WHEN '00000000-0000-0000-0000-000000004002' THEN ARRAY['/images/products/jute-basket.jpg']
    WHEN '00000000-0000-0000-0000-000000004003' THEN ARRAY['/images/products/nakshi-cushion.jpg']
    WHEN '00000000-0000-0000-0000-000000005001' THEN ARRAY['/images/products/beef-tehari.jpg']
    WHEN '00000000-0000-0000-0000-000000005002' THEN ARRAY['/images/products/puli-pitha.jpg']
    WHEN '00000000-0000-0000-0000-000000005003' THEN ARRAY['/images/products/mango-pickle.jpg']
    WHEN '00000000-0000-0000-0000-000000005004' THEN ARRAY['/images/products/chicken-bhuna.jpg']
    ELSE image_urls
  END
WHERE id::text LIKE '00000000-0000-0000-0000-00000000%'
  AND (image_url IS NULL OR image_url = '');
