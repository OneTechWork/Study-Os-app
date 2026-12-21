-- ============================================================================
-- StudyOS Phase 1 Audit Fixes: Auth RPC, Broadcast Link Integrity & Timezones
-- Idempotent migration: safe to run on existing databases with live data.
-- ============================================================================

-- 1. Service-role-only lookup for abandoned, strictly unverified signups
CREATE OR REPLACE FUNCTION public.get_unverified_auth_user_id(p_email TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  IF p_email IS NULL OR trim(p_email) = '' THEN
    RETURN NULL;
  END IF;

  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(trim(p_email))
    AND email_confirmed_at IS NULL
    AND last_sign_in_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  RETURN v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_unverified_auth_user_id(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_unverified_auth_user_id(TEXT) TO service_role;

-- 2. Clean up any dangling broadcast link references & add ON DELETE SET NULL FKs
UPDATE public.broadcast_student_links AS bsl
SET linked_task_id = NULL
WHERE bsl.linked_task_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.tasks AS t WHERE t.id = bsl.linked_task_id
  );

UPDATE public.broadcast_student_links AS bsl
SET linked_exam_id = NULL
WHERE bsl.linked_exam_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.exams AS e WHERE e.id = bsl.linked_exam_id
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'broadcast_student_links_linked_task_id_fkey'
  ) THEN
    ALTER TABLE public.broadcast_student_links
      ADD CONSTRAINT broadcast_student_links_linked_task_id_fkey
      FOREIGN KEY (linked_task_id) REFERENCES public.tasks(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'broadcast_student_links_linked_exam_id_fkey'
  ) THEN
    ALTER TABLE public.broadcast_student_links
      ADD CONSTRAINT broadcast_student_links_linked_exam_id_fkey
      FOREIGN KEY (linked_exam_id) REFERENCES public.exams(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. Upgrade task -> broadcast reverse-sync trigger to respect student's profile timezone
CREATE OR REPLACE FUNCTION public.sync_task_to_broadcast_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_tz TEXT;
  today_str TEXT;
  is_done BOOLEAN := FALSE;
BEGIN
  IF NEW.broadcast_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.repeat_days IS NOT NULL AND array_length(NEW.repeat_days, 1) > 0 THEN
    SELECT NULLIF(trim(p.timezone), '') INTO user_tz
    FROM public.profiles AS p
    WHERE p.id = NEW.user_id;

    IF user_tz IS NULL OR NOT EXISTS (
      SELECT 1 FROM pg_timezone_names AS tz WHERE tz.name = user_tz
    ) THEN
      user_tz := 'Asia/Kolkata';
    END IF;

    today_str := to_char(NOW() AT TIME ZONE user_tz, 'YYYY-MM-DD');
    is_done := (NEW.last_completed_date = today_str);
  ELSE
    is_done := (NEW.status = 'completed');
  END IF;

  UPDATE public.broadcast_student_links
  SET
    status = CASE WHEN is_done THEN 'completed' ELSE 'pending' END,
    completed_at = CASE WHEN is_done THEN COALESCE(completed_at, NOW()) ELSE NULL END
  WHERE broadcast_id = NEW.broadcast_id
    AND student_id = NEW.user_id;

  RETURN NEW;
END;
$$;
