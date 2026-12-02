import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCloudSync} from '../../engine/core/cloud-sync.js';
test('lost acknowledgement survives restart with newer pending change',async()=>{
 let raw=null,remote={revision:7,state:{}};
 const storage={getItem:()=>raw,setItem:(k,v)=>raw=v};
 const open=()=>createCloudSync({storage,key:'pass',load:async()=>remote,upload:async a=>{remote={revision:a.revision+1,state:a.state};throw Error('lost response');}});
 let s=open();assert.equal(s.initialize(remote),true);s.stage({a:1});
 assert.equal((await s.flush()).status,'retry');s.stage({a:2});
 s=open();assert.equal((await s.flush()).status,'saved');assert.deepEqual(s.status(),{revision:8,pending:{a:2}});
});
