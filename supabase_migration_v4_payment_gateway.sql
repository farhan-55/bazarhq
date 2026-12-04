-- =============================================================================
-- BazarHQ - Migration v4 Payment Gateway (Idempotent, Web + Mobile Ready)
-- Adds SSLCommerz gateway metadata column on orders, sets initial
-- payment_status = 'pending' for sslcommerz orders in place_order(...),
-- exposes payment_gateway_meta in track_order(...), and adds server-driven
-- RPCs get_gateway_order_context(...) & finalize_sslcommerz_payment(...).
-- Run this in the Supabase SQL Editor.
-- =============================================================================

-- 1. Orders: gateway metadata JSONB + transaction_id index
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_gateway_meta jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_orders_transaction_id
  ON public.orders(transaction_id)
  WHERE transaction_id IS NOT NULL;

-- Ensure payment_method constraint explicitly includes sslcommerz
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND constraint_name = 'orders_payment_method_check'
  ) THEN
    ALTER TABLE public.orders DROP CONSTRAINT orders_payment_method_check;
  END IF;

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_payment_method_check
    CHECK (payment_method IN ('cod', 'bkash', 'nagad', 'rocket', 'sslcommerz'));
END $$;

-- 2. Update place_order(...) so sslcommerz starts as 'pending' (paid only after gateway verification)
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
  v_res_item jsonb;
BEGIN
  IF NULLIF(trim(COALESCE(p_customer_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Customer name is required';
  END IF;
  IF NULLIF(trim(COALESCE(p_customer_phone, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Customer phone is required';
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

        FOR v_opt IN SELECT value FROM jsonb_array_elements(COALESCE(v_group->'options', '[]'::jsonb))
        LOOP
          v_o_val := v_opt->>'value';
          IF (v_g_name || ': ' || v_o_val) = ANY(v_parts) THEN
            v_matched_count := v_matched_count + 1;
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

        v_updated_variants := v_updated_variants || jsonb_build_array(
          jsonb_set(v_group, '{options}', v_new_options)
        );
      END LOOP;

      IF v_matched_count < jsonb_array_length(v_product.variants) THEN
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

-- 3. Update track_order(...) to include payment_gateway_meta cleanly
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

-- 4. Server-side Gateway Context Lookup (only for sslcommerz orders; never leaks credentials)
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

GRANT EXECUTE ON FUNCTION public.get_gateway_order_context(uuid) TO anon, authenticated;

-- 5. Server-side Gateway Payment Finalization RPC (idempotent)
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

  -- Idempotent return if already paid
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

GRANT EXECUTE ON FUNCTION public.finalize_sslcommerz_payment(
  uuid, text, text, jsonb, text
) TO anon, authenticated;

-- 6. Ensure variant checkout stock guard allows place_order(...) updates cleanly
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

NOTIFY pgrst, 'reload schema';
