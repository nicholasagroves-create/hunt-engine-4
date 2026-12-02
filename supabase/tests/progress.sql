\set ON_ERROR_STOP on
begin;
insert into hunt_private.adventures values ('save-test','Save test',true);
set local role service_role;
do $$
declare p uuid; a text:=repeat('a',64); b text:=repeat('b',64);
begin
 p:=hunt_private.issue_pass('save-test','SV-000001','v1:'||repeat('a',32)||':'||repeat('b',64),'internal');
 perform hunt_private.create_session(p,0,a);
 if (select revision from hunt_private.load_progress(a)) is distinct from 0::bigint then raise exception 'Initial revision incorrect'; end if;
 if hunt_private.save_progress(a,0,'{"solved":["one"]}') is distinct from 1::bigint then raise exception 'Save failed'; end if;
 if hunt_private.save_progress(a,0,'{}') is not null then raise exception 'Stale write accepted'; end if;
 if (select state from hunt_private.load_progress(a)) is distinct from '{"solved":["one"]}'::jsonb then raise exception 'Progress lost'; end if;
 perform hunt_private.create_session(p,0,b);
 if hunt_private.save_progress(a,1,'{}') is not null then raise exception 'Old session wrote'; end if;
 if exists(select 1 from hunt_private.load_progress(a)) then raise exception 'Old session read'; end if;
 if (select revision from hunt_private.load_progress(b)) is distinct from 1::bigint then raise exception 'Recovery failed'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','hunt_private.save_progress(text,bigint,jsonb)','EXECUTE') or has_function_privilege('authenticated','hunt_private.load_progress(text)','EXECUTE') then raise exception 'Client progress privilege'; end if;
end $$;
rollback;
