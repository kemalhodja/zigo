-- Unify 30-day (1 month) full free trial across all roles and sync bank-transfer list prices
-- with SUBSCRIPTION_LIST_PRICES (student/parent: 79/690, teacher: 149/1190,
-- publisher: 249/2490, platform: 299/2990, institution: 399/3990).

create or replace function public.grant_registration_trial(p_user_id uuid)
returns public.user_subscriptions
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  saved public.user_subscriptions%rowtype;
  trial_end timestamptz := now() + interval '30 days';
begin
  select * into saved
  from public.user_subscriptions
  where user_id = p_user_id;

  if found and saved.trial_ends_at is not null then
    return saved;
  end if;

  if found
    and saved.stripe_subscription_id is not null
    and saved.current_period_end is not null
    and saved.current_period_end > now() then
    return saved;
  end if;

  insert into public.user_subscriptions (
    user_id,
    tier,
    current_period_end,
    trial_started_at,
    trial_ends_at,
    updated_at
  )
  values (
    p_user_id,
    'zigo_plus',
    trial_end,
    now(),
    trial_end,
    now()
  )
  on conflict (user_id) do update
  set
    tier = 'zigo_plus',
    current_period_end = greatest(
      coalesce(public.user_subscriptions.current_period_end, excluded.current_period_end),
      excluded.current_period_end
    ),
    trial_started_at = coalesce(public.user_subscriptions.trial_started_at, excluded.trial_started_at),
    trial_ends_at = coalesce(public.user_subscriptions.trial_ends_at, excluded.trial_ends_at),
    updated_at = now()
  returning * into saved;

  return saved;
end;
$function$;

create or replace function public.user_has_active_entitlement(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select exists (
    select 1
    from public.users u
    where u.id = target_user_id
      and (
        coalesce(u.is_premium, false)
        or (u.created_at > now() - interval '30 days')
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
$function$;

create or replace function public.create_bank_transfer_request(p_plan_id text, p_amount_try integer)
returns public.bank_transfer_requests
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  saved public.bank_transfer_requests%rowtype;
  normalized_plan_id text := trim(coalesce(p_plan_id, ''));
  user_created timestamptz;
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

  select created_at into user_created
  from public.users
  where id = auth.uid();

  in_trial := user_created is not null and user_created > (now() - interval '30 days');

  list_price := case normalized_plan_id
    when 'zigo-plus-student-monthly' then 79
    when 'zigo-plus-student-yearly' then 690
    when 'zigo-plus-parent-monthly' then 79
    when 'zigo-plus-parent-yearly' then 690
    when 'zigo-plus-teachers-monthly' then 149
    when 'zigo-plus-teachers-yearly' then 1190
    when 'zigo-plus-educational-institutions-monthly' then 399
    when 'zigo-plus-educational-institutions-yearly' then 3990
    when 'zigo-plus-platform-monthly' then 299
    when 'zigo-plus-platform-yearly' then 2990
    when 'zigo-plus-publisher-monthly' then 249
    when 'zigo-plus-publisher-yearly' then 2490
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
$function$;
