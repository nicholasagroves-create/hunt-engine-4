import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdventurePassApi} from './api.mjs';
const token='A'.repeat(43),old='B'.repeat(43);
function fixture(){
 let active=token,revision=2,state={completed:['p1']},writes=0;
 const handle=createAdventurePassApi({maxBodyBytes:256,requesterIdentity:()=> 'trusted',passService:{
 recover:async a=>a.pin==='1234'?{ok:true,token,expiresAt:'later'}:{ok:false},
 authorize:async t=>active!==null&&t===active
 },progressService:{
 load:async t=>active!==null&&t===active?{revision,state}:null,
 save:async a=>{if(active===null||a.token!==active||a.revision!==revision)return {ok:false};if(!state.completed.every(p=>a.state.completed?.includes(p)))throw new Error('Invalid or regressive progress');state=a.state;writes++;return {ok:true,revision:++revision};}
 }});
 const req=(path,method='GET',raw,auth=token,type='application/json')=>handle(new Request('https://api.example'+path,{method,headers:{'content-type':type,...(auth?{authorization:'Bearer '+auth}:{})},...(raw===undefined?{}:{body:raw})}));
 return {req,revoke:()=>active=null,inspect:()=>({revision,state,writes})};
}
test('invalid PIN denied without credential disclosure',async()=>{const {req}=fixture();const r=await req('/v1/pass/recover','POST',JSON.stringify({publicId:'AB-123456',pin:'9999'}));assert.equal(r.status,401);assert.deepEqual(await r.json(),{ok:false});});
test('inactive and replaced tokens cannot load or save',async()=>{const f=fixture();const payload=JSON.stringify({revision:2,state:{completed:['p1','p2']}});for(const t of [old,'bad',null]){assert.equal((await f.req('/v1/progress','GET',undefined,t)).status,401);assert.equal((await f.req('/v1/progress','PUT',payload,t)).status,401);}f.revoke();assert.equal((await f.req('/v1/progress')).status,401);assert.equal((await f.req('/v1/progress','PUT',payload)).status,401);assert.equal(f.inspect().writes,0);});
test('malformed and unsupported request bodies rejected',async()=>{const {req}=fixture();for(const raw of ['{','null','[]','{}','{"revision":-1,"state":{}}','{"revision":1.5,"state":{}}','{"revision":2,"state":[]}'])assert.equal((await req('/v1/progress','PUT',raw)).status,400);assert.equal((await req('/v1/progress','PUT','{}',token,'text/plain')).status,415);assert.equal((await req('/v1/progress','PUT',' '.repeat(257))).status,413);assert.equal((await req('/v1/progress','DELETE')).status,405);});
test('stale and regressive writes preserve state',async()=>{const f=fixture();const put=(revision,state)=>f.req('/v1/progress','PUT',JSON.stringify({revision,state}));assert.equal((await put(1,{completed:['p1','p2']})).status,409);assert.equal((await put(2,{completed:[]})).status,422);assert.deepEqual(f.inspect(),{revision:2,state:{completed:['p1']},writes:0});assert.equal((await put(2,{completed:['p1','p2']})).status,200);assert.equal((await put(2,{completed:['p1','p3']})).status,409);assert.deepEqual(f.inspect(),{revision:3,state:{completed:['p1','p2']},writes:1});});
test('unexpected backend errors never expose secrets',async()=>{const handle=createAdventurePassApi({requesterIdentity:()=> 'trusted',passService:{},progressService:{load:async()=>{throw new Error('private database secret');}}});const r=await handle(new Request('https://api.example/v1/progress',{headers:{authorization:'Bearer '+token}}));assert.equal(r.status,500);assert.deepEqual(await r.json(),{ok:false});});
