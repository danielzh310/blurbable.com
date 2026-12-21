begin;

-- An unconfirmed request is never a subscriber. Its parent opt-out stays
-- in force until the inbox owner explicitly accepts the signed link.
create table waitlist_private.rejoin_requests (
  address_key bytea primary key references waitlist_private.suppressions(address_key) on delete cascade,
  id uuid unique not null default gen_random_uuid(),
  email text not null,
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  sent_at timestamptz
);
create index rejoin_expiry on waitlist_private.rejoin_requests(expires_at);
alter table waitlist_private.rejoin_requests enable row level security;
revoke all on waitlist_private.rejoin_requests from public, anon, authenticated;

-- Keep the old function available during rollout. It reserves the rate-limit
-- buckets and holds the per-address transaction lock through this wrapper.
create function waitlist_private.request_membership(
  network_key bytea, email_key bytea, contact_key bytea, address text, version text
) returns table(retry_after integer, outcome text, receipt_id uuid, recipient text)
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  pending waitlist_private.rejoin_requests%rowtype;
begin
  select * into retry_after, outcome, receipt_id, recipient
    from waitlist_private.join_waitlist(network_key, email_key, contact_key, address, version);
  if outcome = 'unavailable' and exists (
    select from waitlist_private.suppressions where address_key = contact_key
  ) then
    delete from waitlist_private.rejoin_requests
      where address_key = contact_key and expires_at <= now();
    insert into waitlist_private.rejoin_requests (address_key, email)
      values (contact_key, address) on conflict do nothing;
    select * into strict pending from waitlist_private.rejoin_requests
      where address_key = contact_key;
    outcome := 'verify_rejoin';
    -- Concurrent sends and retries share a single provider idempotency key.
    if pending.sent_at is null then
      receipt_id := pending.id;
      recipient := pending.email;
    end if;
  end if;
  return next;
end;
$$;

create function waitlist_private.confirm_rejoin(request_id uuid)
returns table(signup_id uuid, recipient text)
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  pending waitlist_private.rejoin_requests%rowtype;
begin
  select * into pending from waitlist_private.rejoin_requests where id = request_id;
  if not found then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(pending.email), 0));
  delete from waitlist_private.rejoin_requests
    where id = request_id and expires_at > clock_timestamp()
      and not exists (select from waitlist_private.settings where closed_at <= now())
    returning * into pending;
  if not found then return; end if;
  delete from waitlist_private.suppressions where address_key = pending.address_key;
  if not found then return; end if;
  -- All three changes commit together. A failed insert preserves the opt-out.
  return query insert into waitlist_private.signups
    (email, address_key, adult_declared, beta_emails_requested, consent_version,
     requested_at, joined_at, confirmed_at, expires_at)
    values (pending.email, pending.address_key, true, true, 'beta-rejoin-v1',
            pending.requested_at, now(), now(), now() + interval '12 months')
    returning id, email;
end;
$$;

revoke all on function
  waitlist_private.request_membership(bytea, bytea, bytea, text, text),
  waitlist_private.confirm_rejoin(uuid) from public, anon, authenticated;

-- The existing hourly job also clears abandoned verification requests.
create or replace function waitlist_private.cleanup()
returns void language plpgsql security invoker set search_path = pg_catalog as $$
begin
  delete from waitlist_private.rate_limits where expires_at <= now();
  delete from waitlist_private.rejoin_requests where expires_at <= now()
    or exists (select from waitlist_private.settings where closed_at <= now());
  delete from waitlist_private.signups
    where expires_at <= now() or exists (
      select from waitlist_private.settings where closed_at + interval '30 days' <= now()
    );
end;
$$;

commit;
