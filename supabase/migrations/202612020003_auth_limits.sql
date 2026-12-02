begin;
create function hunt_private.consume_recovery_attempt(p_bucket text,p_limit integer,p_window_seconds integer)
returns boolean language plpgsql security invoker set search_path=pg_catalog,hunt_private as $$
declare n integer; t timestamptz := clock_timestamp();
begin
 if p_bucket is null or p_limit is null or p_window_seconds is null or p_limit<1 or p_window_seconds<1 then raise exception 'Invalid limit'; end if;
 insert into hunt_private.recovery_limits as r(bucket_digest,attempts,window_started_at)
 values(p_bucket,1,t)
 on conflict(bucket_digest) do update set
 attempts=case when r.window_started_at+make_interval(secs=>p_window_seconds)<=t then 1 else least(r.attempts::bigint+1,2147483647)::integer end,
 window_started_at=case when r.window_started_at+make_interval(secs=>p_window_seconds)<=t then t else r.window_started_at end
 returning attempts into n;
 return n<=p_limit;
end $$;
revoke all on function hunt_private.consume_recovery_attempt(text,integer,integer) from public,anon,authenticated;
grant execute on function hunt_private.consume_recovery_attempt(text,integer,integer) to service_role;
commit;
