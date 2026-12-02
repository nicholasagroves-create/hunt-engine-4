import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
test('transfer invalidates old session and rejects stale epoch',()=>{
 execFileSync('psql',['-v','ON_ERROR_STOP=1','-c',`BEGIN;
 INSERT INTO hunt_private.adventures(id,title,active) VALUES ('transfer-test','Transfer',true);
 DO $$
 DECLARE p uuid; e timestamptz;
 BEGIN
 p:=hunt_private.issue_pass('transfer-test','TR-987654','v1:'||repeat('a',32)||':'||repeat('b',64),'internal',NULL);
 e:=hunt_private.create_session(p,0,repeat('a',64));
 IF e IS NULL THEN RAISE EXCEPTION 'Initial session failed'; END IF;
 e:=hunt_private.transfer_device(p,0,repeat('b',64));
 IF e IS NULL THEN RAISE EXCEPTION 'Transfer failed'; END IF;
 IF EXISTS(SELECT 1 FROM hunt_private.validate_session(repeat('a',64))) THEN RAISE EXCEPTION 'Old session valid'; END IF;
 IF NOT EXISTS(SELECT 1 FROM hunt_private.validate_session(repeat('b',64))) THEN RAISE EXCEPTION 'New session invalid'; END IF;
 IF hunt_private.transfer_device(p,0,repeat('c',64)) IS NOT NULL THEN RAISE EXCEPTION 'Stale epoch accepted'; END IF;
 END $$;
 ROLLBACK;`],{stdio:'inherit'});
});
