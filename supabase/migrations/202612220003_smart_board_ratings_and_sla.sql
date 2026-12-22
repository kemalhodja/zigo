-- Smart Board Q&A: Student 1-5 rating & "Understood" confirmation, teacher solve speed stats,
-- automatic 20-minute expired claim release, and one-click Explore publishing tracking.

alter table public.answers
  add column if not exists student_rating smallint check (student_rating between 1 and 5),
  add column if not exists student_understood_at timestamptz,
  add column if not exists solve_duration_minutes int,
  add column if not exists published_post_id uuid references public.social_posts(id) on delete set null;

create index if not exists idx_answers_teacher_rating
  on public.answers (teacher_id, student_rating)
  where student_rating is not null;

create or replace function public.release_expired_board_claims()
returns table (
  id uuid,
  area_id int,
  grade_level text,
  subject text,
  topic text,
  title text,
  author_id uuid
)
language sql
security definer
set search_path = public
as $$
  update public.questions q
  set
    claimed_by = null,
    claimed_at = null,
    claim_expires_at = null
  where q.is_resolved = false
    and q.claimed_by is not null
    and q.claim_expires_at is not null
    and q.claim_expires_at < now()
  returning q.id, q.area_id, q.grade_level, q.subject, q.topic, q.title, q.author_id;
$$;

grant execute on function public.release_expired_board_claims() to authenticated;

create or replace function public.get_teacher_board_stats(p_teacher_id uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'solved_count', count(*),
    'rating_count', count(student_rating),
    'avg_rating', round(avg(student_rating)::numeric, 1),
    'avg_solve_minutes', round(avg(solve_duration_minutes)::numeric, 0)
  )
  from public.answers
  where teacher_id = p_teacher_id;
$$;

grant execute on function public.get_teacher_board_stats(uuid) to authenticated;

create or replace function public.get_question_with_answers(p_question_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_question json;
  v_answers  json;
  v_followups json;
begin
  select row_to_json(q_row) into v_question
  from (
    select
      q.id,
      q.author_id,
      u.full_name as author_name,
      u.avatar_url as author_avatar,
      q.area_id,
      q.grade_level,
      q.subject,
      q.topic,
      q.title,
      q.description,
      q.image_url,
      q.wants_video_solution,
      q.is_resolved,
      q.claimed_by,
      cu.full_name as claimed_by_name,
      q.claimed_at,
      q.claim_expires_at,
      q.followup_pending,
      q.created_at
    from public.questions q
    join public.users u on u.id = q.author_id
    left join public.users cu on cu.id = q.claimed_by
    where q.id = p_question_id
  ) q_row;

  select coalesce(json_agg(row_to_json(a_row)), '[]'::json) into v_answers
  from (
    select
      a.id,
      a.question_id,
      a.teacher_id,
      u.full_name as teacher_name,
      u.avatar_url as teacher_avatar,
      u.is_verified as teacher_verified,
      a.content,
      a.video_url,
      a.audio_url,
      a.media_duration_sec,
      a.student_rating,
      a.student_understood_at,
      a.solve_duration_minutes,
      a.published_post_id,
      a.is_approved_by_parent,
      a.created_at,
      (
        select json_build_object(
          'solved_count', count(*),
          'rating_count', count(ta.student_rating),
          'avg_rating', round(avg(ta.student_rating)::numeric, 1),
          'avg_solve_minutes', round(avg(ta.solve_duration_minutes)::numeric, 0)
        )
        from public.answers ta
        where ta.teacher_id = a.teacher_id
      ) as teacher_stats
    from public.answers a
    join public.users u on u.id = a.teacher_id
    where a.question_id = p_question_id
    order by a.created_at asc
  ) a_row;

  select coalesce(json_agg(row_to_json(f_row)), '[]'::json) into v_followups
  from (
    select
      f.id,
      f.question_id,
      f.sender_id,
      f.sender_role,
      u.full_name as sender_name,
      f.message,
      f.video_url,
      f.audio_url,
      f.media_duration_sec,
      f.created_at
    from public.question_followups f
    join public.users u on u.id = f.sender_id
    where f.question_id = p_question_id
    order by f.created_at asc
  ) f_row;

  return json_build_object(
    'question', v_question,
    'answers', v_answers,
    'followups', v_followups
  );
end;
$$;

grant execute on function public.get_question_with_answers(uuid) to authenticated;

notify pgrst, 'reload schema';
