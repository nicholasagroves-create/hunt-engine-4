import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
test('campaign cap and expiry preserve issued passes',()=>{
 execFileSync('psql',['-v','ON_ERROR_STOP=1','-c',`BEGIN;
 INSERT INTO hunt_private.adventures VALUES ('campaign-test','Campaign',true);
 INSERT INTO hunt_private.campaigns(adventure_id,name,code_digest,max_redemptions,billing_mode,rate_minor) VALUES('campaign-test','Beta','test-digest',1,'per_redemption',300);
 DO $$
 DECLARE p uuid; h text:='v1:'||repeat('a',32)||':'||repeat('b',64);
 BEGIN
 p:=hunt_private.redeem_campaign('campaign-test','test-digest','CT-000001',h,gen_random_uuid());
 IF p IS NULL THEN RAISE EXCEPTION 'Redemption failed'; END IF;
 IF hunt_private.redeem_campaign('campaign-test','test-digest','CT-000002',h,gen_random_uuid()) IS NOT NULL THEN RAISE EXCEPTION 'Cap exceeded'; END IF;
 IF NOT EXISTS(SELECT 1 FROM hunt_private.redemptions WHERE pass_id=p AND rate_minor=300) THEN RAISE EXCEPTION 'Missing billing record'; END IF;
 UPDATE hunt_private.campaigns SET expires_at=now()-interval '1 second',max_redemptions=NULL WHERE code_digest='test-digest';
 IF hunt_private.redeem_campaign('campaign-test','test-digest','CT-000003',h,gen_random_uuid()) IS NOT NULL THEN RAISE EXCEPTION 'Expired code accepted'; END IF;
 IF hunt_private.create_session(p,0,repeat('d',64)) IS NULL THEN RAISE EXCEPTION 'Issued pass expired'; END IF;
 END $$;
 ROLLBACK;`],{stdio:'pipe'});
});
