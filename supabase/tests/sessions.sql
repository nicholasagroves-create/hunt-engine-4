\set ON_ERROR_STOP on
begin;
insert into hunt_private.adventures values ('session-test','Session test',true);
set local role service_role;
do $$
declare p uuid; a text:=repeat('a',64); b text:=repeat('b',64);
begin
 p:=hunt_private.issue_pass('session-test','ST-000001','v1:'||repeat('a',32)||':'||repeat('b',64),'internal');
 if hunt_private.create_session(p,0,a) is null then raise exception 'Session not created'; end if;
 if not exists(select 1 from hunt_private.validate_session(a)) then raise exception 'Valid session rejected'; end if;
 if hunt_private.create_session(p,1,b) is not null then raise exception 'Wrong epoch accepted'; end if;
 if hunt_private.create_session(p,0,b) is null then raise exception 'Replacement failed'; end if;
 if exists(select 1 from hunt_private.validate_session(a)) then raise exception 'Old session valid'; end if;
 if not exists(select 1 from hunt_private.validate_session(b)) then raise exception 'Replacement invalid'; end if;
 update hunt_private.sessions set expires_at=now()-interval '1 second' where token_digest=b;
 if exists(select 1 from hunt_private.validate_session(b)) then raise exception 'Expired session valid'; end if;
 update hunt_private.passes set revoked_at=now() where id=p;
 if hunt_private.create_session(p,0,a) is not null then raise exception 'Revoked pass accepted'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','hunt_private.validate_session(text)','EXECUTE') or has_function_privilege('authenticated','hunt_private.create_session(uuid,bigint,text)','EXECUTE') then raise exception 'Client session privilege'; end if;
end $$;
rollback;
