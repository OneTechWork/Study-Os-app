-- ============================================================================
-- StudyOS Phase 1: Institute / Teacher Ecosystem Schema, Triggers & RLS
-- ============================================================================

-- 1. Unambiguous Code Generator (avoids 0/O and 1/I confusion)
CREATE OR REPLACE FUNCTION public.generate_studyos_code(p_prefix TEXT, p_len INT DEFAULT 7)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result TEXT := '';
  i INT;
BEGIN
  FOR i IN 1..p_len LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::INT, 1);
  END LOOP;
  IF p_len = 7 THEN
    RETURN p_prefix || '-' || substr(result, 1, 4) || '-' || substr(result, 5, 3);
  END IF;
  RETURN p_prefix || '-' || result;
END;
$$;

-- 2. Extend public.profiles with role & student_sync_key
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS student_sync_key TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('student', 'institute'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_student_sync_key_key'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_student_sync_key_key UNIQUE (student_sync_key);
  END IF;
END $$;

-- Backfill sync keys for existing students & embed role into JWT app_metadata
UPDATE public.profiles
SET student_sync_key = public.generate_studyos_code('SOS', 7)
WHERE role = 'student' AND student_sync_key IS NULL;

UPDATE auth.users u
SET raw_app_meta_data = COALESCE(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', p.role)
FROM public.profiles p
WHERE u.id = p.id
  AND (u.raw_app_meta_data->>'role') IS DISTINCT FROM p.role;

-- 3. Create 6 Core Institute & Two-Way Sync Tables
CREATE TABLE IF NOT EXISTS public.institutes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  join_code TEXT NOT NULL UNIQUE,
  coaching_type TEXT NOT NULL DEFAULT 'Coaching Institute',
  city TEXT,
  subjects TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_institutes_owner_id ON public.institutes(owner_id);

CREATE TABLE IF NOT EXISTS public.institute_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  subject_name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'violet',
  repeat_days SMALLINT[] NOT NULL DEFAULT '{0,1,2,3,4,5}',
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT institute_batches_time_check CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_institute_batches_institute ON public.institute_batches(institute_id);

CREATE TABLE IF NOT EXISTS public.institute_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roll_no TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'removed')),
  connected_via TEXT NOT NULL DEFAULT 'sync_key' CHECK (connected_via IN ('sync_key', 'invite_link', 'email')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institute_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_institute_students_inst ON public.institute_students(institute_id, status);
CREATE INDEX IF NOT EXISTS idx_institute_students_stud ON public.institute_students(student_id, status);

CREATE TABLE IF NOT EXISTS public.batch_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.institute_batches(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_batch_enrollments_batch ON public.batch_enrollments(batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_enrollments_student ON public.batch_enrollments(student_id);

CREATE TABLE IF NOT EXISTS public.institute_broadcasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  batch_id UUID NULL REFERENCES public.institute_batches(id) ON DELETE SET NULL,
  target_mode TEXT NOT NULL DEFAULT 'all' CHECK (target_mode IN ('all', 'batch', 'selected')),
  target_student_ids UUID[] NOT NULL DEFAULT '{}',
  type TEXT NOT NULL CHECK (type IN ('homework', 'routine', 'test', 'notice')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  subject_name TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE,
  repeat_days SMALLINT[],
  exam_date DATE,
  start_time TEXT,
  room TEXT,
  syllabus_chapters JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_institute_broadcasts_inst ON public.institute_broadcasts(institute_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.broadcast_student_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  broadcast_id UUID NOT NULL REFERENCES public.institute_broadcasts(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  linked_task_id UUID NULL,
  linked_exam_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  readiness_percent INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  UNIQUE (broadcast_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_broadcast_links_broadcast ON public.broadcast_student_links(broadcast_id, status);
CREATE INDEX IF NOT EXISTS idx_broadcast_links_student ON public.broadcast_student_links(student_id, status);

-- 4. Light Extensions on Student Tables for Live Two-Way Sync
ALTER TABLE public.timetable
  ADD COLUMN IF NOT EXISTS institute_batch_id UUID NULL REFERENCES public.institute_batches(id) ON DELETE CASCADE;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS broadcast_id UUID NULL REFERENCES public.institute_broadcasts(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS institute_name TEXT NULL;

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS broadcast_id UUID NULL REFERENCES public.institute_broadcasts(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS institute_name TEXT NULL;

-- 5. Reverse-Sync Triggers (Student Task/Exam Progress -> Teacher Broadcast Tracker)
CREATE OR REPLACE FUNCTION public.sync_task_to_broadcast_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  today_str TEXT;
  is_done BOOLEAN := FALSE;
BEGIN
  IF NEW.broadcast_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.repeat_days IS NOT NULL AND array_length(NEW.repeat_days, 1) > 0 THEN
    today_str := to_char(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD');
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

DROP TRIGGER IF EXISTS trg_sync_task_broadcast ON public.tasks;
CREATE TRIGGER trg_sync_task_broadcast
AFTER UPDATE OF status, last_completed_date ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.sync_task_to_broadcast_link();

CREATE OR REPLACE FUNCTION public.sync_exam_to_broadcast_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.broadcast_id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.broadcast_student_links
  SET
    readiness_percent = NEW.readiness_percent,
    status = CASE WHEN NEW.readiness_percent >= 100 THEN 'completed' ELSE 'pending' END,
    completed_at = CASE WHEN NEW.readiness_percent >= 100 THEN COALESCE(completed_at, NOW()) ELSE NULL END
  WHERE broadcast_id = NEW.broadcast_id
    AND student_id = NEW.user_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_exam_broadcast ON public.exams;
CREATE TRIGGER trg_sync_exam_broadcast
AFTER UPDATE OF readiness_percent ON public.exams
FOR EACH ROW
EXECUTE FUNCTION public.sync_exam_to_broadcast_link();

-- 6. Upgrade handle_new_user() for Both Student & Institute Signups
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
  resolved_name TEXT;
  inst_name TEXT;
  inst_type TEXT;
  inst_city TEXT;
  raw_subjects TEXT;
  subjects_arr TEXT[];
  new_sync_key TEXT;
  new_join_code TEXT;
BEGIN
  user_role := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'role'), ''), 'student');
  IF user_role NOT IN ('student', 'institute') THEN
    user_role := 'student';
  END IF;

  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, 'user@studyos.app'), '@', 1)
  );

  -- Embed role in auth.users.raw_app_meta_data so JWT has role immediately
  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', user_role)
  WHERE id = NEW.id;

  IF user_role = 'institute' THEN
    INSERT INTO public.profiles (id, full_name, class_name, role, student_sync_key)
    VALUES (
      NEW.id,
      resolved_name,
      NULLIF(trim(NEW.raw_user_meta_data->>'institute_name'), ''),
      'institute',
      NULL
    )
    ON CONFLICT (id) DO UPDATE
      SET full_name = EXCLUDED.full_name,
          role = 'institute';

    inst_name := COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'institute_name'), ''),
      resolved_name || '''s Coaching'
    );
    inst_type := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'coaching_type'), ''), 'Coaching Institute');
    inst_city := NULLIF(trim(NEW.raw_user_meta_data->>'city'), '');
    raw_subjects := COALESCE(NEW.raw_user_meta_data->>'subjects', '');

    IF trim(raw_subjects) <> '' THEN
      SELECT array_agg(trim(s)) INTO subjects_arr
      FROM unnest(string_to_array(raw_subjects, ',')) AS s
      WHERE trim(s) <> '';
    ELSE
      subjects_arr := '{}';
    END IF;

    -- Generate unique join_code
    LOOP
      new_join_code := public.generate_studyos_code('INST', 6);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.institutes WHERE join_code = new_join_code);
    END LOOP;

    INSERT INTO public.institutes (owner_id, name, join_code, coaching_type, city, subjects)
    VALUES (NEW.id, inst_name, new_join_code, inst_type, inst_city, COALESCE(subjects_arr, '{}'));
  ELSE
    -- Generate unique student_sync_key
    LOOP
      new_sync_key := public.generate_studyos_code('SOS', 7);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE student_sync_key = new_sync_key);
    END LOOP;

    INSERT INTO public.profiles (id, full_name, class_name, school_name, role, student_sync_key)
    VALUES (
      NEW.id,
      resolved_name,
      NULLIF(trim(NEW.raw_user_meta_data->>'class_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'school_name'), ''),
      'student',
      new_sync_key
    )
    ON CONFLICT (id) DO UPDATE
      SET full_name = EXCLUDED.full_name,
          class_name = COALESCE(EXCLUDED.class_name, public.profiles.class_name),
          role = 'student',
          student_sync_key = COALESCE(public.profiles.student_sync_key, EXCLUDED.student_sync_key);
  END IF;

  RETURN NEW;
END;
$$;

-- 7. Enable Row-Level Security (RLS) on All 6 New Tables
ALTER TABLE public.institutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institute_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institute_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institute_broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcast_student_links ENABLE ROW LEVEL SECURITY;

-- Institutes policies
DROP POLICY IF EXISTS "Owners manage own institutes" ON public.institutes;
CREATE POLICY "Owners manage own institutes"
  ON public.institutes FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Connected students view their institutes" ON public.institutes;
CREATE POLICY "Connected students view their institutes"
  ON public.institutes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.institute_students s
      WHERE s.institute_id = institutes.id
        AND s.student_id = auth.uid()
        AND s.status = 'active'
    )
  );

-- Institute Batches policies
DROP POLICY IF EXISTS "Institute owners manage batches" ON public.institute_batches;
CREATE POLICY "Institute owners manage batches"
  ON public.institute_batches FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.institutes i
      WHERE i.id = institute_batches.institute_id AND i.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.institutes i
      WHERE i.id = institute_batches.institute_id AND i.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Enrolled students view batches" ON public.institute_batches;
CREATE POLICY "Enrolled students view batches"
  ON public.institute_batches FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.batch_enrollments be
      WHERE be.batch_id = institute_batches.id AND be.student_id = auth.uid()
    )
  );

-- Institute Students policies
DROP POLICY IF EXISTS "Institute owners manage students" ON public.institute_students;
CREATE POLICY "Institute owners manage students"
  ON public.institute_students FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.institutes i
      WHERE i.id = institute_students.institute_id AND i.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.institutes i
      WHERE i.id = institute_students.institute_id AND i.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Students view or update own institute links" ON public.institute_students;
CREATE POLICY "Students view or update own institute links"
  ON public.institute_students FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- Batch Enrollments policies
DROP POLICY IF EXISTS "Institute owners manage enrollments" ON public.batch_enrollments;
CREATE POLICY "Institute owners manage enrollments"
  ON public.batch_enrollments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.institute_batches b
      JOIN public.institutes i ON i.id = b.institute_id
      WHERE b.id = batch_enrollments.batch_id AND i.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Students view own enrollments" ON public.batch_enrollments;
CREATE POLICY "Students view own enrollments"
  ON public.batch_enrollments FOR SELECT
  USING (auth.uid() = student_id);

-- Broadcasts & Student Links policies
DROP POLICY IF EXISTS "Institute owners manage broadcasts" ON public.institute_broadcasts;
CREATE POLICY "Institute owners manage broadcasts"
  ON public.institute_broadcasts FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.institutes i
      WHERE i.id = institute_broadcasts.institute_id AND i.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Targeted students view broadcasts" ON public.institute_broadcasts;
CREATE POLICY "Targeted students view broadcasts"
  ON public.institute_broadcasts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.broadcast_student_links l
      WHERE l.broadcast_id = institute_broadcasts.id AND l.student_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Institute owners view broadcast links" ON public.broadcast_student_links;
CREATE POLICY "Institute owners view broadcast links"
  ON public.broadcast_student_links FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.institute_broadcasts b
      JOIN public.institutes i ON i.id = b.institute_id
      WHERE b.id = broadcast_student_links.broadcast_id AND i.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Students manage own broadcast links" ON public.broadcast_student_links;
CREATE POLICY "Students manage own broadcast links"
  ON public.broadcast_student_links FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- updated_at trigger on institutes
DROP TRIGGER IF EXISTS set_institutes_updated_at ON public.institutes;
CREATE TRIGGER set_institutes_updated_at
BEFORE UPDATE ON public.institutes
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();