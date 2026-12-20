begin;

-- Each bucket is a server-keyed digest. No raw address or network goes here.
create table waitlist_private.rate_limits (
  bucket bytea primary key check (octet_length(bucket) = 32),
  attempts integer not null check (attempts > 0),
  expires_at timestamptz not null
);

create index rate_limits_expiry on waitlist_private.rate_limits (expires_at);
alter table waitlist_private.rate_limits enable row level security;
revoke all on waitlist_private.rate_limits from public, anon, authenticated;

-- Always take the network lock first. Once it is full, rotating email addresses
-- cannot create extra buckets. A rejected attempt never extends the window.
create function waitlist_private.reserve_signup_attempt(network_key bytea, email_key bytea)
returns integer
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  rule record;
  retry_at timestamptz;
begin
  for rule in
    select * from (values
      (1, network_key, 10, interval '10 minutes'),
      (2, email_key, 3, interval '1 hour')
    ) as limits(priority, key, maximum, duration)
    order by priority
  loop
    insert into waitlist_private.rate_limits as current_limit (bucket, attempts, expires_at)
    values (rule.key, 1, now() + rule.duration)
    on conflict (bucket) do update set
      attempts = case when current_limit.expires_at <= now()
                      then 1 else current_limit.attempts + 1 end,
      expires_at = case when current_limit.expires_at <= now()
                        then excluded.expires_at else current_limit.expires_at end
    where current_limit.expires_at <= now() or current_limit.attempts < rule.maximum;

    if not found then
      select expires_at into retry_at
      from waitlist_private.rate_limits where bucket = rule.key;
      return greatest(1, ceil(extract(epoch from retry_at - now()))::integer);
    end if;
  end loop;

  -- Bound cleanup work per accepted request and skip buckets in active use.
  delete from waitlist_private.rate_limits where bucket in (
    select bucket from waitlist_private.rate_limits
    where expires_at <= now() order by expires_at limit 32 for update skip locked
  );
  return 0;
end;
$$;

revoke all on function waitlist_private.reserve_signup_attempt(bytea, bytea)
  from public, anon, authenticated;

commit;
