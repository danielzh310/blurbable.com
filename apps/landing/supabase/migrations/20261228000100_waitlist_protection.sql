begin;

-- One deadline from activation, independent of the original signup dates.
-- The verified_membership constraint prevents any new legacy rows.
alter table waitlist_private.settings
  add column legacy_cleanup_at timestamptz not null default (now() + interval '336 hours');

-- Preserve the existing hourly job and all other expiry rules. Resubmitting
-- a legacy signup clears joined_at and starts a fresh 24-hour challenge.
create or replace function waitlist_private.cleanup()
returns void language plpgsql security invoker set search_path = pg_catalog as $$
begin
  delete from waitlist_private.rate_limits where expires_at <= now();
  delete from waitlist_private.rejoin_requests where expires_at <= now()
    or exists (select from waitlist_private.settings where closed_at <= now());
  delete from waitlist_private.signups
    where expires_at <= now()
      or (joined_at is not null and confirmed_at is null and exists (
        select from waitlist_private.settings where legacy_cleanup_at <= now()
      ))
      or exists (
        select from waitlist_private.settings where closed_at + interval '30 days' <= now()
      );
end;
$$;
revoke all on function waitlist_private.cleanup() from public, anon, authenticated;

-- Live summary for the SQL editor. No new event log or row-level identifiers.
-- Blocked requests are visible in Vercel logs without hitting this database.
create view waitlist_private.signup_monitor with (security_invoker = true) as
  select legacy_cleanup_at,
    (select count(*) from waitlist_private.signups
      where joined_at is not null and confirmed_at is null) as legacy_unverified,
    (select count(*) from waitlist_private.signups
      where joined_at is null and confirmed_at is null and expires_at > now()) as pending,
    (select count(*) from waitlist_private.invitees) as confirmed,
    (select count(*) from waitlist_private.rejoin_requests
      where expires_at > now()) as pending_rejoins,
    (select count(*) from waitlist_private.rate_limits
      where expires_at > now() and attempts >= 3) as active_counters_at_three_or_more,
    case when email_day = (now() at time zone 'utc')::date
      then email_attempts else 0 end as email_attempts_today_utc,
    daily_email_limit
  from waitlist_private.settings;
revoke all on waitlist_private.signup_monitor from public, anon, authenticated;

commit;
