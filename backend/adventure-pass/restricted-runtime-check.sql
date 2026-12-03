-- Run as staging administrator after migration 009, before enabling login.
begin;
set local role hunt_staging_runtime;
do $$
declare f record; t record; n integer;
begin
 if current_user <> 'hunt_staging_runtime' then raise exception 'Wrong role'; end if;
 if pg_has_role(current_user,'service_role','MEMBER') then raise exception 'Broad role membership'; end if;
 for t in select oid,relname from pg_class where relnamespace='hunt_private'::regnamespace and relkind in ('r','p') loop
  if has_table_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'Direct table access: %',t.relname; end if;
 end loop;
 select count(*) into n from pg_proc where pronamespace='hunt_private'::regnamespace and has_function_privilege(current_user,oid,'EXECUTE');
 if n<>11 then raise exception 'Unexpected executable function count: %',n; end if;
 perform * from hunt_private.lookup_recovery_pass('ZZ-000000');
 perform hunt_private.redeem_beta_pass(repeat('0',64),'LO-000000','v1:'||repeat('0',32)||':'||repeat('0',64),gen_random_uuid());
 perform * from hunt_private.validate_session(repeat('0',64));
 begin
  perform 1 from hunt_private.passes;
  raise exception 'Direct read unexpectedly succeeded';
 exception when insufficient_privilege then null;
 end;
 begin
  update hunt_private.passes set device_epoch=device_epoch where false;
  raise exception 'Direct write unexpectedly succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
