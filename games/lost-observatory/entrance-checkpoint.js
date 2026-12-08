import {orderedChains} from "../../engine/core/story-controller.js";

// The guide contains the discovery codes. Its availability must survive the
// archive introduction, which is presentation state and is not saved.
export function finishEntranceCheckpoint(store, content, presentation) {
 const {entrancePuzzleId,guideTransmissionId}=presentation;
 const first=orderedChains(content.storyChains)[0];
 const save=store.read();
 if(!first||!content.transmissions.some(t=>t.id===guideTransmissionId)||
    !save.puzzles.completed.includes(entrancePuzzleId)||
    !save.story.completedChains.includes(first.id))return false;

 const atEntrance=!save.finale.completed&&!save.finale.masteryCompleted&&
  save.puzzles.discovered.every(id=>id===entrancePuzzleId)&&
  save.puzzles.completed.every(id=>id===entrancePuzzleId)&&
  save.story.openedChains.every(id=>id===first.id)&&
  save.story.completedChains.every(id=>id===first.id)&&
  (save.story.activeChainId===null||save.story.activeChainId===first.id);
 if(!atEntrance)return false;

 const finishOnboarding=!save.onboarding.completed||!save.onboarding.tutorialCompleted;
 const restoreGuide=Object.values(save.transmissions).every(entries=>entries.length===0);
 if(!finishOnboarding&&!restoreGuide)return false;

 store.transact(s=>{
  if(finishOnboarding){
   // An older build could stop between the puzzle save and its story/launch saves.
   if(!s.story.openedChains.includes(first.id))s.story.openedChains.push(first.id);
   if(s.story.activeChainId===first.id)s.story.activeChainId=null;
   if(first.archiveAssignment&&!s.characters.revealed.includes(first.archiveAssignment)){
    s.characters.revealed.push(first.archiveAssignment);
   }
   for(const id of first.characterCompletion||[]){
    if(!s.characters.completed.includes(id))s.characters.completed.push(id);
   }
   s.onboarding.completed=true;
   s.onboarding.tutorialCompleted=true;
   s.navigation.lastMeaningfulScreen="archive";
   s.navigation.archiveTab="characters";
  }
  if(restoreGuide)s.transmissions.active.push(guideTransmissionId);
 });
 return true;
}
