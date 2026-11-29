-- Migration 129: Registration Require City (Kayıt Anında İl Zorunluluğu)
-- Preserves organization_type and teacher auto-verification while populating city from raw_user_meta_data.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role public.user_role;
  requested_full_name text;
  requested_org_type varchar(32);
  requested_city text;
begin
  requested_role := case
    when new.raw_user_meta_data ->> 'role' in ('teacher', 'parent', 'student')
      then (new.raw_user_meta_data ->> 'role')::public.user_role
    else 'student'::public.user_role
  end;

  requested_full_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  requested_city := nullif(trim(coalesce(new.raw_user_meta_data ->> 'city', '')), '');

  requested_org_type := nullif(trim(coalesce(new.raw_user_meta_data ->> 'organization_type', '')), '');
  if requested_org_type is not null
    and requested_org_type not in ('kurs', 'okul', 'egitim_kurumu', 'egitim_platformu', 'yayinevi') then
    requested_org_type := null;
  end if;

  insert into public.users (
    id,
    email,
    full_name,
    role,
    organization_type,
    city,
    is_verified,
    total_points
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(requested_full_name, split_part(coalesce(new.email, 'Zigo User'), '@', 1), 'Zigo User'),
    requested_role,
    requested_org_type,
    requested_city,
    (requested_role = 'teacher'),
    0
  )
  on conflict (id) do update set
    city = coalesce(nullif(excluded.city, ''), users.city);

  return new;
end;
$$;
