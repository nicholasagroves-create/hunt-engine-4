export function databaseAdapter(db){
 if(typeof db?.query!=='function')throw new Error('Database connection required');
 return {
 async insertPass({adventureId,publicId,pinHash,source,paymentRef}){
 const r=await db.query('select hunt_private.issue_pass($1,$2,$3,$4,$5) as id',[adventureId,publicId,pinHash,source,paymentRef??null]);return r.rows[0].id;
 },
 async consumeAttempt(bucket,limit,window){const r=await db.query('select hunt_private.consume_recovery_attempt($1,$2,$3) as allowed',[bucket,limit,window]);return r.rows[0].allowed;},
 async findPass(id){const r=await db.query('select id,pin_hash as "pinHash",device_epoch as "deviceEpoch",revoked_at as "revokedAt" from hunt_private.passes where public_id=$1',[id]);return r.rows[0]??null;},
 async createSession({passId,expectedEpoch,tokenDigest}){const r=await db.query('select hunt_private.create_session($1,$2,$3) as "expiresAt"',[passId,expectedEpoch,tokenDigest]);return r.rows[0].expiresAt?r.rows[0]:null;},
 async transferSession({passId,expectedEpoch,tokenDigest}){const r=await db.query('select hunt_private.transfer_device($1,$2,$3) as "expiresAt"',[passId,expectedEpoch,tokenDigest]);return r.rows[0].expiresAt?r.rows[0]:null;},
 async validateSession(digest){const r=await db.query('select * from hunt_private.validate_session($1)',[digest]);return r.rows[0]??null;}
 };
}
