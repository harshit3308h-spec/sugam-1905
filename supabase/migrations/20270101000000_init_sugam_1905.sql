-- SUGAM 1905 — Initial Supabase PostgreSQL schema, RLS policies, grants, and private media bucket.
-- Region: ap-south-1 (Mumbai, India)

-- Default-deny rate-limiting table accessed ONLY by track-complaint Edge Function (service_role).
create table if not exists public.track_attempts (
  ticket_id text primary key,
  failed_count integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.track_attempts enable row level security;
revoke all on public.track_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.track_attempts to service_role;

create table if not exists public.officer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  officer_code text not null,
  department_scope text not null default 'all',
  district_scope text not null default 'all',
  role text not null default 'officer' check (role in ('officer', 'nodal')),
  created_at timestamptz not null default now()
);
alter table public.officer_profiles enable row level security;

drop policy if exists "officer_profiles_select_own" on public.officer_profiles;
create policy "officer_profiles_select_own"
  on public.officer_profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.complaints (
  id text primary key,
  source text not null check (source in ('web', 'voice')),
  is_demo_sample boolean not null default false,
  district text not null,
  block text not null default '',
  pincode text not null default '',
  category_id text not null,
  category text not null,
  department text not null,
  citizen_name text not null,
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  email text not null default '',
  address text not null,
  subject text not null,
  description text not null,
  voice_lang text check (voice_lang is null or voice_lang in ('en', 'hi', 'gar', 'kum', 'jau')),
  callback_status text check (callback_status is null or callback_status in ('pending_morning_call', 'called', 'resolved')),
  urgency text not null default 'one' check (urgency in ('one', 'many', 'urgent')),
  stage integer not null default 1 check (stage between 1 and 4),
  escalation_level text not null default 'L1' check (escalation_level in ('L1', 'L2', 'L3', 'L4')),
  reopened boolean not null default false,
  sla_due_at timestamptz,
  filed_date text not null,
  filed_at timestamptz not null default now(),
  officer_note text not null default '',
  attachment_name text,
  audio_path text,
  audio_duration_sec integer,
  audio_mime_type text,
  photo_path text,
  photo_size_bytes integer,
  pdf_path text,
  pdf_size_bytes integer,
  location_lat double precision,
  location_lng double precision,
  location_accuracy_m integer,
  location_captured_at timestamptz,
  demo_audio_variant text,
  consent_granted_at timestamptz not null default now(),
  consent_version text not null default 'dpdp-v1',
  status_history jsonb not null default '[]'::jsonb,
  hi jsonb,
  updated_at timestamptz not null default now()
);
alter table public.complaints enable row level security;

create index if not exists idx_complaints_source_status on public.complaints (source, callback_status);
create index if not exists idx_complaints_district_cat on public.complaints (district, category_id);
create index if not exists idx_complaints_filed_at on public.complaints (filed_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_complaints_updated_at on public.complaints;
create trigger trg_complaints_updated_at
  before update on public.complaints
  for each row execute function public.set_updated_at();

drop policy if exists "complaints_insert_public_stage1" on public.complaints;
create policy "complaints_insert_public_stage1"
  on public.complaints
  for insert
  to anon, authenticated
  with check (
    is_demo_sample = false
    and stage = 1
    and escalation_level = 'L1'
    and reopened = false
    and (callback_status is null or callback_status = 'pending_morning_call')
    and id ~ '^UK-1905-[0-9]{4}-V?[2-9A-HJ-NP-Z]{6}$'
  );

drop policy if exists "complaints_select_officer_scoped" on public.complaints;
create policy "complaints_select_officer_scoped"
  on public.complaints
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
        and (op.department_scope = 'all' or op.department_scope = complaints.category_id)
        and (op.district_scope = 'all' or op.district_scope = complaints.district)
    )
  );

drop policy if exists "complaints_update_officer_scoped" on public.complaints;
create policy "complaints_update_officer_scoped"
  on public.complaints
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
        and (op.department_scope = 'all' or op.department_scope = complaints.category_id)
        and (op.district_scope = 'all' or op.district_scope = complaints.district)
    )
  )
  with check (
    exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
        and (op.department_scope = 'all' or op.department_scope = complaints.category_id)
        and (op.district_scope = 'all' or op.district_scope = complaints.district)
    )
  );

drop policy if exists "complaints_delete_officer_scoped" on public.complaints;
create policy "complaints_delete_officer_scoped"
  on public.complaints
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
        and (op.department_scope = 'all' or op.department_scope = complaints.category_id)
        and (op.district_scope = 'all' or op.district_scope = complaints.district)
    )
  );

create table if not exists public.surveys (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);
alter table public.surveys enable row level security;

create index if not exists idx_surveys_complaint_id on public.surveys (complaint_id);

drop policy if exists "surveys_insert_public" on public.surveys;
create policy "surveys_insert_public"
  on public.surveys
  for insert
  to anon, authenticated
  with check (rating between 1 and 5 and char_length(comment) <= 2000);

drop policy if exists "surveys_select_officer" on public.surveys;
create policy "surveys_select_officer"
  on public.surveys
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
    )
    and (
      complaint_id = 'PORTAL-GENERAL'
      or exists (
        select 1
        from public.complaints c
        join public.officer_profiles op on op.user_id = (select auth.uid())
        where c.id = surveys.complaint_id
          and (op.department_scope = 'all' or op.department_scope = c.category_id)
          and (op.district_scope = 'all' or op.district_scope = c.district)
      )
    )
  );

revoke all on public.officer_profiles from public, anon, authenticated;
grant select on public.officer_profiles to authenticated;

revoke all on public.complaints from public, anon, authenticated;
grant insert on public.complaints to anon, authenticated;
grant select, update, delete on public.complaints to authenticated;

revoke all on public.surveys from public, anon, authenticated;
grant insert on public.surveys to anon, authenticated;
grant select on public.surveys to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'complaint-media',
  'complaint-media',
  false,
  5242880,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'audio/webm',
    'audio/webm;codecs=opus',
    'audio/mp4',
    'audio/ogg',
    'audio/ogg;codecs=opus',
    'audio/wav'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "complaint_media_insert_public" on storage.objects;
create policy "complaint_media_insert_public"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'complaint-media'
    and name ~ '^UK-1905-[0-9]{4}-V?[2-9A-HJ-NP-Z]{6}/(audio|photo|doc)-[a-zA-Z0-9_-]+\.(webm|mp4|ogg|wav|jpg|jpeg|png|webp|pdf)$'
  );

drop policy if exists "complaint_media_select_officer" on storage.objects;
create policy "complaint_media_select_officer"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'complaint-media'
    and exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
    )
  );

drop policy if exists "complaint_media_delete_officer" on storage.objects;
create policy "complaint_media_delete_officer"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'complaint-media'
    and exists (
      select 1
      from public.officer_profiles op
      where op.user_id = (select auth.uid())
    )
  );
