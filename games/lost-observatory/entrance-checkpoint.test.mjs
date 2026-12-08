import assert from "node:assert/strict";
import {test} from "node:test";
import {createSaveStore,newSave} from "../../engine/core/state.js";
import {completeWithStory} from "../../engine/core/story-controller.js";
import {openStagingPass} from "../../engine/core/staging-pass.js";
import {finishEntranceCheckpoint} from "./entrance-checkpoint.js";

const gameId="lost-observatory";
const entrancePuzzleId="observatory-entrance";
const guideTransmissionId="transmission-observatory-guide";
const presentation={entrancePuzzleId,guideTransmissionId};
const first={id:"story-chain-01",sequence:1,openingEntries:["journal-001"],archiveAssignment:"character-clara"};
const content={storyChains:[first],transmissions:[{id:guideTransmissionId}]};
const puzzle={id:entrancePuzzleId,advancesStory:true,rewards:[]};
const key="hunt4:save:"+gameId;
function storage(initial){
 const values=new Map(initial?[[key,JSON.stringify(initial)]]:[]);
 return {getItem:name=>values.get(name)??null,setItem:(name,value)=>values.set(name,value)};
}
function affected(revision,screen){
 const store=createSaveStore(gameId,storage());
 completeWithStory(store,puzzle,content.storyChains);
 return {...store.transact(s=>{
  s.onboarding.completed=s.onboarding.tutorialCompleted=true;
  s.navigation.lastMeaningfulScreen=screen;
  s.navigation.archiveTab="characters";
 }),revision};
}

for(const [revision,screen] of [[1,"archive"],[40,"journal"]]){
 test(`restores the discovery guide exactly once to affected revision ${revision}`,()=>{
  const before=affected(revision,screen);
  const data=storage(before);
  let store=createSaveStore(gameId,data);
  assert.equal(finishEntranceCheckpoint(store,content,presentation),true);
  const after=store.read();
  assert.deepEqual(after,{...before,revision:before.revision+1,
   transmissions:{...before.transmissions,active:[guideTransmissionId]}});
  store=createSaveStore(gameId,data);
  assert.equal(finishEntranceCheckpoint(store,content,presentation),false);
  assert.equal(completeWithStory(store,puzzle,content.storyChains).awarded,false);
  assert.deepEqual(store.read(),after);
 });
}

test("repairs interruption after puzzle completion or after story bookkeeping",()=>{
 for(const finishStory of [false,true]){
  const data=storage();
  let store=createSaveStore(gameId,data);
  assert.equal(finishEntranceCheckpoint(store,content,presentation),false);
  if(finishStory)completeWithStory(store,puzzle,content.storyChains);
  else store.completePuzzle({puzzleId:entrancePuzzleId,chainId:first.id,openingJournals:first.openingEntries,tileCharacterId:first.archiveAssignment});
  store=createSaveStore(gameId,data);
  assert.equal(finishEntranceCheckpoint(store,content,presentation),true);
  assert.deepEqual(store.read().onboarding,{...newSave(gameId).onboarding,completed:true,tutorialCompleted:true});
  assert.deepEqual(store.read().story,{openedChains:[first.id],completedChains:[first.id],activeChainId:null});
  assert.deepEqual(store.read().characters.revealed,["character-clara"]);
  assert.deepEqual(store.read().transmissions.active,[guideTransmissionId]);
  assert.equal(store.read().characters.tiles.length,1);
 }
});

test("leaves active, pending, dismissed, unrelated or advanced state unchanged",()=>{
 for(const mutate of [
  s=>s.transmissions.active.push(guideTransmissionId),
  s=>s.transmissions.pending.push(guideTransmissionId),
  s=>s.transmissions.dismissed.push(guideTransmissionId),
  s=>s.transmissions.active.push("another-guide"),
  s=>s.puzzles.discovered.push("private-laboratory"),
  s=>s.story.openedChains.push("story-chain-02"),
  s=>s.finale.completed=true,
 ]){
  const before=affected(8,"archive");mutate(before);
  const store=createSaveStore(gameId,storage(before));
  assert.equal(finishEntranceCheckpoint(store,content,presentation),false);
  assert.deepEqual(store.read(),before);
 }
});

test("failed save can be retried without duplicates",()=>{
 const before=affected(1,"archive"),data=storage(before);
 let unavailable=true;
 const store=createSaveStore(gameId,{...data,setItem:(name,value)=>{
  if(unavailable)throw Error("Device storage unavailable");
  data.setItem(name,value);
 }});
 assert.throws(()=>finishEntranceCheckpoint(store,content,presentation),/could not be saved/);
 assert.deepEqual(store.read(),before);
 unavailable=false;
 assert.equal(finishEntranceCheckpoint(store,content,presentation),true);
 assert.equal(finishEntranceCheckpoint(store,content,presentation),false);
 assert.deepEqual(store.read().transmissions.active,[guideTransmissionId]);
});

test("restages a recovered remote save once and preserves pending work across storage reopen",async()=>{
 const remote={ok:true,adventureId:gameId,revision:40,state:affected(40,"journal")};
 const session={passId:"synthetic-pass",token:"synthetic-token"};
 const data=storage();
 let reads=0;const attempts=[];
 const request=async(_path,{method,body}={})=>{
  if(method==="PUT"){attempts.push(body);throw Error("Synthetic offline upload");}
  reads++;
  return remote;
 };
 const options={gameId,session,storage:data,request,events:Object.assign(new EventTarget(),{setInterval,clearInterval}),onStatus:()=>{}};
 const firstOpen=await openStagingPass(options);
 assert.equal(finishEntranceCheckpoint(firstOpen.store,content,presentation),true);
 firstOpen.stop();
 const record=JSON.parse(data.getItem("hunt4:staging:progress:"+gameId+":"+session.passId));
 assert.deepEqual(record.sync.pending,record.save);
 assert.equal(record.sync.revision,40);
 const secondOpen=await openStagingPass(options);
 assert.equal(finishEntranceCheckpoint(secondOpen.store,content,presentation),false);
 assert.deepEqual(secondOpen.store.read(),record.save);
 secondOpen.stop();
 assert.equal(reads,2);
 assert.equal(attempts.length,1);
 assert.deepEqual(attempts[0],{revision:40,state:record.save});
});
