-- Preceptor-owned practices and reference management.
-- A preceptor creates and manages their own practices and is the only one who records the
-- reference of each (one preceptor, many repetitions). Practices start as drafts, are
-- published by their author, and are archived instead of deleted once students used them.
-- Reference recordings carry a note (the video is never stored) and the reference is
-- recomputed automatically whenever a recording is added or removed.

-- All existing data was test data (decided 2026-11-28): start clean, no seed practice.
delete from public.analyses;           -- cascades analysis_results
delete from public.expert_recordings;
delete from public.practices;          -- cascades criteria, reference_values

-- Profiles: display name, shown as the practice author --------------------------------------

alter table public.profiles
  add column display_name text
    check (display_name is null or char_length(btrim(display_name)) between 1 and 80);

grant update (display_name) on public.profiles to authenticated;

-- Practices: author, lifecycle, generated slug --------------------------------------------

create type public.practice_status as enum ('draft', 'published', 'archived');

alter table public.practices
  add column author_id uuid not null default auth.uid()
    references public.profiles (user_id) on delete restrict,
  add column status public.practice_status not null default 'draft';

create index practices_author_idx on public.practices (author_id);

create extension if not exists unaccent with schema extensions;

-- Slug from the title on insert, never changed afterwards (links stay valid). The random
-- suffix keeps two practices with the same title apart.
create function public.practices_set_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := trim(both '-' from left(
      regexp_replace(lower(extensions.unaccent(new.title)), '[^a-z0-9]+', '-', 'g'), 60))
    || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  return new;
end;
$$;

create trigger practices_set_slug
  before insert on public.practices
  for each row execute function public.practices_set_slug();

-- Always overwritten by the trigger; the default only makes slug optional for clients.
alter table public.practices alter column slug set default '';

-- Publishing needs at least one reference recording, otherwise students get no comparison.
create function public.practices_check_publish()
returns trigger
language plpgsql
security definer -- reads expert_recordings, which RLS hides from non-owners
set search_path = ''
as $$
begin
  if new.status = 'published' and old.status is distinct from 'published'
     and not exists (select 1 from public.expert_recordings where practice_id = new.id) then
    raise exception 'a practice needs a reference recording before it is published'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger practices_check_publish
  before update of status on public.practices
  for each row execute function public.practices_check_publish();

-- Every new practice gets the 4 default criteria (2 metrics x 2 hands). PLACEHOLDER TEXTS
-- (texts_reviewed = false) until preceptors can edit them. security definer: criteria stay
-- admin-only for direct writes.
create function public.practices_add_default_criteria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.criteria (
    practice_id, metric, hand, position, label, explanation, unit,
    feedback_low, feedback_high, tip_low, tip_high
  )
  select new.id, c.metric::public.metric_key, c.hand::public.hand, c.position,
    c.label, c.explanation, c.unit, c.feedback_low, c.feedback_high, c.tip_low, c.tip_high
  from (values
    (1, 'hand_orientation', 'dominant',
     'Orientação da mão dominante',
     'Quanto a palma da mão dominante está virada para baixo (0°) ou para cima (180°). A rotação do punho controla a direção da agulha.',
     '°',
     'Sua mão dominante ficou mais virada para baixo do que a referência do preceptor.',
     'Sua mão dominante ficou mais virada para cima do que a referência do preceptor.',
     'Experimente girar um pouco o punho, deixando a palma menos voltada para baixo.',
     'Experimente girar um pouco o punho, deixando a palma menos voltada para cima.'),
    (2, 'hand_orientation', 'non_dominant',
     'Orientação da mão não dominante',
     'Quanto a palma da mão não dominante está virada para baixo (0°) ou para cima (180°). A posição dessa mão sustenta e apresenta o fio.',
     '°',
     'Sua mão não dominante ficou mais virada para baixo do que a referência do preceptor.',
     'Sua mão não dominante ficou mais virada para cima do que a referência do preceptor.',
     'Experimente girar um pouco o punho, deixando a palma menos voltada para baixo.',
     'Experimente girar um pouco o punho, deixando a palma menos voltada para cima.'),
    (3, 'thumb_index_dist', 'dominant',
     'Abertura polegar–indicador da mão dominante',
     'Distância entre as pontas do polegar e do indicador, em proporção ao tamanho da palma. Indica como a mão segura o instrumento.',
     '× palma',
     'Polegar e indicador da mão dominante ficaram mais próximos do que na referência.',
     'Polegar e indicador da mão dominante ficaram mais afastados do que na referência.',
     'Observe a pegada do instrumento: talvez a mão esteja fechada demais.',
     'Observe a pegada do instrumento: talvez a mão esteja aberta demais.'),
    (4, 'thumb_index_dist', 'non_dominant',
     'Abertura polegar–indicador da mão não dominante',
     'Distância entre as pontas do polegar e do indicador, em proporção ao tamanho da palma. Indica como os dedos manipulam o fio.',
     '× palma',
     'Polegar e indicador da mão não dominante ficaram mais próximos do que na referência.',
     'Polegar e indicador da mão não dominante ficaram mais afastados do que na referência.',
     'Observe como os dedos seguram o fio: talvez a pinça esteja fechada demais.',
     'Observe como os dedos seguram o fio: talvez a pinça esteja aberta demais.')
  ) as c(position, metric, hand, label, explanation, unit, feedback_low, feedback_high, tip_low, tip_high);
  return null;
end;
$$;

create trigger practices_add_default_criteria
  after insert on public.practices
  for each row execute function public.practices_add_default_criteria();

revoke execute on function public.practices_set_slug(), public.practices_check_publish(),
  public.practices_add_default_criteria() from public, anon, authenticated;

-- Author's display name as a PostgREST computed field: select("title, author_name").
-- security definer reads only that one column of the profile, and takes author_id from the
-- stored practice (not from the argument), so it never reveals anyone but a practice author.
create function public.author_name(p public.practices)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pr.display_name
  from public.practices x
  join public.profiles pr on pr.user_id = x.author_id
  where x.id = p.id;
$$;

revoke execute on function public.author_name(public.practices) from public, anon;
grant execute on function public.author_name(public.practices) to authenticated;

-- Practices RLS: replaces "admins write" ---------------------------------------------------

drop policy "practices: signed-in read" on public.practices;
drop policy "practices: admins write" on public.practices;

-- Column privileges: slug, author and status come from defaults/triggers on insert; slug
-- and author never change.
revoke insert, update on public.practices from authenticated;
grant insert (title, instructions) on public.practices to authenticated;
grant update (title, instructions, status) on public.practices to authenticated;

-- Students: published practices, plus archived ones they have an analysis in (old results
-- keep opening). Drafts: author and admins only.
create policy "practices: read" on public.practices
  for select to authenticated
  using (
    status = 'published'
    or author_id = (select auth.uid())
    or (select public.is_admin())
    or (status = 'archived' and exists (
      select 1 from public.analyses a
      where a.practice_id = practices.id and a.student_id = (select auth.uid())
    ))
  );

create policy "practices: preceptors create own" on public.practices
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select public.my_role()) in ('preceptor', 'admin')
    and exists (
      select 1 from public.profiles
      where user_id = (select auth.uid()) and display_name is not null
    )
  );

create policy "practices: author or admin updates" on public.practices
  for update to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()))
  with check (author_id = (select auth.uid()) or (select public.is_admin()));

-- analyses.practice_id is "on delete restrict": a practice with student analyses cannot be
-- deleted, only archived.
create policy "practices: author or admin deletes" on public.practices
  for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

-- Reference recordings: note, author-only inserts, note edits, admin deletes ---------------

alter table public.expert_recordings
  add column note text not null check (char_length(btrim(note)) between 1 and 200);

create index expert_recordings_expert_idx on public.expert_recordings (expert_id, created_at desc);

-- Only the practice author records its reference (a single preceptor's reference).
drop policy "expert_recordings: preceptors insert own" on public.expert_recordings;
create policy "expert_recordings: practice author inserts" on public.expert_recordings
  for insert to authenticated
  with check (
    expert_id = (select auth.uid())
    and (select public.my_role()) in ('preceptor', 'admin')
    and exists (
      select 1 from public.practices p
      where p.id = practice_id and p.author_id = (select auth.uid())
    )
  );

grant update (note) on public.expert_recordings to authenticated;
create policy "expert_recordings: own or admin edits note" on public.expert_recordings
  for update to authenticated
  using (expert_id = (select auth.uid()) or (select public.is_admin()))
  with check (expert_id = (select auth.uid()) or (select public.is_admin()));

drop policy "expert_recordings: delete own" on public.expert_recordings;
create policy "expert_recordings: own or admin deletes" on public.expert_recordings
  for delete to authenticated
  using (expert_id = (select auth.uid()) or (select public.is_admin()));

-- Automatic reference recomputation ---------------------------------------------------------
-- recompute_reference becomes internal: called by the trigger below, never by users.

create or replace function public.recompute_reference(p_practice_id uuid, p_pipeline_version text)
returns setof public.reference_values
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reference_values r
  using public.criteria c
  where r.criterion_id = c.id
    and c.practice_id = p_practice_id
    and r.pipeline_version = p_pipeline_version;

  return query
  with inserted as (
    insert into public.reference_values
      (criterion_id, pipeline_version, n, n_experts, mean, sd, p10, p90)
    select
      c.id,
      p_pipeline_version,
      count(*),
      count(distinct e.expert_id),
      avg(v.value),
      stddev_samp(v.value),
      percentile_cont(0.1) within group (order by v.value),
      percentile_cont(0.9) within group (order by v.value)
    from public.criteria c
    join public.expert_recordings e
      on e.practice_id = c.practice_id and e.pipeline_version = p_pipeline_version
    cross join lateral (
      select (e.metrics ->> (c.metric::text || ':' || c.hand::text))::double precision as value
    ) v
    where c.practice_id = p_practice_id and v.value is not null
    group by c.id
    returning *
  )
  select * from inserted;
end;
$$;

revoke execute on function public.recompute_reference(uuid, text) from public, anon, authenticated;

create function public.expert_recordings_refresh_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.expert_recordings := coalesce(new, old);
begin
  -- Deleting a practice cascades here: nothing to recompute for a practice that is gone.
  if exists (select 1 from public.practices where id = r.practice_id) then
    perform public.recompute_reference(r.practice_id, r.pipeline_version);
  end if;
  return null;
end;
$$;

revoke execute on function public.expert_recordings_refresh_reference() from public, anon, authenticated;

create trigger expert_recordings_refresh_reference
  after insert or delete on public.expert_recordings
  for each row execute function public.expert_recordings_refresh_reference();

-- submit_analysis: students analyze published practices only ---------------------------------

create or replace function public.submit_analysis(payload jsonb)
returns setof public.analysis_results
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_practice uuid := (payload ->> 'practiceId')::uuid;
  v_version text := payload ->> 'pipelineVersion';
  v_analysis uuid;
begin
  if v_student is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if coalesce(v_version, '') = '' then
    raise exception 'pipelineVersion is required' using errcode = '22023';
  end if;
  if jsonb_typeof(payload -> 'quality') is distinct from 'object'
     or jsonb_typeof(payload -> 'summaries') is distinct from 'object'
     or jsonb_typeof(payload -> 'series') is distinct from 'object' then
    raise exception 'quality, summaries and series must be objects' using errcode = '22023';
  end if;
  if not exists (select 1 from public.practices where id = v_practice and status = 'published') then
    raise exception 'unknown practice' using errcode = '22023';
  end if;
  -- FR-36: an analysis that failed the quality gate is never evaluated.
  if (payload #>> '{quality,evaluable}')::boolean is not true then
    raise exception 'analysis did not pass the quality gate' using errcode = '22023';
  end if;

  insert into public.analyses (student_id, practice_id, pipeline_version, quality, series)
  values (v_student, v_practice, v_version, payload -> 'quality', payload -> 'series')
  returning id into v_analysis;

  return query
  with inserted as (
    insert into public.analysis_results (analysis_id, criterion_id, value, status, z)
    select
      v_analysis,
      c.id,
      s.value,
      case
        when s.value is null or r.criterion_id is null then null
        when s.value < r.p10 then 'low'
        when s.value > r.p90 then 'high'
        else 'within'
      end::public.result_status,
      case when s.value is not null and r.sd > 0 then (s.value - r.mean) / r.sd end
    from public.criteria c
    cross join lateral (
      select (payload -> 'summaries' ->> (c.metric::text || ':' || c.hand::text))::double precision as value
    ) s
    left join public.reference_values r
      on r.criterion_id = c.id and r.pipeline_version = v_version
    where c.practice_id = v_practice
    returning *
  )
  select * from inserted;
end;
$$;
