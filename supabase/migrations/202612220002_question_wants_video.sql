-- Add optional student preference checkbox for video+voice whiteboard solution
alter table public.questions
  add column if not exists wants_video_solution boolean not null default false;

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
      a.is_approved_by_parent,
      a.created_at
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
