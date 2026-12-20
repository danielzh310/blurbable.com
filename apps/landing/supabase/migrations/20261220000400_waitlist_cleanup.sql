begin;

create extension if not exists pg_cron with schema pg_catalog;

-- Enforce expiry even during periods with no new requests.
select cron.schedule(
  'blurbable-waitlist-cleanup',
  '0 * * * *',
  'select waitlist_private.cleanup()'
);

commit;
