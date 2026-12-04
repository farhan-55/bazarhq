-- =============================================================================
-- BazarHQ - Migration v2 (Idempotent)
-- Adds Merchant Payment Configuration (M6), 3-Step Checkout fields (C3),
-- Public Order Tracking RPC (C4), and ensures products.status allows 'draft'.
-- Run this in the Supabase SQL Editor if you already ran supabase_schema.sql.
-- =============================================================================

-- 1. Ensure products.status allows 'draft'
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_status_check;

ALTER TABLE public.products
  ADD CONSTRAINT products_status_check
  CHECK (status IN ('active', 'draft', 'inactive', 'archived'));

-- 2. Add payment_config & contact_phone on shops
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS payment_config jsonb NOT NULL DEFAULT '{
    "cod": { "enabled": true, "max_amount": null },
    "bkash": { "enabled": false, "number": "", "instructions": "" },
    "nagad": { "enabled": false, "number": "", "instructions": "" },
    "rocket": { "enabled": false, "number": "", "instructions": "" },
    "sslcommerz": { "enabled": false, "store_id": "", "store_passwd": "", "sandbox": true }
  }'::jsonb;

-- 3. Add checkout & tracking columns on orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'cod',
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS transaction_id text,
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS delivery_note text,
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS status_timeline jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled'));

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_method_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('cod', 'bkash', 'nagad', 'rocket', 'sslcommerz'));

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_status_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('pending', 'pending_verification', 'paid', 'failed'));

-- Backfill status_timeline for any existing orders that have an empty timeline
UPDATE public.orders
SET status_timeline = jsonb_build_array(
  jsonb_build_object('status', status, 'timestamp', created_at)
)
WHERE status_timeline = '[]'::jsonb;

-- Enable COD + demo bKash + SSLCommerz sandbox on seeded demo shops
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

-- 4. Public Order Tracking RPC (SECURITY DEFINER)
-- Allows guest customers to look up a single order by shop slug + order ID + phone
-- without exposing any other orders via RLS.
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
