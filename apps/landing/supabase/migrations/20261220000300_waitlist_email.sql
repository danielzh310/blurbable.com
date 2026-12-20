begin;

-- The original table was created before email confirmation was available.
-- A pending legacy row receives its challenge on the next explicit request.
alter table waitlist_private.signups
  add column challenge uuid,
  add column challenge_until timestamptz,
  add column address_key bytea check (octet_length(address_key) = 32),
  add constraint challenge_pair check ((challenge is null) = (challenge_until is null));

-- After an opt-out retain only a keyed identifier and the time of the request.
create table waitlist_private.suppressions (
  address_key bytea primary key check (octet_length(address_key) = 32),
  opted_out_at timestamptz not null default now()
);

create table waitlist_private.settings (
  singleton boolean primary key default true check (singleton),
  closed_at timestamptz
);
insert into waitlist_private.settings default values;

alter table waitlist_private.suppressions enable row level security;
alter table waitlist_private.settings enable row level security;
revoke all on waitlist_private.suppressions, waitlist_private.settings
  from public, anon, authenticated;

-- A per-address lock serializes retries with unsubscribe across server instances.
create function waitlist_private.request_signup(
  network_key bytea, email_key bytea, contact_key bytea, address text, version text
) returns table(retry_after integer, signup_id uuid, challenge_id uuid, recipient text)
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  entry waitlist_private.signups%rowtype;
begin
  retry_after := waitlist_private.reserve_signup_attempt(network_key, email_key);
  if retry_after > 0 then
    return next;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(address), 0));
  if exists (select from waitlist_private.settings where closed_at <= now())
    or exists (select from waitlist_private.suppressions where address_key = contact_key)
  then
    return next;
    return;
  end if;

  delete from waitlist_private.signups where lower(email) = lower(address) and expires_at <= now();
  insert into waitlist_private.signups as s
    (email, adult_declared, beta_emails_requested, consent_version, address_key, challenge, challenge_until)
    values (address, true, true, version, contact_key, gen_random_uuid(), now() + interval '24 hours')
  on conflict (lower(email)) do update set
    challenge = excluded.challenge,
    challenge_until = least(excluded.challenge_until, s.expires_at),
    address_key = excluded.address_key,
    consent_version = excluded.consent_version
  where s.confirmed_at is null and (s.challenge_until is null or s.challenge_until <= now())
  returning * into entry;

  -- Retries reuse the same challenge and delivery key until the link expires.
  if not found then
    select * into entry from waitlist_private.signups where lower(email) = lower(address);
  end if;
  if entry.confirmed_at is null then
    signup_id := entry.id;
    challenge_id := entry.challenge;
    recipient := entry.email;
  end if;
  return next;
end;
$$;

create function waitlist_private.unsubscribe(signup_id uuid)
returns void language plpgsql security invoker set search_path = pg_catalog as $$
declare
  address text;
begin
  select email into address from waitlist_private.signups where id = signup_id;
  if not found then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(address), 0));
  with removed as (
    delete from waitlist_private.signups where id = signup_id returning address_key
  )
  insert into waitlist_private.suppressions (address_key)
    select address_key from removed on conflict do nothing;
end;
$$;

create function waitlist_private.cleanup()
returns void language plpgsql security invoker set search_path = pg_catalog as $$
begin
  delete from waitlist_private.rate_limits where expires_at <= now();
  delete from waitlist_private.signups
    where expires_at <= now() or exists (
      select from waitlist_private.settings where closed_at + interval '30 days' <= now()
    );
end;
$$;

revoke all on function waitlist_private.request_signup(bytea, bytea, bytea, text, text),
  waitlist_private.unsubscribe(uuid), waitlist_private.cleanup()
  from public, anon, authenticated;

commit;
