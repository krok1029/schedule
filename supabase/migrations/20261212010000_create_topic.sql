-- Fold width variants only, preserving other compatibility characters.
create function public.topic_name_key(value text) returns text
language sql immutable strict set search_path = '' as $$
  select lower(normalize(string_agg(
    case when ascii(c) between 65281 and 65518 or ascii(c)=12288
      then normalize(c, NFKD) else c end, '' order by pos), NFC) collate "und-x-icu")
  from unnest(string_to_array(btrim(value), null)) with ordinality as chars(c,pos)
$$;
create unique index topics_owner_name_key on public.topics
  (owner_id, public.topic_name_key(name));
