begin;
create function hunt_private.create_session(p_pass uuid,p_epoch bigint,p_digest text)
returns timestamptz language plpgsql security invoker set search_path=pg_catalog,hunt_private as $$
declare expiry timestamptz := clock_timestamp()+interval '30 days';
begin
 if p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then raise exception 'Invalid digest'; end if;
 perform 1 from hunt_private.passes where id=p_pass and device_epoch=p_epoch and revoked_at is null for update;
 if not found then return null; end if;
 update hunt_private.sessions set revoked_at=clock_timestamp() where pass_id=p_pass and revoked_at is null;
 insert into hunt_private.sessions(pass_id,token_digest,device_epoch,expires_at) values(p_pass,p_digest,p_epoch,expiry);
 return expiry;
end $$;
create function hunt_private.validate_session(p_digest text)
returns table(pass_id uuid, adventure_id text, device_epoch bigint, expires_at timestamptz)
language sql security invoker set search_path=pg_catalog,hunt_private as $$
 select p.id,p.adventure_id,p.device_epoch,s.expires_at from hunt_private.sessions s join hunt_private.passes p on p.id=s.pass_id
 where s.token_digest=p_digest and s.revoked_at is null and p.revoked_at is null and s.device_epoch=p.device_epoch and s.expires_at>clock_timestamp()
$$;
revoke all on function hunt_private.create_session(uuid,bigint,text),hunt_private.validate_session(text) from public,anon,authenticated;
grant execute on function hunt_private.create_session(uuid,bigint,text),hunt_private.validate_session(text) to service_role;
commit;
