\set ON_ERROR_STOP on
begin;
set local role service_role;
do $$ begin
 for i in 1..5 loop
 if not hunt_private.consume_recovery_attempt('test',5,900) then raise exception 'Early block'; end if;
 end loop;
 if hunt_private.consume_recovery_attempt('test',5,900) then raise exception 'Limit bypass'; end if;
 update hunt_private.recovery_limits set window_started_at=now()-interval '16 minutes' where bucket_digest='test';
 if not hunt_private.consume_recovery_attempt('test',5,900) then raise exception 'Window did not reset'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','hunt_private.consume_recovery_attempt(text,integer,integer)','EXECUTE') or has_function_privilege('authenticated','hunt_private.consume_recovery_attempt(text,integer,integer)','EXECUTE') then raise exception 'Client limiter privilege'; end if;
end $$;
rollback;
