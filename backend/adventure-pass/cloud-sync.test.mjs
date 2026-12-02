import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCloudSync} from '../../engine/core/cloud-sync.js';
test('pending saves survive failure and restart; newer changes survive acknowledgement',async()=>{
 const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
 const open=upload=>createCloudSync({storage,key:'pass:test',upload});
 let s=open(async()=>{throw Error('offline');});s.stage({revision:1});
 assert.equal((await s.flush()).status,'retry');
 s=open(async()=>({ok:false}));assert.equal((await s.flush()).status,'blocked');assert.equal(s.status().pending.revision,1);
 let release; s=open(()=>new Promise(r=>{release=r;}));
 const a=s.flush();assert.equal(s.flush(),a);s.stage({revision:2});release({ok:true,revision:1});await a;
 assert.deepEqual(s.status(),{revision:1,pending:{revision:2}});
 s=open(async ({revision})=>({ok:true,revision:revision+1}));await s.flush();
 assert.deepEqual(s.status(),{revision:2,pending:null});
});
