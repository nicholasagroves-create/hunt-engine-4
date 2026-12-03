begin;
create table hunt_private.analytics_events (
 pass_id uuid not null references hunt_private.passes(id),
 event_id uuid not null,
 session_id uuid not null,
 attempt_id uuid,
 kind text not null check (length(kind) <= 32),
 content_id text check (content_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$'),
 occurred_at timestamptz not null,
 received_at timestamptz not null default clock_timestamp(),
 active_ms integer check (active_ms between 0 and 60000),
 game_version integer not null,
 engine_version text not null,
 platform text not null,
 detail text,
 primary key(pass_id,event_id)
);
create unique index analytics_pass_lifecycle_idx on hunt_private.analytics_events(pass_id,kind)
 where kind in ('adventure_start','adventure_complete');
create index analytics_pass_time_idx on hunt_private.analytics_events(pass_id,occurred_at,event_id);
create table hunt_private.analytics_tester_labels (
 pass_id uuid primary key references hunt_private.passes(id),
 label text not null check (length(label) between 1 and 80)
);
alter table hunt_private.analytics_events enable row level security;
alter table hunt_private.analytics_tester_labels enable row level security;
revoke all on hunt_private.analytics_events, hunt_private.analytics_tester_labels
 from public, anon, authenticated, service_role, hunt_staging_runtime;

create function hunt_private.accept_analytics(p_token_digest text,p_events jsonb)
returns boolean language plpgsql security definer set search_path=pg_catalog,hunt_private as $$
declare owner_id uuid;
begin
 if jsonb_typeof(p_events) is distinct from 'array' then return false; end if;
 if jsonb_array_length(p_events) not between 1 and 40 then
  return false;
 end if;
 select pass_id into owner_id from hunt_private.validate_session(p_token_digest);
 if owner_id is null then return false; end if;
 insert into hunt_private.analytics_events(pass_id,event_id,session_id,attempt_id,kind,content_id,occurred_at,active_ms,game_version,engine_version,platform,detail)
 select owner_id,x.id,x.session,x.attempt,x.kind,x.content,
  least(to_timestamp(x."at"/1000.0),clock_timestamp()),x.ms,x.version,x.engine,x.platform,x.detail
 from jsonb_to_recordset(p_events) as x(
  id uuid,session uuid,attempt uuid,kind text,content text,"at" bigint,ms integer,version integer,engine text,platform text,detail text
 )
 on conflict do nothing;
 return true;
end $$;
revoke all on function hunt_private.accept_analytics(text,jsonb) from public,anon,authenticated;
grant execute on function hunt_private.accept_analytics(text,jsonb) to hunt_staging_runtime;
commit;
