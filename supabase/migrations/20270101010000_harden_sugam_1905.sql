-- SUGAM 1905 — Hardening migration:
-- 1. Atomic IP-hashed rate limiting & per-(ticket, IP) lockout table (zero race conditions, no citizen lockout DoS).
-- 2. Strict DB constraints & revocation of direct anon INSERT on complaints, surveys, and storage.objects
--    (all anonymous writes flow through rate-limited, magic-byte-validated Edge Functions).
-- 3. Officer column-level immutability trigger on complaints (prevents tampering with citizen PII/consent/evidence).
-- 4. Scoped Storage RLS policies (officers can only read/delete media for tickets inside their dept/district scope).
-- 5. Public certificates table for real database-backed e-Certificate verification (sample prototype records).

-- ---------------------------------------------------------------------------
-- 1. Rate limiting table & atomic per-(ticket, ip_hash) track_attempts table
-- ---------------------------------------------------------------------------
create table if not exists public.rate_limits (
  limit_key text primary key,
  request_count integer not null default 1,
  window_started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;

create index if not exists idx_rate_limits_updated_at on public.rate_limits (updated_at);

-- Create composite-key track_attempts_v2 (ticket_id + ip_hash) so an attacker
-- cannot lock out a real citizen by exhausting attempts from another IP.
-- Non-destructive (leaves legacy track_attempts untouched for zero-downtime rollout).
create table if not exists public.track_attempts_v2 (
  attempt_key text primary key,
  ticket_id text not null,
  ip_hash text not null,
  failed_count integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.track_attempts_v2 enable row level security;
revoke all on public.track_attempts_v2 from public, anon, authenticated;
grant select, insert, update, delete on public.track_attempts_v2 to service_role;

create index if not exists idx_track_attempts_v2_ticket_id on public.track_attempts_v2 (ticket_id);
create index if not exists idx_track_attempts_v2_updated_at on public.track_attempts_v2 (updated_at);

create or replace function public.consume_rate_limit(
  p_key text,
  p_max_requests integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_sec integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_count integer;
  v_window_start timestamptz;
  v_elapsed double precision;
begin
  if random() < 0.02 then
    delete from public.rate_limits
    where updated_at < v_now - interval '24 hours';
  end if;

  insert into public.rate_limits as rl (limit_key, request_count, window_started_at, updated_at)
  values (p_key, 1, v_now, v_now)
  on conflict (limit_key) do update set
    request_count = case
      when rl.window_started_at <= v_now - make_interval(secs => greatest(1, p_window_seconds))
        then 1
      else rl.request_count + 1
    end,
    window_started_at = case
      when rl.window_started_at <= v_now - make_interval(secs => greatest(1, p_window_seconds))
        then v_now
      else rl.window_started_at
    end,
    updated_at = v_now
  returning rl.request_count, rl.window_started_at
  into v_count, v_window_start;

  v_elapsed := extract(epoch from (v_now - v_window_start));
  allowed := v_count <= greatest(1, p_max_requests);
  remaining := greatest(0, greatest(1, p_max_requests) - v_count);
  retry_after_sec := case
    when allowed then 0
    else greatest(1, ceil(greatest(1, p_window_seconds) - v_elapsed)::integer)
  end;
  return next;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

create or replace function public.record_track_failure(
  p_attempt_key text,
  p_ticket_id text,
  p_ip_hash text,
  p_max_attempts integer default 5,
  p_lock_minutes integer default 15
)
returns table (
  locked boolean,
  remaining_attempts integer,
  locked_until timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_row public.track_attempts_v2%rowtype;
begin
  if random() < 0.02 then
    delete from public.track_attempts_v2
    where updated_at < v_now - interval '24 hours'
      and (locked_until is null or locked_until < v_now);
  end if;

  insert into public.track_attempts_v2 as ta (
    attempt_key, ticket_id, ip_hash, failed_count, locked_until, updated_at
  )
  values (
    p_attempt_key,
    p_ticket_id,
    p_ip_hash,
    case when p_max_attempts <= 1 then 0 else 1 end,
    case when p_max_attempts <= 1 then v_now + make_interval(mins => greatest(1, p_lock_minutes)) else null end,
    v_now
  )
  on conflict (attempt_key) do update set
    failed_count = case
      when ta.locked_until is not null and ta.locked_until > v_now then ta.failed_count
      when ta.failed_count + 1 >= greatest(1, p_max_attempts) then 0
      else ta.failed_count + 1
    end,
    locked_until = case
      when ta.locked_until is not null and ta.locked_until > v_now then ta.locked_until
      when ta.failed_count + 1 >= greatest(1, p_max_attempts)
        then v_now + make_interval(mins => greatest(1, p_lock_minutes))
      else null
    end,
    updated_at = v_now
  returning * into v_row;

  locked := v_row.locked_until is not null and v_row.locked_until > v_now;
  remaining_attempts := case
    when locked then 0
    else greatest(0, greatest(1, p_max_attempts) - v_row.failed_count)
  end;
  locked_until := v_row.locked_until;
  return next;
end;
$$;

revoke all on function public.record_track_failure(text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.record_track_failure(text, text, text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Strict complaints constraints, no direct anon INSERT, officer immutability
-- ---------------------------------------------------------------------------
alter table public.complaints
  drop constraint if exists chk_complaints_category_id,
  add constraint chk_complaints_category_id check (
    category_id in ('electricity', 'water', 'roads', 'revenue', 'ration', 'pension', 'health', 'police', 'other')
  ),
  drop constraint if exists chk_complaints_pincode,
  add constraint chk_complaints_pincode check (pincode = '' or pincode ~ '^[1-9][0-9]{5}$'),
  drop constraint if exists chk_complaints_lengths,
  add constraint chk_complaints_lengths check (
    char_length(citizen_name) between 1 and 120
    and char_length(subject) between 1 and 200
    and char_length(description) between 1 and 4000
    and char_length(address) between 1 and 400
    and char_length(officer_note) <= 2000
    and char_length(email) <= 254
    and char_length(block) <= 80
  ),
  drop constraint if exists chk_complaints_geo_bounds,
  add constraint chk_complaints_geo_bounds check (
    (location_lat is null or location_lat between -90 and 90)
    and (location_lng is null or location_lng between -180 and 180)
    and (location_accuracy_m is null or location_accuracy_m between 0 and 100000)
  ),
  drop constraint if exists chk_complaints_media_bounds,
  add constraint chk_complaints_media_bounds check (
    (audio_duration_sec is null or audio_duration_sec between 0 and 120)
    and (photo_size_bytes is null or photo_size_bytes between 0 and 5242880)
    and (pdf_size_bytes is null or pdf_size_bytes between 0 and 5242880)
  );

drop policy if exists "complaints_insert_public_stage1" on public.complaints;
revoke insert on public.complaints from anon, authenticated;

create or replace function public.enforce_complaint_update_invariants()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_jwt_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
begin
  if v_jwt_role = 'authenticated' then
    if new.id is distinct from old.id
      or new.source is distinct from old.source
      or new.is_demo_sample is distinct from old.is_demo_sample
      or new.district is distinct from old.district
      or new.block is distinct from old.block
      or new.pincode is distinct from old.pincode
      or new.category_id is distinct from old.category_id
      or new.category is distinct from old.category
      or new.department is distinct from old.department
      or new.citizen_name is distinct from old.citizen_name
      or new.mobile is distinct from old.mobile
      or new.email is distinct from old.email
      or new.address is distinct from old.address
      or new.subject is distinct from old.subject
      or new.description is distinct from old.description
      or new.voice_lang is distinct from old.voice_lang
      or new.filed_date is distinct from old.filed_date
      or new.filed_at is distinct from old.filed_at
      or new.attachment_name is distinct from old.attachment_name
      or new.audio_path is distinct from old.audio_path
      or new.audio_duration_sec is distinct from old.audio_duration_sec
      or new.audio_mime_type is distinct from old.audio_mime_type
      or new.photo_path is distinct from old.photo_path
      or new.photo_size_bytes is distinct from old.photo_size_bytes
      or new.pdf_path is distinct from old.pdf_path
      or new.pdf_size_bytes is distinct from old.pdf_size_bytes
      or new.location_lat is distinct from old.location_lat
      or new.location_lng is distinct from old.location_lng
      or new.location_accuracy_m is distinct from old.location_accuracy_m
      or new.location_captured_at is distinct from old.location_captured_at
      or new.demo_audio_variant is distinct from old.demo_audio_variant
      or new.consent_granted_at is distinct from old.consent_granted_at
      or new.consent_version is distinct from old.consent_version
    then
      raise exception 'Immutable complaint fields cannot be modified by officer updates.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_complaints_immutable_fields on public.complaints;
create trigger trg_complaints_immutable_fields
  before update on public.complaints
  for each row execute function public.enforce_complaint_update_invariants();

-- ---------------------------------------------------------------------------
-- 3. Tighten surveys & officer_profiles grants/policies
-- ---------------------------------------------------------------------------
alter table public.surveys
  drop constraint if exists chk_surveys_lengths,
  add constraint chk_surveys_lengths check (
    char_length(complaint_id) between 4 and 64
    and char_length(comment) <= 2000
  );

drop policy if exists "surveys_insert_public" on public.surveys;
revoke insert on public.surveys from anon, authenticated;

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
        and (
          surveys.complaint_id = 'PORTAL-GENERAL'
          or exists (
            select 1
            from public.complaints c
            where c.id = surveys.complaint_id
              and (op.department_scope = 'all' or op.department_scope = c.category_id)
              and (op.district_scope = 'all' or op.district_scope = c.district)
          )
        )
    )
  );

revoke insert, update, delete on public.officer_profiles from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Lock down complaint-media Storage bucket to Edge Function uploads +
--    strictly scoped officer read/delete (by ticket dept & district)
-- ---------------------------------------------------------------------------
drop policy if exists "complaint_media_insert_public" on storage.objects;

drop policy if exists "complaint_media_select_officer" on storage.objects;
create policy "complaint_media_select_officer"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'complaint-media'
    and exists (
      select 1
      from public.complaints c
      join public.officer_profiles op on op.user_id = (select auth.uid())
      where c.id = split_part(storage.objects.name, '/', 1)
        and (op.department_scope = 'all' or op.department_scope = c.category_id)
        and (op.district_scope = 'all' or op.district_scope = c.district)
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
      from public.complaints c
      join public.officer_profiles op on op.user_id = (select auth.uid())
      where c.id = split_part(storage.objects.name, '/', 1)
        and (op.department_scope = 'all' or op.department_scope = c.category_id)
        and (op.district_scope = 'all' or op.district_scope = c.district)
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Certificates table for real DB-backed e-Certificate verification
-- ---------------------------------------------------------------------------
create table if not exists public.certificates (
  id text primary key,
  type text not null,
  hindi_type text not null,
  holder_name text not null,
  father_name text not null,
  district text not null,
  tehsil text not null,
  issue_date text not null,
  issuing_authority text not null,
  status text not null,
  portal text not null default 'Apuni Sarkar (eservices.uk.gov.in)',
  is_demo_sample boolean not null default true,
  hi jsonb,
  created_at timestamptz not null default now()
);
alter table public.certificates enable row level security;
revoke all on public.certificates from public, anon, authenticated;
grant select on public.certificates to service_role;

insert into public.certificates (
  id, type, hindi_type, holder_name, father_name, district, tehsil,
  issue_date, issuing_authority, status, portal, is_demo_sample, hi
) values
(
  'UK-CERT-2026-7741',
  'Permanent Residence (Domicile) Certificate',
  'स्थायी निवास प्रमाण-पत्र',
  'Ananya Joshi',
  'Shri Prakash Chandra Joshi',
  'Uttarkashi',
  'Bhatwari',
  '14 Oct 2026',
  'Sub-Divisional Magistrate (SDM), Bhatwari',
  'VALID & DIGITALLY SIGNED',
  'Apuni Sarkar (eservices.uk.gov.in)',
  true,
  '{"holderName":"अनन्या जोशी","fatherName":"श्री प्रकाश चंद्र जोशी","district":"उत्तरकाशी","tehsil":"भटवाड़ी","issueDate":"14 अक्टूबर 2026","issuingAuthority":"उप-जिलाधिकारी (SDM), भटवाड़ी","status":"वैध एवं डिजिटल रूप से हस्ताक्षरित"}'::jsonb
),
(
  'UK-CERT-2026-8820',
  'Income Certificate (EWS / Scholarship)',
  'आय प्रमाण-पत्र',
  'Deepak Bisht',
  'Shri Mohan Singh Bisht',
  'Almora',
  'Ranikhet',
  '02 Nov 2026',
  'Tehsildar, Ranikhet',
  'VALID & DIGITALLY SIGNED',
  'Apuni Sarkar (eservices.uk.gov.in)',
  true,
  '{"holderName":"दीपक बिष्ट","fatherName":"श्री मोहन सिंह बिष्ट","district":"अल्मोड़ा","tehsil":"रानीखेत","issueDate":"02 नवम्बर 2026","issuingAuthority":"तहसीलदार, रानीखेत","status":"वैध एवं डिजिटल रूप से हस्ताक्षरित"}'::jsonb
)
on conflict (id) do nothing;
