CREATE FUNCTION hunt_private.transfer_device(p_pass uuid,p_epoch bigint,p_digest text)
RETURNS timestamptz LANGUAGE plpgsql AS $$
DECLARE expiry timestamptz;
BEGIN
 UPDATE hunt_private.passes SET device_epoch=device_epoch+1
 WHERE id=p_pass AND device_epoch=p_epoch AND revoked_at IS NULL;
 IF NOT FOUND THEN RETURN NULL; END IF;
 expiry:=hunt_private.create_session(p_pass,p_epoch+1,p_digest);
 IF expiry IS NULL THEN RAISE EXCEPTION 'Transfer session failed'; END IF;
 RETURN expiry;
END;
$$;
REVOKE ALL ON FUNCTION hunt_private.transfer_device(uuid,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION hunt_private.transfer_device(uuid,bigint,text) TO service_role;
