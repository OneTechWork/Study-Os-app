-- ============================================================================
-- StudyOS Mobile (Optional, Additive, Non-Destructive Helper RPCs)
-- Enables client-safe student invite-link lookup, institute joining, and
-- full disconnect cleanup WITHOUT exposing SUPABASE_SERVICE_ROLE_KEY in
-- the React Native Android app.
--
-- Does NOT modify or delete any existing tables, rows, or migrations 001-004.
-- ============================================================================

-- 1. Preview an institute & its batches by invite join code (authenticated students only)
CREATE OR REPLACE FUNCTION public.preview_institute_by_join_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT := upper(trim(COALESCE(p_code, '')));
  v_inst RECORD;
  v_link_status TEXT;
  v_batches JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('found', false, 'error', 'Authentication required.');
  END IF;

  IF char_length(v_code) < 4 THEN
    RETURN jsonb_build_object('found', false, 'error', 'Invalid invite code.');
  END IF;

  SELECT id, name, join_code, coaching_type, city, subjects
  INTO v_inst
  FROM public.institutes
  WHERE upper(join_code) = v_code
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false, 'error', 'No coaching institute found for this invite code.');
  END IF;

  SELECT status INTO v_link_status
  FROM public.institute_students
  WHERE institute_id = v_inst.id
    AND student_id = v_uid
  LIMIT 1;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', b.id,
        'name', b.name,
        'subject_name', b.subject_name,
        'color', b.color,
        'repeat_days', b.repeat_days,
        'start_time', to_char(b.start_time, 'HH24:MI'),
        'end_time', to_char(b.end_time, 'HH24:MI'),
        'room', b.room
      )
      ORDER BY b.name ASC
    ),
    '[]'::jsonb
  )
  INTO v_batches
  FROM public.institute_batches b
  WHERE b.institute_id = v_inst.id;

  RETURN jsonb_build_object(
    'found', true,
    'institute', jsonb_build_object(
      'id', v_inst.id,
      'name', v_inst.name,
      'join_code', v_inst.join_code,
      'coaching_type', v_inst.coaching_type,
      'city', v_inst.city,
      'subjects', COALESCE(v_inst.subjects, '{}'::text[])
    ),
    'link_status', v_link_status,
    'batches', v_batches
  );
END;
$$;

REVOKE ALL ON FUNCTION public.preview_institute_by_join_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preview_institute_by_join_code(TEXT) TO authenticated;

-- 2. Join an institute by invite code (student-only, blocks institute owners & removed students)
CREATE OR REPLACE FUNCTION public.join_institute_by_code(
  p_code TEXT,
  p_batch_id UUID DEFAULT NULL,
  p_roll_no TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT;
  v_student_name TEXT;
  v_code TEXT := upper(trim(COALESCE(p_code, '')));
  v_inst RECORD;
  v_existing RECORD;
  v_batch RECORD;
  v_subject_id UUID;
  v_day SMALLINT;
  v_clean_roll TEXT := NULLIF(trim(COALESCE(p_roll_no, '')), '');
  v_was_active BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please sign in first.');
  END IF;

  -- Prevent institute owners from joining as students
  SELECT role, full_name INTO v_role, v_student_name
  FROM public.profiles
  WHERE id = v_uid;

  IF v_role = 'institute' OR EXISTS (SELECT 1 FROM public.institutes WHERE owner_id = v_uid) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Institute owner accounts cannot join as students.');
  END IF;

  SELECT id, owner_id, name, join_code
  INTO v_inst
  FROM public.institutes
  WHERE upper(join_code) = v_code
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired invite code.');
  END IF;

  SELECT id, status, roll_no INTO v_existing
  FROM public.institute_students
  WHERE institute_id = v_inst.id
    AND student_id = v_uid
  LIMIT 1;

  IF FOUND AND v_existing.status = 'removed' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Your access to this institute was removed. Ask your teacher to reconnect using your Sync Key.'
    );
  END IF;

  v_was_active := (FOUND AND v_existing.status = 'active');

  INSERT INTO public.institute_students (institute_id, student_id, roll_no, status, connected_via)
  VALUES (v_inst.id, v_uid, v_clean_roll, 'active', 'invite_link')
  ON CONFLICT (institute_id, student_id) DO UPDATE
    SET status = 'active',
        roll_no = COALESCE(EXCLUDED.roll_no, public.institute_students.roll_no);

  -- Optional batch enrollment + timetable sync
  IF p_batch_id IS NOT NULL THEN
    SELECT id, name, subject_name, color, repeat_days, start_time, end_time, room
    INTO v_batch
    FROM public.institute_batches
    WHERE id = p_batch_id
      AND institute_id = v_inst.id
    LIMIT 1;

    IF FOUND THEN
      INSERT INTO public.batch_enrollments (batch_id, student_id)
      VALUES (v_batch.id, v_uid)
      ON CONFLICT (batch_id, student_id) DO NOTHING;

      -- Find or create matching student subject (case-insensitive)
      SELECT id INTO v_subject_id
      FROM public.subjects
      WHERE user_id = v_uid
        AND lower(trim(name)) = lower(trim(v_batch.subject_name))
      LIMIT 1;

      IF v_subject_id IS NULL THEN
        INSERT INTO public.subjects (user_id, name, color, teacher, target_hours_per_week)
        VALUES (
          v_uid,
          v_batch.subject_name,
          CASE WHEN v_batch.color IN ('violet','blue','emerald','amber','rose','cyan') THEN v_batch.color ELSE 'violet' END,
          v_inst.name,
          6.0
        )
        RETURNING id INTO v_subject_id;
      END IF;

      -- Replace synced timetable slots for this batch
      DELETE FROM public.timetable
      WHERE user_id = v_uid
        AND institute_batch_id = v_batch.id;

      FOREACH v_day IN ARRAY COALESCE(v_batch.repeat_days, ARRAY[0,1,2,3,4,5]::SMALLINT[]) LOOP
        IF v_day BETWEEN 0 AND 6 THEN
          INSERT INTO public.timetable (
            user_id, subject_id, day_of_week, start_time, end_time, topic, room, batch_id, institute_batch_id
          )
          VALUES (
            v_uid,
            v_subject_id,
            v_day,
            v_batch.start_time,
            v_batch.end_time,
            v_batch.name || ' (' || v_inst.name || ')',
            COALESCE(NULLIF(trim(v_batch.room), ''), v_inst.name),
            v_batch.id,
            v_batch.id
          );
        END IF;
      END LOOP;
    END IF;
  END IF;

  -- Notify teacher on first connection
  IF NOT v_was_active THEN
    INSERT INTO public.user_notifications (user_id, title, body, category, url, dedupe_key)
    VALUES (
      v_inst.owner_id,
      'New Student Joined!',
      COALESCE(NULLIF(trim(v_student_name), ''), 'A student') || ' joined ' || v_inst.name || ' via invite link.',
      'institute',
      '/institute/students/' || v_uid::text,
      'inst-join-' || v_inst.id::text || '-' || v_uid::text
    )
    ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'institute_id', v_inst.id,
    'institute_name', v_inst.name,
    'already_connected', v_was_active
  );
END;
$$;

REVOKE ALL ON FUNCTION public.join_institute_by_code(TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_institute_by_code(TEXT, UUID, TEXT) TO authenticated;

-- 3. Clean student disconnect (removes batch enrollments, synced timetable, marks removed)
CREATE OR REPLACE FUNCTION public.disconnect_student_from_institute(p_link_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_inst_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
  END IF;

  SELECT institute_id INTO v_inst_id
  FROM public.institute_students
  WHERE id = p_link_id
    AND student_id = v_uid
  LIMIT 1;

  IF v_inst_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Institute connection not found.');
  END IF;

  DELETE FROM public.timetable
  WHERE user_id = v_uid
    AND institute_batch_id IN (
      SELECT id FROM public.institute_batches WHERE institute_id = v_inst_id
    );

  DELETE FROM public.batch_enrollments
  WHERE student_id = v_uid
    AND batch_id IN (
      SELECT id FROM public.institute_batches WHERE institute_id = v_inst_id
    );

  UPDATE public.institute_students
  SET status = 'removed'
  WHERE id = p_link_id
    AND student_id = v_uid;

  RETURN jsonb_build_object('success', true, 'institute_id', v_inst_id);
END;
$$;

REVOKE ALL ON FUNCTION public.disconnect_student_from_institute(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.disconnect_student_from_institute(UUID) TO authenticated;
