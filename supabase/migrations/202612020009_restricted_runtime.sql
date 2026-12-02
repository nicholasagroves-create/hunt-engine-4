-- Staging only. Apply as the existing function/table owner after review.
-- Runtime login password is provisioned separately, never in source control.
begin;
create role hunt_staging_runtime nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema hunt_private to hunt_staging_runtime;
revoke all on all tables in schema hunt_private from hunt_staging_runtime;
create function hunt_private.lookup_recovery_pass(p_public_id text)
returns table(id uuid, pin_hash text, device_epoch bigint, revoked_at timestamptz)
language sql security definer set search_path=pg_catalog,hunt_private as $$
 select p.id,p.pin_hash,p.device_epoch,p.revoked_at
 from hunt_private.passes p where p.public_id=p_public_id
$$;
alter function hunt_private.issue_pass(text,text,text,text,text) security definer;
alter function hunt_private.issue_pass(text,text,text,text,text) set search_path=pg_catalog,hunt_private;
alter function hunt_private.consume_recovery_attempt(text,integer,integer) security definer;
alter function hunt_private.consume_recovery_attempt(text,integer,integer) set search_path=pg_catalog,hunt_private;
alter function hunt_private.create_session(uuid,bigint,text) security definer;
alter function hunt_private.create_session(uuid,bigint,text) set search_path=pg_catalog,hunt_private;
alter function hunt_private.transfer_device(uuid,bigint,text) security definer;
alter function hunt_private.transfer_device(uuid,bigint,text) set search_path=pg_catalog,hunt_private;
alter function hunt_private.validate_session(text) security definer;
alter function hunt_private.validate_session(text) set search_path=pg_catalog,hunt_private;
alter function hunt_private.redeem_campaign(text,text,text,text,uuid) security definer;
alter function hunt_private.redeem_campaign(text,text,text,text,uuid) set search_path=pg_catalog,hunt_private;
alter function hunt_private.load_progress(text) security definer;
alter function hunt_private.load_progress(text) set search_path=pg_catalog,hunt_private;
alter function hunt_private.save_progress(text,bigint,jsonb) security definer;
alter function hunt_private.save_progress(text,bigint,jsonb) set search_path=pg_catalog,hunt_private;
revoke all on all functions in schema hunt_private from hunt_staging_runtime;
revoke all on function hunt_private.issue_pass(text,text,text,text,text) from public,anon,authenticated;
grant execute on function hunt_private.issue_pass(text,text,text,text,text) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.consume_recovery_attempt(text,integer,integer) from public,anon,authenticated;
grant execute on function hunt_private.consume_recovery_attempt(text,integer,integer) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.create_session(uuid,bigint,text) from public,anon,authenticated;
grant execute on function hunt_private.create_session(uuid,bigint,text) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.transfer_device(uuid,bigint,text) from public,anon,authenticated;
grant execute on function hunt_private.transfer_device(uuid,bigint,text) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.validate_session(text) from public,anon,authenticated;
grant execute on function hunt_private.validate_session(text) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.redeem_campaign(text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function hunt_private.redeem_campaign(text,text,text,text,uuid) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.load_progress(text) from public,anon,authenticated;
grant execute on function hunt_private.load_progress(text) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.save_progress(text,bigint,jsonb) from public,anon,authenticated;
grant execute on function hunt_private.save_progress(text,bigint,jsonb) to hunt_staging_runtime,service_role;
revoke all on function hunt_private.lookup_recovery_pass(text) from public,anon,authenticated;
grant execute on function hunt_private.lookup_recovery_pass(text) to hunt_staging_runtime,service_role;
commit;
