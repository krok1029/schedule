-- Keep the note owner tied to the topic even for privileged writes.
alter table public.topics add unique (owner_id, id);

create table public.topic_notes (
  topic_id uuid primary key,
  owner_id uuid not null,
  document jsonb not null check (
    document @> '{"type":"doc","content":[]}'::jsonb
    and jsonb_array_length(document->'content') > 0
  ),
  version integer not null check (version > 0),
  foreign key (owner_id, topic_id) references public.topics (owner_id, id) on delete cascade
);
create index topic_notes_by_owner on public.topic_notes (owner_id);
alter table public.topic_notes enable row level security;
revoke all on public.topic_notes from public, anon, authenticated;
grant select on public.topic_notes to authenticated;
create policy read_own_topic_notes on public.topic_notes for select to authenticated
  using (owner_id = (select auth.uid()));

-- Direct writes would bypass the version check. This definer function must
-- check ownership itself, including before the first note exists.
create function public.save_topic_note(
  p_topic_id uuid, p_document jsonb, p_expected_version integer
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  saved_version integer;
begin
  if not exists (
    select 1 from public.topics where id = p_topic_id and owner_id = actor
  ) then
    raise insufficient_privilege using message = 'topic_unavailable';
  end if;

  if p_expected_version = 0 then
    insert into public.topic_notes (topic_id, owner_id, document, version)
      values (p_topic_id, actor, p_document, 1)
      on conflict (topic_id) do nothing
      returning version into saved_version;
  else
    update public.topic_notes
      set document = p_document, version = version + 1
      where topic_id = p_topic_id and owner_id = actor and version = p_expected_version
      returning version into saved_version;
  end if;

  if saved_version is null then
    raise exception 'note_conflict';
  end if;
  return saved_version;
end;
$$;
revoke all on function public.save_topic_note(uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.save_topic_note(uuid, jsonb, integer) to authenticated;
