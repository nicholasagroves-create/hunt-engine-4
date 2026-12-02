import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {startRuntime} from './staging-runtime.mjs';
const env={HUNT_ENV:'staging',HUNT_PASS_PEPPER:'a'.repeat(32),HUNT_IDENTITY_SECRET:'b'.repeat(32),HUNT_ALLOWED_ORIGINS:'https://example.invalid',PORT:'18081'};
function fixture(role='hunt_staging_runtime'){
 let closed=0;
 return {pool:{connect:async()=>({query:async()=>({rows:[{role,login:role}]}),release(){}}),end:async()=>{closed++;}},closed:()=>closed};
}
test('runtime owns listener and pool',async()=>{
 const f=fixture(),signals=new EventEmitter();
 const runtime=await startRuntime({env,signals,createPool:async()=>f.pool});
 try{assert.equal((await fetch('http://127.0.0.1:18081/readyz')).status,200);}
 finally{await runtime.stop();}
 assert.equal(f.closed(),1);assert.equal(runtime.host.listening,false);assert.equal(signals.listenerCount('SIGTERM'),0);
});
test('failed role verification closes pool',async()=>{
 const f=fixture('postgres');
 await assert.rejects(startRuntime({env,createPool:async()=>f.pool}));
 assert.equal(f.closed(),1);
});
test('invalid environment never constructs pool',async()=>{
 let called=false;
 await assert.rejects(startRuntime({env:{...env,HUNT_ENV:'production'},createPool:async()=>{called=true;}}));
 assert.equal(called,false);
});
