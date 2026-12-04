-- =============================================================================
-- BazarHQ - Migration v4 (Idempotent, Web + Mobile Ready)
-- Adds Merchant Suspension (A2/M2), Append-Only Audit Logs (A3),
-- Platform Announcements (A4), and admin_toggle_merchant_suspension RPC.
-- Run this in the Supabase SQL Editor.
-- =============================================================================

-- 1. Profiles: is_suspended, suspension_reason
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS suspension_reason text;

-- 2. Prevent suspended merchants from publishing shops directly via REST/Mobile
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

-- 3. Audit Logs table (append-only for Super Admin actions)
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

-- Enforce append-only at privilege level as well as RLS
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

-- 4. Platform Announcements table (A4)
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

-- 5. Super Admin RPC: toggle merchant suspension + auto-unpublish + audit log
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
