-- Run using the Supabase SQL editor or `supabase db push`.
begin;
create extension if not exists vector with schema extensions;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'ผู้ใฝ่รู้',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
-- Phase 1 aggregate: sessions, attempts, messages, assessments and journals are
-- versioned atomically. Normalization can be added when reporting requires it.
create table public.learner_data (
 id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null default '{"sessions":[],"journals":[]}'::jsonb,
 version integer not null default 0 check(version>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint valid_data check (jsonb_typeof(data->'sessions')='array' and jsonb_typeof(data->'journals')='array')
);
create table public.training_modules (
 id text primary key,
 thai_name text not null,
 english_name text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.wisdom_principles (
 id text primary key references public.training_modules(id),
 title text not null,
 pali_name text,
 thai_name text not null,
 original_meaning text not null,
 worldly_application text not null,
 source text,
 source_reference text,
 related_principles text[] not null default '{}',
 verification_status text not null default 'unverified' check(verification_status in ('unverified','verified')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint verified_source_required check(verification_status='unverified' or (source is not null and source_reference is not null))
);
alter table public.profiles enable row level security;
alter table public.learner_data enable row level security;
alter table public.training_modules enable row level security;
alter table public.wisdom_principles enable row level security;
create policy profiles_owner on public.profiles for all to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy learner_data_owner on public.learner_data for all to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy modules_read on public.training_modules for select to authenticated using(true);
create policy principles_read on public.wisdom_principles for select to authenticated using(true);
revoke all on public.profiles,public.learner_data,public.training_modules,public.wisdom_principles from anon;
grant select,insert,update,delete on public.profiles,public.learner_data to authenticated;
grant select on public.training_modules,public.wisdom_principles to authenticated;
commit;
