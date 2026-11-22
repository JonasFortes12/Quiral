-- M1 task 6: profiles (FR-02/03) and sign-up restricted to institutional domains (FR-01).

create type public.user_role as enum ('student', 'preceptor', 'admin');
create type public.body_side as enum ('left', 'right');

-- Profiles -------------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'student',
  dominant_hand public.body_side, -- null until onboarding (FR-03)
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Column privileges: a user may change only their dominant hand, never their role.
-- Rows are created by the trigger below, never by users; roles are set by an admin via SQL.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (dominant_hand) on public.profiles to authenticated;

-- Every new auth user gets a profile with the default role.
-- security definer: runs inside Auth's insert, whose role cannot write public.profiles.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- True when the current user is an admin. security invoker: users can read their own
-- profile row through RLS, which is all this needs.
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Allowed email domains (FR-01: configurable list) ---------------------------------------

create table public.allowed_email_domains (
  domain text primary key
    check (domain <> '' and domain = lower(domain) and domain !~ '[@[:space:]]'),
  created_at timestamptz not null default now()
);

alter table public.allowed_email_domains enable row level security;

revoke all on public.allowed_email_domains from anon, authenticated;
-- Readable before sign-in: the login screen lists the accepted domains (US-A1).
grant select on public.allowed_email_domains to anon, authenticated;
grant insert, delete on public.allowed_email_domains to authenticated;

create policy "domains: anyone reads" on public.allowed_email_domains
  for select to anon, authenticated
  using (true);

create policy "domains: admins insert" on public.allowed_email_domains
  for insert to authenticated
  with check ((select public.is_admin()));

create policy "domains: admins delete" on public.allowed_email_domains
  for delete to authenticated
  using ((select public.is_admin()));

insert into public.allowed_email_domains (domain) values ('alu.ufc.br');

-- Before User Created auth hook ----------------------------------------------------------
-- Runs inside Supabase Auth before any user row is created, so the domain rule is enforced
-- server-side whatever the client does. Enabled in supabase/config.toml (local) and in
-- Dashboard > Authentication > Hooks (cloud). The error message is a code the UI maps to a
-- pt-BR string.

create function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  email text := lower(event -> 'user' ->> 'email');
begin
  if email is not null and exists (
    select 1 from public.allowed_email_domains
    where domain = split_part(email, '@', 2)
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', 'email_domain_not_allowed')
  );
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;

grant select on public.allowed_email_domains to supabase_auth_admin;
create policy "domains: auth hook reads" on public.allowed_email_domains
  for select to supabase_auth_admin
  using (true);
