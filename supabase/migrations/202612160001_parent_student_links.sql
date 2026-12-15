-- 6-Digit Parent-Student Invite Code & Mutual Approval Links
CREATE TABLE IF NOT EXISTS public.parent_student_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.users(id) ON DELETE CASCADE,
  link_code text NOT NULL,
  status text NOT NULL DEFAULT 'code_generated'
    CHECK (status IN ('code_generated', 'pending_student_approval', 'active', 'revoked')),
  expires_at timestamptz NOT NULL,
  approved_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parent_student_links_student
  ON public.parent_student_links(student_id, status);

CREATE INDEX IF NOT EXISTS idx_parent_student_links_parent
  ON public.parent_student_links(parent_id, status);

CREATE INDEX IF NOT EXISTS idx_parent_student_links_code
  ON public.parent_student_links(link_code, status);

ALTER TABLE public.parent_student_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view own parent links" ON public.parent_student_links;
CREATE POLICY "Students can view own parent links"
  ON public.parent_student_links
  FOR SELECT
  USING (auth.uid() = student_id OR auth.uid() = parent_id);

DROP POLICY IF EXISTS "Students can manage own link codes" ON public.parent_student_links;
CREATE POLICY "Students can manage own link codes"
  ON public.parent_student_links
  FOR ALL
  USING (auth.uid() = student_id OR auth.uid() = parent_id)
  WITH CHECK (auth.uid() = student_id OR auth.uid() = parent_id);
