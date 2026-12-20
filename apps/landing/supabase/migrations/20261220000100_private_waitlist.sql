-- Run as the database owner. Keep this schema outside Supabase's exposed schemas.
begin;

create schema if not exists waitlist_private;
revoke all on schema waitlist_private from public, anon, authenticated;

create table waitlist_private.signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  adult_declared boolean not null check (adult_declared),
  beta_emails_requested boolean not null check (beta_emails_requested),
  consent_version text not null check (length(trim(consent_version)) > 0),
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  expires_at timestamptz not null default (now() + interval '30 days'),

  constraint email_format check (
    length(email) <= 254 and
    email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  ),
  constraint valid_confirmation check (
    confirmed_at is null or confirmed_at >= requested_at
  ),
  constraint valid_expiry check (
    expires_at > coalesce(confirmed_at, requested_at) and
    expires_at <= coalesce(confirmed_at + interval '12 months', requested_at + interval '30 days')
  )
);

-- Concurrent requests for the same address must share one record.
create unique index signups_email_unique on waitlist_private.signups (lower(email));
create index signups_expiry on waitlist_private.signups (expires_at);

-- No client policies. Only a trusted backend should handle waitlist entries.
alter table waitlist_private.signups enable row level security;
revoke all on table waitlist_private.signups from public, anon, authenticated;

commit;

-- The SQL Editor should show two rows with both checks true.
select
  client_role,
  relrowsecurity as rls_enabled,
  not has_schema_privilege(client_role, 'waitlist_private', 'usage')
    and not has_table_privilege(client_role, oid, 'select,insert,update,delete')
    as client_blocked
from pg_class
cross join (values ('anon'::name), ('authenticated'::name)) as clients(client_role)
where oid = 'waitlist_private.signups'::regclass;
