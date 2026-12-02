import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initializeSync,reconcileAcknowledgement} from '../../engine/core/sync-recovery.js';
test('initialize once and reconcile only exact acknowledged snapshot',()=>{
 let raw=null;const storage={getItem:()=>raw,setItem:(k,v)=>raw=v},key='pass';
 assert.equal(initializeSync({storage,key,remote:{revision:7,state:{}}}),true);
 assert.equal(initializeSync({storage,key,remote:{revision:8,state:{}}}),false);
 raw=JSON.stringify({revision:7,pending:{a:3,b:2}});
 const attempt={revision:7,state:{a:1,b:2}};
 assert.equal(reconcileAcknowledgement({storage,key,attempt,remote:{revision:8,state:{a:9,b:2}}}),false);
 assert.equal(reconcileAcknowledgement({storage,key,attempt,remote:{revision:8,state:{b:2,a:1}}}),true);
 assert.deepEqual(JSON.parse(raw),{revision:8,pending:{a:3,b:2}});
});
