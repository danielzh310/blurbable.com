begin;

-- A single atomic budget for all waitlist deliveries sharing this database.
-- Set daily_email_limit to zero to pause sends. Never refund uncertain sends.
alter table waitlist_private.settings
  add column daily_email_limit integer not null default 90 check (daily_email_limit >= 0),
  add column email_day date,
  add column email_attempts integer not null default 0 check (email_attempts >= 0);

create function waitlist_private.reserve_email()
returns boolean language sql security invoker set search_path = pg_catalog as $$
  with reserved as (
    update waitlist_private.settings
    set email_attempts = case when email_day = (now() at time zone 'utc')::date
          then email_attempts + 1 else 1 end,
        email_day = (now() at time zone 'utc')::date
    where singleton and (closed_at is null or closed_at > now())
      and daily_email_limit > 0
      and (email_day is distinct from (now() at time zone 'utc')::date
           or email_attempts < daily_email_limit)
    returning 1
  )
  select exists(select from reserved);
$$;

-- Distinct keyed buckets for each action. A rejected attempt never extends a window.
create function waitlist_private.reserve_link_attempt(network_key bytea)
returns integer language plpgsql security invoker set search_path = pg_catalog as $$
declare
  retry_at timestamptz;
begin
  insert into waitlist_private.rate_limits as current_limit (bucket, attempts, expires_at)
    values (network_key, 1, now() + interval '10 minutes')
  on conflict (bucket) do update set
    attempts = case when current_limit.expires_at <= now()
                    then 1 else current_limit.attempts + 1 end,
    expires_at = case when current_limit.expires_at <= now()
                      then excluded.expires_at else current_limit.expires_at end
  where current_limit.expires_at <= now() or current_limit.attempts < 20;
  if found then return 0; end if;
  select expires_at into retry_at from waitlist_private.rate_limits where bucket = network_key;
  return greatest(1, ceil(extract(epoch from retry_at - now()))::integer);
end;
$$;

-- Retire direct enrollment. Existing records and signed opt-outs keep their IDs.
-- NOT VALID leaves pre-migration rows intact while enforcing all new writes.
drop function waitlist_private.request_membership(bytea, bytea, bytea, text, text);
drop function waitlist_private.join_waitlist(bytea, bytea, bytea, text, text);
drop trigger keep_joined_signup on waitlist_private.signups;
drop function waitlist_private.keep_joined_signup();
alter table waitlist_private.signups
  add column verification_sent_at timestamptz,
  add constraint verified_membership check (joined_at is null or confirmed_at is not null) not valid;

-- Invitations must only use verified, current addresses.
create view waitlist_private.invitees with (security_invoker = true) as
  select id, email from waitlist_private.signups s
  where confirmed_at is not null and expires_at > now()
    and not exists (select from waitlist_private.settings where closed_at <= now())
    and not exists (select from waitlist_private.suppressions where address_key = s.address_key);
revoke all on waitlist_private.invitees from public, anon, authenticated;

create function waitlist_private.request_verified_membership(
  network_key bytea, email_key bytea, contact_key bytea, address text, version text
) returns table(retry_after integer, outcome text, request_id uuid, challenge_id uuid, recipient text)
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  entry waitlist_private.signups%rowtype;
  pending waitlist_private.rejoin_requests%rowtype;
begin
  retry_after := waitlist_private.reserve_signup_attempt(network_key, email_key);
  if retry_after > 0 then return next; return; end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(address), 0));
  if exists (select from waitlist_private.settings where closed_at <= now()) then
    outcome := 'closed';
  elsif not exists (
    select from waitlist_private.settings where daily_email_limit > 0
      and (email_day is distinct from (now() at time zone 'utc')::date
           or email_attempts < daily_email_limit)
  ) then
    outcome := 'budget';
  elsif exists (select from waitlist_private.suppressions where address_key = contact_key) then
    -- Keep the suppression in place until confirm_rejoin consumes the signed link.
    delete from waitlist_private.rejoin_requests
      where address_key = contact_key and expires_at <= now();
    insert into waitlist_private.rejoin_requests (address_key, email)
      values (contact_key, address) on conflict do nothing;
    select * into strict pending from waitlist_private.rejoin_requests
      where address_key = contact_key;
    outcome := 'rejoin';
    if pending.sent_at is null then
      request_id := pending.id;
      recipient := pending.email;
    end if;
  else
    delete from waitlist_private.signups where lower(email) = lower(address) and expires_at <= now();
    insert into waitlist_private.signups as s
      (email, adult_declared, beta_emails_requested, consent_version, address_key,
       challenge, challenge_until, expires_at)
    values (address, true, true, version, contact_key, gen_random_uuid(),
            now() + interval '24 hours', now() + interval '24 hours')
    on conflict (lower(email)) do update set
      requested_at = excluded.requested_at, joined_at = null, receipt_sent_at = null,
      consent_version = excluded.consent_version, address_key = excluded.address_key,
      challenge = excluded.challenge, challenge_until = excluded.challenge_until,
      expires_at = excluded.expires_at, verification_sent_at = null
    where s.confirmed_at is null and (s.challenge_until is null or s.challenge_until <= now());
    select * into strict entry from waitlist_private.signups where lower(email) = lower(address);
    if entry.confirmed_at is not null then
      outcome := 'existing';
    else
      outcome := 'confirm';
      if entry.verification_sent_at is null then
        request_id := entry.id;
        challenge_id := entry.challenge;
        recipient := entry.email;
      end if;
    end if;
  end if;
  return next;
end;
$$;

revoke all on function waitlist_private.reserve_email(),
  waitlist_private.reserve_link_attempt(bytea),
  waitlist_private.request_verified_membership(bytea, bytea, bytea, text, text)
  from public, anon, authenticated;

commit;
