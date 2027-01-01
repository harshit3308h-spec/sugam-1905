-- SUGAM 1905 — Security Hardening v2 migration:
-- 1. Lock Hindi complaint fields (hi->subject, hi->description, hi->filedDate) against officer tampering.
-- 2. Add DB-level CHECK constraint for valid Uttarakhand districts (plus 'Confirm on Call').
-- 3. Restrict DELETE on public.complaints and storage.objects ('complaint-media') to role = 'nodal' only.
-- 4. Atomic track-attempt lockout & reservation RPC (prevents parallel TOCTOU brute-force on last4 PINs).

-- ---------------------------------------------------------------------------
-- 1. Extend officer immutability trigger to protect Hindi citizen-submitted fields
-- ---------------------------------------------------------------------------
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
      or (old.hi is not null and (
        new.hi is null
        or (new.hi -> 'subject') is distinct from (old.hi -> 'subject')
        or (new.hi -> 'description') is distinct from (old.hi -> 'description')
        or (new.hi -> 'filedDate') is distinct from (old.hi -> 'filedDate')
      ))
      or (old.hi is null and new.hi is not null and (
        (new.hi ? 'subject' and (new.hi ->> 'subject') is distinct from old.subject)
        or (new.hi ? 'description' and (new.hi ->> 'description') is distinct from old.description)
        or (new.hi ? 'filedDate' and (new.hi ->> 'filedDate') is distinct from old.filed_date)
      ))
    then
      raise exception 'Immutable complaint fields cannot be modified by officer updates.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Enforce valid Uttarakhand district values at the DB layer
-- ---------------------------------------------------------------------------
alter table public.complaints
  drop constraint if exists chk_complaints_district,
  add constraint chk_complaints_district check (
    district in (
      'Almora',
      'Bageshwar',
      'Chamoli',
      'Champawat',
      'Dehradun',
      'Haridwar',
      'Nainital',
      'Pauri Garhwal',
      'Pithoragarh',
      'Rudraprayag',
      'Tehri Garhwal',
      'Udham Singh Nagar',
      'Uttarkashi',
      'Confirm on Call'
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Restrict complaint & Storage evidence DELETE strictly to role = 'nodal'
-- ---------------------------------------------------------------------------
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
        and op.role = 'nodal'
        and (op.department_scope = 'all' or op.department_scope = complaints.category_id)
        and (op.district_scope = 'all' or op.district_scope = complaints.district)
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
        and op.role = 'nodal'
        and (op.department_scope = 'all' or op.department_scope = c.category_id)
        and (op.district_scope = 'all' or op.district_scope = c.district)
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Atomic last4 verification & lockout RPC (eliminates parallel TOCTOU bypass)
--    Serializes attempts per (ticket_id, ip_hash) row via ON CONFLICT + FOR UPDATE
--    semantics inside a single PostgreSQL statement/transaction.
-- ---------------------------------------------------------------------------
create or replace function public.verify_ticket_last4_attempt(
  p_attempt_key text,
  p_ticket_id text,
  p_ip_hash text,
  p_input_last4 text,
  p_max_attempts integer default 5,
  p_lock_minutes integer default 15
)
returns table (
  verified boolean,
  is_demo_sample boolean,
  ticket_found boolean,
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
  v_max integer := greatest(1, p_max_attempts);
  v_lock_mins integer := greatest(1, p_lock_minutes);
  v_mobile text;
  v_is_sample boolean;
  v_real_last4 text;
  v_clean_input text := regexp_replace(coalesce(p_input_last4, ''), '\D', '', 'g');
  v_ta public.track_attempts_v2%rowtype;
begin
  if random() < 0.02 then
    delete from public.track_attempts_v2
    where updated_at < v_now - interval '24 hours'
      and (locked_until is null or locked_until < v_now);
  end if;

  -- Serialize concurrent callers targeting the same (ticket_id, ip_hash) key
  insert into public.track_attempts_v2 (
    attempt_key, ticket_id, ip_hash, failed_count, locked_until, updated_at
  )
  values (p_attempt_key, p_ticket_id, p_ip_hash, 0, null, v_now)
  on conflict (attempt_key) do nothing;

  select *
  into v_ta
  from public.track_attempts_v2
  where attempt_key = p_attempt_key
  for update;

  if v_ta.locked_until is not null and v_ta.locked_until > v_now then
    verified := false;
    is_demo_sample := false;
    ticket_found := true;
    locked := true;
    remaining_attempts := 0;
    locked_until := v_ta.locked_until;
    return next;
    return;
  end if;

  select c.mobile, c.is_demo_sample
  into v_mobile, v_is_sample
  from public.complaints c
  where c.id = p_ticket_id;

  if not found then
    -- Clean up tracking row for nonexistent tickets (prevents table bloat)
    delete from public.track_attempts_v2 where attempt_key = p_attempt_key;
    verified := false;
    is_demo_sample := false;
    ticket_found := false;
    locked := false;
    remaining_attempts := v_max;
    locked_until := null;
    return next;
    return;
  end if;

  if v_is_sample then
    delete from public.track_attempts_v2 where attempt_key = p_attempt_key;
    verified := true;
    is_demo_sample := true;
    ticket_found := true;
    locked := false;
    remaining_attempts := v_max;
    locked_until := null;
    return next;
    return;
  end if;

  -- Do not burn an attempt when the user has not supplied a 4-digit code yet
  if char_length(v_clean_input) <> 4 then
    verified := false;
    is_demo_sample := false;
    ticket_found := true;
    locked := false;
    remaining_attempts := greatest(0, v_max - v_ta.failed_count);
    locked_until := null;
    return next;
    return;
  end if;

  v_real_last4 := right(regexp_replace(coalesce(v_mobile, ''), '\D', '', 'g'), 4);

  if v_clean_input = v_real_last4 then
    delete from public.track_attempts_v2 where attempt_key = p_attempt_key;
    verified := true;
    is_demo_sample := false;
    ticket_found := true;
    locked := false;
    remaining_attempts := v_max;
    locked_until := null;
    return next;
    return;
  end if;

  if v_ta.failed_count + 1 >= v_max then
    update public.track_attempts_v2
    set failed_count = 0,
        locked_until = v_now + make_interval(mins => v_lock_mins),
        updated_at = v_now
    where attempt_key = p_attempt_key
    returning * into v_ta;

    verified := false;
    is_demo_sample := false;
    ticket_found := true;
    locked := true;
    remaining_attempts := 0;
    locked_until := v_ta.locked_until;
  else
    update public.track_attempts_v2
    set failed_count = v_ta.failed_count + 1,
        locked_until = null,
        updated_at = v_now
    where attempt_key = p_attempt_key
    returning * into v_ta;

    verified := false;
    is_demo_sample := false;
    ticket_found := true;
    locked := false;
    remaining_attempts := greatest(0, v_max - v_ta.failed_count);
    locked_until := null;
  end if;

  return next;
end;
$$;

revoke all on function public.verify_ticket_last4_attempt(text, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.verify_ticket_last4_attempt(text, text, text, text, integer, integer) to service_role;
