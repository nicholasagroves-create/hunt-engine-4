import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createHttpHost} from './http-host.mjs';
test('HTTP boundary and trusted requester identity',async()=>{
 const identities=[];
 const server=createHttpHost({identitySecret:'x'.repeat(32),allowedOrigins:['https://hunt.example'],maxBodyBytes:128,
 passService:{recover:async a=>{identities.push(a.requesterKey);return {ok:true,token:'a'.repeat(43)};},authorize:async()=>true},
 progressService:{load:async()=>({state:{},revision:1}),save:async()=>({ok:true,revision:2})}});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 try{
 for(const ip of ['1.2.3.4','5.6.7.8']){
 const r=await fetch(base+'/v1/pass/recover',{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':ip},body:JSON.stringify({publicId:'IT-123456',pin:'1234'})});
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 assert.equal(identities.length,2);assert.equal(identities[0],identities[1]);assert.match(identities[0],/^[a-f0-9]{64}$/);
 assert.equal((await fetch(base+'/v1/progress')).status,401);
 assert.equal((await fetch(base+'/v1/progress',{headers:{authorization:'Bearer '+'a'.repeat(43)}})).status,200);
 assert.equal((await fetch(base+'/v1/progress',{headers:{origin:'https://evil.example'}})).status,403);
 assert.equal((await fetch(base+'/v1/pass/recover',{method:'POST',headers:{'content-type':'application/json'},body:'x'.repeat(129)})).status,413);
 const preflight=await fetch(base+'/v1/progress',{method:'OPTIONS',headers:{origin:'https://hunt.example','access-control-request-method':'PUT'}});
 assert.equal(preflight.status,204);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
