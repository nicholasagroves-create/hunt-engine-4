CREATE FUNCTION hunt_private.redeem_campaign(p_adventure text,p_digest text,p_public_id text,p_pin_hash text,p_request uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,hunt_private AS $$
DECLARE c hunt_private.campaigns%ROWTYPE; v_id uuid;
BEGIN
 IF p_public_id !~ '^[A-Z]{2,8}-[0-9]{6}$' OR p_pin_hash !~ '^v1:[a-f0-9]{32}:[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid credential format'; END IF;
 PERFORM 1 FROM hunt_private.adventures WHERE id=p_adventure AND active FOR SHARE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO c FROM hunt_private.campaigns WHERE adventure_id=p_adventure AND code_digest=p_digest FOR UPDATE;
 IF NOT FOUND OR NOT c.enabled OR (c.expires_at IS NOT NULL AND c.expires_at<=clock_timestamp()) THEN RETURN NULL; END IF;
 IF c.max_redemptions IS NOT NULL AND (SELECT count(*) FROM hunt_private.passes WHERE campaign_id=c.id)>=c.max_redemptions THEN RETURN NULL; END IF;
 INSERT INTO hunt_private.passes(adventure_id,public_id,pin_hash,source,campaign_id) VALUES(p_adventure,p_public_id,p_pin_hash,'campaign',c.id) RETURNING id INTO v_id;
 INSERT INTO hunt_private.progress(pass_id) VALUES(v_id);
 INSERT INTO hunt_private.redemptions(pass_id,request_id,rate_minor,currency) VALUES(v_id,p_request,CASE WHEN c.billing_mode='per_redemption' THEN c.rate_minor ELSE 0 END,c.currency);
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION hunt_private.redeem_campaign(text,text,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION hunt_private.redeem_campaign(text,text,text,text,uuid) TO service_role;
