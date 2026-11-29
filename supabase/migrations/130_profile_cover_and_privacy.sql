-- Migration 130: Ensure cover_url and is_private columns exist on public.users
alter table public.users
  add column if not exists cover_url text null,
  add column if not exists is_private boolean not null default false;
