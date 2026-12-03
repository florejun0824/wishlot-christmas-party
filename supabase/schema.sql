-- Monito & Monita Christmas Party App Schema
-- Run this entire script in your Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto;

-- 1. Tables
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  normalized_username text unique not null,
  display_name text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  host_name text not null,
  teacher_id uuid references public.teachers(id) on delete set null,
  budget text,
  event_date text,
  host_pin_hash text not null,
  status text not null default 'lobby' check (status in ('lobby', 'drawing', 'completed')),
  created_at timestamptz not null default now()
);

alter table public.parties add column if not exists teacher_id uuid references public.teachers(id) on delete set null;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  display_name text not null,
  normalized_name text not null,
  pin_hash text not null,
  assigned_receiver_id uuid references public.participants(id) on delete set null,
  has_drawn boolean not null default false,
  drawn_at timestamptz,
  client_hash text,
  created_at timestamptz not null default now(),
  unique (party_id, normalized_name)
);

alter table public.participants add column if not exists client_hash text;

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  title text not null,
  notes text,
  link text,
  price_estimate text,
  created_at timestamptz not null default now()
);

create index if not exists idx_participants_party_id on public.participants(party_id);
create index if not exists idx_participants_client_hash on public.participants(party_id, client_hash);
create index if not exists idx_wishlist_party_id on public.wishlist_items(party_id);
create index if not exists idx_wishlist_participant_id on public.wishlist_items(participant_id);

-- 2. Row Level Security
-- Keep parties and participants locked down from direct anon reads so
-- pin_hash, host_pin_hash, and assigned_receiver_id are NEVER exposed.
alter table public.teachers enable row level security;
alter table public.parties enable row level security;
alter table public.participants enable row level security;
alter table public.wishlist_items enable row level security;

drop policy if exists "Allow anon read wishlist_items" on public.wishlist_items;
create policy "Allow anon read wishlist_items"
  on public.wishlist_items for select
  to anon, authenticated
  using (true);

-- Enable Realtime on wishlist_items so the board updates live (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wishlist_items'
  ) then
    alter publication supabase_realtime add table public.wishlist_items;
  end if;
end $$;

-- 3. Helper to generate a clean 6-character party code (no confusing 0/O, 1/I/L)
create or replace function public.generate_party_code()
returns text
language plpgsql
as $$
declare
  v_chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text := '';
  v_i int;
begin
  loop
    v_code := '';
    for v_i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.parties where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- 4. RPC: Create a new party (optionally including the host in the draw)
drop function if exists public.create_party(text, text, text, text, text);
drop function if exists public.create_party(text, text, text, text, text, boolean);
create or replace function public.create_party(
  p_name text,
  p_host_name text,
  p_host_pin text,
  p_budget text default null,
  p_event_date text default null,
  p_include_host boolean default true,
  p_teacher_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code text;
  v_party public.parties%rowtype;
  v_host_participant public.participants%rowtype;
  v_host_json jsonb := null;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'Party name must be at least 2 characters.';
  end if;
  if length(trim(coalesce(p_host_name, ''))) < 2 then
    raise exception 'Host name must be at least 2 characters.';
  end if;
  if length(trim(coalesce(p_host_pin, ''))) < 4 then
    raise exception 'Host passcode must be at least 4 characters.';
  end if;

  v_code := public.generate_party_code();

  insert into public.parties (code, name, host_name, teacher_id, budget, event_date, host_pin_hash)
  values (
    v_code,
    trim(p_name),
    trim(p_host_name),
    p_teacher_id,
    nullif(trim(coalesce(p_budget, '')), ''),
    nullif(trim(coalesce(p_event_date, '')), ''),
    crypt(trim(p_host_pin), gen_salt('bf'))
  )
  returning * into v_party;

  if coalesce(p_include_host, true) then
    insert into public.participants (party_id, display_name, normalized_name, pin_hash)
    values (
      v_party.id,
      trim(p_host_name),
      lower(trim(p_host_name)),
      crypt(trim(p_host_pin), gen_salt('bf'))
    )
    returning * into v_host_participant;

    v_host_json := jsonb_build_object(
      'id', v_host_participant.id,
      'display_name', v_host_participant.display_name,
      'has_drawn', v_host_participant.has_drawn
    );
  end if;

  return jsonb_build_object(
    'id', v_party.id,
    'code', v_party.code,
    'name', v_party.name,
    'host_name', v_party.host_name,
    'budget', v_party.budget,
    'event_date', v_party.event_date,
    'status', v_party.status,
    'created_at', v_party.created_at,
    'host_participant', v_host_json
  );
end;
$$;

-- 5. RPC: Get safe public party state (no PINs or secret pairings)
create or replace function public.get_party_state(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_participants jsonb;
  v_wishlist jsonb;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')));

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'has_drawn', p.has_drawn,
      'drawn_at', p.drawn_at,
      'created_at', p.created_at
    ) order by p.created_at asc
  ), '[]'::jsonb)
  into v_participants
  from public.participants p
  where p.party_id = v_party.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', w.id,
      'party_id', w.party_id,
      'participant_id', w.participant_id,
      'participant_name', p.display_name,
      'title', w.title,
      'notes', w.notes,
      'link', w.link,
      'price_estimate', w.price_estimate,
      'created_at', w.created_at
    ) order by w.created_at desc
  ), '[]'::jsonb)
  into v_wishlist
  from public.wishlist_items w
  join public.participants p on p.id = w.participant_id
  where w.party_id = v_party.id;

  return jsonb_build_object(
    'party', jsonb_build_object(
      'id', v_party.id,
      'code', v_party.code,
      'name', v_party.name,
      'host_name', v_party.host_name,
      'budget', v_party.budget,
      'event_date', v_party.event_date,
      'status', v_party.status,
      'created_at', v_party.created_at
    ),
    'participants', v_participants,
    'wishlist_items', v_wishlist
  );
end;
$$;

-- 6. RPC: Join a party as a new participant (only while in lobby, with anti-spam guardrails)
drop function if exists public.join_party(text, text, text);
create or replace function public.join_party(
  p_code text,
  p_display_name text,
  p_pin text,
  p_client_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_clean_name text;
  v_norm_name text;
  v_participant public.participants%rowtype;
  v_total_count int;
  v_device_count int;
  v_last_join timestamptz;
begin
  v_clean_name := trim(coalesce(p_display_name, ''));
  v_norm_name := lower(v_clean_name);

  if length(v_clean_name) < 2 or length(v_clean_name) > 40 then
    raise exception 'Name must be between 2 and 40 characters.';
  end if;
  if length(trim(coalesce(p_pin, ''))) < 4 then
    raise exception 'Please choose a 4+ character PIN.';
  end if;

  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')))
  for share;

  if not found then
    raise exception 'Party not found. Check your party code.';
  end if;

  if v_party.status <> 'lobby' then
    raise exception 'Registration is closed because the draw has already started.';
  end if;

  select count(*) into v_total_count
  from public.participants
  where party_id = v_party.id;

  if v_total_count >= 80 then
    raise exception 'This party has reached the maximum of 80 participants.';
  end if;

  if p_client_hash is not null and length(trim(p_client_hash)) > 0 then
    select count(*), max(created_at)
    into v_device_count, v_last_join
    from public.participants
    where party_id = v_party.id
      and client_hash = trim(p_client_hash);

    if v_device_count >= 3 then
      raise exception 'Join limit reached for this device (max 3 per device). Ask your host if you need help.';
    end if;

    if v_last_join is not null and now() - v_last_join < interval '15 seconds' then
      raise exception 'Please wait 15 seconds before joining another person from this device.';
    end if;
  end if;

  if exists (
    select 1 from public.participants
    where party_id = v_party.id and normalized_name = v_norm_name
  ) then
    raise exception 'That name is already in the party. Tap "Already Joined" to sign in.';
  end if;

  insert into public.participants (party_id, display_name, normalized_name, pin_hash, client_hash)
  values (
    v_party.id,
    v_clean_name,
    v_norm_name,
    crypt(trim(p_pin), gen_salt('bf')),
    nullif(trim(coalesce(p_client_hash, '')), '')
  )
  returning * into v_participant;

  return jsonb_build_object(
    'id', v_participant.id,
    'display_name', v_participant.display_name,
    'has_drawn', v_participant.has_drawn
  );
end;
$$;

-- 7. RPC: Sign in as an existing participant with their PIN
create or replace function public.verify_participant(
  p_code text,
  p_participant_id uuid,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_participant public.participants%rowtype;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')));

  if not found then
    raise exception 'Party not found.';
  end if;

  select * into v_participant
  from public.participants
  where id = p_participant_id and party_id = v_party.id;

  if not found then
    raise exception 'Participant not found in this party.';
  end if;

  if v_participant.pin_hash <> crypt(trim(coalesce(p_pin, '')), v_participant.pin_hash) then
    raise exception 'Incorrect PIN. Please try again.';
  end if;

  return jsonb_build_object(
    'id', v_participant.id,
    'display_name', v_participant.display_name,
    'has_drawn', v_participant.has_drawn
  );
end;
$$;

-- 8. RPC: Start the draw (Host only) - guarantees conflict-free, redundancy-free derangement
create or replace function public.start_party_draw(
  p_code text,
  p_host_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_ids uuid[];
  v_n int;
  v_i int;
  v_next int;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then
    raise exception 'Party not found.';
  end if;

  if v_party.host_pin_hash <> crypt(trim(coalesce(p_host_pin, '')), v_party.host_pin_hash) then
    raise exception 'Incorrect host passcode.';
  end if;

  if v_party.status <> 'lobby' then
    raise exception 'The draw has already started.';
  end if;

  select array_agg(id order by random())
  into v_ids
  from public.participants
  where party_id = v_party.id;

  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n < 2 then
    raise exception 'At least 2 participants are needed to start the draw.';
  end if;

  -- Single-cycle cyclic shift on shuffled IDs:
  -- Guarantees: 0 self-draws, 0 duplicate receivers, 0 unpicked participants.
  for v_i in 1..v_n loop
    v_next := case when v_i = v_n then 1 else v_i + 1 end;
    update public.participants
    set assigned_receiver_id = v_ids[v_next],
        has_drawn = false,
        drawn_at = null
    where id = v_ids[v_i];
  end loop;

  update public.parties
  set status = 'drawing'
  where id = v_party.id;

  return jsonb_build_object('status', 'drawing', 'participant_count', v_n);
end;
$$;

-- 9. RPC: Reset draw back to lobby (Host only)
create or replace function public.reset_party_draw(
  p_code text,
  p_host_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then
    raise exception 'Party not found.';
  end if;

  if v_party.host_pin_hash <> crypt(trim(coalesce(p_host_pin, '')), v_party.host_pin_hash) then
    raise exception 'Incorrect host passcode.';
  end if;

  update public.participants
  set assigned_receiver_id = null,
      has_drawn = false,
      drawn_at = null
  where party_id = v_party.id;

  update public.parties
  set status = 'lobby'
  where id = v_party.id;

  return jsonb_build_object('status', 'lobby');
end;
$$;

-- 10. RPC: Draw / Reveal my Monito or Monita lot (Participant + PIN)
create or replace function public.draw_my_lot(
  p_code text,
  p_participant_id uuid,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_participant public.participants%rowtype;
  v_receiver public.participants%rowtype;
  v_already_drawn boolean;
  v_remaining int;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then
    raise exception 'Party not found.';
  end if;

  if v_party.status = 'lobby' then
    raise exception 'The host has not opened the draw box yet!';
  end if;

  select * into v_participant
  from public.participants
  where id = p_participant_id and party_id = v_party.id
  for update;

  if not found then
    raise exception 'Participant not found.';
  end if;

  if v_participant.pin_hash <> crypt(trim(coalesce(p_pin, '')), v_participant.pin_hash) then
    raise exception 'Incorrect PIN.';
  end if;

  if v_participant.assigned_receiver_id is null then
    raise exception 'No match assigned. Ask the host to reset and re-run the draw.';
  end if;

  v_already_drawn := v_participant.has_drawn;

  if not v_already_drawn then
    update public.participants
    set has_drawn = true,
        drawn_at = now()
    where id = v_participant.id;

    select count(*) into v_remaining
    from public.participants
    where party_id = v_party.id and has_drawn = false;

    if v_remaining = 0 then
      update public.parties
      set status = 'completed'
      where id = v_party.id;
    end if;
  end if;

  select * into v_receiver
  from public.participants
  where id = v_participant.assigned_receiver_id;

  return jsonb_build_object(
    'receiver', jsonb_build_object(
      'id', v_receiver.id,
      'display_name', v_receiver.display_name
    ),
    'already_drawn', v_already_drawn
  );
end;
$$;

-- 11. RPC: Add a wishlist item (Participant + PIN)
create or replace function public.add_wishlist_item(
  p_code text,
  p_participant_id uuid,
  p_pin text,
  p_title text,
  p_notes text default null,
  p_link text default null,
  p_price_estimate text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_participant public.participants%rowtype;
  v_item public.wishlist_items%rowtype;
begin
  if length(trim(coalesce(p_title, ''))) < 2 then
    raise exception 'Wishlist item title must be at least 2 characters.';
  end if;

  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')));

  if not found then
    raise exception 'Party not found.';
  end if;

  select * into v_participant
  from public.participants
  where id = p_participant_id and party_id = v_party.id;

  if not found then
    raise exception 'Participant not found.';
  end if;

  if v_participant.pin_hash <> crypt(trim(coalesce(p_pin, '')), v_participant.pin_hash) then
    raise exception 'Incorrect PIN.';
  end if;

  insert into public.wishlist_items (party_id, participant_id, title, notes, link, price_estimate)
  values (
    v_party.id,
    v_participant.id,
    trim(p_title),
    nullif(trim(coalesce(p_notes, '')), ''),
    nullif(trim(coalesce(p_link, '')), ''),
    nullif(trim(coalesce(p_price_estimate, '')), '')
  )
  returning * into v_item;

  return jsonb_build_object(
    'id', v_item.id,
    'party_id', v_item.party_id,
    'participant_id', v_item.participant_id,
    'participant_name', v_participant.display_name,
    'title', v_item.title,
    'notes', v_item.notes,
    'link', v_item.link,
    'price_estimate', v_item.price_estimate,
    'created_at', v_item.created_at
  );
end;
$$;

-- 12. RPC: Delete own wishlist item (Participant + PIN)
create or replace function public.delete_wishlist_item(
  p_code text,
  p_participant_id uuid,
  p_pin text,
  p_item_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
  v_participant public.participants%rowtype;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')));

  if not found then
    raise exception 'Party not found.';
  end if;

  select * into v_participant
  from public.participants
  where id = p_participant_id and party_id = v_party.id;

  if not found then
    raise exception 'Participant not found.';
  end if;

  if v_participant.pin_hash <> crypt(trim(coalesce(p_pin, '')), v_participant.pin_hash) then
    raise exception 'Incorrect PIN.';
  end if;

  delete from public.wishlist_items
  where id = p_item_id
    and party_id = v_party.id
    and participant_id = v_participant.id;

  return found;
end;
$$;

-- 13. RPC: Remove a spam/duplicate participant (Host only, while in lobby)
create or replace function public.remove_participant(
  p_code text,
  p_host_pin text,
  p_participant_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_party public.parties%rowtype;
begin
  select * into v_party
  from public.parties
  where code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then
    raise exception 'Party not found.';
  end if;

  if v_party.host_pin_hash <> crypt(trim(coalesce(p_host_pin, '')), v_party.host_pin_hash) then
    raise exception 'Incorrect host passcode.';
  end if;

  if v_party.status <> 'lobby' then
    raise exception 'Reset the draw to lobby before removing participants.';
  end if;

  delete from public.participants
  where id = p_participant_id and party_id = v_party.id;

  return found;
end;
$$;

-- 14. Admin & Teacher RPCs
create or replace function public.admin_create_teacher(
  p_username text,
  p_display_name text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_clean_user text;
  v_norm_user text;
  v_clean_name text;
  v_teacher public.teachers%rowtype;
begin
  v_clean_user := trim(coalesce(p_username, ''));
  v_norm_user := lower(v_clean_user);
  v_clean_name := trim(coalesce(p_display_name, ''));

  if length(v_clean_user) < 3 then
    raise exception 'Username must be at least 3 characters.';
  end if;
  if length(v_clean_name) < 2 then
    raise exception 'Display name must be at least 2 characters.';
  end if;
  if length(trim(coalesce(p_password, ''))) < 6 then
    raise exception 'Password must be at least 6 characters.';
  end if;

  if exists (select 1 from public.teachers where normalized_username = v_norm_user) then
    raise exception 'A teacher with that username already exists.';
  end if;

  insert into public.teachers (username, normalized_username, display_name, password_hash)
  values (
    v_clean_user,
    v_norm_user,
    v_clean_name,
    crypt(trim(p_password), gen_salt('bf'))
  )
  returning * into v_teacher;

  return jsonb_build_object(
    'id', v_teacher.id,
    'username', v_teacher.username,
    'display_name', v_teacher.display_name,
    'created_at', v_teacher.created_at
  );
end;
$$;

create or replace function public.admin_list_teachers()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'username', t.username,
        'display_name', t.display_name,
        'created_at', t.created_at
      ) order by t.created_at desc
    )
    from public.teachers t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_delete_teacher(p_teacher_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.teachers where id = p_teacher_id;
  return found;
end;
$$;

create or replace function public.verify_teacher_login(
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_teacher public.teachers%rowtype;
begin
  select * into v_teacher
  from public.teachers
  where normalized_username = lower(trim(coalesce(p_username, '')));

  if not found then
    raise exception 'Invalid username or password.';
  end if;

  if v_teacher.password_hash <> crypt(trim(coalesce(p_password, '')), v_teacher.password_hash) then
    raise exception 'Invalid username or password.';
  end if;

  return jsonb_build_object(
    'id', v_teacher.id,
    'username', v_teacher.username,
    'display_name', v_teacher.display_name
  );
end;
$$;

create or replace function public.get_teacher_parties(p_teacher_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'code', p.code,
        'name', p.name,
        'budget', p.budget,
        'event_date', p.event_date,
        'status', p.status,
        'created_at', p.created_at,
        'participant_count', (select count(*) from public.participants pt where pt.party_id = p.id)
      ) order by p.created_at desc
    )
    from public.parties p
    where p.teacher_id = p_teacher_id
  ), '[]'::jsonb);
end;
$$;

-- Grant execute permissions to anon & authenticated
grant execute on function public.create_party(text, text, text, text, text, boolean, uuid) to anon, authenticated;
grant execute on function public.get_party_state(text) to anon, authenticated;
grant execute on function public.join_party(text, text, text, text) to anon, authenticated;
grant execute on function public.verify_participant(text, uuid, text) to anon, authenticated;
grant execute on function public.start_party_draw(text, text) to anon, authenticated;
grant execute on function public.reset_party_draw(text, text) to anon, authenticated;
grant execute on function public.draw_my_lot(text, uuid, text) to anon, authenticated;
grant execute on function public.add_wishlist_item(text, uuid, text, text, text, text, text) to anon, authenticated;
grant execute on function public.delete_wishlist_item(text, uuid, text, uuid) to anon, authenticated;
grant execute on function public.remove_participant(text, text, uuid) to anon, authenticated;
grant execute on function public.admin_create_teacher(text, text, text) to anon, authenticated;
grant execute on function public.admin_list_teachers() to anon, authenticated;
grant execute on function public.admin_delete_teacher(uuid) to anon, authenticated;
grant execute on function public.verify_teacher_login(text, text) to anon, authenticated;
grant execute on function public.get_teacher_parties(uuid) to anon, authenticated;
