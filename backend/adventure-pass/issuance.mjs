import {generateCredentials,hashPin} from './credentials.mjs';
// Only call from trusted server handlers. Payment verification is injected, never supplied by the browser.
export async function issuePurchasedPass({adventureId,prefix,paymentRef},{verifyPayment,insertPass,pepper}){
 const payment=await verifyPayment(paymentRef);
 if(!payment || payment.verified!==true || payment.adventureId!==adventureId || payment.reference!==paymentRef)throw new Error('Payment not authorized');
 return issue({adventureId,prefix,source:'purchase',paymentRef},{insertPass,pepper});
}
async function issue({adventureId,prefix,source,paymentRef},{insertPass,pepper}){
 for(let i=0;i<8;i++){
  const {publicId,pin}=generateCredentials(prefix);
  try{
   const id=await insertPass({adventureId,publicId,pinHash:hashPin(pin,pepper),source,paymentRef});
   return {id,publicId,pin};
  }catch(e){
   if(e?.code==='23505' && e?.constraint==='passes_public_id_key')continue;
   throw e;
  }
 }
 throw new Error('Credential allocation unavailable');
}
