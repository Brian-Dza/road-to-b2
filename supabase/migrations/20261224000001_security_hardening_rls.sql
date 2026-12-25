-- Road to B2 — Security Hardening, Strict RLS, Data Bounds & Provisioning Trigger
-- Idempotent migration: safe to run on fresh databases or existing Supabase deployments.

-- ============================================================================
-- 1. Core tables (idempotent creation + schema alignment)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Estudiante iTEP',
  current_cefr text NOT NULL DEFAULT 'B1',
  target_itep_score numeric(3, 1) NOT NULL DEFAULT 3.8,
  exam_date text NULL,
  daily_goal_minutes integer NOT NULL DEFAULT 140,
  theme_preference text NOT NULL DEFAULT 'system',
  bio_goal text NOT NULL DEFAULT '',
  vault_salt text NULL,
  encrypted_gemini_key jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.user_study_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  schema_version integer NOT NULL DEFAULT 1,
  progress_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Ensure created_at / updated_at columns exist on pre-existing tables
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

ALTER TABLE public.user_study_progress
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

-- ============================================================================
-- 2. Database-level integrity & anti-Storage-Bomb constraints
-- ============================================================================

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS user_profiles_display_name_len_chk,
  ADD CONSTRAINT user_profiles_display_name_len_chk
    CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80),
  DROP CONSTRAINT IF EXISTS user_profiles_current_cefr_chk,
  ADD CONSTRAINT user_profiles_current_cefr_chk
    CHECK (current_cefr IN ('A1', 'A2', 'B1', 'B2')),
  DROP CONSTRAINT IF EXISTS user_profiles_target_itep_score_chk,
  ADD CONSTRAINT user_profiles_target_itep_score_chk
    CHECK (target_itep_score >= 3.5 AND target_itep_score <= 6.0),
  DROP CONSTRAINT IF EXISTS user_profiles_exam_date_fmt_chk,
  ADD CONSTRAINT user_profiles_exam_date_fmt_chk
    CHECK (exam_date IS NULL OR exam_date::text ~ '^\d{4}-\d{2}-\d{2}$'),
  DROP CONSTRAINT IF EXISTS user_profiles_daily_goal_minutes_chk,
  ADD CONSTRAINT user_profiles_daily_goal_minutes_chk
    CHECK (daily_goal_minutes BETWEEN 60 AND 300),
  DROP CONSTRAINT IF EXISTS user_profiles_theme_preference_chk,
  ADD CONSTRAINT user_profiles_theme_preference_chk
    CHECK (theme_preference IN ('system', 'light', 'dark')),
  DROP CONSTRAINT IF EXISTS user_profiles_bio_goal_len_chk,
  ADD CONSTRAINT user_profiles_bio_goal_len_chk
    CHECK (char_length(bio_goal) <= 240),
  DROP CONSTRAINT IF EXISTS user_profiles_vault_salt_len_chk,
  ADD CONSTRAINT user_profiles_vault_salt_len_chk
    CHECK (vault_salt IS NULL OR char_length(vault_salt) BETWEEN 16 AND 128),
  DROP CONSTRAINT IF EXISTS user_profiles_encrypted_gemini_key_chk,
  ADD CONSTRAINT user_profiles_encrypted_gemini_key_chk
    CHECK (
      encrypted_gemini_key IS NULL
      OR (
        jsonb_typeof(encrypted_gemini_key) = 'object'
        AND octet_length(encrypted_gemini_key::text) <= 8192
      )
    );

ALTER TABLE public.user_study_progress
  DROP CONSTRAINT IF EXISTS user_study_progress_schema_version_chk,
  ADD CONSTRAINT user_study_progress_schema_version_chk
    CHECK (schema_version = 1),
  DROP CONSTRAINT IF EXISTS user_study_progress_payload_bounds_chk,
  ADD CONSTRAINT user_study_progress_payload_bounds_chk
    CHECK (
      jsonb_typeof(progress_payload) = 'object'
      AND octet_length(progress_payload::text) <= 2097152
      AND NOT (
        (progress_payload ? 'settings')
        AND jsonb_typeof(progress_payload -> 'settings') = 'object'
        AND ((progress_payload -> 'settings') ? 'geminiApiKey')
      )
    );

-- ============================================================================
-- 3. Principle of least privilege + strict Row Level Security (RLS)
-- ============================================================================

REVOKE ALL ON TABLE public.user_profiles FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.user_study_progress FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_study_progress TO authenticated;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.user_study_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_study_progress FORCE ROW LEVEL SECURITY;

-- Drop any legacy permissive policies before recreating strict per-operation policies
DROP POLICY IF EXISTS "user_profiles_select_own" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_insert_own" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_update_own" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_delete_own" ON public.user_profiles;

CREATE POLICY "user_profiles_select_own"
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "user_profiles_insert_own"
  ON public.user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "user_profiles_update_own"
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "user_profiles_delete_own"
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_study_progress_select_own" ON public.user_study_progress;
DROP POLICY IF EXISTS "user_study_progress_insert_own" ON public.user_study_progress;
DROP POLICY IF EXISTS "user_study_progress_update_own" ON public.user_study_progress;
DROP POLICY IF EXISTS "user_study_progress_delete_own" ON public.user_study_progress;

CREATE POLICY "user_study_progress_select_own"
  ON public.user_study_progress
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "user_study_progress_insert_own"
  ON public.user_study_progress
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "user_study_progress_update_own"
  ON public.user_study_progress
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "user_study_progress_delete_own"
  ON public.user_study_progress
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- 4. Automatic updated_at triggers (used for optimistic multi-device sync)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at := timezone('utc', now());
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_user_profiles_set_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_set_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_study_progress_set_updated_at ON public.user_study_progress;
CREATE TRIGGER trg_user_study_progress_set_updated_at
  BEFORE UPDATE ON public.user_study_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. Safe user provisioning trigger on auth.users (replaces unauthenticated Edge Function)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_display_name text;
  v_cefr text;
  v_target numeric(3, 1);
  v_vault_salt text;
BEGIN
  v_display_name := left(
    btrim(
      coalesce(
        NEW.raw_user_meta_data ->> 'display_name',
        split_part(coalesce(NEW.email, ''), '@', 1),
        'Estudiante iTEP'
      )
    ),
    80
  );
  IF char_length(v_display_name) = 0 THEN
    v_display_name := 'Estudiante iTEP';
  END IF;

  v_cefr := coalesce(NEW.raw_user_meta_data ->> 'current_cefr', 'B1');
  IF v_cefr NOT IN ('A1', 'A2', 'B1', 'B2') THEN
    v_cefr := 'B1';
  END IF;

  BEGIN
    v_target := round((NEW.raw_user_meta_data ->> 'target_itep_score')::numeric, 1);
  EXCEPTION WHEN OTHERS THEN
    v_target := 3.8;
  END;
  IF v_target IS NULL OR v_target < 3.5 OR v_target > 6.0 THEN
    v_target := 3.8;
  END IF;

  v_vault_salt := NEW.raw_user_meta_data ->> 'vault_salt';
  IF v_vault_salt IS NOT NULL AND (char_length(v_vault_salt) < 16 OR char_length(v_vault_salt) > 128) THEN
    v_vault_salt := NULL;
  END IF;

  INSERT INTO public.user_profiles (
    user_id,
    display_name,
    current_cefr,
    target_itep_score,
    vault_salt
  )
  VALUES (
    NEW.id,
    v_display_name,
    v_cefr,
    v_target,
    v_vault_salt
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_study_progress (
    user_id,
    schema_version,
    progress_payload
  )
  VALUES (
    NEW.id,
    1,
    '{}'::jsonb
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
