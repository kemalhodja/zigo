-- Migration: 202611300002_security_entitlements_hardening.sql
-- Hardens RLS, SECURITY DEFINER RPCs, entitlement consistency (7d/30d + Play Billing),
-- social privacy (followers_only / is_private / student-parent explore lock), store refunds,
-- bank transfer price integrity, focus XP checks, and game progress types.

-- ─── 1. Protect sensitive public.users columns against direct client PostgREST updates ──
create or replace function public.protect_user_sensitive_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.current_user_is_platform_admin() then
    if new.role is distinct from old.role then
      raise exception 'role cannot be modified directly';
    end if;
    if new.organization_type is distinct from old.organization_type then
      raise exception 'organization_type cannot be modified directly';
    end if;
    if new.is_verified is distinct from old.is_verified then
      raise exception 'is_verified cannot be modified directly';
    end if;
    if new.is_premium is distinct from old.is_premium then
      raise exception 'is_premium cannot be modified directly';
    end if;
    if new.total_points is distinct from old.total_points then
      raise exception 'total_points cannot be modified directly';
    end if;
    if new.account_status is distinct from old.account_status then
      raise exception 'account_status cannot be modified directly';
    end if;
    if new.ad_free_until is distinct from old.ad_free_until then
      raise exception 'ad_free_until cannot be modified directly';
    end if;
    if new.social_safety_strike_count is distinct from old.social_safety_strike_count then
      raise exception 'social_safety_strike_count cannot be modified directly';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'created_at cannot be modified directly';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_user_sensitive_columns_trigger on public.users;
create trigger protect_user_sensitive_columns_trigger
  before update on public.users
  for each row
  execute function public.protect_user_sensitive_columns();

-- ─── 2. Canonical Entitlement Helper (7d student/parent, 30d teacher + Play + DB) ──
create or replace function public.user_has_active_entitlement(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    where u.id = target_user_id
      and (
        coalesce(u.is_premium, false)
        or (
          u.created_at > now() - (
            case
              when u.role::text = 'teacher' then interval '30 days'
              else interval '7 days'
            end
          )
        )
        or exists (
          select 1
          from public.user_subscriptions us
          where us.user_id = target_user_id
            and us.tier = 'zigo_plus'
            and (us.current_period_end is null or us.current_period_end > now())
        )
        or exists (
          select 1
          from public.google_play_purchases gp
          where gp.user_id = target_user_id
            and (gp.expiry_time is null or gp.expiry_time > now())
        )
      )
  );
$$;
grant execute on function public.user_has_active_entitlement(uuid) to authenticated;

-- ─── 3. Harden game_daily_usage & increment_game_seconds ───────────────────────
drop policy if exists "Strict insert own game usage" on public.game_daily_usage;
drop policy if exists "Strict update own game usage" on public.game_daily_usage;

create or replace function public.increment_game_seconds(
  p_user_id uuid,
  p_date date,
  p_seconds integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_seconds is null or p_seconds <= 0 or p_seconds > 900 then
    raise exception 'invalid game duration seconds';
  end if;

  if auth.uid() is not null and auth.uid() <> p_user_id and not public.current_user_is_platform_admin() then
    raise exception 'cannot modify another user game usage';
  end if;

  if current_user not in ('postgres', 'service_role', 'supabase_admin')
     and not public.current_user_is_platform_admin()
     and not public.user_has_active_entitlement(p_user_id) then
    raise exception 'Zigo Plus subscription required for games';
  end if;

  insert into public.game_daily_usage (user_id, date, seconds_played)
  values (p_user_id, p_date, p_seconds)
  on conflict (user_id, date)
  do update set seconds_played = public.game_daily_usage.seconds_played + excluded.seconds_played;
end;
$$;
grant execute on function public.increment_game_seconds(uuid, date, integer) to authenticated, service_role;

-- ─── 4. Lock Down Legacy Ad/Premium/Billing RPCs Against Direct Abuse ──────────
revoke all on function public.upgrade_to_premium(uuid) from public, anon, authenticated;
grant execute on function public.upgrade_to_premium(uuid) to service_role;

revoke all on function public.downgrade_from_premium(uuid) from public, anon, authenticated;
grant execute on function public.downgrade_from_premium(uuid) to service_role;

revoke all on function public.grant_ad_free_time(uuid, int) from public, anon, authenticated;
grant execute on function public.grant_ad_free_time(uuid, int) to service_role;

revoke all on function public.watch_ad_for_reward(uuid, int) from public, anon, authenticated;
grant execute on function public.watch_ad_for_reward(uuid, int) to service_role;

revoke all on function public.complete_focus_block(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.complete_focus_block(uuid, text, bigint) to service_role;

create or replace function public.set_user_subscription_tier(
  p_user_id uuid,
  p_tier public.subscription_tier,
  p_stripe_customer_id text default null,
  p_stripe_subscription_id text default null,
  p_current_period_end timestamptz default null
)
returns public.user_subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.user_subscriptions%rowtype;
begin
  if current_user in ('anon', 'authenticated')
     and (auth.uid() is null or not public.current_user_is_platform_admin()) then
    raise exception 'only platform admins or server billing services can set subscription tiers';
  end if;

  insert into public.user_subscriptions (
    user_id,
    tier,
    stripe_customer_id,
    stripe_subscription_id,
    current_period_end,
    updated_at
  )
  values (
    p_user_id,
    p_tier,
    p_stripe_customer_id,
    p_stripe_subscription_id,
    p_current_period_end,
    now()
  )
  on conflict (user_id) do update
  set
    tier = excluded.tier,
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.user_subscriptions.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.user_subscriptions.stripe_subscription_id),
    current_period_end = coalesce(excluded.current_period_end, public.user_subscriptions.current_period_end),
    updated_at = now()
  returning * into saved;

  return saved;
end;
$$;
grant execute on function public.set_user_subscription_tier(uuid, public.subscription_tier, text, text, timestamptz) to authenticated, service_role;

create or replace function public.record_google_play_purchase(
  p_user_id uuid,
  p_plan_id text,
  p_product_id text,
  p_purchase_token text,
  p_order_id text default null,
  p_package_name text default 'com.zigo.app',
  p_expiry_time timestamptz default null
)
returns public.google_play_purchases
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_row public.google_play_purchases;
  existing_owner uuid;
  computed_expiry timestamptz;
begin
  if current_user in ('anon', 'authenticated')
     and not public.current_user_is_platform_admin() then
    raise exception 'only server verification can record google play purchases';
  end if;

  select user_id into existing_owner
  from public.google_play_purchases
  where purchase_token = p_purchase_token
  limit 1;

  if existing_owner is not null and existing_owner <> p_user_id then
    raise exception 'purchase token belongs to another user account';
  end if;

  if p_expiry_time is null then
    if p_plan_id like '%yearly%' then
      computed_expiry := now() + interval '365 days';
    elsif p_plan_id like '%semiannual%' then
      computed_expiry := now() + interval '180 days';
    else
      computed_expiry := now() + interval '30 days';
    end if;
  else
    computed_expiry := p_expiry_time;
  end if;

  insert into public.google_play_purchases (
    user_id,
    plan_id,
    product_id,
    purchase_token,
    order_id,
    package_name,
    expiry_time,
    verified_at
  )
  values (
    p_user_id,
    p_plan_id,
    p_product_id,
    p_purchase_token,
    p_order_id,
    p_package_name,
    computed_expiry,
    now()
  )
  on conflict (purchase_token) do update
  set
    expiry_time = excluded.expiry_time,
    verified_at = now()
  returning * into inserted_row;

  perform public.set_user_subscription_tier(
    p_user_id,
    'zigo_plus'::public.subscription_tier,
    null,
    null,
    computed_expiry
  );

  return inserted_row;
end;
$$;
revoke all on function public.record_google_play_purchase(uuid, text, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.record_google_play_purchase(uuid, text, text, text, text, text, timestamptz) to service_role;

-- ─── 5. Restore Focus Session Elapsed Validation ──────────────────────────────
create or replace function public.complete_focus_session(
  p_session_id uuid
)
returns table (
  event_id        uuid,
  points_awarded  int,
  already_awarded boolean,
  total_points    int,
  session_id      uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  target_session public.focus_sessions%rowtype;
  inserted_event public.learning_events%rowtype;
  current_total  int;
  elapsed_seconds int;
  reward_points  int := 15;
begin
  if auth.uid() is null then
    raise exception 'not authorized';
  end if;

  select * into target_session
  from public.focus_sessions
  where id = p_session_id
    and user_id = auth.uid()
  for update;

  if target_session.id is null then
    raise exception 'focus session not found';
  end if;

  if target_session.status = 'completed' then
    if target_session.child_profile_id is not null then
      select cp.total_points into current_total
      from public.child_profiles cp
      where cp.id = target_session.child_profile_id;
    else
      select users.total_points into current_total
      from public.users
      where users.id = auth.uid();
    end if;

    return query
    select null::uuid, 0, true, coalesce(current_total, 0), target_session.id;
    return;
  end if;

  if target_session.status <> 'in_progress' then
    raise exception 'focus session is not active';
  end if;

  elapsed_seconds := floor(extract(epoch from (now() - target_session.started_at)))::int;
  if elapsed_seconds + 5 < target_session.target_seconds then
    raise exception 'focus session not finished yet';
  end if;

  update public.focus_sessions
  set status = 'completed', completed_at = now(), points_awarded = reward_points
  where id = target_session.id;

  insert into public.learning_events (user_id, action_type, target_id, points_awarded)
  values (auth.uid(), 'focus_session', target_session.id, reward_points)
  on conflict (user_id, action_type, target_id) do nothing
  returning * into inserted_event;

  if inserted_event.id is null then
    if target_session.child_profile_id is not null then
      select cp.total_points into current_total
      from public.child_profiles cp
      where cp.id = target_session.child_profile_id;
    else
      select users.total_points into current_total
      from public.users
      where users.id = auth.uid();
    end if;

    return query
    select null::uuid, 0, true, coalesce(current_total, 0), target_session.id;
    return;
  end if;

  if target_session.child_profile_id is not null then
    update public.child_profiles cp
    set total_points = cp.total_points + reward_points
    where cp.id = target_session.child_profile_id
      and exists (
        select 1
        from public.child_profiles owned
        where owned.id = target_session.child_profile_id
          and owned.parent_id = auth.uid()
      )
    returning cp.total_points into current_total;
  else
    update public.users profile
    set total_points = profile.total_points + reward_points
    where profile.id = auth.uid()
    returning profile.total_points into current_total;
  end if;

  return query
  select inserted_event.id, inserted_event.points_awarded, false, coalesce(current_total, 0), target_session.id;
end;
$$;

-- ─── 6. Bank Transfer Authoritative Price & Receipt Integrity ──────────────────
create or replace function public.create_bank_transfer_request(
  p_plan_id text,
  p_amount_try int
)
returns public.bank_transfer_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.bank_transfer_requests%rowtype;
  normalized_plan_id text := trim(coalesce(p_plan_id, ''));
  user_created timestamptz;
  user_role_text text;
  trial_interval interval;
  in_trial boolean := false;
  list_price int := null;
  authoritative_amount int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if normalized_plan_id = '' then
    raise exception 'plan id is required';
  end if;

  select created_at, role::text into user_created, user_role_text
  from public.users
  where id = auth.uid();

  trial_interval := case when user_role_text = 'teacher' then interval '30 days' else interval '7 days' end;
  in_trial := user_created is not null and user_created > (now() - trial_interval);

  list_price := case normalized_plan_id
    when 'zigo-plus-student-monthly' then 79
    when 'zigo-plus-student-yearly' then 690
    when 'zigo-plus-parent-monthly' then 79
    when 'zigo-plus-parent-yearly' then 690
    when 'zigo-plus-teachers-monthly' then 149
    when 'zigo-plus-teachers-yearly' then 1190
    when 'zigo-plus-educational-institutions-monthly' then 1490
    when 'zigo-plus-educational-institutions-yearly' then 14900
    when 'zigo-plus-platform-monthly' then 990
    when 'zigo-plus-platform-yearly' then 9900
    when 'zigo-plus-publisher-monthly' then 990
    when 'zigo-plus-publisher-yearly' then 9900
    else null
  end;

  if list_price is not null then
    authoritative_amount := case
      when in_trial then greatest(1, round(list_price * 0.5)::int)
      else list_price
    end;
  elsif normalized_plan_id like 'sponsor-%' then
    if p_amount_try is null or p_amount_try < 99 then
      raise exception 'invalid sponsor transfer amount';
    end if;
    authoritative_amount := p_amount_try;
  else
    raise exception 'invalid subscription plan id';
  end if;

  -- Cancel expired pending requests that have no receipt after 24h or whose quoted price changed
  update public.bank_transfer_requests
  set status = 'cancelled',
      admin_note = 'expired_or_superseded'
  where user_id = auth.uid()
    and plan_id = normalized_plan_id
    and status = 'pending'
    and receipt_storage_path is null
    and (created_at < now() - interval '24 hours' or amount_try <> authoritative_amount);

  select *
  into saved
  from public.bank_transfer_requests btr
  where btr.user_id = auth.uid()
    and btr.plan_id = normalized_plan_id
    and btr.status = 'pending'
  order by btr.created_at desc
  limit 1;

  if found then
    return saved;
  end if;

  insert into public.bank_transfer_requests (
    user_id,
    plan_id,
    amount_try,
    reference_code
  )
  values (
    auth.uid(),
    normalized_plan_id,
    authoritative_amount,
    'ZIGO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  )
  returning * into saved;

  return saved;
end;
$$;

create or replace function public.review_bank_transfer_request(
  p_request_id uuid,
  p_status public.bank_transfer_request_status,
  p_admin_note text default null,
  p_period_end timestamptz default null
)
returns public.bank_transfer_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.bank_transfer_requests%rowtype;
  target public.bank_transfer_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if not exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = auth.uid()
  ) then
    raise exception 'not authorized';
  end if;

  if p_status not in ('approved', 'rejected', 'cancelled') then
    raise exception 'invalid review status';
  end if;

  select *
  into target
  from public.bank_transfer_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'bank transfer request was not found';
  end if;

  if target.status <> 'pending' then
    raise exception 'request is no longer pending';
  end if;

  if p_status = 'approved' then
    if nullif(trim(coalesce(target.receipt_storage_path, '')), '') is null then
      raise exception 'receipt upload is required before approval';
    end if;

    if p_period_end is null then
      raise exception 'period end is required for approval';
    end if;

    perform public.set_user_subscription_tier(
      target.user_id,
      'zigo_plus'::public.subscription_tier,
      null,
      'bank:' || target.reference_code,
      p_period_end
    );
  end if;

  update public.bank_transfer_requests
  set
    status = p_status,
    admin_note = nullif(trim(p_admin_note), ''),
    reviewed_by = auth.uid(),
    reviewed_at = now(),
    period_end = case when p_status = 'approved' then p_period_end else null end
  where id = p_request_id
  returning * into saved;

  return saved;
end;
$$;

-- ─── 7. Daily Post Limit Trigger Aligned with Trial & Istanbul Day ────────────
create or replace function public.check_daily_post_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_post_count int;
  v_has_plus boolean;
  v_limit int;
  v_day_start timestamptz;
begin
  select lower(role::text)
  into v_role
  from public.users
  where id = new.author_id;

  v_has_plus := public.user_has_active_entitlement(new.author_id);
  v_day_start := (date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul');

  select count(*) into v_post_count
  from public.social_posts
  where author_id = new.author_id
    and created_at >= v_day_start;

  if v_role in ('student', 'parent') then
    if not v_has_plus then
      raise exception 'Paylaşım yapmak için Zigo Plus abonesi olmalısınız.' using errcode = 'P0002';
    end if;
    v_limit := 2;
  elsif v_has_plus then
    return new;
  else
    v_limit := 1;
  end if;

  if v_post_count >= v_limit then
    raise exception 'Günlük paylaşım limitinizi (%) doldurdunuz.', v_limit using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- ─── 8. Social Posts & Stories Privacy (followers_only, is_private, stale RLS) ──
drop policy if exists "Users can read matched and followed social posts" on public.social_posts;

create or replace function public.enforce_social_post_visibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  author_role text;
begin
  select role::text into author_role from public.users where id = new.author_id;
  if author_role in ('student', 'parent') then
    new.is_discoverable := false;
    new.target_audience := 'followers';
    new.followers_only := true;
  elsif coalesce(new.followers_only, false) or new.target_audience = 'followers' then
    new.is_discoverable := false;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_social_post_visibility on public.social_posts;
create trigger enforce_social_post_visibility
  before insert or update of author_id, target_audience, is_discoverable, followers_only
  on public.social_posts
  for each row
  execute function public.enforce_social_post_visibility();

create or replace function public.social_post_matches_current_user(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.social_posts sp
    join public.users author on author.id = sp.author_id
    where sp.id = p_post_id
      and (
        sp.author_id = auth.uid()
        or (
          (
            sp.target_audience = 'followers'
            or coalesce(sp.followers_only, false)
            or author.role::text in ('student', 'parent')
            or coalesce(author.is_private, false)
          )
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.following_id = sp.author_id
          )
        )
        or (
          sp.target_audience <> 'followers'
          and not coalesce(sp.followers_only, false)
          and author.role::text not in ('student', 'parent')
          and not coalesce(author.is_private, false)
        )
      )
  );
$$;

create or replace function public.list_explore_social_posts(
  p_limit int default 30,
  p_query text default null
)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result json;
  safe_limit int := greatest(1, least(coalesce(p_limit, 30), 50));
  trimmed_query text := nullif(trim(coalesce(p_query, '')), '');
begin
  select coalesce(
    json_agg(row_payload order by sort_created_at desc),
    '[]'::json
  )
  into result
  from (
    select
      (to_jsonb(sp) || jsonb_build_object(
        'author', jsonb_build_object(
          'id', u.id,
          'full_name', u.full_name,
          'role', u.role,
          'is_verified', u.is_verified,
          'organization_type', u.organization_type,
          'avatar_url', u.avatar_url
        ),
        'area', jsonb_build_object('area_name', ea.area_name),
        'co_author', case
          when co.id is not null then jsonb_build_object('id', co.id, 'full_name', co.full_name)
          else null
        end
      ))::json as row_payload,
      sp.created_at as sort_created_at
    from public.social_posts sp
    inner join public.users u on u.id = sp.author_id
    left join public.education_areas ea on ea.id = sp.area_id
    left join public.users co on co.id = sp.co_author_id
    where sp.area_id is not null
      and u.role::text not in ('student', 'parent')
      and not coalesce(u.is_private, false)
      and (
        u.is_verified = true
        or u.organization_type in ('kurs', 'okul', 'egitim_kurumu', 'egitim_platformu', 'yayinevi')
      )
      and coalesce(sp.target_audience, 'all') <> 'followers'
      and coalesce(sp.followers_only, false) = false
      and (
        trimmed_query is null
        or sp.caption ilike '%' || trimmed_query || '%'
        or sp.location_name ilike '%' || trimmed_query || '%'
        or sp.city ilike '%' || trimmed_query || '%'
        or sp.district ilike '%' || trimmed_query || '%'
      )
      and (
        auth.uid() is null
        or sp.author_id = auth.uid()
        or not exists (
          select 1
          from public.user_blocks ub
          where (
            ub.blocker_id = auth.uid()
            and ub.blocked_id = sp.author_id
          )
          or (
            ub.blocker_id = sp.author_id
            and ub.blocked_id = auth.uid()
          )
        )
      )
    order by sp.created_at desc
    limit safe_limit
  ) rows;

  return result;
end;
$$;
grant execute on function public.list_explore_social_posts(int, text) to authenticated, anon;

create or replace function public.story_matches_current_user(p_story_id uuid)
returns boolean
language sql
volatile
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.stories
    join public.users author on author.id = stories.author_id
    where stories.id = p_story_id
      and stories.expires_at > now()
      and (
        stories.author_id = auth.uid()
        or (
          (coalesce(stories.followers_only, false) or coalesce(author.is_private, false))
          and exists (
            select 1
            from public.follows f
            where f.follower_id = auth.uid()
              and f.following_id = stories.author_id
          )
        )
        or (
          not coalesce(stories.followers_only, false)
          and not coalesce(author.is_private, false)
          and (
            author.role::text in ('education_institution', 'education_platform', 'publisher')
            or (author.role::text = 'teacher' and (author.is_verified = true or author.organization_type is not null))
          )
          and stories.area_id is not null
          and exists (
            select 1
            from public.user_interests viewer_area
            where viewer_area.user_id = auth.uid()
              and viewer_area.area_id = stories.area_id
          )
        )
      )
  );
$$;

-- ─── 9. Follow RLS & Atomic Follow-Request Approval RPC ────────────────────────
drop policy if exists "Users can follow allowed accounts" on public.follows;
create policy "Users can follow allowed accounts"
on public.follows
for insert
to authenticated
with check (
  follower_id = auth.uid()
  and exists (
    select 1
    from public.users target
    left join public.user_safety_settings settings on settings.user_id = target.id
    where target.id = following_id
      and not coalesce(target.is_private, false)
      and (
        target.role::text in ('education_institution', 'education_platform', 'publisher')
        or (target.role::text = 'teacher' and (target.is_verified or target.organization_type is not null))
        or (target.role::text in ('student', 'parent') and coalesce(settings.allow_follow_requests, true))
      )
  )
);

create or replace function public.respond_to_follow_request(
  p_requester_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req_row public.follow_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication is required';
  end if;

  if p_action not in ('accept', 'reject') then
    raise exception 'invalid follow request action';
  end if;

  select *
  into req_row
  from public.follow_requests
  where requester_id = p_requester_id
    and target_id = auth.uid()
    and status = 'pending'
  for update;

  if not found then
    raise exception 'pending follow request was not found';
  end if;

  update public.follow_requests
  set status = case when p_action = 'accept' then 'accepted' else 'rejected' end,
      updated_at = now()
  where id = req_row.id;

  if p_action = 'accept' then
    insert into public.follows (follower_id, following_id)
    values (p_requester_id, auth.uid())
    on conflict do nothing;
  end if;
end;
$$;
grant execute on function public.respond_to_follow_request(uuid, text) to authenticated;

-- ─── 10. Refund Crystals & Stock When Store Redemptions Are Cancelled ─────────
create or replace function public.parent_update_store_redemption_status(
  target_redemption_id uuid,
  next_status public.store_redemption_status
)
returns public.store_redemptions
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_redemption public.store_redemptions;
  updated_redemption public.store_redemptions;
begin
  if public.current_user_role() <> 'parent' then
    raise exception 'only parent accounts can approve child reward redemptions';
  end if;

  if next_status not in ('approved', 'cancelled') then
    raise exception 'parents can only approve or cancel pending redemptions';
  end if;

  select *
  into existing_redemption
  from public.store_redemptions sr
  where sr.id = target_redemption_id
    and sr.status = 'pending_parent_approval'
    and (
      (
        sr.child_profile_id is not null
        and exists (
          select 1
          from public.child_profiles cp
          where cp.id = sr.child_profile_id
            and cp.parent_id = auth.uid()
        )
      )
      or (
        sr.user_id is not null
        and public.is_active_guardian_of(sr.user_id, auth.uid())
      )
    )
  for update;

  if not found then
    raise exception 'pending child redemption was not found for this parent';
  end if;

  update public.store_redemptions
  set status = next_status
  where id = existing_redemption.id
    and status = 'pending_parent_approval'
  returning * into updated_redemption;

  if next_status = 'cancelled' then
    if existing_redemption.child_profile_id is not null then
      update public.child_profiles
      set total_points = total_points + existing_redemption.points_spent
      where id = existing_redemption.child_profile_id;
    elsif existing_redemption.user_id is not null then
      update public.users
      set total_points = total_points + existing_redemption.points_spent
      where id = existing_redemption.user_id;
    end if;

    update public.store_products
    set stock_count = stock_count + 1
    where id = existing_redemption.product_id
      and stock_count is not null;
  end if;

  return updated_redemption;
end;
$$;

create or replace function public.update_store_redemption_status(
  target_redemption_id uuid,
  next_status public.store_redemption_status
)
returns public.store_redemptions
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_redemption public.store_redemptions;
  updated_redemption public.store_redemptions;
begin
  if not public.current_user_is_platform_admin() then
    raise exception 'platform admin access is required';
  end if;

  select *
  into existing_redemption
  from public.store_redemptions
  where id = target_redemption_id
  for update;

  if not found then
    raise exception 'store redemption was not found';
  end if;

  update public.store_redemptions
  set status = next_status
  where id = target_redemption_id
  returning * into updated_redemption;

  if existing_redemption.status <> 'cancelled' and next_status = 'cancelled' then
    if existing_redemption.child_profile_id is not null then
      update public.child_profiles
      set total_points = total_points + existing_redemption.points_spent
      where id = existing_redemption.child_profile_id;
    elsif existing_redemption.user_id is not null then
      update public.users
      set total_points = total_points + existing_redemption.points_spent
      where id = existing_redemption.user_id;
    end if;

    update public.store_products
    set stock_count = stock_count + 1
    where id = existing_redemption.product_id
      and stock_count is not null;
  end if;

  return updated_redemption;
end;
$$;

-- ─── 11. Align game_progress CHECK constraint with all active games ───────────
alter table public.game_progress drop constraint if exists game_progress_game_type_check;
alter table public.game_progress add constraint game_progress_game_type_check
  check (
    game_type in (
      'memory_card',
      'block_puzzle',
      'pipe_connect',
      'word_hunt',
      'word_hunt_daily',
      'zihin_avcisi',
      'math_master',
      'jigsaw_drop',
      'game_2048',
      'sudoku',
      'taboo'
    )
  );

-- ─── 12. Enforce 25 MB Short Video / Social Media Limit on Storage Bucket ──────
update storage.buckets
set file_size_limit = 26214400
where id = 'social-media';

notify pgrst, 'reload schema';
