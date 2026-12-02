import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingDatabase} from './staging-db.mjs';
function fixture({role='hunt_staging_runtime',login=role,fail=false}={}){
 const calls=[], releases=[];
 const pool={connect:async()=>({query:async(sql,...args)=>{
 calls.push([sql,...args]);
 if(sql==='SELECT current_user AS role, session_user AS login')return {rows:[{role,login}]};
 if(sql==='SELECT example'&&fail)throw Error('test failure');
 return {rows:[]};
 },release:destroy=>releases.push(destroy)})};
 return {db:stagingDatabase(pool),calls,releases};
}
test('reject missing pool',()=>assert.throws(()=>stagingDatabase(null)));
test('verify role before application query and destroy connection',async()=>{
 const f=fixture();await f.db.query('SELECT example',[1]);
 assert.deepEqual(f.calls,[['SELECT current_user AS role, session_user AS login'],['SELECT example',[1]]]);
 assert.deepEqual(f.releases,[true]);
});
test('role mismatch blocks application query',async()=>{
 const f=fixture({role:'postgres'});await assert.rejects(f.db.query('SELECT example'));
 assert.equal(f.calls.length,1);assert.deepEqual(f.releases,[true]);
});
test('query failure destroys connection',async()=>{
 const f=fixture({fail:true});await assert.rejects(f.db.query('SELECT example'));assert.deepEqual(f.releases,[true]);
});
test('explicit connection exposes only query and release',async()=>{
 const f=fixture();const c=await f.db.connect();assert.deepEqual(Object.keys(c).sort(),['query','release']);c.release();assert.deepEqual(f.releases,[true]);
});

test('reject switched identity',async()=>{const f=fixture({login:'postgres'});await assert.rejects(f.db.query('SELECT example'));assert.equal(f.calls.length,1);});
