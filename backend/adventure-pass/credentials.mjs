import {randomBytes,randomInt,scryptSync,timingSafeEqual,createHmac} from 'node:crypto';
function key(pepper){if(typeof pepper!=='string'||Buffer.byteLength(pepper)<32)throw new Error('Server secret required');return pepper;}
export function generateCredentials(prefix='LO'){
 if(!/^[A-Z]{2,8}$/.test(prefix))throw new Error('Invalid prefix');
 return {publicId:prefix+'-'+String(randomInt(1000000)).padStart(6,'0'),pin:String(randomInt(10000)).padStart(4,'0')};
}
export function hashPin(pin,pepper,salt=randomBytes(16).toString('hex')){
 if(!/^\d{4}$/.test(pin))throw new Error('Invalid PIN');
 if(!/^[a-f0-9]{32}$/.test(salt))throw new Error('Invalid salt');
 const input=createHmac('sha256',key(pepper)).update('pin:'+pin).digest();
 return 'v1:'+salt+':'+scryptSync(input,salt,32).toString('hex');
}
export function verifyPin(pin,stored,pepper){
 if(typeof pin!=='string'||!/^\d{4}$/.test(pin)||typeof stored!=='string'||!/^v1:[a-f0-9]{32}:[a-f0-9]{64}$/.test(stored))return false;
 const [,salt,hash]=stored.split(':');
 const input=createHmac('sha256',key(pepper)).update('pin:'+pin).digest();
 return timingSafeEqual(Buffer.from(hash,'hex'),scryptSync(input,salt,32));
}
export function newSessionToken(){return randomBytes(32).toString('base64url');}
export function digestToken(token,pepper){return createHmac('sha256',key(pepper)).update('session:'+token).digest('hex');}
export function normalizePublicId(value){return typeof value==='string'?value.trim().toUpperCase().replace(/^([A-Z]{2,8})-?(\d{6})$/,'$1-$2'):'';}
