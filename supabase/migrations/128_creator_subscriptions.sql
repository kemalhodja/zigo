-- Migration 128: Creator Subscriptions (Öğretmen, Yayınevi, Eğitim Platformu ve Kurumlar İçin İçerik Üretici Aboneliği)
-- Instagram-style creator subscriptions with price setting, subscriber perks, subscriber-only posts and comments.

-- 1. Add creator subscription settings to users table
alter table public.users
  add column if not exists creator_subscription_enabled boolean not null default false,
  add column if not exists creator_subscription_price numeric(10, 2) not null default 99.00,
  add column if not exists creator_subscription_perks text null,
  add column if not exists creator_subscription_currency varchar(10) not null default 'TRY';

-- 2. Add subscribers_only flags to social_posts and stories tables
alter table public.social_posts
  add column if not exists subscribers_only boolean not null default false,
  add column if not exists subscribers_only_comments boolean not null default false;

alter table public.stories
  add column if not exists subscribers_only boolean not null default false;

-- 3. Create creator_subscriptions table
create table if not exists public.creator_subscriptions (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.users(id) on delete cascade,
  subscriber_id uuid not null references public.users(id) on delete cascade,
  status varchar(20) not null default 'active' check (status in ('active', 'cancelled', 'expired')),
  price_paid numeric(10, 2) not null default 0.00,
  currency varchar(10) not null default 'TRY',
  stripe_customer_id text null,
  stripe_subscription_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  constraint creator_subscriptions_unique unique (creator_id, subscriber_id),
  constraint creator_subscriber_different check (creator_id <> subscriber_id)
);

alter table public.creator_subscriptions
  add column if not exists stripe_customer_id text null,
  add column if not exists stripe_subscription_id text null;

create index if not exists idx_creator_subs_creator_status
  on public.creator_subscriptions (creator_id, status);

create index if not exists idx_creator_subs_subscriber_status
  on public.creator_subscriptions (subscriber_id, status);

create index if not exists idx_social_posts_subscribers_only
  on public.social_posts (subscribers_only)
  where subscribers_only = true;

-- 4. Enable RLS
alter table public.creator_subscriptions enable row level security;

drop policy if exists "Users can read own subscriptions as subscriber or creator" on public.creator_subscriptions;
create policy "Users can read own subscriptions as subscriber or creator"
on public.creator_subscriptions
for select
to authenticated
using (
  auth.uid() = subscriber_id
  or auth.uid() = creator_id
);

-- 5. Helper function: Check if user is an active subscriber of a creator
create or replace function public.is_creator_subscriber(
  p_creator_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.creator_subscriptions
    where creator_id = p_creator_id
      and subscriber_id = p_user_id
      and status = 'active'
      and (expires_at is null or expires_at > now())
  );
$$;

grant execute on function public.is_creator_subscriber(uuid, uuid) to authenticated, anon;

-- 6. RPC: Subscribe to creator
create or replace function public.subscribe_to_creator(
  p_creator_id uuid,
  p_price numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subscriber_id uuid;
  v_creator record;
  v_final_price numeric(10, 2);
  v_sub_id uuid;
  v_expires_at timestamptz;
begin
  v_subscriber_id := auth.uid();
  if v_subscriber_id is null then
    return jsonb_build_object('success', false, 'error', 'Giriş yapmanız gerekmektedir.');
  end if;

  if v_subscriber_id = p_creator_id then
    return jsonb_build_object('success', false, 'error', 'Kendi kendinize abone olamazsınız.');
  end if;

  select id, role, organization_type, creator_subscription_enabled, creator_subscription_price, creator_subscription_currency
  into v_creator
  from public.users
  where id = p_creator_id;

  if not found then
    return jsonb_build_object('success', false, 'error', 'İçerik üretici bulunamadı.');
  end if;

  if coalesce(v_creator.creator_subscription_enabled, false) = false then
    return jsonb_build_object('success', false, 'error', 'Bu üretici henüz abonelikleri aktif etmemiştir.');
  end if;

  -- Ignore client-provided price; always resolve authoritative creator price from DB
  v_final_price := coalesce(v_creator.creator_subscription_price, 99.00);
  if v_final_price > 0 then
    return jsonb_build_object('success', false, 'error', 'Ücretli abonelikler yalnızca doğrulanmış ödeme sonrasında aktif edilir.');
  end if;

  v_expires_at := now() + interval '30 days';

  insert into public.creator_subscriptions (
    creator_id,
    subscriber_id,
    status,
    price_paid,
    currency,
    created_at,
    updated_at,
    expires_at
  )
  values (
    p_creator_id,
    v_subscriber_id,
    'active',
    v_final_price,
    coalesce(v_creator.creator_subscription_currency, 'TRY'),
    now(),
    now(),
    v_expires_at
  )
  on conflict (creator_id, subscriber_id)
  do update set
    status = 'active',
    price_paid = excluded.price_paid,
    updated_at = now(),
    expires_at = excluded.expires_at
  returning id into v_sub_id;

  return jsonb_build_object(
    'success', true,
    'subscription_id', v_sub_id,
    'status', 'active',
    'expires_at', v_expires_at,
    'price_paid', v_final_price
  );
end;
$$;

grant execute on function public.subscribe_to_creator(uuid, numeric) to authenticated;

-- 7. RPC: Cancel creator subscription
create or replace function public.cancel_creator_subscription(
  p_creator_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subscriber_id uuid;
begin
  v_subscriber_id := auth.uid();
  if v_subscriber_id is null then
    return false;
  end if;

  update public.creator_subscriptions
  set status = 'cancelled',
      updated_at = now()
  where creator_id = p_creator_id
    and subscriber_id = v_subscriber_id;

  return found;
end;
$$;

grant execute on function public.cancel_creator_subscription(uuid) to authenticated;

-- 8. RPC: Update creator subscription settings
create or replace function public.update_creator_subscription_settings(
  p_enabled boolean,
  p_price numeric,
  p_perks text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_role text;
  v_org_type text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    return jsonb_build_object('success', false, 'error', 'Giriş yapmanız gerekmektedir.');
  end if;

  select lower(coalesce(role::text, '')), lower(coalesce(organization_type::text, ''))
  into v_role, v_org_type
  from public.users
  where id = v_user_id;

  if not (
    v_role in ('teacher', 'publisher', 'education_platform', 'education_institution')
    or v_org_type in ('kurs', 'okul', 'egitim_kurumu', 'egitim_platformu', 'yayinevi')
  ) then
    return jsonb_build_object('success', false, 'error', 'Yalnızca öğretmenler, yayınevleri ve eğitim kurumları abonelik başlatabilir.');
  end if;

  if p_price < 0 or p_price > 10000 then
    return jsonb_build_object('success', false, 'error', 'Abonelik ücreti 0 ile 10.000 TL arasında olmalıdır.');
  end if;

  update public.users
  set creator_subscription_enabled = p_enabled,
      creator_subscription_price = round(p_price, 2),
      creator_subscription_perks = p_perks
  where id = v_user_id;

  return jsonb_build_object(
    'success', true,
    'enabled', p_enabled,
    'price', p_price,
    'perks', p_perks
  );
end;
$$;

grant execute on function public.update_creator_subscription_settings(boolean, numeric, text) to authenticated;

-- 9. RPC: Get creator subscription stats
create or replace function public.get_creator_subscription_stats(
  p_creator_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total_subscribers integer;
  v_price numeric(10, 2);
  v_estimated_monthly_revenue numeric(10, 2);
begin
  select coalesce(creator_subscription_price, 99.00)
  into v_price
  from public.users
  where id = p_creator_id;

  select count(*)
  into v_total_subscribers
  from public.creator_subscriptions
  where creator_id = p_creator_id
    and status = 'active'
    and (expires_at is null or expires_at > now());

  v_estimated_monthly_revenue := v_total_subscribers * coalesce(v_price, 0.00);

  return jsonb_build_object(
    'total_subscribers', v_total_subscribers,
    'price', v_price,
    'estimated_monthly_revenue', v_estimated_monthly_revenue
  );
end;
$$;

grant execute on function public.get_creator_subscription_stats(uuid) to authenticated, anon;
