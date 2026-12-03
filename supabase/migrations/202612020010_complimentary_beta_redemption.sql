begin;

create function hunt_private.redeem_beta_pass(
 p_digest text, p_public_id text, p_pin_hash text, p_request uuid
) returns text language plpgsql security definer
set search_path = pg_catalog, hunt_private as $$
declare
 campaign hunt_private.campaigns%rowtype;
 existing hunt_private.passes%rowtype;
 issued uuid;
begin
 -- Serialize retries with the existing campaign cap and pause checks.
 select * into campaign from hunt_private.campaigns
 where adventure_id = 'lost-observatory' and code_digest = p_digest
   and billing_mode = 'complimentary' for update;
 if not found then return null; end if;

 select p.* into existing from hunt_private.redemptions r
 join hunt_private.passes p on p.id = r.pass_id
 where r.request_id = p_request;
 if found then
  if existing.campaign_id = campaign.id and existing.pin_hash = p_pin_hash
     and existing.revoked_at is null then return existing.public_id; end if;
  return null;
 end if;

 issued := hunt_private.redeem_campaign(
  campaign.adventure_id, p_digest, p_public_id, p_pin_hash, p_request
 );
 if issued is null then return null; end if;
 return p_public_id;
end
$$;

revoke all on function hunt_private.redeem_beta_pass(text,text,text,uuid) from public, anon, authenticated;
grant execute on function hunt_private.redeem_beta_pass(text,text,text,uuid) to hunt_staging_runtime;
commit;
