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
 const store=review?createCompletedReviewStore(game,content,assignments):createSaveStore(game.id,{getItem:()=>null,setItem:()=>{}});
 const launch=document.createElement("main");
 launch.style.cssText="height:100dvh;display:grid;place-items:center;background:#10242d";
 const button=document.createElement("button");button.className="primary-button";button.textContent="Begin Adventure";launch.append(button);root.replaceChildren(launch);
 button.disabled=true;
 const frame=document.createElement("iframe");frame.title="Opening cinematic";frame.allow="autoplay; fullscreen";frame.style.cssText="position:fixed;inset:0;width:100%;height:100dvh;border:0;background:#000;visibility:hidden;pointer-events:none";
 const tutorial=document.createElement("iframe");tutorial.title="Observatory Entrance";tutorial.style.cssText=frame.style.cssText;tutorial.allow="autoplay";
 tutorial.src="./games/lost-observatory/packets/puzzles/00_observatory_entrance_PUZZLE_PACKET_FINAL.html";
 let tutorialReady=false;
 tutorial.addEventListener("load",()=>{if(tutorial.contentDocument?.URL!=="about:blank")tutorialReady=true;});
 root.append(tutorial);
 let play=null;
 function openTutorial(){
  if(!tutorialReady){setTimeout(openTutorial,100);return;}
  frame.style.visibility="hidden";frame.style.pointerEvents="none";
  tutorial.style.visibility="visible";tutorial.style.pointerEvents="auto";
 }

 frame.src="./games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html";
 frame.addEventListener("load",()=>{
  const d=frame.contentDocument;
  if(!d||d.URL==="about:blank")return;
  d.addEventListener("click",event=>{
   const target=event.target.closest("button,input,[role=button],a");
   if(target&&/^begin adventure$/i.test((target.textContent||target.value||"").trim())){
    event.preventDefault();event.stopImmediatePropagation();openTutorial();
   }
  },true);
  let tries=0;
  const find=()=>{
   play=[...d.querySelectorAll("button,input,[role=button],a")].find(b=>/play\s+opening/i.test((b.textContent||b.value||"").trim()));
   if(play){button.textContent="Begin Adventure";button.disabled=false;}
   else if(++tries<100)setTimeout(find,100);
   else {button.textContent="Unable to load opening";}
  };
  find();
 });
 root.append(frame);
 button.onclick=()=>{
  if(!play)return;
  play.click();
  frame.style.visibility="visible";frame.style.pointerEvents="auto";launch.remove();
 };
}catch(error){
 root.replaceChildren();
 const main=document.createElement("main");main.className="loading";
 const h=document.createElement("h1");h.textContent="Unable to start adventure";
 const p=document.createElement("p");p.setAttribute("role","alert");p.textContent=error.message;
 main.append(h,p);root.append(main);console.error("Hunt adventure loading failed",error);
}
if("serviceWorker" in navigator && new URLSearchParams(location.search).get("review")!=="completed")navigator.serviceWorker.register(new URL("../service-worker.js",import.meta.url)).catch(console.error);
