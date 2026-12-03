\set ON_ERROR_STOP on
begin;
insert into hunt_private.adventures values ('test','Test',true);
insert into hunt_private.campaigns(id,adventure_id,name,code_digest,billing_mode) values ('00000000-0000-0000-0000-000000000001','test','Test','digest','complimentary');
insert into hunt_private.passes(id,adventure_id,public_id,pin_hash,source,campaign_id) values ('00000000-0000-0000-0000-000000000002','test','TEST-1','hash','campaign','00000000-0000-0000-0000-000000000001');
insert into hunt_private.progress(pass_id) values ('00000000-0000-0000-0000-000000000002');
do $$
declare r record; role_name text;
begin
for r in select c.oid,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='hunt_private' and c.relkind='r' loop
 if not r.relrowsecurity then raise exception 'RLS missing: %',r.relname; end if;
 foreach role_name in array array['anon','authenticated'] loop
 if has_schema_privilege(role_name,'hunt_private','USAGE') or has_table_privilege(role_name,r.oid,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'Client privilege: % %',role_name,r.relname; end if;
 end loop;
end loop;
if (select count(*) from pg_tables where schemaname='hunt_private' and tablename not in ('analytics_events','analytics_tester_labels')) <> 7 then raise exception 'Wrong table count'; end if;
begin
 insert into hunt_private.passes(adventure_id,public_id,pin_hash,source) values ('test','TEST-2','hash','purchase');
 raise exception 'Missing payment accepted';
exception when check_violation then null; end;
begin
 update hunt_private.progress set revision=-1;
 raise exception 'Negative revision accepted';
exception when check_violation then null; end;
begin
 update hunt_private.progress set state='[]';
 raise exception 'Invalid state accepted';
exception when check_violation then null; end;
begin
 insert into hunt_private.passes(adventure_id,public_id,pin_hash,source) values ('test','TEST-1','hash','internal');
 raise exception 'Duplicate ID accepted';
exception when unique_violation then null; end;
end $$;
set local role anon;
do $$ begin
 begin perform * from hunt_private.passes; raise exception 'Anonymous read succeeded'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform * from hunt_private.progress; raise exception 'Authenticated read succeeded'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
select count(*) from hunt_private.passes;
reset role;
rollback;
