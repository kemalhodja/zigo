-- Migration 129: Registration Require City (Kayıt Anında İl Zorunluluğu)
-- Ensures that when any user signs up, city from raw_user_meta_data is automatically populated into public.users.city.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role public.user_role;
  requested_full_name text;
  requested_city text;
begin
  requested_role := case
    when new.raw_user_meta_data ->> 'role' in ('teacher', 'parent', 'student')
      then (new.raw_user_meta_data ->> 'role')::public.user_role
    else 'student'::public.user_role
  end;

  requested_full_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  requested_city := nullif(trim(coalesce(new.raw_user_meta_data ->> 'city', '')), '');

  insert into public.users (
    id,
    email,
    full_name,
    role,
    city,
    is_verified,
    total_points
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(requested_full_name, split_part(coalesce(new.email, 'Zigo User'), '@', 1), 'Zigo User'),
    requested_role,
    requested_city,
    false,
    0
  )
  on conflict (id) do update set
    city = coalesce(nullif(excluded.city, ''), users.city);

  return new;
end;
$$;
