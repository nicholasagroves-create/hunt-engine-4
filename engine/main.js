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
 let play=null;
 frame.addEventListener("load",()=>{
  const d=frame.contentDocument;
  play=[...d.querySelectorAll("button,input[type=button]")].find(b=>/^play opening$/i.test((b.textContent||b.value||"").trim()));
  if(!play){button.textContent="Unable to load opening";return;}
  button.disabled=false;
 });
 root.append(frame);
 frame.src="./games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html";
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
