import {activeGame} from "../game-selection.js";
import {loadAdventure} from "./core/content.js";
import {createCompletedReviewStore} from "./core/review-store.js";
import {createSaveStore} from "./core/state.js";
import {mountShell} from "./ui/shell.js";
const root=document.querySelector("#app");
try{
 const {game,content}=await loadAdventure(activeGame);
 const review=false; // Fresh adventure DEV test; separate storage namespace.
 const chains=[...content.storyChains].sort((a,b)=>a.sequence-b.sequence);
 const assignments=content.puzzles.filter(p=>p.advancesStory).map((p,i)=>({puzzleId:p.id,characterId:chains[i]?.archiveAssignment})).filter(t=>t.characterId&&t.puzzleId!=="dawn-protocol");
 const store=review?createCompletedReviewStore(game,content,assignments):createSaveStore(game.id,{getItem:key=>localStorage.getItem(key+":opening-test-v26"),setItem:(key,value)=>localStorage.setItem(key+":opening-test-v26",value)});
 mountShell(root,{game,content,store});
}catch(error){
 root.replaceChildren();
 const main=document.createElement("main");main.className="loading";
 const h=document.createElement("h1");h.textContent="Unable to start adventure";
 const p=document.createElement("p");p.setAttribute("role","alert");p.textContent=error.message;
 main.append(h,p);root.append(main);console.error("Hunt adventure loading failed",error);
}
if("serviceWorker" in navigator && new URLSearchParams(location.search).get("review")!=="completed")navigator.serviceWorker.register(new URL("../service-worker.js",import.meta.url)).catch(console.error);
