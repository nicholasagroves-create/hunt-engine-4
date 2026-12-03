import {redeemCampaign,redeemBetaPass} from './campaign.mjs';
import {databaseAdapter} from './database.mjs';
import {authenticate} from './authentication.mjs';
import {issuePurchasedPass} from './issuance.mjs';
import {digestToken,hashPin} from './credentials.mjs';
export function createPassService({db,pepper,verifyPayment}){
 if(typeof verifyPayment!=='function')throw new Error('Trusted payment verifier required');
 const adapter=databaseAdapter(db);
 const dummyHash=hashPin('0000',pepper);
 const deps={...adapter,pepper,dummyHash,verifyPayment};
 return {
 redeemBeta:args=>redeemBetaPass(args,{db,pepper,consumeAttempt:adapter.consumeAttempt}),
 redeem:args=>redeemCampaign(args,{db,pepper,consumeAttempt:adapter.consumeAttempt}),
 issue:args=>issuePurchasedPass(args,deps),
 recover:args=>authenticate(args,{...deps,createSession:adapter.transferSession}),
 async authorize(token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
 return adapter.validateSession(digestToken(token,pepper));
 }
 };
}
