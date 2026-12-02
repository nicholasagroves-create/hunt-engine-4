import {isIP} from 'node:net';

// Candidate only: enable exclusively behind a verified Render ingress boundary.
export function renderIdentityCandidate(headers){
 const parse=value=>{
  if(typeof value!=='string')throw Error('Invalid requester identity');
  const ip=value.trim().replace(/^::ffff:/i,'');
  if(!isIP(ip)||ip.includes('%'))throw Error('Invalid requester identity');
  return isIP(ip)===6?new URL('http://['+ip+']/').hostname.slice(1,-1):ip;
 };
 const cf=parse(headers['cf-connecting-ip']);
 const tc=parse(headers['true-client-ip']);
 if(cf!==tc)throw Error('Conflicting requester identity');
 return cf;
}
