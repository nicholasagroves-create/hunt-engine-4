begin;
create function hunt_private.issue_pass(p_adventure text,p_public_id text,p_pin_hash text,p_source text,p_payment_ref text default null)
returns uuid language plpgsql security invoker set search_path = pg_catalog,hunt_private as $$
declare v_id uuid;
begin
 if p_source not in ('purchase','internal') then raise exception 'Unsupported issuance source'; end if;
 if p_public_id !~ '^[A-Z]{2,8}-[0-9]{6}$' or p_pin_hash !~ '^v1:[a-f0-9]{32}:[a-f0-9]{64}$' then raise exception 'Invalid credential format'; end if;
 perform 1 from hunt_private.adventures where id=p_adventure and active for share;
 if not found then raise exception 'Adventure unavailable'; end if;
 insert into hunt_private.passes(adventure_id,public_id,pin_hash,source,payment_ref)
 values(p_adventure,p_public_id,p_pin_hash,p_source,p_payment_ref) returning id into v_id;
 insert into hunt_private.progress(pass_id) values(v_id);
 return v_id;
end $$;
revoke all on function hunt_private.issue_pass(text,text,text,text,text) from public,anon,authenticated;
grant execute on function hunt_private.issue_pass(text,text,text,text,text) to service_role;
commit;
