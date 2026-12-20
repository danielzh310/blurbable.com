begin;

-- Joining records a form submission. Only the original email verification
-- flow can set confirmed_at. Existing requests keep their original expiry.
alter table waitlist_private.signups
  add column joined_at timestamptz,
  add column receipt_sent_at timestamptz,
  drop constraint valid_expiry,
  add constraint valid_expiry check (
    expires_at > coalesce(joined_at, confirmed_at, requested_at) and
    expires_at <= coalesce(
      joined_at + interval '12 months',
      confirmed_at + interval '12 months',
      requested_at + interval '30 days'
    )
  );

-- Older deployments can still receive requests while a preview is running.
-- Never let them issue a second challenge for a direct signup.
create function waitlist_private.keep_joined_signup()
returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if old.joined_at is not null and new.challenge is not null then
    return null;
  end if;
  return new;
end;
$$;
create trigger keep_joined_signup before update of challenge on waitlist_private.signups
  for each row execute function waitlist_private.keep_joined_signup();

create function waitlist_private.join_waitlist(
  network_key bytea, email_key bytea, contact_key bytea, address text, version text
) returns table(retry_after integer, outcome text, receipt_id uuid, recipient text)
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
  if exists (select from waitlist_private.settings where closed_at <= now()) then
    outcome := 'closed';
  elsif exists (select from waitlist_private.suppressions where address_key = contact_key) then
    outcome := 'unavailable';
  else
    delete from waitlist_private.signups where lower(email) = lower(address) and expires_at <= now();
    insert into waitlist_private.signups as s
      (email, adult_declared, beta_emails_requested, consent_version, address_key, joined_at, expires_at)
      values (address, true, true, version, contact_key, now(), now() + interval '12 months')
    on conflict (lower(email)) do update set
      joined_at = excluded.joined_at,
      expires_at = excluded.expires_at,
      consent_version = excluded.consent_version,
      address_key = excluded.address_key,
      challenge = null, challenge_until = null
    where s.joined_at is null and s.confirmed_at is null
    returning * into entry;

    if not found then
      select * into strict entry from waitlist_private.signups where lower(email) = lower(address);
    end if;
    outcome := 'joined';
    -- A retry uses the same delivery key. Never refresh the retention clock.
    if entry.receipt_sent_at is null and entry.joined_at > now() - interval '24 hours' then
      receipt_id := entry.id;
      recipient := entry.email;
    end if;
  end if;
  return next;
end;
$$;

revoke all on function waitlist_private.keep_joined_signup(),
  waitlist_private.join_waitlist(bytea, bytea, bytea, text, text)
  from public, anon, authenticated;

commit;
