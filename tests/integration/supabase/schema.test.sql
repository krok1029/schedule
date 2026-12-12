begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

select has_table('public', 'isolation_probe', 'Backend verification relation exists');
select has_column('public', 'isolation_probe', 'owner_id', 'Ownership is stored by the backend');
select ok((select attnotnull from pg_attribute where attrelid = 'public.isolation_probe'::regclass and attname = 'owner_id'), 'Ownership cannot be null');
select ok((select relrowsecurity from pg_class where oid = 'public.isolation_probe'::regclass), 'RLS is enabled in the backend');
select ok(not (
  has_table_privilege('anon', 'public.isolation_probe', 'SELECT') or
  has_table_privilege('anon', 'public.isolation_probe', 'INSERT') or
  has_table_privilege('anon', 'public.isolation_probe', 'UPDATE') or
  has_table_privilege('anon', 'public.isolation_probe', 'DELETE')
), 'Anonymous callers have no table privileges');
select ok(
  has_table_privilege('authenticated', 'public.isolation_probe', 'SELECT') and
  has_table_privilege('authenticated', 'public.isolation_probe', 'INSERT') and
  has_table_privilege('authenticated', 'public.isolation_probe', 'UPDATE') and
  has_table_privilege('authenticated', 'public.isolation_probe', 'DELETE'),
  'Authenticated callers use CRUD under RLS'
);
select ok(exists(
  select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
  where c.contype = 'f' and c.conrelid = 'public.isolation_probe'::regclass
    and c.confrelid = 'auth.users'::regclass and c.confdeltype = 'c' and a.attname = 'owner_id'
), 'Ownership references Auth and is removed with its account');
select is((select count(distinct cmd)::integer from pg_policies where schemaname = 'public' and tablename = 'isolation_probe' and 'authenticated' = any(roles)), 4, 'All four CRUD policies are installed');

select ok((select relrowsecurity from pg_class where oid = 'public.topic_notes'::regclass), 'Notes have RLS enabled');
select ok(not has_table_privilege('anon', 'public.topic_notes', 'SELECT, INSERT, UPDATE, DELETE')
  and not has_function_privilege('anon', 'public.save_topic_note(uuid,jsonb,integer)', 'EXECUTE'),
  'Anonymous callers cannot access notes or save RPC');
select ok(has_table_privilege('authenticated', 'public.topic_notes', 'SELECT')
  and not has_table_privilege('authenticated', 'public.topic_notes', 'INSERT, UPDATE, DELETE')
  and has_function_privilege('authenticated', 'public.save_topic_note(uuid,jsonb,integer)', 'EXECUTE'),
  'Authenticated users must save through the versioned RPC');
select fk_ok('public', 'topic_notes', array['owner_id', 'topic_id'], 'public', 'topics', array['owner_id', 'id'],
  'A note must belong to the owner of its topic');
select col_is_pk('public', 'topic_notes', 'topic_id', 'A topic has at most one note');

select * from finish();
rollback;
