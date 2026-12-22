-- Smart Board Q&A: Mandatory tags (grade_level, subject, topic), 20-minute first-claim SLA,
-- targeted teacher notifications, and mandatory follow-up replies.

alter table public.questions
  add column if not exists topic text,
  add column if not exists claimed_by uuid references public.users(id) on delete set null,
  add column if not exists claimed_at timestamptz,
  add column if not exists claim_expires_at timestamptz,
  add column if not exists followup_pending boolean not null default false;

create index if not exists idx_questions_board_claim
  on public.questions (area_id, is_resolved, claimed_by, claim_expires_at);

alter table public.notifications
  add column if not exists question_id uuid references public.questions(id) on delete cascade;

create index if not exists idx_notifications_question_id
  on public.notifications (question_id, created_at desc);

create table if not exists public.question_followups (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('student', 'parent', 'teacher')),
  message text not null,
  video_url text,
  audio_url text,
  media_duration_sec int,
  created_at timestamptz not null default now()
);

create index if not exists idx_question_followups_question_created
  on public.question_followups (question_id, created_at asc);

alter table public.question_followups enable row level security;

drop policy if exists "question_followups_select_participants" on public.question_followups;
create policy "question_followups_select_participants"
  on public.question_followups
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.questions q
      where q.id = question_followups.question_id
        and (
          q.author_id = auth.uid()
          or q.claimed_by = auth.uid()
          or exists (
            select 1 from public.answers a
            where a.question_id = q.id and a.teacher_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "question_followups_insert_participants" on public.question_followups;
create policy "question_followups_insert_participants"
  on public.question_followups
  for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1
      from public.questions q
      where q.id = question_followups.question_id
        and (
          q.author_id = auth.uid()
          or q.claimed_by = auth.uid()
          or exists (
            select 1 from public.answers a
            where a.question_id = q.id and a.teacher_id = auth.uid()
          )
        )
    )
  );

create or replace function public.claim_board_question(p_question_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_teacher_role text;
  v_teacher_verified boolean;
  v_q record;
  v_updated jsonb;
begin
  if v_uid is null then
    raise exception 'Giriş yapmanız gerekiyor.';
  end if;

  select role, is_verified
    into v_teacher_role, v_teacher_verified
  from public.users
  where id = v_uid;

  if v_teacher_role <> 'teacher' or coalesce(v_teacher_verified, false) = false then
    raise exception 'Yalnızca onaylı öğretmenler soru kabul edebilir.';
  end if;

  if exists (
    select 1
    from public.questions pq
    join public.answers pa on pa.question_id = pq.id
    where pa.teacher_id = v_uid
      and pq.followup_pending = true
  ) then
    raise exception 'Önce öğrencinizin bekleyen takip sorusunu yanıtlamalısınız.';
  end if;

  select *
    into v_q
  from public.questions
  where id = p_question_id
  for update;

  if not found then
    raise exception 'Soru bulunamadı.';
  end if;

  if not exists (
    select 1
    from public.user_interests ui
    where ui.user_id = v_uid
      and ui.area_id = v_q.area_id
  ) then
    raise exception 'Yalnızca kendi branşınızdaki soruları kabul edebilirsiniz.';
  end if;

  if v_q.is_resolved then
    raise exception 'Bu soru zaten çözülmüş.';
  end if;

  if v_q.claimed_by is not null
     and v_q.claimed_by <> v_uid
     and v_q.claim_expires_at is not null
     and v_q.claim_expires_at > now() then
    raise exception 'Bu soru şu anda başka bir öğretmen tarafından çözülüyor.';
  end if;

  update public.questions
  set
    claimed_by = v_uid,
    claimed_at = case when claimed_by = v_uid and claim_expires_at > now() then claimed_at else now() end,
    claim_expires_at = case when claimed_by = v_uid and claim_expires_at > now() then claim_expires_at else now() + interval '20 minutes' end
  where id = p_question_id
  returning to_jsonb(questions.*) into v_updated;

  return v_updated;
end;
$$;

grant execute on function public.claim_board_question(uuid) to authenticated;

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
