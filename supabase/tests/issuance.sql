\set ON_ERROR_STOP on
begin;
insert into hunt_private.adventures values ('lo','Lost Observatory',true),('off','Unavailable',false);
set local role service_role;
select hunt_private.issue_pass('lo','LO-000001','v1:'||repeat('a',32)||':'||repeat('b',64),'purchase','payment-1');
do $$
declare h text := 'v1:'||repeat('a',32)||':'||repeat('b',64);
begin
 if (select count(*) from hunt_private.passes p join hunt_private.progress s on s.pass_id=p.id where p.public_id='LO-000001')<>1 then raise exception 'Missing progress'; end if;
 begin
 perform hunt_private.issue_pass('lo','LO-000002',h,'purchase','payment-1');
 raise exception 'Duplicate payment accepted';
 exception when unique_violation then null; end;
 begin
 perform hunt_private.issue_pass('lo','LO-000001',h,'purchase','payment-2');
 raise exception 'Duplicate ID accepted';
 exception when unique_violation then null; end;
 begin
 perform hunt_private.issue_pass('off','LO-000003',h,'internal');
 raise exception 'Inactive adventure accepted' using errcode='XX000';
 exception when raise_exception then null; end;
 if (select count(*) from hunt_private.passes)<>1 or (select count(*) from hunt_private.progress)<>1 then raise exception 'Unexpected partial records'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','hunt_private.issue_pass(text,text,text,text,text)','EXECUTE') or has_function_privilege('authenticated','hunt_private.issue_pass(text,text,text,text,text)','EXECUTE') then raise exception 'Client issuance privilege'; end if;
end $$;
rollback;
