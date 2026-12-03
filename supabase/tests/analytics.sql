begin;
insert into hunt_private.adventures (id,title,active) values ('analytics-test','Analytics regression',true);
select hunt_private.issue_pass('analytics-test','AN-111111','v1:'||repeat('a',32)||':'||repeat('b',64),'internal',null) as pass \gset
select hunt_private.create_session(:'pass',0,repeat('a',64));
set local role hunt_staging_runtime;
do $$
declare
 payload jsonb := jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'session',gen_random_uuid(),
  'kind','adventure_start','at',1700000000000,'version',1,'engine','beta-analytics-1','platform','desktop'));
begin
 if hunt_private.accept_analytics(repeat('b',64),payload) is distinct from false then raise exception 'Invalid token accepted'; end if;
 if hunt_private.accept_analytics(repeat('a',64),payload) is distinct from true
 or hunt_private.accept_analytics(repeat('a',64),payload) is distinct from true then raise exception 'Ingestion failed'; end if;
end $$;
reset role;
do $$
begin
 if (select count(*) from hunt_private.analytics_events) <> 1 then raise exception 'Deduplication failed'; end if;
 if has_function_privilege('anon','hunt_private.accept_analytics(text,jsonb)','EXECUTE')
 or has_function_privilege('authenticated','hunt_private.accept_analytics(text,jsonb)','EXECUTE')
 or has_table_privilege('hunt_staging_runtime','hunt_private.analytics_events','SELECT')
 or has_table_privilege('hunt_staging_runtime','hunt_private.analytics_tester_labels','SELECT')
 or has_table_privilege('service_role','hunt_private.analytics_events','SELECT') then raise exception 'Analytics privilege leak'; end if;
end $$;
rollback;
