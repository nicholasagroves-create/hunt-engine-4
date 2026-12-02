import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticate} from './authentication.mjs';
import {hashPin} from './credentials.mjs';
const pepper='test-only-secret-not-for-production-123456',dummyHash=hashPin('9999',pepper),pinHash=hashPin('0012',pepper);
function setup(){const counts=new Map();let sessions=0;return {deps:{pepper,dummyHash,consumeAttempt:async(k,n)=>{counts.set(k,(counts.get(k)||0)+1);return counts.get(k)<=n;},findPass:async id=>id==='LO-000001'?{id:'id',pinHash,deviceEpoch:0}:null,createSession:async row=>{assert.equal(row.token,undefined);sessions++;return {expiresAt:'future'};}},sessions:()=>sessions};}
const args={publicId:'lo000001',pin:'0012',requesterKey:'trusted-requester'};
test('valid credentials issue token',async()=>{const s=setup();assert.equal((await authenticate(args,s.deps)).ok,true);assert.equal(s.sessions(),1);});
test('five attempts then blocked even with correct PIN',async()=>{const s=setup();for(let i=0;i<5;i++)assert.deepEqual(await authenticate({...args,pin:'1111'},s.deps),{ok:false});assert.deepEqual(await authenticate(args,s.deps),{ok:false});assert.equal(s.sessions(),0);});
test('unknown pass and wrong PIN have same response',async()=>{const s=setup();assert.deepEqual(await authenticate({...args,publicId:'LO-000002'},s.deps),await authenticate({...args,pin:'1111'},s.deps));});
test('requester limit applies across passes',async()=>{const s=setup();s.deps.requesterLimit=2;for(let i=2;i<4;i++)await authenticate({...args,publicId:'LO-00000'+i},s.deps);assert.deepEqual(await authenticate(args,s.deps),{ok:false});assert.equal(s.sessions(),0);});
