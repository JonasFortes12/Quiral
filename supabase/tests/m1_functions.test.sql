-- Checks for 20261122195550_m1_functions.sql. Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Fixtures (as postgres) -----------------------------------------------------------------
-- s1, s2: students · p1, p2: preceptors · x: admin
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 's1@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000a2', 's2@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000c1', 'p1@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000c2', 'p2@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000d1', 'x@alu.ufc.br');
update public.profiles set role = 'preceptor'
  where user_id in ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2');
update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000d1';

insert into public.practices (title, instructions, author_id, status)
values ('Sutura: nó instrumental', 'x', '00000000-0000-0000-0000-0000000000c1', 'published');

create temp table ids as
select (select id from public.practices) as practice;
grant select on ids to authenticated;

-- Version v1: dominant orientation 100, 110 (p1) and 120 (p2) ⇒ n 3, mean 110, sd 10,
-- P10 102, P90 118 (linear interpolation). Non-dominant orientation: one value (90).
-- Dominant thumb–index: one value. Non-dominant thumb–index: none.
-- Version v0: must never be mixed into v1.
-- Inserted as postgres (bypasses the author-only RLS) so n_experts can still be checked.
-- The insert trigger recomputes the reference automatically.
insert into public.expert_recordings (id, expert_id, practice_id, pipeline_version, metrics, quality, note)
select v.id::uuid, v.expert::uuid, ids.practice, v.version, v.metrics::jsonb, '{"evaluable": true}', 'fixture'
from ids, (values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000c1', 'v1',
   '{"hand_orientation:dominant": 100, "thumb_index_dist:dominant": 0.5}'),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000c1', 'v1',
   '{"hand_orientation:dominant": 110, "thumb_index_dist:non_dominant": null}'),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-0000000000c2', 'v1',
   '{"hand_orientation:dominant": 120, "hand_orientation:non_dominant": 90}'),
  ('00000000-0000-0000-0000-00000000e004', '00000000-0000-0000-0000-0000000000c1', 'v0',
   '{"hand_orientation:dominant": 500}')
) as v(id, expert, version, metrics);

-- Reads one reference_values column for a criterion, as text rounded to 6 decimals.
create function pg_temp.ref(p_metric text, p_hand text, p_version text, p_col text)
returns text language plpgsql as $$
declare result text;
begin
  execute format(
    'select round(r.%I::numeric, 6)::text from public.reference_values r
       join public.criteria c on c.id = r.criterion_id
      where c.metric::text = $1 and c.hand::text = $2 and r.pipeline_version = $3', p_col)
    into result using p_metric, p_hand, p_version;
  return result;
end $$;

-- recompute_reference: access ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1"}';
select throws_ok($$select public.recompute_reference((select practice from ids), 'v1')$$,
  '42501', null, 'a student cannot recompute the reference');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d1"}';
select throws_ok($$select public.recompute_reference((select practice from ids), 'v1')$$,
  '42501', null, 'not even an admin calls recompute_reference (trigger only)');
reset role;
set local role anon;
select throws_ok($$select public.recompute_reference((select practice from ids), 'v1')$$,
  '42501', null, 'anon cannot call recompute_reference');
reset role;

-- recompute_reference: values ------------------------------------------------------------
select is((select count(*)::int from public.reference_values where pipeline_version = 'v1'), 3,
  'insert trigger wrote one row per criterion that has values (3 of 4)');

select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'n'), '3.000000', 'n counts repetitions');
select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'n_experts'), '2.000000',
  'n_experts counts distinct preceptors');
select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'mean'), '110.000000',
  'mean uses only the same pipeline_version (v0 value 500 excluded)');
select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'sd'), '10.000000', 'sample standard deviation');
select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'p10'), '102.000000', 'P10 by linear interpolation');
select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'p90'), '118.000000', 'P90 by linear interpolation');
select is(pg_temp.ref('hand_orientation', 'non_dominant', 'v1', 'sd'), null, 'sd is null when n = 1');
select is(pg_temp.ref('thumb_index_dist', 'non_dominant', 'v1', 'n'), null,
  'no row for a criterion without values (null values ignored)');

-- submit_analysis ------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1"}';

create temp table r1 as
select * from public.submit_analysis(jsonb_build_object(
  'practiceId', (select practice from ids),
  'pipelineVersion', 'v1',
  'quality', '{"evaluable": true, "detectedRatio": 0.95}'::jsonb,
  'series', '{}'::jsonb,
  'summaries', '{"hand_orientation:dominant": 101, "hand_orientation:non_dominant": 90,
                 "thumb_index_dist:dominant": 0.5, "thumb_index_dist:non_dominant": 0.3}'::jsonb));

create temp view r1_by_key as
select c.metric::text || ':' || c.hand::text as key, r.value, r.status::text as status, r.z
from r1 r join public.criteria c on c.id = r.criterion_id;

select is((select count(*)::int from r1), 4, 'submit returns one result per criterion');
select is((select status from r1_by_key where key = 'hand_orientation:dominant'), 'low',
  'value below P10 is low');
select is((select round(z::numeric, 6) from r1_by_key where key = 'hand_orientation:dominant'), -0.9,
  'z = (value - mean) / sd');
select is((select status from r1_by_key where key = 'hand_orientation:non_dominant'), 'within',
  'value equal to P10 = P90 is within (bounds are inclusive)');
select is((select z from r1_by_key where key = 'hand_orientation:non_dominant'), null,
  'z is null when sd is null (n = 1)');
select is((select status from r1_by_key where key = 'thumb_index_dist:non_dominant'), null,
  'no reference for a criterion: status null');
select is((select value from r1_by_key where key = 'thumb_index_dist:non_dominant'), 0.3::float8,
  '... but the value is stored');

select is((select status::text from public.submit_analysis(jsonb_build_object(
  'practiceId', (select practice from ids), 'pipelineVersion', 'v1',
  'quality', '{"evaluable": true}'::jsonb, 'series', '{}'::jsonb,
  'summaries', '{"hand_orientation:dominant": 119}'::jsonb)) r
  join public.criteria c on c.id = r.criterion_id
  where c.metric = 'hand_orientation' and c.hand = 'dominant'), 'high', 'value above P90 is high');

select is((select count(*)::int from public.submit_analysis(jsonb_build_object(
  'practiceId', (select practice from ids), 'pipelineVersion', 'v9',
  'quality', '{"evaluable": true}'::jsonb, 'series', '{}'::jsonb,
  'summaries', '{"hand_orientation:dominant": 101}'::jsonb)) where status is not null), 0,
  'no reference for the pipeline_version: nothing classified (FR-42)');

select throws_ok($$select public.submit_analysis(jsonb_build_object(
  'practiceId', (select practice from ids), 'pipelineVersion', 'v1',
  'quality', '{"evaluable": false}'::jsonb, 'series', '{}'::jsonb, 'summaries', '{}'::jsonb))$$,
  '22023', null, 'an analysis that failed the quality gate is rejected (FR-36)');
select throws_ok($$select public.submit_analysis(jsonb_build_object(
  'practiceId', gen_random_uuid(), 'pipelineVersion', 'v1',
  'quality', '{"evaluable": true}'::jsonb, 'series', '{}'::jsonb, 'summaries', '{}'::jsonb))$$,
  '22023', null, 'unknown practice is rejected');
select throws_ok($$select public.submit_analysis(jsonb_build_object(
  'practiceId', (select practice from ids),
  'quality', '{"evaluable": true}'::jsonb, 'series', '{}'::jsonb, 'summaries', '{}'::jsonb))$$,
  '22023', null, 'missing pipelineVersion is rejected');

select is((select count(*)::int from public.analyses), 3, 'the student sees their 3 analyses');
select is((select count(distinct student_id)::int from public.analyses), 1,
  'analyses belong to the caller (student_id from the session, not the payload)');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a2"}';
select is((select count(*)::int from public.analyses), 0, 'another student sees none of them');
reset role;

set local role anon;
select throws_ok($$select public.submit_analysis('{}')$$, '42501', null, 'anon cannot submit');
reset role;

-- delete trigger replaces, never duplicates -----------------------------------------------------
delete from public.expert_recordings where id = '00000000-0000-0000-0000-00000000e003';
select is(pg_temp.ref('hand_orientation', 'dominant', 'v1', 'n'), '2.000000',
  'deleting a recording recomputes the reference (n 3 → 2, no duplicates)');
select is((select count(*)::int from public.reference_values r join public.criteria c on c.id = r.criterion_id
           where c.metric = 'hand_orientation' and c.hand = 'dominant'), 2,
  'one row per version (v0 and v1), never duplicated');

select * from finish();
rollback;
