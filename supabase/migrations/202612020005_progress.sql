begin;
create function hunt_private.load_progress(p_digest text)
returns table(revision bigint,state jsonb,updated_at timestamptz)
language sql security invoker set search_path=pg_catalog,hunt_private as $$
 select s.revision,s.state,s.updated_at from hunt_private.progress s join hunt_private.validate_session(p_digest) v on v.pass_id=s.pass_id
$$;
-- Internal primitive only: engine-specific monotonic progression validation must precede writes.
create function hunt_private.save_progress(p_digest text,p_revision bigint,p_state jsonb)
returns bigint language plpgsql security invoker set search_path=pg_catalog,hunt_private as $$
declare pid uuid; next_revision bigint;
begin
 if p_revision is null or p_revision<0 or p_state is null or jsonb_typeof(p_state)<>'object' or octet_length(p_state::text)>1048576 then raise exception 'Invalid progress'; end if;
 select v.pass_id into pid from hunt_private.validate_session(p_digest) v;
 if not found then return null; end if;
 perform 1 from hunt_private.passes where id=pid for update;
 if not exists(select 1 from hunt_private.validate_session(p_digest) v where v.pass_id=pid) then return null; end if;
 update hunt_private.progress set state=p_state,revision=revision+1,updated_at=clock_timestamp()
 where pass_id=pid and revision=p_revision returning revision into next_revision;
 return next_revision;
end $$;
revoke all on function hunt_private.load_progress(text),hunt_private.save_progress(text,bigint,jsonb) from public,anon,authenticated;
grant execute on function hunt_private.load_progress(text),hunt_private.save_progress(text,bigint,jsonb) to service_role;
commit;
