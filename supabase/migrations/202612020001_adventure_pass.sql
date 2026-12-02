begin;
create schema if not exists hunt_private;
revoke all on schema hunt_private from public, anon, authenticated;
create table hunt_private.adventures (
 id text primary key, title text not null, active boolean not null default false
);
create table hunt_private.campaigns (
 id uuid primary key default gen_random_uuid(), adventure_id text not null references hunt_private.adventures(id),
 name text not null, code_digest text not null unique, enabled boolean not null default true,
 expires_at timestamptz, max_redemptions integer check(max_redemptions > 0),
 billing_mode text not null check(billing_mode in ('complimentary','flat','per_redemption')),
 rate_minor bigint not null default 0 check(rate_minor >= 0), currency text not null default 'USD',
 partner_ref text, created_at timestamptz not null default now(), unique(id,adventure_id)
);
create table hunt_private.passes (
 id uuid primary key default gen_random_uuid(), adventure_id text not null references hunt_private.adventures(id),
 public_id text not null unique, pin_hash text not null,
 source text not null check(source in ('purchase','campaign','internal')),
 campaign_id uuid, payment_ref text unique, issued_at timestamptz not null default now(),
 revoked_at timestamptz, device_epoch bigint not null default 0 check(device_epoch >= 0),
 foreign key(campaign_id,adventure_id) references hunt_private.campaigns(id,adventure_id),
 check((source='campaign')=(campaign_id is not null)),
 check((source='purchase')=(payment_ref is not null))
);
create index passes_campaign_idx on hunt_private.passes(campaign_id);
create table hunt_private.progress (
 pass_id uuid primary key references hunt_private.passes(id), revision bigint not null default 0 check(revision>=0),
 state jsonb not null default '{}'::jsonb check(jsonb_typeof(state)='object'),
 updated_at timestamptz not null default now()
);
create table hunt_private.sessions (
 id uuid primary key default gen_random_uuid(), pass_id uuid not null references hunt_private.passes(id),
 token_digest text not null unique, device_epoch bigint not null, expires_at timestamptz not null,
 revoked_at timestamptz, created_at timestamptz not null default now()
);
create index sessions_pass_idx on hunt_private.sessions(pass_id);
create table hunt_private.redemptions (
 pass_id uuid primary key references hunt_private.passes(id), request_id uuid not null unique,
 rate_minor bigint not null check(rate_minor>=0), currency text not null,
 created_at timestamptz not null default now()
);
create table hunt_private.recovery_limits (
 bucket_digest text primary key, attempts integer not null default 0 check(attempts>=0),
 window_started_at timestamptz not null default now(), blocked_until timestamptz
);
alter table hunt_private.adventures enable row level security;
alter table hunt_private.campaigns enable row level security;
alter table hunt_private.passes enable row level security;
alter table hunt_private.progress enable row level security;
alter table hunt_private.sessions enable row level security;
alter table hunt_private.redemptions enable row level security;
alter table hunt_private.recovery_limits enable row level security;
revoke all on all tables in schema hunt_private from public, anon, authenticated;
grant usage on schema hunt_private to service_role;
grant select,insert,update,delete on all tables in schema hunt_private to service_role;
commit;
