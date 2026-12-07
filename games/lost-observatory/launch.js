import {protectPuzzleSurface} from '../../engine/ui/puzzle-surface.js';
import {puzzleAnalytics} from './analytics-config.js';
import {presentation} from "./presentation.js";
import {createAudioController} from "../../engine/audio/controller.js";
import {completeWithStory} from "../../engine/core/story-controller.js";
import {mountShell} from "../../engine/ui/shell.js";
function launchMark(){
 const logo=document.createElement("img");logo.alt="The Lost Observatory";
 logo.src=new URL("./branding/logo-transparent.png",import.meta.url).href;
 logo.style.cssText="display:block;width:min(48vw,12rem);height:auto;margin:0 auto .8rem";
 return logo;
}
export function launchAdventure(root,{game,content,store,analytics,installation,resume=false}){
 if(resume) document.documentElement.dataset.huntGameplay="";
 if(resume&&store.read().onboarding.completed){
  const launch=document.createElement("main");launch.className="loading";
  const button=document.createElement("button");button.className="primary-button";button.textContent="Resume Adventure";
  launch.append(launchMark(),button);root.replaceChildren(launch);
  button.addEventListener("click",()=>{
   analytics?.start();
   const sharedAudio=createAudioController(new URL('./audio/',import.meta.url),analytics);
   sharedAudio.unlock();sharedAudio.setRoom("archive");
   mountShell(root,{game,content,store,analytics,installation,puzzleAnalytics,sharedAudio,presentation});
  },{once:true});
  return;
 }
 const launch=document.createElement("main");
 launch.style.cssText="height:100dvh;display:grid;place-items:center;background:#10242d";
 const button=document.createElement("button");button.className="primary-button";button.textContent="Begin Adventure";
 const advance=document.createElement("div");advance.style.textAlign="center";
 if(resume)advance.append(launchMark());
 advance.append(button);launch.append(advance);root.replaceChildren(launch);
 button.disabled=true;
 const frame=document.createElement("iframe");frame.title="Opening cinematic";frame.allow="autoplay; fullscreen";frame.style.cssText="position:fixed;inset:0;width:100%;height:100dvh;border:0;background:#000;visibility:hidden;pointer-events:none";
 const tutorial=document.createElement("iframe");tutorial.title="Observatory Entrance";tutorial.style.cssText=frame.style.cssText;tutorial.allow="autoplay";
 tutorial.src="./games/lost-observatory/packets/puzzles/00_observatory_entrance_PUZZLE_PACKET_FINAL.html";
 let tutorialReady=false;
 tutorial.addEventListener("load",()=>{if(tutorial.contentDocument?.URL!=="about:blank")tutorialReady=true;});
 root.append(tutorial);
 const sharedAudio=createAudioController(new URL('./audio/',import.meta.url),analytics);button.addEventListener("click",()=>sharedAudio.unlock(),{once:true});
 const entranceAudio=new Audio("./games/lost-observatory/packets/puzzles/00_observatory_entrance_UNLOCK_AND_OPEN_AUDIO_FINAL.mp3");entranceAudio.preload="auto";
 let play=null, entranceStarted=false, archiveEntered=false;
 const controls=d=>[...d.querySelectorAll("button,input,[role=button],a")];
 const label=b=>(b.textContent||b.value||"").trim();
 const visible=b=>b.getClientRects().length>0&&b.ownerDocument.defaultView.getComputedStyle(b).visibility!=="hidden";
 function enterArchive(){
  if(archiveEntered)return;archiveEntered=true;sharedAudio.setRoom("archive");
  const fadeAudio=setInterval(()=>{entranceAudio.volume=Math.max(0,entranceAudio.volume-.1);if(entranceAudio.volume===0){clearInterval(fadeAudio);entranceAudio.pause();}},45);
  analytics?.finish(false);
  completeWithStory(store,content.puzzles.find(p=>p.id==="observatory-entrance"),content.storyChains);
  store.transact(s=>{s.onboarding.completed=true;s.onboarding.tutorialCompleted=true;s.navigation.lastMeaningfulScreen="archive";s.navigation.archiveTab="characters";});
  const curtain=document.createElement("div");curtain.style.cssText="position:fixed;inset:0;background:#000;z-index:2147483647;opacity:0;transition:opacity 2200ms ease;pointer-events:auto";
  document.body.append(curtain);requestAnimationFrame(()=>requestAnimationFrame(()=>curtain.style.opacity="1"));
  const fadeStarted=performance.now();
  setTimeout(()=>{
   root.replaceChildren();mountShell(root,{game,content,store,analytics,installation,puzzleAnalytics,initialArchiveRevealPending:true,sharedAudio,presentation});
   const wait=setInterval(()=>{
    const f=root.querySelector("iframe");const d=f?.contentDocument;
    if(!d?.querySelector("#stage")||f.style.opacity==="0")return;
    const imgs=[...d.querySelectorAll("#stage img")];if(!imgs.length||imgs.some(i=>!i.complete||!i.naturalWidth))return;
    clearInterval(wait);setTimeout(()=>{curtain.style.transition="opacity 2400ms ease";curtain.style.opacity="0";setTimeout(()=>{curtain.remove();window.dispatchEvent(new CustomEvent("hunt:archive-visible"));},2450);},Math.max(0,2220-(performance.now()-fadeStarted)));
   },80);
  },1220);
 }
 function startEntrance(){
  if(entranceStarted)return;
  const d=frame.contentDocument;
  const preview=controls(d).find(b=>/preview post-tutorial entrance/i.test(label(b)));
  if(!preview){console.error("Entrance preview control unavailable");return;}
  entranceStarted=true;
  tutorial.style.pointerEvents="none";
  tutorial.style.transition="opacity 300ms ease";tutorial.style.opacity="0";
  frame.style.opacity="0";frame.style.transition="opacity 400ms ease";
  frame.style.visibility="visible";frame.style.pointerEvents="auto";
  preview.click();
  requestAnimationFrame(()=>requestAnimationFrame(()=>frame.style.opacity="1"));
  setTimeout(()=>tutorial.style.visibility="hidden",310);
  let departed=false;
  let timer;
  const check=()=>{
   if(archiveEntered){clearInterval(timer);return;}
   const review=visible(preview);
   if(!review)departed=true;
   const finish=controls(d).find(b=>visible(b)&&/^(return to archive|continue to archive|enter archive|enter the observatory|replay entrance|replay post-tutorial entrance)$/i.test(label(b)));
   if(departed&&(review||finish)){
    observer.disconnect();clearInterval(timer);
    // Hide review controls before the browser paints the returned review screen.
    d.documentElement.style.background="#000";
    d.body.style.visibility="hidden";
    document.body.style.background="#000";enterArchive();
   }
  };
  const observer=new MutationObserver(check);
  observer.observe(d.body,{subtree:true,attributes:true,childList:true,attributeFilter:["class","style","hidden"]});
  timer=setInterval(check,50);check();
 }
 tutorial.addEventListener("load",()=>{
  const d=tutorial.contentDocument;if(!d||d.URL==="about:blank")return;
  protectPuzzleSurface(d);
  // Keep the approved dial geometry; extend the backdrop and letter viewport.
  const stage=d.querySelector("#stage");
  if(stage){
   const style=d.createElement("style");
   style.textContent="body{background-color:#090e10;background-position:center;background-size:cover;background-repeat:no-repeat}#letter{position:fixed;inset:auto;left:0;top:calc((100% - 100dvh)/2);width:100%;height:100dvh;overflow-y:auto}"; 
   d.head.append(style);
   d.body.style.backgroundImage="none";
   d.body.style.minHeight="100dvh";
  }
  const dial=d.querySelector("#dial");if(dial){const original=dial.onpointermove;dial.onpointerdown&&dial.addEventListener("pointerdown",()=>sharedAudio.unlock());dial.onpointermove=function(e){const before=tutorial.contentWindow.eval("Math.round(-unwrapped/9)");const result=original?.call(this,e);const after=tutorial.contentWindow.eval("Math.round(-unwrapped/9)");for(let i=0;i<Math.abs(after-before);i++)sharedAudio.effect("dialTick");return result;};}
  d.addEventListener("click",event=>{if(event.target.closest("button")&&/instructions|help/i.test(label(event.target.closest("button"))))analytics?.event("tutorial_help","observatory-entrance");},true);
  const unlock=d.querySelector("#unlock");
  if(unlock){const original=unlock.onclick;unlock.onclick=function(event){
   const before=d.querySelector("#success")?.className;
   const result=original?.call(this,event);
   analytics?.submission(tutorial.contentWindow.eval("completed")?"correct":"incorrect");
   if(tutorial.contentWindow.eval("completed")&&!entranceStarted&&entranceAudio.paused){
    entranceAudio.currentTime=0;entranceAudio.volume=.8;entranceAudio.play().catch(console.warn);
   }
   return result;
  };}
  const success=d.querySelector("#success");
  if(success){
   success.style.visibility="hidden";
   new MutationObserver(()=>{if(success.classList.contains("show"))startEntrance();}).observe(success,{attributes:true,attributeFilter:["class"]});
  }
  tutorial.contentWindow.addEventListener("lost-observatory:tutorial-complete",startEntrance);
 });
 window.addEventListener("message",e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&entranceStarted&&["hunt:return-to-archive","hunt:archive-return","hunt:entrance-completed","lost-observatory:entrance-complete"].includes(e.data?.type))enterArchive();});

 function openTutorial(){
  if(!tutorialReady){setTimeout(openTutorial,100);return;}
  frame.style.visibility="hidden";frame.style.pointerEvents="none";
  tutorial.style.visibility="visible";tutorial.style.pointerEvents="auto";
 }

 frame.src="./games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html";
 frame.addEventListener("load",()=>{
  const d=frame.contentDocument;
  if(!d||d.URL==="about:blank")return;
  analytics?.observe(d);
  d.addEventListener("click",event=>{
   const target=event.target.closest("button,input,[role=button],a");
   if(target&&/skip/i.test(label(target)))analytics?.event("cinematic_skip","opening");
   if(target&&/^begin adventure$/i.test((target.textContent||target.value||"").trim())){
    analytics?.event("cinematic_complete","opening");
    analytics?.open("observatory-entrance");
    openTutorial(); // Allow the original title action to prepare the hidden entrance preview.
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
 const openingAudio=event=>{
  if(event.source!==frame.contentWindow||event.origin!==location.origin||event.data?.type!=="observatory:opening-audio")return;
  if(event.data.action==="interrupt")analytics?.event("audio_interrupt","opening");
  if(event.data.action==="recover")analytics?.event("audio_recover","opening");
 };
 window.addEventListener("message",openingAudio);
 const trackFrame=new MutationObserver(()=>{
  if(!frame.isConnected){window.removeEventListener("message",openingAudio);trackFrame.disconnect();}
 });
 root.append(frame);
 trackFrame.observe(root,{childList:true});
 button.onclick=()=>{
  if(!play)return;
  analytics?.start();
  analytics?.event("cinematic_open","opening");
  play.click();
  frame.style.visibility="visible";frame.style.pointerEvents="auto";launch.remove();
 };
}
