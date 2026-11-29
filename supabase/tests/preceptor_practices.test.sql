-- Checks for 20261128120000_preceptor_practices.sql. Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- Fixtures (as postgres) -----------------------------------------------------------------
-- s: student · p1, p2: preceptors (p2 has no display name) · x: admin
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 's@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000c1', 'p1@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000c2', 'p2@alu.ufc.br'),
  ('00000000-0000-0000-0000-0000000000d1', 'x@alu.ufc.br');
update public.profiles set role = 'preceptor', display_name = 'Dra. Ana'
  where user_id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'preceptor'
  where user_id = '00000000-0000-0000-0000-0000000000c2';
update public.profiles set role = 'admin', display_name = 'Admin'
  where user_id = '00000000-0000-0000-0000-0000000000d1';

-- Archived practice the student has an analysis in, and one they don't.
insert into public.practices (id, title, instructions, author_id, status) values
  ('00000000-0000-0000-0000-0000000000f1', 'Arquivada usada', 'x', '00000000-0000-0000-0000-0000000000c1', 'archived'),
  ('00000000-0000-0000-0000-0000000000f2', 'Arquivada sem uso', 'x', '00000000-0000-0000-0000-0000000000c1', 'archived');
insert into public.analyses (student_id, practice_id, pipeline_version, quality, series)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', 'v1',
  '{"evaluable": true}', '{}');

create temp table made (id uuid);
grant select, insert on made to authenticated;

-- Creating practices -----------------------------------------------------------------------
set local role authenticated;

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1"}';
select throws_ok($$insert into public.practices (title, instructions) values ('x', 'x')$$,
  '42501', null, 'a student cannot create a practice');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c2"}';
select throws_ok($$insert into public.practices (title, instructions) values ('x', 'x')$$,
  '42501', null, 'a preceptor without a display name cannot create a practice');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1"}';
select lives_ok(
  $$with p as (insert into public.practices (title, instructions)
     values ('Sutura: Nó Instrumental!', 'Faça o nó.') returning id)
    insert into made select id from p$$,
  'a preceptor with a display name creates a practice');
select throws_ok(
  $$insert into public.practices (title, instructions, author_id)
    values ('x', 'x', '00000000-0000-0000-0000-0000000000c2')$$,
  '42501', null, 'author_id cannot be chosen (always the caller)');
select throws_ok(
  $$insert into public.practices (title, instructions, status) values ('x', 'x', 'published')$$,
  '42501', null, 'a practice cannot be created already published');
reset role;

create temp table ids as select (select id from made) as practice;
grant select on ids to authenticated;

select is((select author_id from public.practices where id = (select practice from ids)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'author is the caller');
select is((select status::text from public.practices where id = (select practice from ids)), 'draft',
  'a new practice is a draft');
select matches((select slug from public.practices where id = (select practice from ids)),
  '^sutura-no-instrumental-[0-9a-f]{6}$', 'slug is generated from the title (no accents, random suffix)');
select is((select count(*)::int from public.criteria where practice_id = (select practice from ids)), 4,
  'a new practice gets the 4 default criteria');

-- Visibility -------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1"}';
select is((select count(*)::int from public.practices where id = (select practice from ids)), 0,
  'a student cannot read a draft');
select is((select count(*)::int from public.practices where id = '00000000-0000-0000-0000-0000000000f1'), 1,
  'a student reads an archived practice they have an analysis in');
select is((select count(*)::int from public.practices where id = '00000000-0000-0000-0000-0000000000f2'), 0,
  'a student cannot read an archived practice they never used');
select throws_ok($$select public.submit_analysis(jsonb_build_object(
  'practiceId', (select practice from ids), 'pipelineVersion', 'v1',
  'quality', '{"evaluable": true}'::jsonb, 'series', '{}'::jsonb, 'summaries', '{}'::jsonb))$$,
  '22023', null, 'a student cannot submit an analysis to a draft');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c2"}';
select is((select count(*)::int from public.practices where id = (select practice from ids)), 0,
  'another preceptor cannot read the draft');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d1"}';
select is((select count(*)::int from public.practices where id = (select practice from ids)), 1,
  'an admin reads every draft');

-- Editing ----------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c2"}';
update public.practices set title = 'hacked' where id = (select practice from ids);
select throws_ok(
  $$insert into public.expert_recordings (practice_id, pipeline_version, metrics, quality, note)
    select practice, 'v1', '{}', '{"evaluable": true}', 'x' from ids$$,
  '42501', null, 'another preceptor cannot record a reference for this practice');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1"}';
select throws_ok($$update public.practices set slug = 'outro' where id = (select practice from ids)$$,
  '42501', null, 'the slug never changes');
select throws_ok($$update public.practices set status = 'published' where id = (select practice from ids)$$,
  '23514', null, 'a practice without a reference recording cannot be published');
select throws_ok(
  $$insert into public.expert_recordings (practice_id, pipeline_version, metrics, quality)
    select practice, 'v1', '{}', '{"evaluable": true}' from ids$$,
  '23502', null, 'a recording needs a note');
select throws_ok(
  $$insert into public.expert_recordings (practice_id, pipeline_version, metrics, quality, note)
    select practice, 'v1', '{}', '{"evaluable": true}', '   ' from ids$$,
  '23514', null, 'a blank note is rejected');
select lives_ok(
  $$insert into public.expert_recordings (id, practice_id, pipeline_version, metrics, quality, note)
    select '00000000-0000-0000-0000-00000000e001', practice, 'v1',
      '{"hand_orientation:dominant": 100}', '{"evaluable": true}', 'luva, luz da janela' from ids$$,
  'the author records a reference with a note');
select lives_ok(
  $$insert into public.expert_recordings (id, practice_id, pipeline_version, metrics, quality, note)
    select '00000000-0000-0000-0000-00000000e002', practice, 'v1',
      '{"hand_orientation:dominant": 120}', '{"evaluable": true}', 'sem luva' from ids$$,
  'the author records a second repetition');
select lives_ok($$update public.practices set status = 'published' where id = (select practice from ids)$$,
  'with a recording the author publishes the practice');
update public.expert_recordings set note = 'sem luva, luz do teto'
  where id = '00000000-0000-0000-0000-00000000e002';
select throws_ok(
  $$update public.expert_recordings set metrics = '{}' where id = '00000000-0000-0000-0000-00000000e002'$$,
  '42501', null, 'only the note of a recording can be edited');
reset role;

select is((select title from public.practices where id = (select practice from ids)), 'Sutura: Nó Instrumental!',
  'another preceptor''s update had no effect');
select is((select note from public.expert_recordings where id = '00000000-0000-0000-0000-00000000e002'),
  'sem luva, luz do teto', 'the author edits the note');
select is((select r.n from public.reference_values r join public.criteria c on c.id = r.criterion_id
           where c.practice_id = (select practice from ids) and c.metric = 'hand_orientation'
             and c.hand = 'dominant' and r.pipeline_version = 'v1'), 2,
  'the reference is recomputed on insert');

-- Author name ------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1"}';
select is((select public.author_name(p) from public.practices p where id = (select practice from ids)),
  'Dra. Ana', 'a student reads the author name of a published practice');
select is((select count(*)::int from public.profiles), 1,
  'a student still reads only their own profile row');

-- Admin removes a recording; author deletes / archives -------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d1"}';
delete from public.expert_recordings where id = '00000000-0000-0000-0000-00000000e002';
reset role;
select is((select r.n from public.reference_values r join public.criteria c on c.id = r.criterion_id
           where c.practice_id = (select practice from ids) and c.metric = 'hand_orientation'
             and c.hand = 'dominant' and r.pipeline_version = 'v1'), 1,
  'an admin removes a recording and the reference is recomputed');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1"}';
select throws_ok($$delete from public.practices where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23503', null, 'a practice with student analyses cannot be deleted (archive it instead)');
select lives_ok($$delete from public.practices where id = (select practice from ids)$$,
  'the author deletes an unused practice (recordings cascade without recompute errors)');
reset role;

select is((select count(*)::int from public.expert_recordings where practice_id = (select practice from ids)), 0,
  'deleting a practice deletes its recordings');
select is((select count(*)::int from public.criteria where practice_id = (select practice from ids)), 0,
  'deleting a practice deletes its criteria');

select * from finish();
rollback;
