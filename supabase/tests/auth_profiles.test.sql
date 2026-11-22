-- RLS and hook checks for 20261122142052_auth_profiles.sql. Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Sign-up hook ---------------------------------------------------------------------------
select is(public.hook_before_user_created('{"user": {"email": "Aluno@ALU.ufc.br"}}'), '{}'::jsonb,
  'hook accepts an allowed domain, case-insensitive');
select is(public.hook_before_user_created('{"user": {"email": "x@gmail.com"}}') #>> '{error,http_code}',
  '403', 'hook rejects other domains with 403');
select is(public.hook_before_user_created('{"user": {"email": "x@gmail.com"}}') #>> '{error,message}',
  'email_domain_not_allowed', 'hook returns the error code the UI maps');
select ok(public.hook_before_user_created('{"user": {"email": "x@sub.alu.ufc.br"}}') ? 'error',
  'hook rejects subdomains (exact match only)');
select ok(public.hook_before_user_created('{"user": {"phone": "5585999999999"}}') ? 'error',
  'hook rejects users without email');

-- Profiles -------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@alu.ufc.br'),
  ('00000000-0000-0000-0000-00000000000b', 'b@alu.ufc.br');

select is((select count(*)::int from public.profiles where user_id in (
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')),
  2, 'trigger creates one profile per user');
select is((select role::text from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a'),
  'student', 'default role is student');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select is((select count(*)::int from public.profiles), 1, 'a user sees only their own profile');
select throws_ok(
  $$update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a user cannot change their own role');
update public.profiles set dominant_hand = 'left' where user_id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set dominant_hand = 'left' where user_id = '00000000-0000-0000-0000-00000000000b';
select throws_ok(
  $$insert into public.allowed_email_domains (domain) values ('evil.com')$$,
  '42501', null, 'a non-admin cannot add domains');

reset role;
select is((select dominant_hand::text from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a'),
  'left', 'a user can set their own dominant hand');
select is((select dominant_hand from public.profiles where user_id = '00000000-0000-0000-0000-00000000000b'),
  null, 'a user cannot change another user''s profile');

-- Admin ----------------------------------------------------------------------------------
update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
select lives_ok($$insert into public.allowed_email_domains (domain) values ('ufc.br')$$,
  'an admin can add domains');
select lives_ok($$delete from public.allowed_email_domains where domain = 'ufc.br'$$,
  'an admin can delete domains');

-- Anonymous ------------------------------------------------------------------------------
reset role;
set local role anon;
select is((select count(*)::int from public.allowed_email_domains), 1,
  'anon can read the domain list (login screen)');
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select public.hook_before_user_created('{}')$$, '42501', null,
  'anon cannot call the hook function');

select * from finish();
rollback;
