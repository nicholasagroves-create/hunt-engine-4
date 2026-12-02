import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newSave} from '../../engine/core/state.js';
import {validateProgress} from './progress-policy.mjs';
test('durable accomplishments survive while mutable preferences can change',()=>{
 const a=newSave('lo');a.puzzles.completed.push('p1');a.journals.unlocked.push('j1');a.inventory.collected.push('i1');a.characters.tiles.push({puzzleId:'p1',characterId:'vale'});a.finale.completed=true;a.revision=3;
 const b=structuredClone(a);b.revision++;b.settings.muted=true;b.puzzles.completed.push('p2');
 assert.equal(validateProgress(a,b,'lo'),b);
 for(const mutate of [s=>s.puzzles.completed=[],s=>s.journals.unlocked=[],s=>s.inventory.collected=[],s=>s.characters.tiles[0].characterId='clara',s=>s.finale.completed=false,s=>s.gameId='other',s=>s.revision=0]){const c=structuredClone(b);mutate(c);assert.throws(()=>validateProgress(a,c,'lo'));}
 assert.throws(()=>validateProgress(a,newSave('lo'),'lo'));
 assert.doesNotThrow(()=>validateProgress({},newSave('lo'),'lo'));
});
