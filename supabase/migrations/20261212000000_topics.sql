create table public.topics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
create index topics_owner_order on public.topics (owner_id, created_at, id);
alter table public.topics enable row level security;
revoke all on public.topics from public, anon, authenticated;
grant select on public.topics to authenticated;
grant select, insert, delete on public.topics to service_role;
create policy read_own_topics on public.topics for select to authenticated
  using (owner_id = (select auth.uid()));
