-- Migration: 202611300003_admin_unlimited_plus.sql
-- Grants all platform admins (public.platform_admins) permanent, unlimited Zigo Plus access:
--   1. user_has_active_entitlement / current_user_has_active_zigo_plus / is_user_subscriber always return true for platform admins.
--   2. check_daily_post_limit bypasses daily caps for platform admins regardless of users.role.
--   3. set_user_subscription_tier refuses to downgrade platform admins to free and keeps current_period_end null (unlimited).
--   4. Trigger on public.platform_admins + backfill sets users.is_premium = true and user_subscriptions.tier = 'zigo_plus' (no expiry).
--   5. Publish RLS policies (social_posts, stories, quizzes, social-media storage) and get_premium_prep_url allow platform admins regardless of role/verification.

-- ─── 1. Canonical Entitlement & Subscriber Helpers ────────────────────────────
create or replace function public.user_has_active_entitlement(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = target_user_id
  )
  or exists (
    select 1
    from public.users u
    where u.id = target_user_id
      and (
        coalesce(u.is_premium, false)
        or (
          u.created_at > now() - (
            case
              when u.role::text in ('teacher', 'education_institution', 'education_platform', 'publisher') then interval '30 days'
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

create or replace function public.is_user_subscriber(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.user_has_active_entitlement(target_user_id)
    or exists (
      select 1
      from public.users u
      where u.id = target_user_id
        and u.ad_free_until is not null
        and u.ad_free_until > now()
    );
$$;
grant execute on function public.is_user_subscriber(uuid) to authenticated;

-- ─── 2. Unlimited Daily Posts for Platform Admins ─────────────────────────────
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
  if exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = new.author_id
  ) then
    return new;
  end if;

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

-- ─── 3. Protect Platform Admins from Subscription Downgrades ──────────────────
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
  effective_tier public.subscription_tier := p_tier;
  effective_period_end timestamptz := p_current_period_end;
begin
  if current_user in ('anon', 'authenticated')
     and (auth.uid() is null or not public.current_user_is_platform_admin()) then
    raise exception 'only platform admins or server billing services can set subscription tiers';
  end if;

  if exists (select 1 from public.platform_admins pa where pa.user_id = p_user_id) then
    effective_tier := 'zigo_plus'::public.subscription_tier;
    effective_period_end := null;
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
    effective_tier,
    p_stripe_customer_id,
    p_stripe_subscription_id,
    effective_period_end,
    now()
  )
  on conflict (user_id) do update
  set
    tier = excluded.tier,
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.user_subscriptions.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.user_subscriptions.stripe_subscription_id),
    current_period_end = case
      when effective_period_end is null and exists (select 1 from public.platform_admins pa where pa.user_id = p_user_id) then null
      else coalesce(excluded.current_period_end, public.user_subscriptions.current_period_end)
    end,
    updated_at = now()
  returning * into saved;

  return saved;
end;
$$;
grant execute on function public.set_user_subscription_tier(uuid, public.subscription_tier, text, text, timestamptz) to authenticated, service_role;

create or replace function public.grant_unlimited_plus_to_platform_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.users
  set is_premium = true
  where id = new.user_id;

  insert into public.user_subscriptions (
    user_id,
    tier,
    current_period_end,
    updated_at
  )
  values (
    new.user_id,
    'zigo_plus'::public.subscription_tier,
    null,
    now()
  )
  on conflict (user_id) do update
  set
    tier = 'zigo_plus'::public.subscription_tier,
    current_period_end = null,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists grant_unlimited_plus_on_platform_admin on public.platform_admins;
create trigger grant_unlimited_plus_on_platform_admin
  after insert on public.platform_admins
  for each row
  execute function public.grant_unlimited_plus_to_platform_admin();

-- Backfill all existing platform admins to unlimited Zigo Plus
update public.users
set is_premium = true
where id in (select user_id from public.platform_admins)
  and coalesce(is_premium, false) = false;

insert into public.user_subscriptions (
  user_id,
  tier,
  current_period_end,
  updated_at
)
select
  pa.user_id,
  'zigo_plus'::public.subscription_tier,
  null,
  now()
from public.platform_admins pa
on conflict (user_id) do update
set
  tier = 'zigo_plus'::public.subscription_tier,
  current_period_end = null,
  updated_at = now();

-- ─── 4. Allow Platform Admins to Open Premium Prep & Publish via RLS ──────────
create or replace function public.get_premium_prep_url(target_post_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_url text;
  viewer_role public.user_role;
  is_admin boolean;
begin
  if auth.uid() is null then
    raise exception 'not authorized';
  end if;

  is_admin := public.current_user_is_platform_admin();
  viewer_role := public.current_user_role();

  if not is_admin and viewer_role not in ('student', 'parent') then
    raise exception 'only student and parent accounts can open premium prep links';
  end if;

  if not is_admin and not public.current_user_has_active_zigo_plus() then
    raise exception 'premium subscription required';
  end if;

  if not is_admin and not public.social_post_matches_current_user(target_post_id) then
    raise exception 'post is outside your Match-Feed areas';
  end if;

  select sp.premium_prep_url
  into resolved_url
  from public.social_posts sp
  where sp.id = target_post_id
    and sp.premium_prep_label is not null
    and sp.premium_prep_url is not null;

  if not found then
    raise exception 'premium prep resource was not found';
  end if;

  return resolved_url;
end;
$$;
grant execute on function public.get_premium_prep_url(uuid) to authenticated;

drop policy if exists "Platform admins can create social posts" on public.social_posts;
create policy "Platform admins can create social posts"
on public.social_posts
for insert
to authenticated
with check (
  author_id = auth.uid()
  and public.current_user_is_platform_admin()
);

drop policy if exists "Platform admins can update own social posts" on public.social_posts;
create policy "Platform admins can update own social posts"
on public.social_posts
for update
to authenticated
using (
  author_id = auth.uid()
  and public.current_user_is_platform_admin()
)
with check (
  author_id = auth.uid()
  and public.current_user_is_platform_admin()
);

drop policy if exists "Platform admins can create stories" on public.stories;
create policy "Platform admins can create stories"
on public.stories
for insert
to authenticated
with check (
  author_id = auth.uid()
  and public.current_user_is_platform_admin()
);

drop policy if exists "Platform admins can create quizzes" on public.quizzes;
create policy "Platform admins can create quizzes"
on public.quizzes
for insert
to authenticated
with check (
  teacher_id = auth.uid()
  and public.current_user_is_platform_admin()
);

drop policy if exists "Eligible publishers can upload social media" on storage.objects;
create policy "Eligible publishers can upload social media"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'social-media'
  and name like (auth.uid()::text || '/%')
  and (
    public.current_user_is_platform_admin()
    or exists (
      select 1
      from public.users u
      where u.id = auth.uid()
        and (
          u.role::text in ('education_institution', 'education_platform', 'publisher')
          or (u.role::text = 'teacher' and u.is_verified)
          or (
            u.role::text in ('student', 'parent')
            and (coalesce(u.is_premium, false) or public.current_user_has_active_zigo_plus())
          )
        )
    )
  )
);

notify pgrst, 'reload schema';
