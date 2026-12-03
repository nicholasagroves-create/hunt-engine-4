begin;
insert into hunt_private.adventures (id,title,active) values ('lost-observatory','Isolated beta fixture',true);
insert into hunt_private.campaigns (adventure_id,name,code_digest,max_redemptions,billing_mode,expires_at)
values ('lost-observatory','Complimentary','beta-fixture',1,'complimentary',null),
       ('lost-observatory','Billable','billable-fixture',1,'per_redemption',null),
       ('lost-observatory','Expired','expired-fixture',1,'complimentary',clock_timestamp()-interval '1 second');

set local role hunt_staging_runtime;
do $$
declare
  first_attempt uuid := gen_random_uuid();
  pin text := 'v1:'||repeat('a',32)||':'||repeat('b',64);
begin
 if hunt_private.redeem_beta_pass('beta-fixture','LO-111111',pin,first_attempt) is distinct from 'LO-111111' then
  raise exception 'Complimentary issuance failed';
 end if;
 if hunt_private.redeem_beta_pass('beta-fixture','LO-222222',pin,first_attempt) is distinct from 'LO-111111' then
  raise exception 'Retry failed at campaign cap';
 end if;
 if hunt_private.redeem_beta_pass('beta-fixture','LO-222222','v1:'||repeat('c',32)||':'||repeat('d',64),first_attempt) is not null
    or hunt_private.redeem_beta_pass('beta-fixture','LO-222222',pin,gen_random_uuid()) is not null
    or hunt_private.redeem_beta_pass('billable-fixture','LO-333333',pin,gen_random_uuid()) is not null
    or hunt_private.redeem_beta_pass('expired-fixture','LO-444444',pin,gen_random_uuid()) is not null then
  raise exception 'Unavailable campaign or invalid retry issued a pass';
 end if;
end
$$;
reset role;
do $$
begin
 if (select count(*) from hunt_private.redemptions) <> 1
    or (select count(*) from hunt_private.passes) <> 1
    or (select count(*) from hunt_private.progress) <> 1
    or exists (select 1 from hunt_private.redemptions where rate_minor <> 0) then
  raise exception 'Unexpected complimentary issuance effects';
 end if;
 if has_function_privilege('anon','hunt_private.redeem_beta_pass(text,text,text,uuid)','EXECUTE')
    or has_function_privilege('authenticated','hunt_private.redeem_beta_pass(text,text,text,uuid)','EXECUTE') then
  raise exception 'Client role has direct beta redemption access';
 end if;
end
$$;
rollback;
