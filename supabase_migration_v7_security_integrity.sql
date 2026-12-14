-- =============================================================================
-- BazarHQ Migration v7: security boundaries, tenant isolation & order integrity
-- Apply after v6. Review duplicate owner shops before applying the unique index.
-- =============================================================================

-- Public shop configuration must never contain gateway credentials.
UPDATE public.shops
SET payment_config = jsonb_set(
  COALESCE(payment_config, '{}'::jsonb),
  '{sslcommerz}',
  COALESCE(payment_config->'sslcommerz', '{}'::jsonb) - 'store_id' - 'store_passwd',
  true
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_one_per_owner
  ON public.shops(owner_id) WHERE owner_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_active_merchant(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_user_id AND role = 'merchant' AND is_suspended = false
  );
$$;

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Authenticated users can create their own shop" ON public.shops;
CREATE POLICY "Authenticated users can create their own shop" ON public.shops FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id AND public.is_active_merchant());
DROP POLICY IF EXISTS "Owners and super_admins can update shops" ON public.shops;
CREATE POLICY "Owners and super_admins can update shops" ON public.shops FOR UPDATE TO authenticated
  USING ((auth.uid() = owner_id AND public.is_active_merchant()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_merchant()) OR public.is_super_admin());
DROP POLICY IF EXISTS "Owners and super_admins can delete shops" ON public.shops;
CREATE POLICY "Owners and super_admins can delete shops" ON public.shops FOR DELETE TO authenticated
  USING ((auth.uid() = owner_id AND public.is_active_merchant()) OR public.is_super_admin());

DROP POLICY IF EXISTS "Shop owners can insert products" ON public.products;
CREATE POLICY "Shop owners can insert products" ON public.products FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id
      AND s.owner_id = auth.uid() AND public.is_active_merchant()
  ));
DROP POLICY IF EXISTS "Shop owners and checkout customers can update products" ON public.products;
DROP POLICY IF EXISTS "Shop owners can update products" ON public.products;
CREATE POLICY "Shop owners can update products" ON public.products FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id
      AND s.owner_id = auth.uid() AND public.is_active_merchant()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id
      AND s.owner_id = auth.uid() AND public.is_active_merchant()
  ));
DROP POLICY IF EXISTS "Shop owners can delete products" ON public.products;
CREATE POLICY "Shop owners can delete products" ON public.products FOR DELETE TO authenticated
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id
      AND s.owner_id = auth.uid() AND public.is_active_merchant()
  ));

DROP POLICY IF EXISTS "Anyone can place orders in published shops" ON public.orders;
DROP POLICY IF EXISTS "Owners, super_admins, and immediate checkout can view orders" ON public.orders;
DROP POLICY IF EXISTS "Owners and super_admins can view orders" ON public.orders;
CREATE POLICY "Owners and super_admins can view orders" ON public.orders FOR SELECT TO authenticated
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_id = auth.uid()
  ));
DROP POLICY IF EXISTS "Shop owners can update order status" ON public.orders;
CREATE POLICY "Shop owners can update order status" ON public.orders FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id
      AND s.owner_id = auth.uid() AND public.is_active_merchant()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id = shop_id
      AND s.owner_id = auth.uid() AND public.is_active_merchant()
  ));
DROP POLICY IF EXISTS "Anyone can insert order items for published shops" ON public.order_items;
REVOKE INSERT ON public.orders, public.order_items FROM anon, authenticated;

DROP POLICY IF EXISTS "Authenticated users can update product-images" ON storage.objects;
CREATE POLICY "Authenticated users can update product-images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND owner_id = auth.uid()::text)
  WITH CHECK (bucket_id = 'product-images' AND owner_id = auth.uid()::text);
DROP POLICY IF EXISTS "Authenticated users can delete product-images" ON storage.objects;
CREATE POLICY "Authenticated users can delete product-images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND owner_id = auth.uid()::text);
UPDATE storage.buckets SET
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'product-images';

-- Gateway context/finalization are backend-only capabilities.
REVOKE ALL ON FUNCTION public.get_gateway_order_context(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_gateway_order_context(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.finalize_sslcommerz_payment(uuid, text, text, jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_sslcommerz_payment(uuid, text, text, jsonb, text)
  TO service_role;

-- Preserve the previous atomic implementation behind a validating wrapper (idempotent).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'place_order_v6_internal'
  ) THEN
    ALTER FUNCTION public.place_order(text, text, text, text, text, text, text, text, jsonb)
      RENAME TO place_order_v6_internal;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.place_order_v6_internal(text, text, text, text, text, text, text, text, jsonb)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.place_order(
  p_shop_slug text, p_customer_name text, p_customer_phone text, p_district text,
  p_delivery_address text, p_delivery_note text DEFAULT NULL,
  p_payment_method text DEFAULT 'cod', p_transaction_id text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_item jsonb; v_product public.products%ROWTYPE; v_shop_id uuid;
  v_variant text; v_parts text[]; v_group jsonb; v_part text;
  v_matches integer; v_tx text;
BEGIN
  IF regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g') !~ '^01[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'A valid 11-digit Bangladeshi phone number is required';
  END IF;
  SELECT id INTO v_shop_id FROM public.shops WHERE slug = p_shop_slug AND is_published = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shop not found or not published'; END IF;

  v_tx := NULLIF(trim(COALESCE(p_transaction_id, '')), '');
  IF p_payment_method IN ('bkash', 'nagad', 'rocket') THEN
    IF v_tx IS NULL OR length(v_tx) < 6 OR length(v_tx) > 64 OR v_tx !~ '^[A-Za-z0-9_-]+$' THEN
      RAISE EXCEPTION 'Invalid transaction ID format';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(p_payment_method || ':' || lower(v_tx), 0));
    IF EXISTS (SELECT 1 FROM public.orders WHERE payment_method = p_payment_method
               AND lower(transaction_id) = lower(v_tx)) THEN
      RAISE EXCEPTION 'This transaction ID has already been used';
    END IF;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product FROM public.products
    WHERE id = (v_item->>'product_id')::uuid AND shop_id = v_shop_id AND status = 'active';
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found or unavailable'; END IF;
    IF jsonb_typeof(v_product.variants) = 'array' AND jsonb_array_length(v_product.variants) > 0 THEN
      v_variant := NULLIF(trim(COALESCE(v_item->>'selected_variant', '')), '');
      IF v_variant IS NULL THEN RAISE EXCEPTION 'Please select a variant for %', v_product.name; END IF;
      v_parts := string_to_array(v_variant, ', ');
      IF cardinality(v_parts) <> jsonb_array_length(v_product.variants) THEN
        RAISE EXCEPTION 'Invalid variant selection for %', v_product.name;
      END IF;
      FOR v_group IN SELECT value FROM jsonb_array_elements(v_product.variants)
      LOOP
        v_matches := 0;
        FOREACH v_part IN ARRAY v_parts LOOP
          IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_group->'options', '[]'::jsonb)) opt
            WHERE ((v_group->>'name') || ': ' || (opt->>'value')) = v_part
          ) THEN v_matches := v_matches + 1; END IF;
        END LOOP;
        IF v_matches <> 1 THEN
          RAISE EXCEPTION 'Select exactly one valid option for variant group %', v_group->>'name';
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  RETURN public.place_order_v6_internal(
    p_shop_slug, p_customer_name, p_customer_phone, p_district, p_delivery_address,
    p_delivery_note, p_payment_method, p_transaction_id, p_items
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, text, text, text, text, jsonb)
  TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_order_state_transition()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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
    IF OLD.payment_status = 'paid' OR OLD.payment_method = 'sslcommerz'
       OR (OLD.payment_method IN ('bkash', 'nagad', 'rocket')
           AND NOT (OLD.payment_status = 'pending_verification' AND NEW.payment_status IN ('paid', 'failed')))
       OR (OLD.payment_method = 'cod'
           AND NOT (OLD.payment_status = 'pending' AND NEW.payment_status = 'paid')) THEN
      RAISE EXCEPTION 'Invalid payment status transition';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_order_state_transition ON public.orders;
CREATE TRIGGER trg_guard_order_state_transition BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_order_state_transition();

CREATE OR REPLACE FUNCTION public.restore_cancelled_order_inventory()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_item record; v_product public.products%ROWTYPE; v_parts text[];
  v_group jsonb; v_opt jsonb; v_new_options jsonb; v_variants jsonb;
BEGIN
  IF NEW.status <> 'cancelled' OR OLD.status = 'cancelled' THEN RETURN NEW; END IF;
  PERFORM set_config('bazarhq.in_place_order', 'true', true);
  FOR v_item IN SELECT product_id, quantity, selected_variant FROM public.order_items
                WHERE order_id = NEW.id AND product_id IS NOT NULL
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id = v_item.product_id FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    v_variants := v_product.variants;
    IF v_item.selected_variant IS NOT NULL AND jsonb_typeof(v_product.variants) = 'array' THEN
      v_parts := string_to_array(v_item.selected_variant, ', '); v_variants := '[]'::jsonb;
      FOR v_group IN SELECT value FROM jsonb_array_elements(v_product.variants) LOOP
        v_new_options := '[]'::jsonb;
        FOR v_opt IN SELECT value FROM jsonb_array_elements(COALESCE(v_group->'options', '[]'::jsonb)) LOOP
          IF ((v_group->>'name') || ': ' || (v_opt->>'value')) = ANY(v_parts) THEN
            v_opt := jsonb_set(v_opt, '{stock}',
              to_jsonb(COALESCE((v_opt->>'stock')::integer, 0) + v_item.quantity));
          END IF;
          v_new_options := v_new_options || jsonb_build_array(v_opt);
        END LOOP;
        v_variants := v_variants || jsonb_build_array(jsonb_set(v_group, '{options}', v_new_options));
      END LOOP;
    END IF;
    UPDATE public.products SET stock_quantity = stock_quantity + v_item.quantity,
      variants = v_variants WHERE id = v_product.id;
  END LOOP;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_restore_cancelled_order_inventory ON public.orders;
CREATE TRIGGER trg_restore_cancelled_order_inventory AFTER UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.restore_cancelled_order_inventory();

CREATE OR REPLACE FUNCTION public.admin_create_announcement(p_title text, p_message text)
RETURNS public.announcements LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.announcements%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NULLIF(trim(p_title), '') IS NULL OR NULLIF(trim(p_message), '') IS NULL THEN
    RAISE EXCEPTION 'Title and message are required'; END IF;
  INSERT INTO public.announcements(title, message, created_by)
  VALUES (trim(p_title), trim(p_message), auth.uid()) RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(admin_id, action_type, target_entity, details)
  VALUES (auth.uid(), 'announcement_created', v_row.id::text, jsonb_build_object('title', v_row.title));
  RETURN v_row;
END; $$;
CREATE OR REPLACE FUNCTION public.admin_toggle_announcement(p_id uuid, p_is_active boolean)
RETURNS public.announcements LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.announcements%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.announcements SET is_active = p_is_active WHERE id = p_id RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Announcement not found'; END IF;
  INSERT INTO public.audit_logs(admin_id, action_type, target_entity, details)
  VALUES (auth.uid(), 'announcement_toggled', v_row.id::text,
    jsonb_build_object('title', v_row.title, 'is_active', v_row.is_active));
  RETURN v_row;
END; $$;
CREATE OR REPLACE FUNCTION public.admin_delete_announcement(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_title text;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  DELETE FROM public.announcements WHERE id = p_id RETURNING title INTO v_title;
  IF NOT FOUND THEN RAISE EXCEPTION 'Announcement not found'; END IF;
  INSERT INTO public.audit_logs(admin_id, action_type, target_entity, details)
  VALUES (auth.uid(), 'announcement_deleted', p_id::text, jsonb_build_object('title', v_title));
END; $$;
REVOKE ALL ON FUNCTION public.admin_create_announcement(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_toggle_announcement(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_announcement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_announcement(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_announcement(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_announcement(uuid) TO authenticated;
