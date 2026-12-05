-- 0002: tenant data model, RLS, booking functions (ARCHITECTURE.md §3/§4, ADR-002/003/006/010).
--
-- Security model
-- * The server sets the acting user per transaction: set_config('app.user_id', <id>, true).
--   It does so only after validating the Better Auth session.
-- * app_runtime may SELECT selected columns under RLS. Every write goes through a
--   SECURITY DEFINER function that checks the membership itself (defence in depth).
-- * Composite foreign keys (business_id, id) prevent cross-tenant links even if
--   a policy or a function had a bug.
-- * Ledger tables (stamp_transactions, redemptions, audit_logs) are append-only.

create schema app;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table app.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  brand_primary text not null default '#1f6f5c' check (brand_primary ~ '^#[0-9a-f]{6}$'),
  brand_background text not null default '#f6f1e7' check (brand_background ~ '^#[0-9a-f]{6}$'),
  logo bytea check (logo is null or octet_length(logo) <= 262144),
  logo_mime text check (logo_mime in ('image/png', 'image/jpeg', 'image/webp')),
  logo_version integer not null default 0,
  status text not null default 'active' check (status in ('active', 'suspended', 'terminated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((logo is null) = (logo_mime is null))
);

create table app.platform_admins (
  user_id text primary key references auth."user" (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table app.memberships (
  business_id uuid not null references app.businesses (id) on delete cascade,
  user_id text not null references auth."user" (id) on delete cascade,
  role text not null check (role in ('owner', 'employee')),
  status text not null default 'active' check (status in ('active', 'suspended', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index memberships_user_idx on app.memberships (user_id);

create table app.loyalty_programs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses (id) on delete cascade,
  rules_version integer not null check (rules_version >= 1),
  threshold integer not null check (threshold between 2 and 50),
  reward_description text not null check (char_length(btrim(reward_description)) between 1 and 120),
  max_stamps_per_action integer not null default 1 check (max_stamps_per_action between 1 and 5),
  max_stamps_per_day integer check (max_stamps_per_day is null or max_stamps_per_day between 1 and 50),
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, rules_version)
);
create unique index loyalty_programs_one_active on app.loyalty_programs (business_id) where active;

create table app.customer_cards (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses (id) on delete cascade,
  program_id uuid not null,
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  manual_code text not null check (manual_code ~ '^[2-9A-HJKMNP-Z]{8}$'),
  stamp_count integer not null default 0 check (stamp_count >= 0),
  cycle integer not null default 1 check (cycle >= 1),
  cycle_threshold integer not null check (cycle_threshold between 2 and 50),
  cycle_reward text not null,
  status text not null default 'active' check (status in ('active', 'blocked')),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz,
  unique (business_id, id),
  unique (business_id, manual_code),
  foreign key (business_id, program_id) references app.loyalty_programs (business_id, id)
);

create table app.stamp_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  card_id uuid not null,
  actor_id text not null, -- no FK: the ledger must survive account deletion
  idempotency_key uuid not null,
  delta integer not null check (delta between 1 and 5),
  cycle integer not null,
  created_at timestamptz not null default now(),
  unique (business_id, idempotency_key),
  foreign key (business_id, card_id) references app.customer_cards (business_id, id) on delete cascade
);
create index stamp_transactions_card_idx on app.stamp_transactions (card_id, created_at);
create index stamp_transactions_business_idx on app.stamp_transactions (business_id, created_at);

create table app.redemptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  card_id uuid not null,
  cycle integer not null,
  actor_id text not null,
  idempotency_key uuid not null,
  threshold_at_redemption integer not null,
  reward_description text not null,
  created_at timestamptz not null default now(),
  unique (card_id, cycle),
  unique (business_id, idempotency_key),
  foreign key (business_id, card_id) references app.customer_cards (business_id, id) on delete cascade
);
create index redemptions_business_idx on app.redemptions (business_id, created_at);

create table app.audit_logs (
  id bigint generated always as identity primary key,
  business_id uuid references app.businesses (id) on delete cascade,
  actor_id text,
  event_type text not null,
  subject_id text,
  metadata jsonb not null default '{}'::jsonb, -- never tokens, never PII
  created_at timestamptz not null default now()
);
create index audit_logs_business_idx on app.audit_logs (business_id, created_at);

create table app.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (bucket, window_start)
);

-- ---------------------------------------------------------------------------
-- Append-only ledgers. Deleting is only possible during an explicit purge
-- (business termination), which sets app.allow_purge in that transaction.
-- ---------------------------------------------------------------------------

create function app.reject_ledger_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and current_setting('app.allow_purge', true) = 'on' then
    return old;
  end if;
  raise exception 'LEDGER_IMMUTABLE';
end
$$;

create trigger stamp_transactions_append_only before update or delete on app.stamp_transactions
  for each row execute function app.reject_ledger_change();
create trigger redemptions_append_only before update or delete on app.redemptions
  for each row execute function app.reject_ledger_change();
create trigger audit_logs_append_only before update or delete on app.audit_logs
  for each row execute function app.reject_ledger_change();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function app.current_user_id() returns text
language sql stable set search_path = '' as $$
  select nullif(current_setting('app.user_id', true), '')
$$;

-- Role of the acting user in an active business, or NULL.
create function app.member_role(p_business uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role
  from app.memberships m
  join app.businesses b on b.id = m.business_id
  where m.business_id = p_business
    and m.user_id = app.current_user_id()
    and m.status = 'active'
    and b.status = 'active'
$$;

create function app.require_role(p_business uuid, p_owner_only boolean) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_role text;
begin
  if app.current_user_id() is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  v_role := app.member_role(p_business);
  if v_role is null or (p_owner_only and v_role <> 'owner') then
    raise exception 'FORBIDDEN';
  end if;
  return v_role;
end
$$;

-- 8 characters from a 31-letter alphabet without 0/O/1/I/L (~39.6 bit).
create function app.generate_manual_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  result text := '';
  b bytea;
  v integer;
begin
  while char_length(result) < 8 loop
    b := uuid_send(gen_random_uuid()); -- pg_strong_random
    for i in 0..15 loop
      continue when i in (6, 8); -- version/variant bits are not random
      v := get_byte(b, i);
      if v < 248 then -- 8 * 31: rejection sampling, no modulo bias
        result := result || substr(alphabet, (v % 31) + 1, 1);
        exit when char_length(result) = 8;
      end if;
    end loop;
  end loop;
  return result;
end
$$;

-- Fixed-window counter. Returns false when the limit is exceeded.
create function app.rate_limit_hit(p_bucket text, p_limit integer, p_window_seconds integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into app.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, v_window, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;
  delete from app.rate_limits where bucket = p_bucket and window_start < v_window;
  if random() < 0.01 then
    delete from app.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_limit;
end
$$;

create function app.card_json(c app.customer_cards) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'cardId', c.id,
    'manualCode', c.manual_code,
    'stampCount', c.stamp_count,
    'threshold', c.cycle_threshold,
    'reward', c.cycle_reward,
    'cycle', c.cycle,
    'status', c.status,
    'eligible', c.status = 'active' and c.stamp_count >= c.cycle_threshold,
    'version', c.version
  )
$$;

create function app.write_audit(p_business uuid, p_event text, p_subject text, p_metadata jsonb) returns void
language sql volatile security definer set search_path = '' as $$
  insert into app.audit_logs (business_id, actor_id, event_type, subject_id, metadata)
  values (p_business, app.current_user_id(), p_event, p_subject, coalesce(p_metadata, '{}'::jsonb))
$$;

-- ---------------------------------------------------------------------------
-- Public (anonymous) functions. They never require a user and never write stamps.
-- ---------------------------------------------------------------------------

create function app.get_public_business(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', b.name,
    'slug', b.slug,
    'brandPrimary', b.brand_primary,
    'brandBackground', b.brand_background,
    'logoVersion', case when b.logo is null then null else b.logo_version end,
    'threshold', p.threshold,
    'reward', p.reward_description
  )
  from app.businesses b
  join app.loyalty_programs p on p.business_id = b.id and p.active
  where b.slug = p_slug and b.status = 'active'
$$;

create function app.get_public_logo(p_slug text) returns table (logo bytea, logo_mime text)
language sql stable security definer set search_path = '' as $$
  select b.logo, b.logo_mime from app.businesses b
  where b.slug = p_slug and b.status = 'active' and b.logo is not null
$$;

-- p_ip_key: HMAC of the client IP computed by the server, or NULL if unknown.
create function app.register_card(p_slug text, p_token_hash bytea, p_ip_key text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_business app.businesses;
  v_program app.loyalty_programs;
begin
  if p_token_hash is null or octet_length(p_token_hash) <> 32 then
    raise exception 'INVALID_INPUT';
  end if;
  select * into v_business from app.businesses where slug = p_slug and status = 'active';
  if not found then
    raise exception 'BUSINESS_NOT_FOUND';
  end if;
  if p_ip_key is not null and not app.rate_limit_hit('register:' || v_business.id || ':' || p_ip_key, 10, 3600) then
    raise exception 'RATE_LIMITED';
  end if;
  if not app.rate_limit_hit('register:' || v_business.id, 500, 3600) then
    raise exception 'RATE_LIMITED';
  end if;
  select * into v_program from app.loyalty_programs where business_id = v_business.id and active;
  if not found then
    raise exception 'NO_ACTIVE_PROGRAM';
  end if;
  for attempt in 1..5 loop
    begin
      insert into app.customer_cards (business_id, program_id, token_hash, manual_code, cycle_threshold, cycle_reward)
      values (v_business.id, v_program.id, p_token_hash, app.generate_manual_code(), v_program.threshold, v_program.reward_description);
      return;
    exception when unique_violation then
      if attempt = 5 then
        raise exception 'REGISTRATION_FAILED';
      end if;
    end;
  end loop;
end
$$;

create function app.get_public_card(p_token_hash bytea) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'business', jsonb_build_object(
      'name', b.name,
      'slug', b.slug,
      'brandPrimary', b.brand_primary,
      'brandBackground', b.brand_background,
      'logoVersion', case when b.logo is null then null else b.logo_version end
    ),
    'manualCode', c.manual_code,
    'stampCount', c.stamp_count,
    'threshold', c.cycle_threshold,
    'reward', c.cycle_reward,
    'cycle', c.cycle,
    'status', c.status,
    'eligible', c.status = 'active' and c.stamp_count >= c.cycle_threshold,
    'version', c.version
  )
  from app.customer_cards c
  join app.businesses b on b.id = c.business_id
  where c.token_hash = p_token_hash and b.status = 'active'
$$;

-- ---------------------------------------------------------------------------
-- Staff functions (owner or employee)
-- ---------------------------------------------------------------------------

create function app.my_businesses() returns table (id uuid, name text, slug text, role text)
language sql stable security definer set search_path = '' as $$
  select b.id, b.name, b.slug, m.role
  from app.memberships m
  join app.businesses b on b.id = m.business_id
  where m.user_id = app.current_user_id() and m.status = 'active' and b.status = 'active'
  order by b.name
$$;

-- Looks up a card of the given business by scanned token hash or manual code.
-- Returns NULL when not found (also for cards of other businesses: no existence leak).
-- Does not raise on "not found" so that the rate-limit counter is committed.
create function app.find_card(p_business uuid, p_token_hash bytea, p_manual_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_card app.customer_cards;
begin
  perform app.require_role(p_business, false);
  if not app.rate_limit_hit('find:' || app.current_user_id(), 60, 60) then
    raise exception 'RATE_LIMITED';
  end if;
  if p_token_hash is not null then
    select * into v_card from app.customer_cards where business_id = p_business and token_hash = p_token_hash;
  elsif p_manual_code is not null then
    select * into v_card from app.customer_cards where business_id = p_business and manual_code = upper(p_manual_code);
  else
    raise exception 'INVALID_INPUT';
  end if;
  if not found then
    return null;
  end if;
  return app.card_json(v_card);
end
$$;

create function app.add_stamps(p_business uuid, p_card uuid, p_delta integer, p_idempotency_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_card app.customer_cards;
  v_existing app.stamp_transactions;
  v_program app.loyalty_programs;
  v_today integer;
begin
  perform app.require_role(p_business, false);
  if p_delta is null or p_delta < 1 or p_delta > 5 then
    raise exception 'INVALID_DELTA';
  end if;
  if p_card is null or p_idempotency_key is null then
    raise exception 'INVALID_INPUT';
  end if;

  -- Row lock serialises all bookings on this card, including retries.
  select * into v_card from app.customer_cards
  where id = p_card and business_id = p_business
  for update;
  if not found then
    raise exception 'CARD_NOT_FOUND';
  end if;

  select * into v_existing from app.stamp_transactions
  where business_id = p_business and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.card_id <> p_card or v_existing.delta <> p_delta then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return app.card_json(v_card) || jsonb_build_object('replayed', true);
  end if;

  if v_card.status <> 'active' then
    raise exception 'CARD_BLOCKED';
  end if;

  select * into v_program from app.loyalty_programs where business_id = p_business and active;
  if found then
    if p_delta > v_program.max_stamps_per_action then
      raise exception 'LIMIT_PER_ACTION';
    end if;
    if v_program.max_stamps_per_day is not null then
      select coalesce(sum(delta), 0) into v_today from app.stamp_transactions
      where card_id = p_card
        and created_at >= (date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin');
      if v_today + p_delta > v_program.max_stamps_per_day then
        raise exception 'LIMIT_PER_DAY';
      end if;
    end if;
  end if;

  begin
    insert into app.stamp_transactions (business_id, card_id, actor_id, idempotency_key, delta, cycle)
    values (p_business, p_card, app.current_user_id(), p_idempotency_key, p_delta, v_card.cycle);
  exception when unique_violation then
    -- Same key used concurrently for a different card.
    raise exception 'IDEMPOTENCY_CONFLICT';
  end;

  update app.customer_cards
  set stamp_count = stamp_count + p_delta,
      version = version + 1,
      updated_at = now(),
      last_activity_at = now()
  where id = p_card
  returning * into v_card;

  return app.card_json(v_card) || jsonb_build_object('replayed', false);
end
$$;

create function app.redeem_reward(p_business uuid, p_card uuid, p_idempotency_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_card app.customer_cards;
  v_existing app.redemptions;
  v_program app.loyalty_programs;
  v_reward text;
begin
  perform app.require_role(p_business, false);
  if p_card is null or p_idempotency_key is null then
    raise exception 'INVALID_INPUT';
  end if;

  select * into v_card from app.customer_cards
  where id = p_card and business_id = p_business
  for update;
  if not found then
    raise exception 'CARD_NOT_FOUND';
  end if;

  select * into v_existing from app.redemptions
  where business_id = p_business and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.card_id <> p_card then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return app.card_json(v_card) || jsonb_build_object('replayed', true, 'redeemedReward', v_existing.reward_description);
  end if;

  if v_card.status <> 'active' then
    raise exception 'CARD_BLOCKED';
  end if;
  if v_card.stamp_count < v_card.cycle_threshold then
    raise exception 'NOT_ELIGIBLE';
  end if;

  v_reward := v_card.cycle_reward;
  begin
    insert into app.redemptions (business_id, card_id, cycle, actor_id, idempotency_key, threshold_at_redemption, reward_description)
    values (p_business, p_card, v_card.cycle, app.current_user_id(), p_idempotency_key, v_card.cycle_threshold, v_reward);
  exception when unique_violation then
    raise exception 'IDEMPOTENCY_CONFLICT';
  end;

  -- Next cycle: carry over surplus stamps, snapshot the currently active rules (ADR-006).
  select * into v_program from app.loyalty_programs where business_id = p_business and active;
  update app.customer_cards
  set stamp_count = stamp_count - cycle_threshold,
      cycle = cycle + 1,
      program_id = coalesce(v_program.id, program_id),
      cycle_threshold = coalesce(v_program.threshold, cycle_threshold),
      cycle_reward = coalesce(v_program.reward_description, cycle_reward),
      version = version + 1,
      updated_at = now(),
      last_activity_at = now()
  where id = p_card
  returning * into v_card;

  return app.card_json(v_card) || jsonb_build_object('replayed', false, 'redeemedReward', v_reward);
end
$$;

-- ---------------------------------------------------------------------------
-- Owner functions
-- ---------------------------------------------------------------------------

create function app.get_business_settings(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  perform app.require_role(p_business, true);
  select jsonb_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug,
    'brandPrimary', b.brand_primary, 'brandBackground', b.brand_background,
    'logoVersion', case when b.logo is null then null else b.logo_version end,
    'program', jsonb_build_object(
      'rulesVersion', p.rules_version, 'threshold', p.threshold, 'reward', p.reward_description,
      'maxStampsPerAction', p.max_stamps_per_action, 'maxStampsPerDay', p.max_stamps_per_day
    )
  ) into v_result
  from app.businesses b
  left join app.loyalty_programs p on p.business_id = b.id and p.active
  where b.id = p_business;
  return v_result;
end
$$;

create function app.update_branding(p_business uuid, p_name text, p_primary text, p_background text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.require_role(p_business, true);
  update app.businesses
  set name = btrim(p_name), brand_primary = lower(p_primary), brand_background = lower(p_background), updated_at = now()
  where id = p_business;
  perform app.write_audit(p_business, 'business.branding_updated', p_business::text, '{}'::jsonb);
end
$$;

create function app.set_logo(p_business uuid, p_logo bytea, p_mime text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.require_role(p_business, true);
  update app.businesses
  set logo = p_logo, logo_mime = p_mime, logo_version = logo_version + 1, updated_at = now()
  where id = p_business;
  perform app.write_audit(p_business, case when p_logo is null then 'business.logo_removed' else 'business.logo_updated' end,
    p_business::text, jsonb_build_object('bytes', coalesce(octet_length(p_logo), 0)));
end
$$;

-- A program change creates a new rules_version. Running cycles keep their snapshot (ADR-006).
create function app.update_program(p_business uuid, p_threshold integer, p_reward text,
                                   p_max_per_action integer, p_max_per_day integer) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_version integer;
begin
  perform app.require_role(p_business, true);
  -- Serialise concurrent program changes of the same business.
  perform 1 from app.businesses where id = p_business for update;
  select coalesce(max(rules_version), 0) + 1 into v_version from app.loyalty_programs where business_id = p_business;
  update app.loyalty_programs set active = false where business_id = p_business and active;
  insert into app.loyalty_programs (business_id, rules_version, threshold, reward_description,
                                    max_stamps_per_action, max_stamps_per_day, created_by)
  values (p_business, v_version, p_threshold, btrim(p_reward), p_max_per_action, p_max_per_day, app.current_user_id());
  perform app.write_audit(p_business, 'program.updated', p_business::text,
    jsonb_build_object('rulesVersion', v_version, 'threshold', p_threshold,
                       'maxPerAction', p_max_per_action, 'maxPerDay', p_max_per_day));
  return v_version;
end
$$;

create function app.list_team(p_business uuid) returns table (user_id text, email text, name text, role text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_role(p_business, true);
  return query
    select m.user_id, u.email, u.name, m.role, m.status, m.created_at
    from app.memberships m
    join auth."user" u on u.id = m.user_id
    where m.business_id = p_business and m.status <> 'removed'
    order by m.role, u.email;
end
$$;

-- Called by the server right after it created the employee's account.
create function app.add_employee(p_business uuid, p_user_id text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.require_role(p_business, true);
  if exists (select 1 from app.memberships where business_id = p_business and user_id = p_user_id) then
    raise exception 'ALREADY_MEMBER';
  end if;
  insert into app.memberships (business_id, user_id, role, status)
  values (p_business, p_user_id, 'employee', 'active');
  perform app.write_audit(p_business, 'membership.added', p_user_id, jsonb_build_object('role', 'employee'));
end
$$;

-- Owners can suspend, reactivate or remove employees. Takes effect on the next action.
create function app.set_employee_status(p_business uuid, p_user_id text, p_status text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.require_role(p_business, true);
  if p_status not in ('active', 'suspended', 'removed') then
    raise exception 'INVALID_INPUT';
  end if;
  update app.memberships set status = p_status, updated_at = now()
  where business_id = p_business and user_id = p_user_id and role = 'employee';
  if not found then
    raise exception 'MEMBER_NOT_FOUND';
  end if;
  perform app.write_audit(p_business, 'membership.status_changed', p_user_id, jsonb_build_object('status', p_status));
end
$$;

create function app.business_stats(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_role(p_business, true);
  return jsonb_build_object(
    'cardsTotal', (select count(*) from app.customer_cards where business_id = p_business),
    'cardsActive30d', (select count(*) from app.customer_cards where business_id = p_business and last_activity_at >= now() - interval '30 days'),
    'stamps7d', (select coalesce(sum(delta), 0) from app.stamp_transactions where business_id = p_business and created_at >= now() - interval '7 days'),
    'stamps30d', (select coalesce(sum(delta), 0) from app.stamp_transactions where business_id = p_business and created_at >= now() - interval '30 days'),
    'redemptions7d', (select count(*) from app.redemptions where business_id = p_business and created_at >= now() - interval '7 days'),
    'redemptions30d', (select count(*) from app.redemptions where business_id = p_business and created_at >= now() - interval '30 days'),
    'cardsRegistered7d', (select count(*) from app.customer_cards where business_id = p_business and created_at >= now() - interval '7 days')
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Row level security: deny by default, read-only for members.
-- ---------------------------------------------------------------------------

alter table app.businesses enable row level security;
alter table app.platform_admins enable row level security;
alter table app.memberships enable row level security;
alter table app.loyalty_programs enable row level security;
alter table app.customer_cards enable row level security;
alter table app.stamp_transactions enable row level security;
alter table app.redemptions enable row level security;
alter table app.audit_logs enable row level security;
alter table app.rate_limits enable row level security;

create policy businesses_member_read on app.businesses for select to app_runtime
  using (app.member_role(id) is not null);
create policy memberships_read on app.memberships for select to app_runtime
  using (user_id = app.current_user_id() or app.member_role(business_id) = 'owner');
create policy programs_member_read on app.loyalty_programs for select to app_runtime
  using (app.member_role(business_id) is not null);
create policy cards_member_read on app.customer_cards for select to app_runtime
  using (app.member_role(business_id) is not null);
create policy stamps_member_read on app.stamp_transactions for select to app_runtime
  using (app.member_role(business_id) is not null);
create policy redemptions_member_read on app.redemptions for select to app_runtime
  using (app.member_role(business_id) is not null);
create policy audit_owner_read on app.audit_logs for select to app_runtime
  using (app.member_role(business_id) = 'owner');
-- platform_admins, rate_limits: no policy => no access for app_runtime.

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on all tables in schema app from public;
revoke execute on all functions in schema app from public;

grant usage on schema app to app_runtime;
grant select (id, name, slug, brand_primary, brand_background, logo_version, status, created_at) on app.businesses to app_runtime;
grant select on app.memberships, app.loyalty_programs, app.stamp_transactions, app.redemptions, app.audit_logs to app_runtime;
-- token_hash is deliberately not readable.
grant select (id, business_id, program_id, manual_code, stamp_count, cycle, cycle_threshold, cycle_reward,
              status, version, created_at, updated_at, last_activity_at) on app.customer_cards to app_runtime;

grant execute on function
  app.current_user_id(),
  app.member_role(uuid),
  app.get_public_business(text),
  app.get_public_logo(text),
  app.register_card(text, bytea, text),
  app.get_public_card(bytea),
  app.my_businesses(),
  app.find_card(uuid, bytea, text),
  app.add_stamps(uuid, uuid, integer, uuid),
  app.redeem_reward(uuid, uuid, uuid),
  app.get_business_settings(uuid),
  app.update_branding(uuid, text, text, text),
  app.set_logo(uuid, bytea, text),
  app.update_program(uuid, integer, text, integer, integer),
  app.list_team(uuid),
  app.add_employee(uuid, text),
  app.set_employee_status(uuid, text, text),
  app.business_stats(uuid)
to app_runtime;
