import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {installLifecycle} from './staging-lifecycle.mjs';
test('signals drain HTTP before closing pool, once',async()=>{
 const signals=new EventEmitter(),events=[];
 const lifecycle=installLifecycle({signals,host:{shutdown:async()=>events.push('http')},pool:{end:async()=>events.push('pool')}});
 signals.emit('SIGTERM');signals.emit('SIGINT');
 const pending=lifecycle.stop();assert.equal(lifecycle.stop(),pending);
 await pending;assert.deepEqual(events,['http','pool']);lifecycle.dispose();
 assert.equal(signals.listenerCount('SIGTERM'),0);
});
test('pool closes even if HTTP shutdown fails',async()=>{
 let closed=false;
 const lifecycle=installLifecycle({signals:new EventEmitter(),host:{shutdown:async()=>{throw Error('failure')}},pool:{end:async()=>{closed=true}}});
 await assert.rejects(lifecycle.stop());assert.equal(closed,true);lifecycle.dispose();
});
test('signal errors reach exception handler',async()=>{
 const signals=new EventEmitter();
 let report;const reported=new Promise(r=>report=r);
 const lifecycle=installLifecycle({signals,onError:report,host:{shutdown:async()=>{}},pool:{end:async()=>{throw Error('pool failure')}}});
 signals.emit('SIGTERM');assert.match((await reported).message,/pool failure/);lifecycle.dispose();
});
