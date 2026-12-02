import {createHmac} from 'node:crypto';
import {generateCredentials,hashPin} from './credentials.mjs';
export function campaignDigest(code,pepper){
 if(typeof pepper!=='string'||Buffer.byteLength(pepper)<32)throw Error('Server secret required');
 if(typeof code!=='string'||!/^[A-Z0-9_-]{3,64}$/.test(code.trim().toUpperCase()))throw Error('Invalid code');
 return createHmac('sha256',pepper).update('campaign:'+code.trim().toUpperCase()).digest('hex');
}
export async function redeemCampaign({adventureId,prefix,code,requestId,requesterKey},{db,pepper,consumeAttempt}){
 if(typeof requesterKey!=='string'||!requesterKey||typeof requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))return {ok:false};
 const bucket=createHmac('sha256',pepper).update('campaign-requester:'+requesterKey).digest('hex');
 if(!await consumeAttempt(bucket,30,900))return {ok:false};
 let digest;try{digest=campaignDigest(code,pepper);}catch{return {ok:false};}
 for(let i=0;i<8;i++){
 const {publicId,pin}=generateCredentials(prefix);
 try{
 const r=await db.query('select hunt_private.redeem_campaign($1,$2,$3,$4,$5) as id',[adventureId,digest,publicId,hashPin(pin,pepper),requestId]);
 return r.rows[0].id?{ok:true,id:r.rows[0].id,publicId,pin}:{ok:false};
 }catch(e){if(e?.code==='23505'&&e.constraint==='passes_public_id_key')continue;if(e?.code==='23505'&&e.constraint==='redemptions_request_id_key')return {ok:false};throw e;}
 }
 return {ok:false};
}
