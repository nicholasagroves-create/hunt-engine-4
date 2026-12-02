import {createHmac} from 'node:crypto';
import {normalizePublicId,verifyPin,newSessionToken,digestToken} from './credentials.mjs';
const denied=()=>({ok:false});
export async function authenticate({publicId,pin,requesterKey},{consumeAttempt,findPass,createSession,pepper,dummyHash,passLimit=5,requesterLimit=30,windowSeconds=900}){
 if(typeof requesterKey!=='string'||!requesterKey||typeof pepper!=='string'||Buffer.byteLength(pepper)<32)throw new Error('Trusted server configuration required');
 if(!/^v1:[a-f0-9]{32}:[a-f0-9]{64}$/.test(dummyHash||''))throw new Error('Dummy hash required');
 const bucket=(type,value)=>createHmac('sha256',pepper).update(type+':'+value).digest('hex');
 const id=normalizePublicId(publicId);
 if(!await consumeAttempt(bucket('requester',requesterKey),requesterLimit,windowSeconds))return denied();
 if(!/^[A-Z]{2,8}-[0-9]{6}$/.test(id)||typeof pin!=='string'||!/^\d{4}$/.test(pin))return denied();
 if(!await consumeAttempt(bucket('pass',id),passLimit,windowSeconds))return denied();
 const pass=await findPass(id);
 const valid=verifyPin(pin,pass?.pinHash||dummyHash,pepper);
 if(!pass||pass.revokedAt||!valid)return denied();
 const token=newSessionToken();
 // Adapter must atomically check pass revocation and epoch, and enforce device policy.
 const session=await createSession({passId:pass.id,expectedEpoch:pass.deviceEpoch,tokenDigest:digestToken(token,pepper)});
 if(!session)return denied();
 return {ok:true,token,expiresAt:session.expiresAt};
}
