-- Dedicated verification table; no product data or UI uses this table.
create table public.isolation_probe (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  value text not null
);

alter table public.isolation_probe enable row level security;

revoke all on public.isolation_probe from anon, authenticated;
grant select, insert, update, delete on public.isolation_probe to authenticated;

create policy "Read own verification records"
  on public.isolation_probe for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "Insert own verification records"
  on public.isolation_probe for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Update own verification records"
  on public.isolation_probe for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Delete own verification records"
  on public.isolation_probe for delete to authenticated
  using (owner_id = (select auth.uid()));
