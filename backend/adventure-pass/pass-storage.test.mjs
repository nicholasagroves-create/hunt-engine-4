import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPassSaveStore} from '../../engine/core/pass-storage.js';
test('local persistence survives restart and isolates passes and adventures',()=>{
 const db=new Map();let fail=false;
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');db.set(k,v);}};
 const open=(passId='LO-123456',gameId='lost-observatory')=>createPassSaveStore({gameId,passId,storage});
 const a=open();a.completePuzzle({puzzleId:'p1',inventory:['key'],closingJournals:['j1']});
 assert.deepEqual(open().read(),a.read());
 assert.deepEqual(open('LO-654321').read().puzzles.completed,[]);
 assert.deepEqual(open('LO-123456','other').read().puzzles.completed,[]);
 fail=true;assert.throws(()=>a.completePuzzle({puzzleId:'p2'}));assert.deepEqual(a.read().puzzles.completed,['p1']);assert.deepEqual(open().read(),a.read());
 fail=false;const key=[...db.keys()][0];db.set(key,'corrupt');assert.throws(()=>open());assert.equal(db.get(key),'corrupt');
});
