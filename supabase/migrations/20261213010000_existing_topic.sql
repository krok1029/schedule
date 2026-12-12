-- Resolve a creation conflict using the unique index's exact comparison.
create function public.existing_topic_id(candidate text) returns uuid
language sql stable security invoker set search_path = '' as $$
  select id from public.topics
  where owner_id = (select auth.uid())
    and public.topic_name_key(name) = public.topic_name_key(candidate)
$$;
revoke execute on function public.existing_topic_id(text) from public, anon;
grant execute on function public.existing_topic_id(text) to authenticated;
