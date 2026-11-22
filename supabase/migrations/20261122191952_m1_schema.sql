-- M1 task 7: practices, criteria, preceptor reference and student analyses, with RLS.
-- Writes that classify (analysis_results) or aggregate (reference_values) are done by the
-- server functions of task 8, never directly by users.

create type public.metric_key as enum ('hand_orientation', 'thumb_index_dist');
create type public.hand as enum ('dominant', 'non_dominant');
create type public.result_status as enum ('low', 'within', 'high');

-- Current user's role; null when signed out. security invoker: users read their own
-- profile row through RLS.
create function public.my_role()
returns public.user_role
language sql
stable
set search_path = ''
as $$
  select role from public.profiles where user_id = (select auth.uid());
$$;

revoke execute on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

-- Practices (FR-10) ----------------------------------------------------------------------

create table public.practices (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  instructions text not null, -- practice and capture instructions (FR-12)
  created_at timestamptz not null default now()
);

-- Criteria: single source for the criteria screen and the feedback texts (FR-11, FR-13) --

create table public.criteria (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices (id) on delete cascade,
  metric public.metric_key not null,
  hand public.hand not null,
  gesture text, -- Phase 1: one gesture per recording
  position smallint not null default 0, -- display order
  label text not null,
  explanation text not null,
  unit text not null,
  feedback_low text not null,
  feedback_high text not null,
  tip_low text not null,
  tip_high text not null,
  event_template_low text, -- replay events (FR-50+), later
  event_template_high text,
  expert_clip_path text, -- FR-73, later
  expert_clip_start_ms integer,
  -- false while texts are placeholders awaiting preceptor review
  texts_reviewed boolean not null default false,
  unique nulls not distinct (practice_id, metric, hand, gesture)
);

create index criteria_practice_idx on public.criteria (practice_id, position);

-- Preceptor recordings (FR-70, FR-71) ----------------------------------------------------

create table public.expert_recordings (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices (id) on delete cascade,
  expert_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  pipeline_version text not null,
  -- summaries keyed "metric:hand" (computeAnalysis), e.g. {"hand_orientation:dominant": 112.4}
  metrics jsonb not null check (jsonb_typeof(metrics) = 'object'),
  quality jsonb not null check (jsonb_typeof(quality) = 'object'),
  video_path text, -- Storage, only with consent (FR-71), later
  created_at timestamptz not null default now(),
  -- Only recordings that passed the quality gate may enter the reference (FR-36).
  constraint expert_recordings_evaluable check ((quality ->> 'evaluable')::boolean is true)
);

create index expert_recordings_reference_idx
  on public.expert_recordings (practice_id, pipeline_version);

-- Reference distribution per criterion and pipeline version (FR-42, FR-72) ---------------

create table public.reference_values (
  criterion_id uuid not null references public.criteria (id) on delete cascade,
  pipeline_version text not null,
  n integer not null check (n > 0),
  mean double precision not null,
  sd double precision, -- null when n = 1
  p10 double precision not null,
  p90 double precision not null,
  computed_at timestamptz not null default now(),
  primary key (criterion_id, pipeline_version)
);

-- Student analyses (FR-40) ---------------------------------------------------------------

create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  practice_id uuid not null references public.practices (id) on delete restrict,
  pipeline_version text not null,
  quality jsonb not null check (jsonb_typeof(quality) = 'object'),
  series jsonb not null check (jsonb_typeof(series) = 'object'), -- reduced, keyed "metric:hand"
  frames_path text, -- skeleton replay landmarks, later
  created_at timestamptz not null default now()
);

create index analyses_student_idx on public.analyses (student_id, created_at desc);

create table public.analysis_results (
  analysis_id uuid not null references public.analyses (id) on delete cascade,
  criterion_id uuid not null references public.criteria (id) on delete restrict,
  value double precision, -- null when the hand never yielded a value
  status public.result_status, -- null when no reference for this pipeline_version (FR-42)
  z double precision, -- null when sd is null or 0
  primary key (analysis_id, criterion_id)
);

-- RLS ------------------------------------------------------------------------------------

alter table public.practices enable row level security;
alter table public.criteria enable row level security;
alter table public.expert_recordings enable row level security;
alter table public.reference_values enable row level security;
alter table public.analyses enable row level security;
alter table public.analysis_results enable row level security;

revoke all on public.practices, public.criteria, public.expert_recordings,
  public.reference_values, public.analyses, public.analysis_results
  from anon, authenticated;

-- Catalog: every signed-in user reads; only admins write (NFR-07).
grant select, insert, update, delete on public.practices, public.criteria to authenticated;
grant select on public.reference_values to authenticated;

create policy "practices: signed-in read" on public.practices
  for select to authenticated using (true);
create policy "practices: admins write" on public.practices
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "criteria: signed-in read" on public.criteria
  for select to authenticated using (true);
create policy "criteria: admins write" on public.criteria
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- reference_values: written only by recompute_reference (task 8), never by users.
create policy "reference: signed-in read" on public.reference_values
  for select to authenticated using (true);

-- Preceptor recordings: preceptors insert, read and delete their own; admins read all.
grant select, insert, delete on public.expert_recordings to authenticated;

create policy "expert_recordings: preceptors insert own" on public.expert_recordings
  for insert to authenticated
  with check (
    expert_id = (select auth.uid())
    and (select public.my_role()) in ('preceptor', 'admin')
  );
create policy "expert_recordings: read own or admin" on public.expert_recordings
  for select to authenticated
  using (expert_id = (select auth.uid()) or (select public.is_admin()));
create policy "expert_recordings: delete own" on public.expert_recordings
  for delete to authenticated
  using (expert_id = (select auth.uid()));

-- Analyses: created by submit_analysis (task 8). Students read and delete their own.
grant select, delete on public.analyses to authenticated;
grant select on public.analysis_results to authenticated;

create policy "analyses: read own" on public.analyses
  for select to authenticated using (student_id = (select auth.uid()));
create policy "analyses: delete own" on public.analyses
  for delete to authenticated using (student_id = (select auth.uid()));

create policy "analysis_results: read own" on public.analysis_results
  for select to authenticated
  using (exists (
    select 1 from public.analyses a
    where a.id = analysis_id and a.student_id = (select auth.uid())
  ));

-- Seed: POC practice and criteria ---------------------------------------------------------
-- PLACEHOLDER TEXTS (texts_reviewed = false): drafts to be reviewed by UFC preceptors
-- before any use with students.

insert into public.practices (slug, title, instructions) values (
  'sutura-no-instrumental',
  'Sutura: nó instrumental',
  'Faça somente o nó instrumental, 3 vezes seguidas, no simulador. Apoie o celular com a câmera traseira apontada para baixo, a cerca de 30 cm das mãos. Mantenha as duas mãos inteiras no enquadramento o tempo todo, com boa iluminação.'
);

insert into public.criteria (
  practice_id, metric, hand, gesture, position, label, explanation, unit,
  feedback_low, feedback_high, tip_low, tip_high
)
select p.id, c.metric::public.metric_key, c.hand::public.hand, 'instrument_tie', c.position,
  c.label, c.explanation, c.unit, c.feedback_low, c.feedback_high, c.tip_low, c.tip_high
from public.practices p
cross join (values
  (1, 'hand_orientation', 'dominant',
   'Orientação da mão dominante',
   'Quanto a palma da mão dominante está virada para baixo (0°) ou para cima (180°). A rotação do punho controla a direção da agulha.',
   '°',
   'Sua mão dominante ficou mais virada para baixo do que a referência dos preceptores.',
   'Sua mão dominante ficou mais virada para cima do que a referência dos preceptores.',
   'Experimente girar um pouco o punho, deixando a palma menos voltada para baixo.',
   'Experimente girar um pouco o punho, deixando a palma menos voltada para cima.'),
  (2, 'hand_orientation', 'non_dominant',
   'Orientação da mão não dominante',
   'Quanto a palma da mão não dominante está virada para baixo (0°) ou para cima (180°). A posição dessa mão sustenta e apresenta o fio.',
   '°',
   'Sua mão não dominante ficou mais virada para baixo do que a referência dos preceptores.',
   'Sua mão não dominante ficou mais virada para cima do que a referência dos preceptores.',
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
) as c(position, metric, hand, label, explanation, unit, feedback_low, feedback_high, tip_low, tip_high)
where p.slug = 'sutura-no-instrumental';
