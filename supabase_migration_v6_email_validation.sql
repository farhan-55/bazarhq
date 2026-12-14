-- =============================================================================
-- BazarHQ - Migration v6 Email Validation Guard (Idempotent)
-- Prevents invalid, dummy, or disposable emails from creating auth/merchant
-- accounts even if a client calls Supabase Auth or REST APIs directly.
-- Run this in the Supabase SQL Editor.
-- =============================================================================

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

-- Enforce valid emails on auth.users signup (rolls back auth.users + profiles on invalid email)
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

-- Guard direct inserts/updates into public.profiles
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

NOTIFY pgrst, 'reload schema';
