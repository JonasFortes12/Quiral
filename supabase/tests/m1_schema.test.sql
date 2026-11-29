-- RLS checks for 20261122191952_m1_schema.sql. Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- Fixtures (as postgres) -----------------------------------------------------------------
-- a, b: students · p: preceptor · x: admin
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000b1', 'b@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000c1', 'p@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000d1', 'x@alu.ufc.br');
update public.profiles set role = 'preceptor' where user_id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000d1';

insert into public.practices (title, instructions, author_id, status)
values ('Sutura: nó instrumental', 'x', '00000000-0000-0000-0000-0000000000c1', 'published');

create temp table ids as
select
  (select id from public.practices) as practice,
  (select id from public.criteria where metric = 'hand_orientation' and hand = 'dominant') as criterion;
grant select on ids to authenticated;

insert into public.analyses (id, student_id, practice_id, pipeline_version, quality, series)
select v.id::uuid, v.student::uuid, ids.practice, 'poc-0.3.0', '{"evaluable": true}', '{}'
from ids, (values
  ('00000000-0000-0000-0000-00000000aaa1', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000bbb1', '00000000-0000-0000-0000-0000000000b1')
) as v(id, student);
insert into public.analysis_results (analysis_id, criterion_id, value, status, z)
select a.id, c.id, 100, 'within', 0
from public.analyses a cross join public.criteria c
where a.id in ('00000000-0000-0000-0000-00000000aaa1', '00000000-0000-0000-0000-00000000bbb1');

insert into public.expert_recordings (expert_id, practice_id, pipeline_version, metrics, quality, note)
select '00000000-0000-0000-0000-0000000000c1', ids.practice, 'poc-0.3.0',
  '{"hand_orientation:dominant": 110}', '{"evaluable": true}', 'fixture'
from ids;

-- Default criteria -------------------------------------------------------------------------
select is((select count(*)::int from public.practices), 1, 'fixture practice exists (no seed)');
select is((select count(*)::int from public.criteria c join ids on c.practice_id = ids.practice
           where not c.texts_reviewed), 4,
  'new practice gets 4 default criteria (2 metrics x 2 hands), marked as placeholder texts');

-- Anonymous ------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.practices', '42501', null, 'anon cannot read practices');
select throws_ok('select * from public.criteria', '42501', null, 'anon cannot read criteria');
reset role;

-- Student a ------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';

select is((select count(*)::int from public.criteria c join ids on c.practice_id = ids.practice), 4,
  'student reads criteria');
select lives_ok('select * from public.reference_values', 'student reads reference values');
select throws_ok(
  $$insert into public.criteria (practice_id, metric, hand, label, explanation, unit, feedback_low,
      feedback_high, tip_low, tip_high)
    select practice, 'hand_orientation', 'dominant', 'x', 'x', 'x', 'x', 'x', 'x', 'x' from ids$$,
  '42501', null, 'student cannot insert criteria');
update public.criteria set label = 'hacked';
select throws_ok(
  $$insert into public.reference_values (criterion_id, pipeline_version, n, mean, p10, p90)
    select criterion, 'poc-0.3.0', 1, 0, 0, 0 from ids$$,
  '42501', null, 'student cannot write reference values');
select throws_ok(
  $$insert into public.expert_recordings (practice_id, pipeline_version, metrics, quality, note)
    select practice, 'poc-0.3.0', '{}', '{"evaluable": true}', 'x' from ids$$,
  '42501', null, 'student cannot insert preceptor recordings');
select throws_ok(
  $$insert into public.analyses (practice_id, pipeline_version, quality, series)
    select practice, 'poc-0.3.0', '{}', '{}' from ids$$,
  '42501', null, 'student cannot insert analyses directly (only via submit_analysis)');
select throws_ok(
  $$update public.analysis_results set status = 'within'$$,
  '42501', null, 'student cannot change their classification');

select is((select count(*)::int from public.analyses), 1, 'student sees only their own analysis');
select is((select count(*)::int from public.analysis_results), 4,
  'student sees only the results of their own analysis');
select is((select count(*)::int from public.expert_recordings), 0,
  'student sees no preceptor recordings');

delete from public.analyses where id = '00000000-0000-0000-0000-00000000bbb1';
delete from public.analyses where id = '00000000-0000-0000-0000-00000000aaa1';
reset role;

select is((select label from public.criteria where id = (select criterion from ids)),
  'Orientação da mão dominante', 'student update of criteria had no effect');
select is((select count(*)::int from public.analyses where id = '00000000-0000-0000-0000-00000000aaa1'), 0,
  'student can delete their own analysis');
select is((select count(*)::int from public.analysis_results
           where analysis_id = '00000000-0000-0000-0000-00000000aaa1'), 0,
  'deleting an analysis deletes its results');
select is((select count(*)::int from public.analyses where id = '00000000-0000-0000-0000-00000000bbb1'), 1,
  'student cannot delete another student''s analysis');

-- Preceptor p ----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}';

select lives_ok(
  $$insert into public.expert_recordings (practice_id, pipeline_version, metrics, quality, note)
    select practice, 'poc-0.3.0', '{"hand_orientation:dominant": 120}', '{"evaluable": true}', 'x' from ids$$,
  'preceptor inserts their own evaluable recording (expert_id defaults to self)');
select throws_ok(
  $$insert into public.expert_recordings (expert_id, practice_id, pipeline_version, metrics, quality, note)
    select '00000000-0000-0000-0000-0000000000a1', practice, 'poc-0.3.0', '{}', '{"evaluable": true}', 'x' from ids$$,
  '42501', null, 'preceptor cannot insert a recording for someone else');
select throws_ok(
  $$insert into public.expert_recordings (practice_id, pipeline_version, metrics, quality, note)
    select practice, 'poc-0.3.0', '{}', '{"evaluable": false}', 'x' from ids$$,
  '23514', null, 'a recording that failed the quality gate is rejected');
select is((select count(*)::int from public.expert_recordings), 2, 'preceptor sees their own recordings');
select is((select count(*)::int from public.analyses), 0, 'preceptor sees no student analyses');
reset role;

-- Admin x --------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d1", "role": "authenticated"}';

select is((select count(*)::int from public.expert_recordings
           where expert_id = '00000000-0000-0000-0000-0000000000c1'), 2,
  'admin reads all preceptor recordings (incl. another user''s)');
select lives_ok($$update public.criteria set texts_reviewed = true where id = (select criterion from ids)$$,
  'admin can edit criteria');
select lives_ok($$update public.practices set title = 'Sutura' where id = (select practice from ids)$$,
  'admin can edit practices');
select throws_ok(
  $$insert into public.reference_values (criterion_id, pipeline_version, n, mean, p10, p90)
    select criterion, 'poc-0.3.0', 1, 0, 0, 0 from ids$$,
  '42501', null, 'even admins write reference values only through the recompute trigger');
reset role;

select is((select texts_reviewed from public.criteria where id = (select criterion from ids)), true,
  'admin edit of criteria took effect');

select * from finish();
rollback;
