-- Migration: Enforce is_discoverable = true, deterministic ordering, and title/area search in list_explore_social_posts
drop function if exists public.list_explore_social_posts(int, text);
drop function if exists public.list_explore_social_posts(int, text, int);

create or replace function public.list_explore_social_posts(
  p_limit int default 30,
  p_query text default null,
  p_offset int default 0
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
  safe_offset int := greatest(0, coalesce(p_offset, 0));
  trimmed_query text := nullif(trim(coalesce(p_query, '')), '');
begin
  select coalesce(
    json_agg(row_payload order by sort_created_at desc, sort_id desc),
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
      sp.created_at as sort_created_at,
      sp.id as sort_id
    from public.social_posts sp
    inner join public.users u on u.id = sp.author_id
    left join public.education_areas ea on ea.id = sp.area_id
    left join public.users co on co.id = sp.co_author_id
    where sp.area_id is not null
      and sp.is_discoverable = true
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
        or sp.title ilike '%' || trimmed_query || '%'
        or sp.caption ilike '%' || trimmed_query || '%'
        or ea.area_name ilike '%' || trimmed_query || '%'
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
    order by sp.created_at desc, sp.id desc
    limit safe_limit
    offset safe_offset
  ) rows;

  return result;
end;
$$;

grant execute on function public.list_explore_social_posts(int, text, int) to authenticated, anon;
