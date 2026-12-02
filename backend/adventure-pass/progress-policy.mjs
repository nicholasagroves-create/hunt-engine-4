import {newSave} from '../../engine/core/state.js';
const fields={onboarding:['completedScreens','skippedScreens','tutorialSteps'],puzzles:['discovered','completed'],story:['openedChains','completedChains'],characters:['revealed','completed','biographySections'],journals:['unlocked','read'],inventory:['collected','applied']};
const flags={onboarding:['completed','tutorialCompleted','rescanPromptShown'],finale:['completed','masteryCompleted']};
const valid=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(v);
const fail=()=>{throw new Error('Invalid or regressive progress');};
function preserve(old,next){if(!Array.isArray(next)||!next.every(valid)||new Set(next).size!==next.length||!old.every(v=>next.includes(v)))fail();}
export function validateProgress(previous,next,gameId){
 const old=Object.keys(previous).length?previous:newSave(gameId);
 if(!next||next.saveVersion!==1||next.gameId!==gameId||!Number.isSafeInteger(next.revision)||next.revision<old.revision)fail();
 for(const [section,keys] of Object.entries(fields))for(const k of keys)preserve(old[section][k],next[section]?.[k]);
 for(const [section,keys] of Object.entries(flags))for(const k of keys)if(typeof next[section]?.[k]!=='boolean'||old[section][k]&&!next[section][k])fail();
 preserve(old.achievements,next.achievements);
 const tiles=next.characters.tiles;
 if(!Array.isArray(tiles)||!tiles.every(t=>t&&valid(t.puzzleId)&&valid(t.characterId))||new Set(tiles.map(t=>t.puzzleId)).size!==tiles.length)fail();
 for(const t of old.characters.tiles)if(!tiles.some(n=>n.puzzleId===t.puzzleId&&n.characterId===t.characterId))fail();
 return next;
}
