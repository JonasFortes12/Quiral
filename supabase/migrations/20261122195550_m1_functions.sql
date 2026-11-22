-- M1 task 8: server-side reference recomputation (FR-72) and analysis classification
-- (FR-40/41/42). Both are security definer: they are the only writers of
-- reference_values / analyses / analysis_results, which users cannot write directly
-- (20261122191952_m1_schema.sql). Each checks its caller first and pins search_path.

-- Distinct preceptors behind a reference: "preliminary" can count preceptors, not only
-- repetitions (CLAUDE.md: ≤ 5 preceptors ⇒ preliminary).
alter table public.reference_values
  add column n_experts integer not null check (n_experts > 0);

-- recompute_reference ----------------------------------------------------------------------
-- Replaces the reference of one practice for one pipeline_version with the distribution of
-- the preceptor recordings of that same version (never mixed across versions).
--
-- Percentile semantics: percentile_cont = linear interpolation between closest ranks
-- (same as NumPy's default "linear" method and Excel PERCENTILE.INC). With few samples
-- P10/P90 sit close to min/max. sd = sample standard deviation (null when n = 1).
-- Criteria without any value in that version get no row (results show "reference
-- unavailable" for them).

create function public.recompute_reference(p_practice_id uuid, p_pipeline_version text)
returns setof public.reference_values
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'only admins can recompute the reference' using errcode = '42501';
  end if;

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

revoke execute on function public.recompute_reference(uuid, text) from public, anon;
grant execute on function public.recompute_reference(uuid, text) to authenticated;

-- submit_analysis ----------------------------------------------------------------------------
-- Payload (client side of REQUIREMENTS.md §8, from computeAnalysis):
--   { practiceId: uuid, pipelineVersion: text, quality: {..., evaluable: boolean},
--     summaries: { "metric:hand": number | null }, series: { "metric:hand": [[tMs, v], ...] } }
-- Summaries are keyed "metric:hand" and matched to the practice's criteria here, so the
-- client never needs criterion ids. Missing keys are stored as null values.
--
-- Classification against reference_values of the SAME pipeline_version (FR-41/42):
--   low if value < p10, high if value > p90, otherwise within; z = (value − mean) / sd.
--   No reference (or no value) ⇒ status null. sd null (n = 1) or 0 ⇒ z null.

create function public.submit_analysis(payload jsonb)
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
  if not exists (select 1 from public.practices where id = v_practice) then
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

revoke execute on function public.submit_analysis(jsonb) from public, anon;
grant execute on function public.submit_analysis(jsonb) to authenticated;
