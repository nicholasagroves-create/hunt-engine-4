import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachSyncTriggers} from '../../engine/core/sync-triggers.js';
test('automatic lifecycle triggers and cleanup',async()=>{
 let calls=0,staged,listener,tick,cleared=false;
 const events={addEventListener:(n,f)=>listener=f,removeEventListener:()=>listener=null,setInterval:f=>{tick=f;return 1;},clearInterval:()=>cleared=true};
 const sync={flush:async()=>{calls++;},stage:s=>staged=s};
 const settle=()=>new Promise(r=>setImmediate(r));
 const a=attachSyncTriggers({sync,events});await settle();assert.equal(calls,1);
 a.stage({revision:1});await settle();assert.equal(staged.revision,1);assert.equal(calls,2);
 listener();await settle();assert.equal(calls,3);
 tick();await settle();assert.equal(calls,4);
 a.stop();assert.equal(listener,null);assert.equal(cleared,true);tick();await settle();assert.equal(calls,4);
});
