-- =============================================================================
-- BazarHQ - Complete Supabase PostgreSQL Schema, RLS Policies & Demo Seed Data
-- Run this script directly in the Supabase SQL Editor.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

-- User profiles (mirrors auth.users with application role)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  role text NOT NULL DEFAULT 'merchant' CHECK (role IN ('merchant', 'super_admin')),
  is_suspended boolean NOT NULL DEFAULT false,
  suspension_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Multi-tenant shops (owner_id is nullable only so platform demo shops can be seeded
-- without synthetic auth.users rows; user-created shops enforce auth.uid() = owner_id via RLS)
CREATE TABLE IF NOT EXISTS public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  is_published boolean NOT NULL DEFAULT false,
  theme_color text NOT NULL DEFAULT '#A6472F',
  theme_config jsonb,
  hero_image_url text,
  contact_phone text,
  payment_config jsonb NOT NULL DEFAULT '{
    "cod": { "enabled": true, "max_amount": null },
    "bkash": { "enabled": false, "number": "", "instructions": "" },
    "nagad": { "enabled": false, "number": "", "instructions": "" },
    "rocket": { "enabled": false, "number": "", "instructions": "" },
    "sslcommerz": { "enabled": false, "sandbox": true }
  }'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Products belonging to a shop
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  compare_at_price numeric(10, 2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  category text,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_url text,
  image_urls text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'inactive', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Customer orders
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  district text,
  delivery_address text NOT NULL,
  delivery_note text,
  total_amount numeric(10, 2) NOT NULL CHECK (total_amount >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method text NOT NULL DEFAULT 'cod' CHECK (payment_method IN ('cod', 'bkash', 'nagad', 'rocket', 'sslcommerz')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'pending_verification', 'paid', 'failed')),
  transaction_id text,
  payment_gateway_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  cancellation_reason text,
  status_timeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Line items for each order
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  selected_variant text,
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Helpful indexes for common queries
CREATE INDEX IF NOT EXISTS idx_shops_owner_id ON public.shops(owner_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_one_per_owner
  ON public.shops(owner_id) WHERE owner_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_shops_published_created ON public.shops(is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_shop_status ON public.products(shop_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_shop_created ON public.orders(shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_transaction_id ON public.orders(transaction_id) WHERE transaction_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- -----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS & TRIGGERS
-- -----------------------------------------------------------------------------

-- Checks super_admin role without triggering recursive RLS on public.profiles
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'super_admin'
  );
$$;

-- Central suspension guard used by every merchant-owned mutation policy.
CREATE OR REPLACE FUNCTION public.is_active_merchant(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_user_id
      AND role = 'merchant'
      AND is_suspended = false
  );
$$;

-- Validates email syntax and blocks reserved/disposable domains
CREATE OR REPLACE FUNCTION public.is_valid_email(p_email text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_email text;
  v_local text;
  v_domain text;
  v_tld text;
BEGIN
  IF p_email IS NULL THEN
    RETURN false;
  END IF;

  v_email := lower(trim(p_email));

  IF length(v_email) < 5 OR length(v_email) > 254 THEN
    RETURN false;
  END IF;

  IF v_email ~ '\s' OR v_email ~ '\.\.' THEN
    RETURN false;
  END IF;

  IF v_email !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$' THEN
    RETURN false;
  END IF;

  v_local := split_part(v_email, '@', 1);
  v_domain := split_part(v_email, '@', 2);

  IF length(v_local) > 64 OR length(v_domain) > 253 THEN
    RETURN false;
  END IF;

  IF left(v_local, 1) = '.' OR right(v_local, 1) = '.' THEN
    RETURN false;
  END IF;

  IF v_domain ~ '(^|\.)-' OR v_domain ~ '-(\.|$)' THEN
    RETURN false;
  END IF;

  v_tld := regexp_replace(v_domain, '^.*\.', '');
  IF v_tld !~ '^([a-z]{2,24}|xn--[a-z0-9]{2,59})$' THEN
    RETURN false;
  END IF;

  IF v_tld IN ('local', 'localhost', 'internal', 'invalid', 'example', 'test', 'lan', 'home', 'arpa') THEN
    RETURN false;
  END IF;

  IF v_domain IN (
    'example.com', 'example.org', 'example.net',
    'test.com', 'test.org', 'test.net',
    'domain.com', 'email.com',
    'mailinator.com', 'guerrillamail.com', 'guerrillamail.org', 'guerrillamail.net',
    'sharklasers.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com',
    '10minutemail.com', 'trashmail.com', 'throwawaymail.com',
    'fakeinbox.com', 'getnada.com', 'dispostable.com', 'maildrop.cc'
  ) THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$;

-- Automatically create a merchant profile on signup so profile exists even when
-- Supabase email confirmation is enabled (where client session may be null at signup).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_email(NEW.email) THEN
    RAISE EXCEPTION 'Invalid email address. Please sign up with a valid email.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, lower(trim(NEW.email)), 'merchant')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.validate_profile_email()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.email IS NULL OR NOT public.is_valid_email(NEW.email) THEN
    RAISE EXCEPTION 'Invalid email address on profile.'
      USING ERRCODE = '22023';
  END IF;
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_profile_email ON public.profiles;
CREATE TRIGGER trg_validate_profile_email
  BEFORE INSERT OR UPDATE OF email ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_profile_email();

-- Guard product updates made by non-owners during guest/customer checkout so only
-- stock_quantity can be decremented (prevents price/name/status tampering).
CREATE OR REPLACE FUNCTION public.guard_customer_product_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_owner boolean;
BEGIN
  IF current_setting('bazarhq.in_place_order', true) = 'true' THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.shops s
    WHERE s.id = OLD.shop_id
      AND s.owner_id = auth.uid()
  ) INTO v_is_owner;

  IF v_is_owner OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.shop_id IS DISTINCT FROM OLD.shop_id
     OR NEW.name IS DISTINCT FROM OLD.name
     OR NEW.description IS DISTINCT FROM OLD.description
     OR NEW.price IS DISTINCT FROM OLD.price
     OR NEW.compare_at_price IS DISTINCT FROM OLD.compare_at_price
     OR NEW.variants IS DISTINCT FROM OLD.variants
     OR NEW.low_stock_threshold IS DISTINCT FROM OLD.low_stock_threshold
     OR NEW.category IS DISTINCT FROM OLD.category
     OR NEW.image_url IS DISTINCT FROM OLD.image_url
     OR NEW.image_urls IS DISTINCT FROM OLD.image_urls
     OR NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Customers may only update stock_quantity during checkout';
  END IF;

  IF NEW.stock_quantity < 0 OR NEW.stock_quantity > OLD.stock_quantity THEN
    RAISE EXCEPTION 'Invalid stock_quantity update';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_customer_product_update ON public.products;
CREATE TRIGGER trg_guard_customer_product_update
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_customer_product_update();

-- -----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- PROFILES policies
DROP POLICY IF EXISTS "Users can view own profile or super_admin views all" ON public.profiles;
CREATE POLICY "Users can view own profile or super_admin views all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_super_admin());

DROP POLICY IF EXISTS "Users can insert own merchant profile" ON public.profiles;
CREATE POLICY "Users can insert own merchant profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id AND role = 'merchant');

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- SHOPS policies
DROP POLICY IF EXISTS "Published shops are publicly viewable" ON public.shops;
CREATE POLICY "Published shops are publicly viewable"
  ON public.shops FOR SELECT
  TO anon, authenticated
  USING (
    is_published = true
    OR auth.uid() = owner_id
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Authenticated users can create their own shop" ON public.shops;
CREATE POLICY "Authenticated users can create their own shop"
  ON public.shops FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id AND public.is_active_merchant());

DROP POLICY IF EXISTS "Owners and super_admins can update shops" ON public.shops;
CREATE POLICY "Owners and super_admins can update shops"
  ON public.shops FOR UPDATE
  TO authenticated
  USING ((auth.uid() = owner_id AND public.is_active_merchant()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_merchant()) OR public.is_super_admin());

DROP POLICY IF EXISTS "Owners and super_admins can delete shops" ON public.shops;
CREATE POLICY "Owners and super_admins can delete shops"
  ON public.shops FOR DELETE
  TO authenticated
  USING ((auth.uid() = owner_id AND public.is_active_merchant()) OR public.is_super_admin());

-- PRODUCTS policies
DROP POLICY IF EXISTS "Active products of published shops are publicly viewable" ON public.products;
CREATE POLICY "Active products of published shops are publicly viewable"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (
    (
      status = 'active'
      AND EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id = shop_id AND s.is_published = true
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid() AND public.is_active_merchant()
    )
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Shop owners can insert products" ON public.products;
CREATE POLICY "Shop owners can insert products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Shop owners and checkout customers can update products" ON public.products;
DROP POLICY IF EXISTS "Shop owners can update products" ON public.products;
CREATE POLICY "Shop owners can update products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid() AND public.is_active_merchant()
    )
    OR public.is_super_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid() AND public.is_active_merchant()
    )
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Shop owners can delete products" ON public.products;
CREATE POLICY "Shop owners can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid() AND public.is_active_merchant()
    )
    OR public.is_super_admin()
  );

-- ORDERS policies
-- Note: checkout/page.js runs `.from('orders').insert(...).select().single()` as anon/authenticated,
-- which requires a SELECT policy allowing the caller to read back the newly inserted row.
-- The 5-second window lets RETURNING succeed during checkout without exposing historical orders.
DROP POLICY IF EXISTS "Anyone can place orders in published shops" ON public.orders;

DROP POLICY IF EXISTS "Owners, super_admins, and immediate checkout can view orders" ON public.orders;
DROP POLICY IF EXISTS "Owners and super_admins can view orders" ON public.orders;
CREATE POLICY "Owners and super_admins can view orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid()
    )
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Shop owners can update order status" ON public.orders;
CREATE POLICY "Shop owners can update order status"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid() AND public.is_active_merchant()
    )
    OR public.is_super_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_id AND s.owner_id = auth.uid() AND public.is_active_merchant()
    )
    OR public.is_super_admin()
  );

-- ORDER_ITEMS policies
DROP POLICY IF EXISTS "Anyone can insert order items for published shops" ON public.order_items;

DROP POLICY IF EXISTS "Shop owners and super_admins can view order items" ON public.order_items;
CREATE POLICY "Shop owners and super_admins can view order items"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.shops s ON s.id = o.shop_id
      WHERE o.id = order_id AND s.owner_id = auth.uid()
    )
    OR public.is_super_admin()
  );

-- -----------------------------------------------------------------------------
-- 4. STORAGE BUCKET & POLICIES (product-images)
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images', 'product-images', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read access for product-images" ON storage.objects;
CREATE POLICY "Public read access for product-images"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Authenticated users can upload product-images" ON storage.objects;
CREATE POLICY "Authenticated users can upload product-images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Authenticated users can update product-images" ON storage.objects;
CREATE POLICY "Authenticated users can update product-images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND owner_id = auth.uid()::text)
  WITH CHECK (bucket_id = 'product-images' AND owner_id = auth.uid()::text);

DROP POLICY IF EXISTS "Authenticated users can delete product-images" ON storage.objects;
CREATE POLICY "Authenticated users can delete product-images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND owner_id = auth.uid()::text);

REVOKE INSERT ON public.orders, public.order_items FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. SAMPLE SEED DATA FOR THE 5 DEMO SHOPS (src/utils/templates.js)
-- -----------------------------------------------------------------------------

INSERT INTO public.shops (id, owner_id, name, slug, is_published, theme_color, theme_config)
VALUES
  (
    '00000000-0000-0000-0000-000000000101',
    NULL,
    'Dhaka Loom & Leather',
    'demo-fashion',
    true,
    '#A6472F',
    '{
      "preset": "warm-market",
      "palette": {
        "accent": "#A6472F",
        "background": "#FDF9F0",
        "surface": "#FBF6EC",
        "border": "#E3D2B4",
        "text": "#241F1C",
        "muted": "#8A7C63"
      },
      "font": "serif",
      "layout": {
        "layoutPreset": "boutique-showcase",
        "blocks": [
          { "id": "navbar-0", "type": "navbar", "order": 0, "enabled": true, "props": { "showSearch": true } },
          { "id": "promo-banner-1", "type": "promo-banner", "order": 1, "enabled": true, "props": { "heading": "New Festive Collection", "subheading": "Handcrafted leather & cotton apparel made in Bangladesh" } },
          { "id": "category-strip-2", "type": "category-strip", "order": 2, "enabled": true, "props": {} },
          { "id": "product-grid-3", "type": "product-grid", "order": 3, "enabled": true, "props": { "columns": 4 } },
          { "id": "footer-4", "type": "footer", "order": 4, "enabled": true, "props": {} }
        ]
      }
    }'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000102',
    NULL,
    'Volt & Pixel',
    'demo-electronics',
    true,
    '#3B4C6B',
    '{
      "preset": "minimal-mono",
      "palette": {
        "accent": "#3B4C6B",
        "background": "#FFFFFF",
        "surface": "#F7F7F7",
        "border": "#E5E5E5",
        "text": "#111111",
        "muted": "#6B6B6B"
      },
      "font": "system",
      "layout": {
        "layoutPreset": "minimal-grid",
        "blocks": [
          { "id": "navbar-0", "type": "navbar", "order": 0, "enabled": true, "props": { "showSearch": true } },
          { "id": "category-strip-1", "type": "category-strip", "order": 1, "enabled": true, "props": {} },
          { "id": "product-grid-2", "type": "product-grid", "order": 2, "enabled": true, "props": { "columns": 4 } },
          { "id": "footer-3", "type": "footer", "order": 3, "enabled": true, "props": {} }
        ]
      }
    }'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000103',
    NULL,
    'Shobuj Bazar',
    'demo-grocery',
    true,
    '#4B6350',
    '{
      "preset": "warm-market",
      "palette": {
        "accent": "#4B6350",
        "background": "#F8FAF7",
        "surface": "#FFFFFF",
        "border": "#D9E4D8",
        "text": "#1D2A1F",
        "muted": "#667A68"
      },
      "font": "system",
      "layout": {
        "layoutPreset": "category-first",
        "blocks": [
          { "id": "navbar-0", "type": "navbar", "order": 0, "enabled": true, "props": { "showSearch": true } },
          { "id": "category-strip-1", "type": "category-strip", "order": 1, "enabled": true, "props": {} },
          { "id": "promo-banner-2", "type": "promo-banner", "order": 2, "enabled": true, "props": { "heading": "Fresh Daily Essentials", "subheading": "Farm-sourced rice, mustard oil, and pantry staples" } },
          { "id": "product-grid-3", "type": "product-grid", "order": 3, "enabled": true, "props": { "columns": 4 } },
          { "id": "footer-4", "type": "footer", "order": 4, "enabled": true, "props": {} }
        ]
      }
    }'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000104',
    NULL,
    'Matir Karigor',
    'demo-handicrafts',
    true,
    '#A67C2E',
    '{
      "preset": "boutique",
      "palette": {
        "accent": "#A67C2E",
        "background": "#FCF8EF",
        "surface": "#FFFFFF",
        "border": "#EADDC2",
        "text": "#2B2418",
        "muted": "#877657"
      },
      "font": "serif",
      "layout": {
        "layoutPreset": "boutique-showcase",
        "blocks": [
          { "id": "navbar-0", "type": "navbar", "order": 0, "enabled": true, "props": { "showSearch": true } },
          { "id": "promo-banner-1", "type": "promo-banner", "order": 1, "enabled": true, "props": { "heading": "Artisan Heritage", "subheading": "Clay pottery, jute weaves, and nakshi crafts from rural workshops" } },
          { "id": "category-strip-2", "type": "category-strip", "order": 2, "enabled": true, "props": {} },
          { "id": "product-grid-3", "type": "product-grid", "order": 3, "enabled": true, "props": { "columns": 3 } },
          { "id": "footer-4", "type": "footer", "order": 4, "enabled": true, "props": {} }
        ]
      }
    }'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000105',
    NULL,
    'Ghoroa Kitchen',
    'demo-food',
    true,
    '#8C3B3B',
    '{
      "preset": "warm-market",
      "palette": {
        "accent": "#8C3B3B",
        "background": "#FDF8F5",
        "surface": "#FFFFFF",
        "border": "#EAD4CC",
        "text": "#291B1B",
        "muted": "#856767"
      },
      "font": "system",
      "layout": {
        "layoutPreset": "classic",
        "blocks": [
          { "id": "navbar-0", "type": "navbar", "order": 0, "enabled": true, "props": { "showSearch": true } },
          { "id": "promo-banner-1", "type": "promo-banner", "order": 1, "enabled": true, "props": { "heading": "Freshly Prepared Today", "subheading": "Homemade meals, pithas, and traditional pickles" } },
          { "id": "category-strip-2", "type": "category-strip", "order": 2, "enabled": true, "props": {} },
          { "id": "product-grid-3", "type": "product-grid", "order": 3, "enabled": true, "props": { "columns": 4 } },
          { "id": "footer-4", "type": "footer", "order": 4, "enabled": true, "props": {} }
        ]
      }
    }'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

-- Sample products for the 5 demo shops
INSERT INTO public.products (id, shop_id, name, description, price, category, stock_quantity, status)
VALUES
  -- demo-fashion
  ('00000000-0000-0000-0000-000000001001', '00000000-0000-0000-0000-000000000101', 'Hand-Stitched Leather Wallet', 'Full-grain vegetable-tanned bifold wallet with 6 card slots.', 1250.00, 'Accessories', 18, 'active'),
  ('00000000-0000-0000-0000-000000001002', '00000000-0000-0000-0000-000000000101', 'Tangail Handloom Panjabi', 'Breathable pure cotton panjabi with subtle woven border.', 1850.00, 'Clothing', 12, 'active'),
  ('00000000-0000-0000-0000-000000001003', '00000000-0000-0000-0000-000000000101', 'Suede Chelsea Boots', 'Classic ankle boots crafted with durable rubber outsoles.', 3400.00, 'Footwear', 4, 'active'),
  ('00000000-0000-0000-0000-000000001004', '00000000-0000-0000-0000-000000000101', 'Canvas & Leather Tote', 'Everyday carryall with reinforced leather handles.', 1650.00, 'Bags', 9, 'active'),

  -- demo-electronics
  ('00000000-0000-0000-0000-000000002001', '00000000-0000-0000-0000-000000000102', '65W GaN Fast Charger', 'Compact dual USB-C wall adapter for laptops and phones.', 2200.00, 'Chargers', 25, 'active'),
  ('00000000-0000-0000-0000-000000002002', '00000000-0000-0000-0000-000000000102', 'Mechanical Wireless Keyboard', '75% hot-swappable layout with tactile switches and Bluetooth.', 4850.00, 'Peripherals', 7, 'active'),
  ('00000000-0000-0000-0000-000000002003', '00000000-0000-0000-0000-000000000102', 'ANC Wireless Earbuds', 'Active noise cancellation with 30-hour charging case.', 2950.00, 'Audio', 3, 'active'),
  ('00000000-0000-0000-0000-000000002004', '00000000-0000-0000-0000-000000000102', 'Aluminum Laptop Stand', 'Ergonomic foldable stand compatible with 13-16 inch laptops.', 1150.00, 'Accessories', 16, 'active'),

  -- demo-grocery
  ('00000000-0000-0000-0000-000000003001', '00000000-0000-0000-0000-000000000103', 'Chinigura Aromatic Rice (5 kg)', 'Aged fragrant Dinajpur chinigura rice for polao and biryani.', 720.00, 'Grains', 40, 'active'),
  ('00000000-0000-0000-0000-000000003002', '00000000-0000-0000-0000-000000000103', 'Cold-Pressed Mustard Oil (1 L)', 'Pure ghani-pressed mustard oil with rich natural aroma.', 360.00, 'Oils', 30, 'active'),
  ('00000000-0000-0000-0000-000000003003', '00000000-0000-0000-0000-000000000103', 'Sundarbans Raw Honey (500 g)', 'Unfiltered wildflower honey harvested in small batches.', 650.00, 'Pantry', 5, 'active'),
  ('00000000-0000-0000-0000-000000003004', '00000000-0000-0000-0000-000000000103', 'Deshi Red Lentils (2 kg)', 'Cleaned and sorted masoor dal ready for daily cooking.', 290.00, 'Pulses', 50, 'active'),

  -- demo-handicrafts
  ('00000000-0000-0000-0000-000000004001', '00000000-0000-0000-0000-000000000104', 'Terracotta Tea Set (4 Cups)', 'Kiln-fired clay kettle and four matching kulhad cups.', 980.00, 'Pottery', 10, 'active'),
  ('00000000-0000-0000-0000-000000004002', '00000000-0000-0000-0000-000000000104', 'Braided Jute Wall Basket', 'Handwoven golden jute decor basket made by Bogura artisans.', 640.00, 'Jute Decor', 14, 'active'),
  ('00000000-0000-0000-0000-000000004003', '00000000-0000-0000-0000-000000000104', 'Nakshi Kantha Cushion Cover', 'Embroidered cotton cushion cover (16x16 inch) with traditional motifs.', 750.00, 'Textiles', 4, 'active'),

  -- demo-food
  ('00000000-0000-0000-0000-000000005001', '00000000-0000-0000-0000-000000000105', 'Homemade Beef Tehari Box', 'Fragrant chinigura rice slow-cooked with tender spiced beef.', 340.00, 'Meals', 20, 'active'),
  ('00000000-0000-0000-0000-000000005002', '00000000-0000-0000-0000-000000000105', 'Narkel Puli Pitha (8 pcs)', 'Steamed rice-flour dumplings filled with coconut and date jaggery.', 260.00, 'Snacks', 15, 'active'),
  ('00000000-0000-0000-0000-000000005003', '00000000-0000-0000-0000-000000000105', 'Sun-Dried Mango Pickle (400 g)', 'Mustard oil achar made with green mangoes and roasted spices.', 310.00, 'Pickles', 4, 'active'),
  ('00000000-0000-0000-0000-000000005004', '00000000-0000-0000-0000-000000000105', 'Chicken Bhuna & Parata Meal', 'Two flaky paratas served with rich homemade chicken bhuna.', 290.00, 'Meals', 22, 'active')
ON CONFLICT (id) DO NOTHING;

UPDATE public.shops
SET
  contact_phone = COALESCE(contact_phone, '01700000000'),
  payment_config = '{
    "cod": { "enabled": true, "max_amount": 25000 },
    "bkash": { "enabled": true, "number": "01700000000", "instructions": "Send Money to 01700000000 (Personal) and enter your TrxID below." },
    "nagad": { "enabled": false, "number": "", "instructions": "" },
    "rocket": { "enabled": false, "number": "", "instructions": "" },
    "sslcommerz": { "enabled": true, "store_id": "bazarhq_sandbox", "store_passwd": "sandbox_key", "sandbox": true }
  }'::jsonb
WHERE slug LIKE 'demo-%';

-- -----------------------------------------------------------------------------
-- 6. PUBLIC ORDER TRACKING RPC (C4)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.track_order(
  p_shop_slug text,
  p_order_id uuid,
  p_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_shop public.shops%ROWTYPE;
  v_owner_email text;
  v_items jsonb;
  v_input_digits text;
  v_order_digits text;
  v_fallback_phone text;
BEGIN
  v_input_digits := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  IF length(v_input_digits) < 10 THEN
    RETURN NULL;
  END IF;

  SELECT s.*
  INTO v_shop
  FROM public.shops s
  WHERE s.slug = p_shop_slug
    AND s.is_published = true;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT o.*
  INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
    AND o.shop_id = v_shop.id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_order_digits := regexp_replace(COALESCE(v_order.customer_phone, ''), '\D', '', 'g');
  IF right(v_order_digits, 11) IS DISTINCT FROM right(v_input_digits, 11) THEN
    RETURN NULL;
  END IF;

  SELECT p.email
  INTO v_owner_email
  FROM public.profiles p
  WHERE p.id = v_shop.owner_id;

  v_fallback_phone := COALESCE(
    NULLIF(v_shop.contact_phone, ''),
    NULLIF(v_shop.payment_config->'bkash'->>'number', ''),
    NULLIF(v_shop.payment_config->'nagad'->>'number', ''),
    NULLIF(v_shop.payment_config->'rocket'->>'number', '')
  );

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', oi.id,
        'product_id', oi.product_id,
        'product_name', oi.product_name,
        'selected_variant', oi.selected_variant,
        'price', oi.price,
        'quantity', oi.quantity
      )
      ORDER BY oi.created_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id;

  RETURN jsonb_build_object(
    'id', v_order.id,
    'status', v_order.status,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'transaction_id', v_order.transaction_id,
    'payment_gateway_meta', COALESCE(v_order.payment_gateway_meta, '{}'::jsonb),
    'customer_name', v_order.customer_name,
    'district', v_order.district,
    'delivery_address', v_order.delivery_address,
    'delivery_note', v_order.delivery_note,
    'total_amount', v_order.total_amount,
    'cancellation_reason', v_order.cancellation_reason,
    'status_timeline', v_order.status_timeline,
    'created_at', v_order.created_at,
    'items', v_items,
    'shop', jsonb_build_object(
      'name', v_shop.name,
      'slug', v_shop.slug,
      'theme_color', v_shop.theme_color,
      'theme_config', v_shop.theme_config,
      'contact_email', v_owner_email,
      'contact_phone', v_fallback_phone
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_order(text, uuid, text) TO anon, authenticated;

-- Automatic order status_timeline trigger (keeps web & mobile order status updates consistent)
CREATE OR REPLACE FUNCTION public.sync_order_status_timeline()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status_timeline IS NULL OR jsonb_array_length(NEW.status_timeline) = 0 THEN
      NEW.status_timeline := jsonb_build_array(
        jsonb_build_object('status', NEW.status, 'timestamp', COALESCE(NEW.created_at, now()))
      );
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status_timeline IS NOT DISTINCT FROM OLD.status_timeline THEN
      NEW.status_timeline := COALESCE(OLD.status_timeline, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('status', NEW.status, 'timestamp', now())
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_order_status_timeline ON public.orders;
CREATE TRIGGER trg_sync_order_status_timeline
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_order_status_timeline();

-- Enforce the fulfillment/payment state machines in the database so web,
-- mobile, and direct REST callers cannot disagree about valid transitions.
CREATE OR REPLACE FUNCTION public.guard_order_state_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status IN ('delivered', 'cancelled')
       OR (OLD.status = 'pending' AND NEW.status NOT IN ('confirmed', 'cancelled'))
       OR (OLD.status = 'confirmed' AND NEW.status NOT IN ('shipped', 'cancelled'))
       OR (OLD.status = 'shipped' AND NEW.status NOT IN ('delivered', 'cancelled')) THEN
      RAISE EXCEPTION 'Invalid order status transition: % -> %', OLD.status, NEW.status;
    END IF;
  END IF;

  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status
     AND COALESCE(auth.role(), '') <> 'service_role' THEN
    IF OLD.payment_status = 'paid'
       OR (OLD.payment_method = 'sslcommerz')
       OR (OLD.payment_method IN ('bkash', 'nagad', 'rocket')
           AND NOT (OLD.payment_status = 'pending_verification' AND NEW.payment_status IN ('paid', 'failed')))
       OR (OLD.payment_method = 'cod'
           AND NOT (OLD.payment_status = 'pending' AND NEW.payment_status = 'paid')) THEN
      RAISE EXCEPTION 'Invalid payment status transition for %: % -> %',
        OLD.payment_method, OLD.payment_status, NEW.payment_status;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_order_state_transition ON public.orders;
CREATE TRIGGER trg_guard_order_state_transition
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_order_state_transition();

CREATE OR REPLACE FUNCTION public.restore_cancelled_order_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item record;
  v_product public.products%ROWTYPE;
  v_parts text[];
  v_group jsonb;
  v_opt jsonb;
  v_new_options jsonb;
  v_updated_variants jsonb;
BEGIN
  IF NEW.status <> 'cancelled' OR OLD.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  PERFORM set_config('bazarhq.in_place_order', 'true', true);
  FOR v_item IN
    SELECT product_id, quantity, selected_variant
    FROM public.order_items
    WHERE order_id = NEW.id AND product_id IS NOT NULL
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    v_updated_variants := v_product.variants;
    IF v_item.selected_variant IS NOT NULL
       AND jsonb_typeof(v_product.variants) = 'array' THEN
      v_parts := string_to_array(v_item.selected_variant, ', ');
      v_updated_variants := '[]'::jsonb;
      FOR v_group IN SELECT value FROM jsonb_array_elements(v_product.variants)
      LOOP
        v_new_options := '[]'::jsonb;
        FOR v_opt IN SELECT value FROM jsonb_array_elements(COALESCE(v_group->'options', '[]'::jsonb))
        LOOP
          IF ((v_group->>'name') || ': ' || (v_opt->>'value')) = ANY(v_parts) THEN
            v_opt := jsonb_set(
              v_opt,
              '{stock}',
              to_jsonb(COALESCE((v_opt->>'stock')::integer, 0) + v_item.quantity)
            );
          END IF;
          v_new_options := v_new_options || jsonb_build_array(v_opt);
        END LOOP;
        v_updated_variants := v_updated_variants || jsonb_build_array(
          jsonb_set(v_group, '{options}', v_new_options)
        );
      END LOOP;
    END IF;

    UPDATE public.products
    SET stock_quantity = stock_quantity + v_item.quantity,
        variants = v_updated_variants
    WHERE id = v_product.id;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restore_cancelled_order_inventory ON public.orders;
CREATE TRIGGER trg_restore_cancelled_order_inventory
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.restore_cancelled_order_inventory();

-- Atomic Checkout RPC (shared by Web and Mobile apps)
CREATE OR REPLACE FUNCTION public.place_order(
  p_shop_slug text,
  p_customer_name text,
  p_customer_phone text,
  p_district text,
  p_delivery_address text,
  p_delivery_note text DEFAULT NULL,
  p_payment_method text DEFAULT 'cod',
  p_transaction_id text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_item jsonb;
  v_product public.products%ROWTYPE;
  v_qty integer;
  v_selected_variant text;
  v_unit_price numeric(10, 2);
  v_total_amount numeric(10, 2) := 0;
  v_payment_status text;
  v_tx_id text;
  v_method_enabled boolean;
  v_cod_max numeric(10, 2);
  v_now timestamptz := now();
  v_resolved_items jsonb := '[]'::jsonb;
  v_updated_variants jsonb;
  v_group jsonb;
  v_opt jsonb;
  v_new_options jsonb;
  v_parts text[];
  v_g_name text;
  v_o_val text;
  v_opt_stock integer;
  v_matched_count integer;
  v_group_match_count integer;
  v_res_item jsonb;
BEGIN
  IF NULLIF(trim(COALESCE(p_customer_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Customer name is required';
  END IF;
  IF NULLIF(trim(COALESCE(p_customer_phone, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Customer phone is required';
  END IF;
  IF regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g') !~ '^01[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'A valid 11-digit Bangladeshi phone number is required';
  END IF;
  IF NULLIF(trim(COALESCE(p_delivery_address, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Delivery address is required';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty';
  END IF;

  PERFORM set_config('bazarhq.in_place_order', 'true', true);

  SELECT *
  INTO v_shop
  FROM public.shops
  WHERE slug = p_shop_slug
    AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found or not published';
  END IF;

  IF p_payment_method NOT IN ('cod', 'bkash', 'nagad', 'rocket', 'sslcommerz') THEN
    RAISE EXCEPTION 'Unsupported payment method';
  END IF;

  IF v_shop.payment_config IS NULL THEN
    v_method_enabled := (p_payment_method = 'cod');
  ELSE
    v_method_enabled := COALESCE(
      (v_shop.payment_config->p_payment_method->>'enabled')::boolean,
      p_payment_method = 'cod'
    );
  END IF;

  IF NOT v_method_enabled THEN
    RAISE EXCEPTION 'Selected payment method is not enabled for this shop';
  END IF;

  v_tx_id := NULLIF(trim(COALESCE(p_transaction_id, '')), '');
  IF p_payment_method IN ('bkash', 'nagad', 'rocket') AND v_tx_id IS NULL THEN
    RAISE EXCEPTION 'Transaction ID is required for %', p_payment_method;
  END IF;
  IF p_payment_method IN ('bkash', 'nagad', 'rocket') THEN
    IF length(v_tx_id) < 6 OR length(v_tx_id) > 64 OR v_tx_id !~ '^[A-Za-z0-9_-]+$' THEN
      RAISE EXCEPTION 'Invalid transaction ID format';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.orders
      WHERE payment_method = p_payment_method
        AND lower(transaction_id) = lower(v_tx_id)
    ) THEN
      RAISE EXCEPTION 'This transaction ID has already been used';
    END IF;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::integer, 0);
    v_selected_variant := NULLIF(trim(COALESCE(v_item->>'selected_variant', '')), '');

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be greater than zero';
    END IF;

    SELECT *
    INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
      AND shop_id = v_shop.id
      AND status = 'active'
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found or unavailable';
    END IF;

    IF v_product.stock_quantity < v_qty THEN
      RAISE EXCEPTION '% is out of stock. Only % left.', v_product.name, v_product.stock_quantity;
    END IF;

    v_unit_price := v_product.price;

    IF jsonb_typeof(v_product.variants) = 'array' AND jsonb_array_length(v_product.variants) > 0 THEN
      IF v_selected_variant IS NULL THEN
        RAISE EXCEPTION 'Please select a variant for %', v_product.name;
      END IF;

      v_parts := string_to_array(v_selected_variant, ', ');
      v_updated_variants := '[]'::jsonb;
      v_matched_count := 0;

      FOR v_group IN SELECT value FROM jsonb_array_elements(v_product.variants)
      LOOP
        v_new_options := '[]'::jsonb;
        v_g_name := v_group->>'name';
        v_group_match_count := 0;

        FOR v_opt IN SELECT value FROM jsonb_array_elements(COALESCE(v_group->'options', '[]'::jsonb))
        LOOP
          v_o_val := v_opt->>'value';
          IF (v_g_name || ': ' || v_o_val) = ANY(v_parts) THEN
            v_matched_count := v_matched_count + 1;
            v_group_match_count := v_group_match_count + 1;
            v_opt_stock := COALESCE((v_opt->>'stock')::integer, 0);
            IF v_opt_stock < v_qty THEN
              RAISE EXCEPTION '% (%) only has % left.', v_product.name, v_selected_variant, v_opt_stock;
            END IF;
            IF NULLIF(v_opt->>'price', '') IS NOT NULL THEN
              v_unit_price := (v_opt->>'price')::numeric(10, 2);
            END IF;
            v_opt := jsonb_set(v_opt, '{stock}', to_jsonb(v_opt_stock - v_qty));
          END IF;
          v_new_options := v_new_options || jsonb_build_array(v_opt);
        END LOOP;

        IF v_group_match_count <> 1 THEN
          RAISE EXCEPTION 'Select exactly one valid option for variant group %', v_g_name;
        END IF;

        v_updated_variants := v_updated_variants || jsonb_build_array(
          jsonb_set(v_group, '{options}', v_new_options)
        );
      END LOOP;

      IF v_matched_count <> jsonb_array_length(v_product.variants)
         OR cardinality(v_parts) <> jsonb_array_length(v_product.variants) THEN
        RAISE EXCEPTION 'Invalid variant selection for %', v_product.name;
      END IF;

      UPDATE public.products
      SET
        stock_quantity = stock_quantity - v_qty,
        variants = v_updated_variants
      WHERE id = v_product.id;
    ELSE
      UPDATE public.products
      SET stock_quantity = stock_quantity - v_qty
      WHERE id = v_product.id;
    END IF;

    v_total_amount := v_total_amount + (v_unit_price * v_qty);
    v_resolved_items := v_resolved_items || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product.id,
        'product_name', v_product.name,
        'selected_variant', v_selected_variant,
        'price', v_unit_price,
        'quantity', v_qty
      )
    );
  END LOOP;

  IF p_payment_method = 'cod'
     AND NULLIF(COALESCE(v_shop.payment_config->'cod'->>'max_amount', ''), '') IS NOT NULL THEN
    v_cod_max := (v_shop.payment_config->'cod'->>'max_amount')::numeric(10, 2);
    IF v_total_amount > v_cod_max THEN
      RAISE EXCEPTION 'Cash on Delivery is unavailable for orders above Tk %', v_cod_max;
    END IF;
  END IF;

  v_payment_status := CASE
    WHEN p_payment_method IN ('bkash', 'nagad', 'rocket') THEN 'pending_verification'
    ELSE 'pending'
  END;

  INSERT INTO public.orders (
    shop_id,
    customer_name,
    customer_phone,
    district,
    delivery_address,
    delivery_note,
    total_amount,
    status,
    payment_method,
    payment_status,
    transaction_id,
    payment_gateway_meta,
    status_timeline
  )
  VALUES (
    v_shop.id,
    trim(p_customer_name),
    trim(p_customer_phone),
    NULLIF(trim(COALESCE(p_district, '')), ''),
    trim(p_delivery_address),
    NULLIF(trim(COALESCE(p_delivery_note, '')), ''),
    v_total_amount,
    'pending',
    p_payment_method,
    v_payment_status,
    v_tx_id,
    CASE
      WHEN p_payment_method = 'sslcommerz' THEN jsonb_build_object('gateway', 'sslcommerz', 'initiated_at', v_now)
      ELSE '{}'::jsonb
    END,
    jsonb_build_array(jsonb_build_object('status', 'pending', 'timestamp', v_now))
  )
  RETURNING * INTO v_order;

  FOR v_res_item IN SELECT value FROM jsonb_array_elements(v_resolved_items)
  LOOP
    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      selected_variant,
      price,
      quantity
    )
    VALUES (
      v_order.id,
      (v_res_item->>'product_id')::uuid,
      v_res_item->>'product_name',
      NULLIF(v_res_item->>'selected_variant', ''),
      (v_res_item->>'price')::numeric(10, 2),
      (v_res_item->>'quantity')::integer
    );
  END LOOP;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'total_amount', v_order.total_amount,
    'status', v_order.status,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'created_at', v_order.created_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_order(
  text, text, text, text, text, text, text, text, jsonb
) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. SUPER ADMIN AUDIT LOGS, ANNOUNCEMENTS & SUSPENSION (A2, A3, A4, M2)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_suspended_merchant_publish()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_published = true
     AND NEW.owner_id IS NOT NULL
     AND NOT public.is_super_admin() THEN
    IF EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = NEW.owner_id
        AND is_suspended = true
    ) THEN
      RAISE EXCEPTION 'Suspended merchant accounts cannot publish shops';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_suspended_merchant_publish ON public.shops;
CREATE TRIGGER trg_prevent_suspended_merchant_publish
  BEFORE INSERT OR UPDATE ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_suspended_merchant_publish();

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  target_entity text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON public.audit_logs(action_type);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

DROP POLICY IF EXISTS "Super admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Super admins can view audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can insert audit logs" ON public.audit_logs;
CREATE POLICY "Super admins can insert audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin() AND admin_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active_created ON public.announcements(is_active, created_at DESC);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read active announcements" ON public.announcements;
CREATE POLICY "Authenticated users can read active announcements"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can insert announcements" ON public.announcements;
CREATE POLICY "Super admins can insert announcements"
  ON public.announcements FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can update announcements" ON public.announcements;
CREATE POLICY "Super admins can update announcements"
  ON public.announcements FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can delete announcements" ON public.announcements;
CREATE POLICY "Super admins can delete announcements"
  ON public.announcements FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

CREATE OR REPLACE FUNCTION public.admin_create_announcement(p_title text, p_message text)
RETURNS public.announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.announcements%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NULLIF(trim(p_title), '') IS NULL OR NULLIF(trim(p_message), '') IS NULL THEN
    RAISE EXCEPTION 'Title and message are required';
  END IF;
  INSERT INTO public.announcements(title, message, created_by)
  VALUES (trim(p_title), trim(p_message), auth.uid()) RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(admin_id, action_type, target_entity, details)
  VALUES (auth.uid(), 'announcement_created', v_row.id::text, jsonb_build_object('title', v_row.title));
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_toggle_announcement(p_id uuid, p_is_active boolean)
RETURNS public.announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.announcements%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.announcements SET is_active = p_is_active WHERE id = p_id
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Announcement not found'; END IF;
  INSERT INTO public.audit_logs(admin_id, action_type, target_entity, details)
  VALUES (auth.uid(), 'announcement_toggled', v_row.id::text,
    jsonb_build_object('title', v_row.title, 'is_active', v_row.is_active));
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_announcement(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_title text;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  DELETE FROM public.announcements WHERE id = p_id RETURNING title INTO v_title;
  IF NOT FOUND THEN RAISE EXCEPTION 'Announcement not found'; END IF;
  INSERT INTO public.audit_logs(admin_id, action_type, target_entity, details)
  VALUES (auth.uid(), 'announcement_deleted', p_id::text, jsonb_build_object('title', v_title));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_announcement(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_toggle_announcement(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_announcement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_announcement(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_announcement(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_announcement(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_toggle_merchant_suspension(
  p_merchant_id uuid,
  p_suspend boolean,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_merchant public.profiles%ROWTYPE;
  v_clean_reason text;
  v_action text;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: Super Admin access required';
  END IF;

  SELECT *
  INTO v_merchant
  FROM public.profiles
  WHERE id = p_merchant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Merchant profile not found';
  END IF;

  IF v_merchant.role = 'super_admin' THEN
    RAISE EXCEPTION 'Cannot suspend a Super Admin account';
  END IF;

  v_clean_reason := NULLIF(trim(COALESCE(p_reason, '')), '');

  IF p_suspend THEN
    IF v_clean_reason IS NULL THEN
      RAISE EXCEPTION 'A suspension reason is required';
    END IF;

    UPDATE public.profiles
    SET
      is_suspended = true,
      suspension_reason = v_clean_reason
    WHERE id = p_merchant_id;

    UPDATE public.shops
    SET is_published = false
    WHERE owner_id = p_merchant_id;

    v_action := 'merchant_suspended';
  ELSE
    UPDATE public.profiles
    SET
      is_suspended = false,
      suspension_reason = NULL
    WHERE id = p_merchant_id;

    v_action := 'merchant_reinstated';
  END IF;

  INSERT INTO public.audit_logs (
    admin_id,
    action_type,
    target_entity,
    details
  )
  VALUES (
    auth.uid(),
    v_action,
    p_merchant_id::text,
    jsonb_build_object(
      'merchant_email', v_merchant.email,
      'suspended', p_suspend,
      'reason', v_clean_reason
    )
  );

  RETURN jsonb_build_object(
    'merchant_id', p_merchant_id,
    'is_suspended', p_suspend,
    'suspension_reason', CASE WHEN p_suspend THEN v_clean_reason ELSE NULL END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_toggle_merchant_suspension(uuid, boolean, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. SSLCOMMERZ PAYMENT GATEWAY RPCS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_gateway_order_context(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_shop public.shops%ROWTYPE;
BEGIN
  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND OR v_order.payment_method <> 'sslcommerz' THEN
    RETURN NULL;
  END IF;

  SELECT *
  INTO v_shop
  FROM public.shops
  WHERE id = v_order.shop_id
    AND is_published = true;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'shop_id', v_shop.id,
    'shop_name', v_shop.name,
    'shop_slug', v_shop.slug,
    'total_amount', v_order.total_amount,
    'status', v_order.status,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'transaction_id', v_order.transaction_id,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'district', v_order.district,
    'delivery_address', v_order.delivery_address,
    'payment_gateway_meta', COALESCE(v_order.payment_gateway_meta, '{}'::jsonb),
    'sslcommerz_enabled', COALESCE((v_shop.payment_config->'sslcommerz'->>'enabled')::boolean, false),
    'sslcommerz_sandbox', COALESCE((v_shop.payment_config->'sslcommerz'->>'sandbox')::boolean, true),
    'created_at', v_order.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_gateway_order_context(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_gateway_order_context(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.finalize_sslcommerz_payment(
  p_order_id uuid,
  p_payment_status text,
  p_transaction_id text DEFAULT NULL,
  p_gateway_meta jsonb DEFAULT '{}'::jsonb,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_shop public.shops%ROWTYPE;
  v_now timestamptz := now();
  v_clean_tx text;
  v_clean_note text;
  v_next_meta jsonb;
  v_next_timeline jsonb;
BEGIN
  IF p_payment_status NOT IN ('paid', 'failed', 'pending') THEN
    RAISE EXCEPTION 'Invalid gateway payment status';
  END IF;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.payment_method <> 'sslcommerz' THEN
    RAISE EXCEPTION 'Order does not use SSLCommerz gateway';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot update payment for a cancelled order';
  END IF;

  SELECT *
  INTO v_shop
  FROM public.shops
  WHERE id = v_order.shop_id;

  v_clean_tx := NULLIF(trim(COALESCE(p_transaction_id, '')), '');
  IF p_payment_status = 'paid' AND v_clean_tx IS NULL THEN
    RAISE EXCEPTION 'Transaction ID is required to mark payment as paid';
  END IF;

  IF v_order.payment_status = 'paid' THEN
    RETURN jsonb_build_object(
      'order_id', v_order.id,
      'shop_slug', v_shop.slug,
      'customer_phone', v_order.customer_phone,
      'payment_method', v_order.payment_method,
      'payment_status', v_order.payment_status,
      'transaction_id', v_order.transaction_id,
      'total_amount', v_order.total_amount,
      'status', v_order.status,
      'status_timeline', v_order.status_timeline,
      'payment_gateway_meta', COALESCE(v_order.payment_gateway_meta, '{}'::jsonb)
    );
  END IF;

  v_clean_note := NULLIF(trim(COALESCE(p_note, '')), '');
  IF v_clean_note IS NULL THEN
    v_clean_note := CASE
      WHEN p_payment_status = 'paid' THEN 'Payment verified via SSLCommerz (' || v_clean_tx || ')'
      WHEN p_payment_status = 'failed' THEN 'Online payment failed or cancelled at SSLCommerz gateway'
      ELSE 'Online payment initiated'
    END;
  END IF;

  v_next_meta := COALESCE(v_order.payment_gateway_meta, '{}'::jsonb)
    || COALESCE(p_gateway_meta, '{}'::jsonb)
    || jsonb_build_object(
      'gateway', 'sslcommerz',
      'note', v_clean_note,
      'updated_at', v_now
    );

  IF p_payment_status IN ('paid', 'failed') THEN
    v_next_timeline := COALESCE(v_order.status_timeline, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'status', CASE WHEN p_payment_status = 'paid' THEN 'payment_paid' ELSE 'payment_failed' END,
        'timestamp', v_now,
        'note', v_clean_note
      )
    );
  ELSE
    v_next_timeline := COALESCE(v_order.status_timeline, '[]'::jsonb);
  END IF;

  UPDATE public.orders
  SET
    payment_status = p_payment_status,
    transaction_id = COALESCE(v_clean_tx, transaction_id),
    payment_gateway_meta = v_next_meta,
    status_timeline = v_next_timeline
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'shop_slug', v_shop.slug,
    'customer_phone', v_order.customer_phone,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'transaction_id', v_order.transaction_id,
    'total_amount', v_order.total_amount,
    'status', v_order.status,
    'status_timeline', v_order.status_timeline,
    'payment_gateway_meta', v_order.payment_gateway_meta
  );
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_sslcommerz_payment(
  uuid, text, text, jsonb, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_sslcommerz_payment(
  uuid, text, text, jsonb, text
) TO service_role;
