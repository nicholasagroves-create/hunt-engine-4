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

// A browser keeps its private request UUID until activation is complete.
export async function redeemBetaPass({code,requestId,requesterKey},{db,pepper,consumeAttempt}){
 if(typeof requesterKey!=='string'||!requesterKey||
    typeof requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId))return {ok:false};
 const hmac=value=>createHmac('sha256',pepper).update(value).digest('hex');
 if(!await consumeAttempt(hmac('beta-requester:'+requesterKey),30,900))return {ok:false};
 let digest;
 try{digest=campaignDigest(code,pepper);}catch{return {ok:false};}
 const attempt=digest+':'+requestId.toLowerCase();
 const pin=String(Number.parseInt(hmac('beta-pin:'+attempt).slice(0,12),16)%10000).padStart(4,'0');
 const pinHash=hashPin(pin,pepper,hmac('beta-salt:'+attempt).slice(0,32));
 for(let i=0;i<8;i++){
  const {publicId}=generateCredentials('LO');
  try{
   const result=await db.query('select hunt_private.redeem_beta_pass($1,$2,$3,$4) as "publicId"', [digest,publicId,pinHash,requestId]);
   const issued=result.rows[0]?.publicId;
   return issued?{ok:true,publicId:issued,pin}:{ok:false};
  }catch(error){
   if(error?.code==='23505'&&error.constraint==='passes_public_id_key')continue;
   if(error?.code==='23505'&&error.constraint==='redemptions_request_id_key')return {ok:false};
   throw error;
  }
 }
 return {ok:false};
}
