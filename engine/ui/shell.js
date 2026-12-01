import {mountAudioControls,bindAudioFrame} from "../audio/controls.js";
import {createAudioController} from "../audio/controller.js";
import {runInterfaceTour} from "./interface-tour.js";
import {mountHtmlPacket} from "./html-packet.js";
import {completeWithStory} from "../core/story-controller.js";
import {mountCompass} from "./compass.js";
import {openCurrentChain,currentChain} from "../core/story-controller.js";
import {createPuzzleController} from "../core/puzzle-controller.js";
import {openingSteps,nextOpeningStep,canSkipOpeningStep} from "../core/onboarding.js";
import {resolveDiscovery,parseDiscoveryInput} from "../core/discovery.js";
import {openCameraScanner} from "./scanner.js";
// Task 7: configurable application shell. Mechanics and scanner arrive in Phase 2.
const DEFAULT_NAV=[
 {id:"archive",label:"Archive",icon:"▦"},
 {id:"scan",label:"Scan",icon:"⌾",prominent:true},
 {id:"transmissions",label:"Messages",icon:"✉",module:"transmissions"},
 {id:"finale",label:"Finale",icon:"✦",module:"finale"}
];
const DEFAULT_ARCHIVE=[
 {id:"characters",label:"Characters",layout:"characters",module:"characters"},
 {id:"journal",label:"Journal",layout:"journal",module:"journal"},
 {id:"inventory",label:"Inventory",layout:"inventory",module:"inventory"}
];
const ICONS={archive:"▦",scan:"⌾",transmissions:"✉",finale:"✦",characters:"◉",journal:"▤",inventory:"◇"};
const validId=v=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(v);
function resolveTabs(config,fallback,modules){
 const source=Array.isArray(config)?config:fallback;
 return source.filter(t=>t&&validId(t.id)&&t.enabled!==false&&(!t.module||modules[t.module]!==false))
  .map(t=>({id:t.id,label:String(t.label||t.id),icon:String(t.icon||ICONS[t.id]||"◇"),layout:String(t.layout||t.id),prominent:t.prominent===true}));
}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function btn(text,fn,cls=""){const node=el("button",cls,text);node.type="button";node.addEventListener("click",fn);return node;}
function listPanel(title,description,entries,open){
 const section=el("section","collection");
 section.append(el("h2","section-heading",title),el("p","muted",description));
 if(!entries.length)section.append(el("p","empty-state","Nothing here yet. Keep exploring!"));
 for(const item of entries)section.append(btn(item.title,()=>open(item),"collection-item"));
 return section;
}
export function mountShell(root,{game,content,store,initialArchiveRevealPending=false,activationTest=false,sharedAudio=null}){
 const nav=resolveTabs(game.navigation,DEFAULT_NAV,game.modules||{});
 const archive=resolveTabs(game.archiveTabs,DEFAULT_ARCHIVE,game.modules||{});
 if(!nav.length)throw Error("Adventure needs at least one navigation destination");
 const transition=game.shell?.transition||"fade";
 const save=store.read();
 const opening=openingSteps(game,content);
 let screen=nav.some(t=>t.id===save.navigation.lastMeaningfulScreen)?save.navigation.lastMeaningfulScreen:nav[0].id;
 let tab=archive.some(t=>t.id===save.navigation.archiveTab)?save.navigation.archiveTab:archive[0]?.id;
 let selected=save.navigation.archiveItemId||null;
 let tutorialPreview=false, tutorialStep=null, detail=null, puzzle=false, scanning=false, manual=false, scanMessage="", activePuzzle=null, puzzleController=null, puzzleReplay=false, scannerSession=null, replayOpening=false, onboarding=!save.onboarding.completed&&game.onboarding?.enabled!==false;
 const scrolls={...(save.navigation.archiveScroll||{})};
 let screenScroll=0;
 const wrapper=el("div","app-shell");
 const audio=game.id==="lost-observatory"?(sharedAudio||createAudioController()):null;
 const roomMap={"observatory-entrance":"entrance","records-room":"records","observation-dome":"dome","private-laboratory":"laboratory","radio-room":"radio","circuit-chamber":"circuit","dawn-protocol":"dawn"};
 const audioControls=audio?mountAudioControls(audio):null;
 if(audio){document.addEventListener("load",e=>{if(e.target instanceof HTMLIFrameElement)bindAudioFrame(e.target,audio)},true);}
 let audioRoom;

 if(game.id==="lost-observatory"){const link=document.createElement("link");link.rel="stylesheet";link.href="./games/lost-observatory/skin.css";document.head.append(link);}
 root.replaceChildren(wrapper);
 const persist=mutator=>{try{store.transact(mutator);return true;}catch(e){window.alert(e.message);return false;}};
 const storyJournalMetadata={"001":{"number":"001","title":"A Letter from Clara Finch","author":"Clara Finch","heading":"Blackwood Observatory — 1937","showPortrait":true},"002":{"number":"002","title":"An Unusual Signal","author":"Dr. Elias Vale","heading":"Blackwood Observatory — Research Journal","showPortrait":true},"003":{"number":"003","title":"Something Extraordinary","author":"Clara Finch","heading":"Personal Journal","showPortrait":true},"004":{"number":"004","title":"An Extraordinary Proposal","author":"Dr. Elias Vale","heading":"Blackwood Observatory — Research Journal","showPortrait":true},"005":{"number":"005","title":"The Professor’s Machine","author":"Arthur Bell","heading":"Engineering Log","showPortrait":true},"006":{"number":"006","title":"First Transmission","author":"Dr. Elias Vale","heading":"Blackwood Observatory — Research Journal","showPortrait":true},"007":{"number":"007","title":"Beyond the Signal","author":"Dr. Elias Vale","heading":"Blackwood Observatory — Research Journal","showPortrait":true},"008":{"number":"008","title":"A Growing Concern","author":"Clara Finch","heading":"Personal Journal","showPortrait":true},"009":{"number":"009","title":"Emergency Safeguards","author":"Arthur Bell","heading":"Engineering Log","showPortrait":true},"010":{"number":"010","title":"The Final Experiment","author":"Dr. Elias Vale","heading":"Blackwood Observatory — Research Journal","showPortrait":true},"011":{"number":"011","title":"Please Don’t Go","author":"Clara Finch","heading":"Personal Journal","showPortrait":true},"012":{"number":"012","title":"He Is Gone","author":"Arthur Bell","heading":"Engineering Log — Incident Report","showPortrait":true},"013":{"number":"013","title":"A Second Chance","author":"Clara Finch","heading":"Personal Journal","showPortrait":true},"014":{"number":"014","title":"Preparing the Way","author":"Arthur Bell","heading":"Engineering Log","showPortrait":true},"015":{"number":"015","title":"To the Grandchild I May Never Know","author":"Clara Finch","heading":"Personal Journal","showPortrait":true},"016":{"number":"016","title":"Vale’s Riddle","author":"Dr. Elias Vale","heading":"Blackwood Observatory — Restricted Research Notes","showPortrait":true},"017":{"number":"017","title":"A Lifetime of Thanks","author":"Dr. Elias Vale","heading":"Closing Letter — Cinematic Narration","showPortrait":true}};
 let dawnActivationPending=false,activationAudio=null;
 function allPlates(){const required=(content.puzzles||[]).filter(p=>["records-room","observation-dome","private-laboratory","radio-room","circuit-chamber"].includes(p.id)).flatMap(p=>p.rewards||[]);return required.length===5&&required.every(id=>store.read().inventory.collected.includes(id));}
 const activationBytes=fetch("./games/lost-observatory/packets/skins/lost_observatory_DAWN_ACTIVATION_AUDIO_FINAL.mp3").then(r=>{if(!r.ok)throw Error("Activation audio unavailable");return r.arrayBuffer();}).catch(()=>null);
 let activationBuffer=null;
 function armActivationAudio(){try{activationAudio ||= new (window.AudioContext||window.webkitAudioContext)();activationAudio.resume().catch(()=>{});activationBytes.then(b=>{if(b&&!activationBuffer)return activationAudio.decodeAudioData(b.slice(0)).then(v=>activationBuffer=v);}).catch(console.warn);}catch{}}
 function activationSound(){try{if(!activationAudio||!activationBuffer)return;const source=activationAudio.createBufferSource();source.buffer=activationBuffer;source.connect(activationAudio.destination);source.start();}catch(e){console.warn(e);}}
 function showDormantDawn(target){
  const layer=el("div");layer.style.cssText="position:fixed;inset:0;z-index:100001;background:#100c08;overflow:hidden";
  const f=document.createElement("img");f.alt="Dormant Dawn Protocol machine";f.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none";f.src="./games/lost-observatory/packets/skins/lost_observatory_DAWN_DORMANT_ROOM_FINAL.png";
  const note=document.createElement("img");note.src="./games/lost-observatory/packets/skins/lost_observatory_DAWN_DORMANT_NOTE_FINAL.png";note.alt="Clara: The machine remains dormant. All five sequence plates must be recovered before the Dawn Protocol can be activated.";note.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;display:none;pointer-events:none";
  const exit=btn("Exit",()=>layer.remove());exit.setAttribute("aria-label","Exit to Archive");exit.style.cssText="position:absolute;right:1%;top:4.5%;width:20%;height:6%;opacity:0;z-index:3";
  const close=btn("Return to Archive",()=>layer.remove());close.style.cssText="position:absolute;left:21%;top:59%;width:58%;height:7%;opacity:0;display:none;z-index:3";
  const touch=btn("Examine dormant machine",()=>{note.style.display="block";close.style.display="block";touch.remove();note.animate([{opacity:0},{opacity:1}],{duration:350});});touch.style.cssText="position:absolute;inset:0;opacity:0;width:100%;height:100%;z-index:2";
  layer.append(f,note,touch,exit,close);wrapper.append(layer);
 }
 let pendingArchiveReveal=null,pendingInventoryReveal=null,storyJournalFrame=null,storyPuzzleFade=false;
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 function fadeIn(node,ms=450){return node.animate([{opacity:0},{opacity:1}],{duration:ms,easing:"ease-in-out"}).finished.catch(()=>{});}
 function scanFlash(){const f=el("div");f.style.cssText="position:fixed;inset:0;z-index:100000;pointer-events:none;background:#ffd58b";wrapper.append(f);return f.animate([{opacity:0},{opacity:.42},{opacity:0}],{duration:420}).finished.then(()=>f.remove());}

 async function showStoryJournals(ids,done){
  const queue=ids.filter(id=>!store.read().journals.read.includes(id));
  if(!queue.length){done();return;}
  const id=queue.shift(),j=content.journals.find(x=>x.id===id);
  const src=j?.contentBlocks?.find(b=>b.type==="document")?.src;
  try{
   const response=await fetch(src);if(!response.ok)throw Error("Journal unavailable");
   const doc=new DOMParser().parseFromString(await response.text(),"text/html");
   const body=doc.querySelector(".paper .script,.document .script,.letter .script,.journal-paper .script,article .script");
   const text=[...body.querySelectorAll("p")].map(p=>p.textContent).join("\n\n");
   if(!text.trim())throw Error("Empty journal");
   const frame=document.createElement("iframe");frame.style.cssText="position:fixed;inset:0;width:100%;height:100dvh;border:0;z-index:99999;background:#201008";
   frame.style.opacity="0";frame.style.pointerEvents="none";
   frame.onload=async()=>{frame.contentWindow.setJournalReader({...storyJournalMetadata[id.slice(-3)],text,mode:queue.length?"next":"continue"});await Promise.allSettled([...frame.contentDocument.images].map(i=>i.decode()));const old=storyJournalFrame;storyJournalFrame=frame;frame.style.opacity="1";await fadeIn(frame);if(old&&old!==frame)old.remove();frame.style.pointerEvents="auto";};
   const listener=e=>{if(e.source!==frame.contentWindow||e.origin!==location.origin||!["journal-reader:next","journal-reader:continue"].includes(e.data?.type))return;
    window.removeEventListener("message",listener);persist(s=>{if(!s.journals.read.includes(id))s.journals.read.push(id);});frame.style.pointerEvents="none";showStoryJournals(queue,done);
   };
   window.addEventListener("message",listener);frame.src="./games/lost-observatory/packets/skins/archive-v1/lost_observatory_JOURNAL_READER_SKIN_FINAL.html";wrapper.append(frame);
  }catch(e){console.error(e);window.alert("Unable to open journal. Please try again.");}
 }
 function beginStoryPuzzle(){
  armActivationAudio();
  const chain=!puzzleReplay&&activePuzzle?.advancesStory?currentChain(content.storyChains,store.read()):null;
  if(!chain){render();return;}
  persist(s=>{if(!s.story.openedChains.includes(chain.id))s.story.openedChains.push(chain.id);s.story.activeChainId=chain.id;for(const id of chain.openingEntries||[])if(!s.journals.unlocked.includes(id))s.journals.unlocked.push(id);});
  scanFlash().then(()=>showStoryJournals(chain.openingEntries||[],()=>{storyPuzzleFade=true;render();}));
 }
 const readMessages=new Set();
 let notificationSeen=new Set();
 const unreadCount=s=>s.transmissions.active.filter(x=>!notificationSeen.has(typeof x==="string"?x:x.id||x.transmissionId)).length;
 const exitParchmentArt=new Image();
 if(game.id==="lost-observatory")exitParchmentArt.src="./games/lost-observatory/packets/skins/lost_observatory_PUZZLE_EXIT_PARCHMENT_FINAL.png";
 function confirmPuzzleExit(){
  if(wrapper.querySelector("[data-exit-confirm]"))return;
  const shade=el("div");shade.dataset.exitConfirm="true";shade.style.cssText="position:fixed;inset:0;z-index:2147483000;background:#000a;display:grid;place-items:center;padding:24px";
  const panel=el("section");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.style.cssText="width:min(100%,420px);padding:24px;color:#40250e;background:#e6c18b;border:4px double #9d6a2d;border-radius:10px;box-shadow:0 8px 35px #000;font-family:Georgia,serif;text-align:center";
  panel.append(el("h2","","Leave this puzzle?"),el("p","","Your unfinished attempt will reset. You may return to this puzzle later."));
  const keep=btn("CONTINUE PLAYING",()=>shade.remove()),leave=btn("RETURN TO ARCHIVE",()=>{shade.remove();puzzle=false;activePuzzle=null;puzzleController=null;puzzleReplay=false;tutorialStep=null;screen="archive";tab="characters";detail=null;remember();render();});
  for(const b of [keep,leave]){b.style.cssText="display:block;width:100%;margin-top:12px;padding:14px 8px;border:3px double #cda65e;border-radius:7px;background:#173c30;color:#ffe1a0;font:bold 15px Georgia,serif";panel.append(b);}leave.style.background="#674326";shade.append(panel);wrapper.append(shade);keep.focus();
  if(game.id==="lost-observatory"){
   panel.style.visibility="hidden";
   const art=exitParchmentArt.cloneNode();
   const showArt=()=>{if(!shade.isConnected)return;
    panel.style.cssText="position:relative;width:min(94vw,560px,105dvh);aspect-ratio:760/640;filter:drop-shadow(0 10px 16px #0009)";
    const crop=el("div");crop.style.cssText="position:absolute;inset:0;overflow:hidden;clip-path:polygon(1% 6%,4% 2%,10% 0%,20% 2%,29% 1%,39% 3%,48% 1%,58% 2%,68% 1%,78% 2%,89% 0%,97% 3%,99% 8%,99% 30%,98% 47%,100% 65%,99% 88%,97% 97%,90% 99%,80% 98%,70% 100%,60% 98%,50% 99%,40% 98%,30% 100%,20% 98%,10% 100%,3% 97%,0% 90%,1% 70%,0% 48%,1% 28%)";
    art.alt="Leave this puzzle? Your unfinished attempt will reset. You may return to this puzzle later.";art.style.cssText="position:absolute;width:109.474%;height:281.563%;max-width:none;left:-5.263%;top:-84.375%;pointer-events:none";
    crop.append(art);panel.replaceChildren(crop,keep,leave);
    for(const [b,top] of [[keep,55],[leave,74]]){b.style.cssText="position:absolute;left:26%;width:65%;top:"+top+"%;height:15%;margin:0;opacity:0;cursor:pointer";}panel.style.visibility="visible";keep.focus();
   };
   if(art.complete&&art.naturalWidth)showArt();else{art.onload=showArt;art.onerror=()=>{shade.remove();console.error("Exit parchment unavailable");};}
  }
 }
 const remember=()=>{
  persist(s=>{s.navigation.lastMeaningfulScreen=screen;s.navigation.archiveTab=tab||null;s.navigation.archiveItemId=selected;s.navigation.archiveScroll=scrolls;});
 };
 function stopScanner(){if(scannerSession){scannerSession.stop();scannerSession=null;}scanning=false;}
 function switchScreen(id){
  if(id==="transmissions")for(const x of store.read().transmissions.active)notificationSeen.add(typeof x==="string"?x:x.id||x.transmissionId);
  audio?.uiEffect(({archive:"01",journal:"17",scan:"12",inventory:"20",transmissions:"messageNav"})[id]||"01");
  if(puzzle||onboarding)return;
  stopScanner();manual=false;scanMessage="";
  if(screen==="archive")captureScroll();
  screen=id;detail=null;remember();render();if(id==="scan"&&game.id!=="lost-observatory")startScanner();
 }
 function captureScroll(){
  const pane=wrapper.querySelector(".screen-body");
  if(pane&&screen==="archive"&&tab)scrolls[tab]=pane.scrollTop;
 }
 function switchTab(id){
  captureScroll();tab=id;selected=null;detail=null;remember();render();
 }
 function openItem(item){
  selected=item.id;detail=item;remember();render();
 }
 function advanceOpening(step,skipped=false){
  if(step.type==="tutorial-puzzle")return;
  if(!replayOpening&&step.grants){if(!persist(s=>{for(const id of step.grants.journals||[])if(!s.journals.unlocked.includes(id))s.journals.unlocked.push(id);for(const id of step.grants.inventory||[])if(!s.inventory.collected.includes(id))s.inventory.collected.push(id);for(const id of step.grants.achievements||[])if(!s.achievements.includes(id))s.achievements.push(id);}))return;}
  if(!replayOpening&&step.type==="narrative"&&!store.read().story.completedChains.length){try{openCurrentChain(store,content.storyChains||[]);}catch(e){window.alert(e.message);return;}}
  if(step.type==="access"){
   const input=wrapper.querySelector("#player-access-name");
   const name=input?.value.trim();
   if(!name){input?.focus();return;}
   if(!persist(s=>{s.player.name=name.slice(0,100);s.player.access="active";if(!replayOpening)s.onboarding.completedScreens.push(step.id);} ))return;
  }else if(!replayOpening){
   if(!persist(s=>{const key=skipped?"skippedScreens":"completedScreens";s.onboarding[key].push(step.id);
    if(step.type==="launch"){s.onboarding.completed=true;s.onboarding.tutorialCompleted=game.tutorial?.enabled!==true;}
   }))return;
  }
  if(step.type==="launch"){
   replayOpening=false;onboarding=false;
   const pending=store.read().onboarding.pendingInitialQr;
   if(pending&&!store.read().onboarding.rescanPromptShown){
    persist(s=>{s.onboarding.rescanPromptShown=true;s.onboarding.pendingInitialQr=null;});
    screen="scan";remember();render();
    scanMessage="Opening complete. Scan the discovery code again to begin the puzzle.";render();return;
   }
   remember();render();return;
  }
  render();
 }
 function skipOpeningForDev(){
  const first=(content.storyChains||[]).slice().sort((a,b)=>a.sequence-b.sequence)[0];
  if(!persist(s=>{s.player.access="active";if(!s.player.name)s.player.name="DEV Tester";s.onboarding.completed=true;s.onboarding.completedScreens=[...new Set([...s.onboarding.completedScreens,...opening.filter(x=>x.type!=="tutorial-puzzle").map(x=>x.id)])];s.onboarding.tutorialCompleted=false;if(first){for(const j of first.openingEntries||[])if(!s.journals.unlocked.includes(j))s.journals.unlocked.push(j);if(first.archiveAssignment&&!s.characters.revealed.includes(first.archiveAssignment))s.characters.revealed.push(first.archiveAssignment);if(!s.story.openedChains.includes(first.id))s.story.openedChains.push(first.id);if(!s.story.completedChains.includes(first.id))s.story.activeChainId=first.id;}}))return;
  onboarding=false;replayOpening=false;screen="archive";tab="characters";detail=null;render();
 }
 function resetDevProgress(){
  if(!window.confirm("Reset this DEV test run? All local test completions and shelf tiles will be cleared."))return;
  if(!persist(s=>{const fresh={player:{name:"DEV Tester",access:"active"},onboarding:{completed:false,completedScreens:[],skippedScreens:[],tutorialSteps:[],tutorialCompleted:false,pendingInitialQr:null,rescanPromptShown:false},puzzles:{discovered:[],completed:[]},story:{openedChains:[],completedChains:[],activeChainId:null},characters:{revealed:[],completed:[],biographySections:[],tiles:[]},journals:{unlocked:[],read:[]},inventory:{collected:[],applied:[]},transmissions:{active:[],dismissed:[],pending:[]},achievements:[],finale:{completed:false,masteryCompleted:false},navigation:{lastMeaningfulScreen:null,lastViewedCharacterId:null,latestTileCharacterId:null,archiveTab:null,archiveItemId:null,archiveScroll:{}}};Object.assign(s,fresh);} ))return;
  skipOpeningForDev();
 }
 function renderOpening(){
  const step=replayOpening?opening[replayIndex]:nextOpeningStep(opening,store.read());
  if(!step){onboarding=false;replayOpening=false;render();return;}
  const stage=el("main","opening-stage opening-"+step.type);
  stage.append(el("p","eyebrow","HUNT ENGINE 4.0 · OPENING TEST"));
  const count=replayOpening?replayIndex+1:Math.max(1,opening.findIndex(s=>s.id===step.id)+1);
  stage.append(el("p","opening-progress","Stage "+count+" of "+opening.length));
  const headings={access:"Player access",studio:"Studio introduction",sponsor:"Sponsor presentation",title:"Adventure title",narrative:"Narrative introduction",instruction:"Instructions",launch:"Adventure launch","tutorial-puzzle":"Interactive tutorial"};
  stage.append(el("h1","",step.presentation?.heading||headings[step.type]||step.id));
  for(const block of step.contentBlocks||[]){
   if(block.type==="text")stage.append(el("p","opening-copy",block.text));
   else if(block.type==="image"){const img=el("img","opening-media");img.src=block.src;img.alt=block.alt||"";stage.append(img);}
   else if(block.type==="audio"||block.type==="video"){const media=el(block.type,"opening-media");media.controls=true;media.src=block.src;stage.append(media);if(block.transcript)stage.append(el("p","muted",block.transcript));}
   else if(block.type==="document")stage.append(el("p","muted",block.caption||"Document available in the adventure."));
  }
  if(step.presentation?.packetSrc){
   stage.style.cssText="display:flex;flex-direction:column;height:100dvh;padding:0;max-width:none";
   stage.replaceChildren();
   mountHtmlPacket(stage,{src:step.presentation.packetSrc});
  }
  if(step.type==="access"&&!replayOpening){
   const input=el("input","opening-name");input.id="player-access-name";input.type="text";input.maxLength=100;input.autocomplete="name";input.placeholder="Your name";input.value=store.read().player.name||"";input.setAttribute("aria-label","Player name");stage.append(input);
  }
  if(step.type==="tutorial-puzzle"){
   const target=(content.puzzles||[]).find(p=>p.id===step.puzzleId);
   if(!target){stage.append(el("p","muted","Tutorial puzzle missing."));}
   else if(!store.read().journals.unlocked.includes(target.mechanicConfig?.requiredJournalId)&&!replayOpening){stage.append(el("p","muted","Journal 1 must be unlocked before the tutorial."));}
   else stage.append(btn("Begin "+target.title,()=>{activePuzzle=target;tutorialStep=step;tutorialPreview=replayOpening;puzzleReplay=tutorialPreview;puzzleController=createPuzzleController({puzzle:target,store,storyChains:content.storyChains||[],replay:tutorialPreview,tutorialShelfCharacterId:store.read().story.completedChains.length?(content.storyChains||[])[0]?.archiveAssignment:null});puzzle=true;render();},"primary-button"));
  }else{
   stage.append(btn(step.type==="launch"?"Enter adventure":step.type==="access"?"Continue":"Continue",()=>{if(replayOpening){if(replayIndex<opening.length-1){replayIndex++;render();}else{replayOpening=false;render();}}else advanceOpening(step);},"primary-button"));
   if(!replayOpening&&canSkipOpeningStep(step))stage.append(btn("Skip this screen",()=>advanceOpening(step,true),"opening-skip"));
  }
  if(!replayOpening)stage.append(btn("Skip opening (DEV)",skipOpeningForDev,"opening-skip"));
  if(replayOpening)stage.append(btn("Exit preview",()=>{replayOpening=false;render();},"opening-skip"));
  wrapper.append(stage);
 }
 let replayIndex=0;
 let endingStage=-1;
 const endingPackets=["06_dawn_protocol_TRANSITION_FINAL.html","07_closing_cinematic_CINEMATIC_PACKET_FINAL.html"];
 async function startScanner(){
  if(onboarding||puzzle||screen!=="scan")return;
  stopScanner();manual=false;scanMessage="";scanning=true;render();
  const video=wrapper.querySelector("#scanner-video");
  if(!video)return;
  const session=openCameraScanner(video,{onCode:raw=>handleDiscovery(raw),onError:message=>{scanMessage=message;scanning=false;render();}});
  scannerSession=session;
  try{await session.start();}catch(e){if(scannerSession===session){scanMessage=e.message||"Camera unavailable";scanning=false;render();}}
 }
 function handleDiscovery(raw){
  const parsed=parseDiscoveryInput(raw,game.id,location.href);
  if(!parsed.ok){scanMessage=parsed.message;render();return;}
  const result=resolveDiscovery(parsed.code,content.puzzles||[],store.read());
  if(!result.ok){scanMessage=result.message;render();return;}
  stopScanner();manual=false;scanMessage="";
  if(result.status==="locked"){scanMessage="This discovery is locked. Complete its prerequisites first.";render();return;}
  if(result.status==="ready"){try{store.discoverPuzzle(result.puzzle.id);}catch(e){scanMessage=e.message;render();return;}}
  activePuzzle=result.puzzle;puzzleReplay=result.status==="completed";puzzleController=createPuzzleController({puzzle:activePuzzle,store,storyChains:content.storyChains||[],replay:puzzleReplay});puzzle=true;beginStoryPuzzle();
 }

 function ensureTutorialShelf(){
  const id=activePuzzle?.id,first=(content.storyChains||[]).slice().sort((a,b)=>a.sequence-b.sequence)[0]?.archiveAssignment;
  if(!tutorialStep||!id||!first||!store.read().puzzles.completed.includes(id))return;
  if(store.read().characters.tiles.some(t=>t.puzzleId===id))return;
  persist(s=>{if(!s.characters.tiles.some(t=>t.puzzleId===id)){s.characters.tiles.push({puzzleId:id,characterId:first});s.navigation.latestTileCharacterId=first;}});
 }
 function replayTile(puzzleId){
  audio?.uiEffect("14");
  const target=(content.puzzles||[]).find(p=>p.id===puzzleId);
  if(!target){window.alert("This puzzle is no longer in the adventure packet.");return;}
  stopScanner();activePuzzle=target;puzzleReplay=true;
  puzzleController=createPuzzleController({puzzle:target,store,storyChains:content.storyChains||[],replay:true});
  puzzle=true;render();
 }
 function renderScanner(body){
  const head=el("header","screen-header");head.append(el("h1","","Scan"));body.append(head);
  const area=el("section","scanner-panel");
  if(manual){
   area.append(el("h2","","Enter discovery code"),el("p","muted","Enter the five-character code printed beneath the QR."));
   const form=el("form","code-form");
   const input=el("input","code-input");input.type="text";input.maxLength=5;input.autocomplete="off";input.autocapitalize="characters";input.spellcheck=false;input.placeholder="A7K3P";input.setAttribute("aria-label","Five-character discovery code");input.setAttribute("pattern","[A-Za-z0-9]{5}");input.required=true;
   input.addEventListener("input",()=>{input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,5);});
   form.append(input,btn("Find discovery",()=>{if(input.reportValidity())handleDiscovery(input.value);},"primary-button"));
   form.addEventListener("submit",event=>{event.preventDefault();if(input.reportValidity())handleDiscovery(input.value);});
   area.append(form,btn("← Back to camera",()=>{manual=false;startScanner();},"back-button"));
  }else{
   const camera=el("div","camera-frame");
   const video=el("video","camera-video");video.id="scanner-video";video.autoplay=true;video.playsInline=true;video.muted=true;video.setAttribute("aria-label","Live QR camera");
   camera.append(video,el("div","camera-guide"));area.append(camera);
   area.append(el("p","muted","Point your camera at a hunt QR code."));
   if(!scanning)area.append(btn("Open camera",startScanner,"primary-button"));
   area.append(btn("Can't scan? Enter a 5-character code",()=>{stopScanner();manual=true;scanMessage="";render();},"manual-link"));
  }
  if(scanMessage){const error=el("p","scanner-message",scanMessage);error.setAttribute("role","status");area.append(error);}
  body.append(area);
 }
  function renderArchive(body){
  const active=currentChain(content.storyChains||[],store.read());
  const head=el("header","screen-header");head.append(el("h1","", "The Archive"));body.append(head);
  if(active){const status=el("div","story-status");status.append(el("strong","",`Story chapter ${active.sequence}`),el("p","muted",store.read().story.openedChains.includes(active.id)?"Chapter opened. Complete an eligible puzzle to advance.":"A new chapter is ready."));if(!store.read().story.openedChains.includes(active.id))status.append(btn("Open chapter",()=>{try{openCurrentChain(store,content.storyChains);render();}catch(e){window.alert(e.message);}},"primary-button"));body.append(status);}else if((content.storyChains||[]).length)body.append(el("p","story-status","All test chapters completed."));
  if(!archive.length){body.append(el("p","empty-state","No archive collections enabled for this adventure."));return;}
  if(archive.length>1){
   const tabs=el("div","archive-tabs");tabs.setAttribute("role","tablist");tabs.setAttribute("aria-label","Archive collections");
   for(const t of archive){const b=btn(t.label,()=>switchTab(t.id),"archive-tab"+(tab===t.id?" active":""));b.setAttribute("role","tab");b.setAttribute("aria-selected",String(tab===t.id));tabs.append(b);}
   body.append(tabs);
  }
  const pane=el("div","screen-body");body.append(pane);
  const t=archive.find(t=>t.id===tab)||archive[0];
  if(!t)return;
  if(detail){
   pane.append(btn("← Back to "+t.label,()=>{detail=null;render();},"back-button"));
   pane.append(el("h2","",detail.title));
   if(t.layout==="characters"){
    const character=content.characters.find(c=>c.id===detail.id);if(character){pane.append(el("p","",character.biography));if(store.read().characters.completed.includes(character.id))for(const section of character.biographySections||[])for(const block of section.contentBlocks||[])if(block.type==="text")pane.append(el("p","",block.text));}
    const assigned=store.read().characters.tiles.filter(tile=>tile.characterId===detail.id);
    const shelf=el("section","character-shelf");shelf.append(el("h3","","Completed puzzles"));
    if(!assigned.length)shelf.append(el("p","muted","No completed puzzle tiles on this shelf yet."));
    for(const tile of assigned){const source=(content.puzzles||[]).find(p=>p.id===tile.puzzleId);
     const card=btn("",()=>replayTile(tile.puzzleId),"puzzle-tile");
     card.append(el("span","puzzle-tile-icon","✓"),el("span","puzzle-tile-title",source?.title||tile.puzzleId),el("span","puzzle-tile-action","Replay puzzle"));
     shelf.append(card);
    }
    pane.append(shelf);
   }else if(t.layout==="journal"){
    for(const block of detail.contentBlocks||[]){if(block.type==="text")pane.append(el("p","journal-entry",block.text));else if(block.type==="document"){const frame=mountHtmlPacket(pane,{src:block.src});frame.style.minHeight="70dvh";}}
   }else if(t.layout==="inventory"){const item=content.inventory.find(i=>i.id===detail.id);pane.append(el("p","",item?.description||""));}else pane.append(el("p","muted",t.label));
  }else if(t.layout==="characters"){
   const revealed=new Set(store.read().characters.revealed);
   const items=(content.characters||[]).filter(c=>revealed.has(c.id)).map(c=>({id:c.id,title:c.name||c.title||c.id}));
   if(game.id==="lost-observatory"){
    const portraits=el("div","observatory-portraits");
    for(const character of content.characters){const known=revealed.has(character.id),done=store.read().characters.completed.includes(character.id);const card=btn("",()=>{if(known)openItem({id:character.id,title:character.name});},"observatory-portrait");card.disabled=!known;const img=el("img");img.src=done?character.completedPortrait:known?character.portrait:character.unknownPortrait;img.alt=known?character.name:"Unknown character";card.append(img,el("span","",img.alt));portraits.append(card);}pane.append(portraits);
   }else pane.append(listPanel("Your characters","Characters and their puzzle tiles appear here as the story unfolds.",items,openItem));
  }else if(t.layout==="journal"){
   const unlocked=new Set(store.read().journals.unlocked);
   const items=(content.journals||[]).filter(j=>unlocked.has(j.id)).map(j=>({id:j.id,title:j.title||j.id,contentBlocks:j.contentBlocks}));
   pane.append(listPanel("Your journal","Collected story entries, in the order this adventure defines.",items,openItem));
  }else if(t.layout==="inventory"){
   const collected=new Set(store.read().inventory.collected);
   const items=(content.inventory||[]).filter(i=>collected.has(i.id)).map(i=>({id:i.id,title:i.name||i.title||i.id}));
   pane.append(listPanel("Your inventory","Items you've collected on your journey.",items,openItem));
  }else{
   pane.append(listPanel(t.label,"Custom collection template · content presentation will be supplied by this adventure.",[],openItem));
  }
  requestAnimationFrame(()=>{if(wrapper.contains(pane))pane.scrollTop=scrolls[tab]||0;});
 }
 function renderContent(body){
  if(screen==="archive"){renderArchive(body);return;}
  if(screen==="scan"){renderScanner(body);return;}
  const t=nav.find(t=>t.id===screen);
  const heading=t?.label||screen;
  body.append(el("header","screen-header",undefined));
  body.lastChild.append(el("h1","",heading));
  const panel=el("section","feature-panel");
  if(screen==="transmissions"){
   for(const t of content.transmissions||[]){panel.append(el("h2","",t.title));if(t.presentation?.packetSrc){const frame=mountHtmlPacket(panel,{src:t.presentation.packetSrc});frame.style.minHeight="70dvh";}else for(const b of t.contentBlocks||[])if(b.type==="text")panel.append(el("p","",b.text));}
  }else if(screen==="finale"){
   const target=content.puzzles.find(p=>p.id==="dawn-protocol");
   if(target){panel.append(el("h2","",target.title),el("p","muted",store.read().inventory.collected.length+" of 5 plates recovered"));panel.append(btn("Open Dawn Protocol",()=>{activePuzzle=target;puzzleReplay=store.read().finale.completed;puzzleController=createPuzzleController({puzzle:target,store,storyChains:content.storyChains,replay:puzzleReplay});puzzle=true;render();},"primary-button"));}
   else panel.append(el("p","muted","Final challenge unavailable."));
  }else{
   panel.append(el("h2","",heading),el("p","muted","This adventure destination is ready for its content."));
  }
  body.append(panel);
 }
 let closingLayer=null,closingFrame=null,closingBack=null,closingActive=false,closingReady=false,closingStarted=false;
 function disposeClosing(){closingLayer?.remove();closingLayer=closingFrame=closingBack=null;closingActive=closingReady=closingStarted=false;}
 function startClosing(){
  if(!closingActive||!closingReady||closingStarted)return;
  const d=closingFrame.contentDocument;
  const controls=[...d.querySelectorAll("button,input[type=button],input[type=submit],[role=button]")];
  const play=controls.find(b=>/play closing/i.test(b.textContent+" "+(b.value||"")+" "+(b.getAttribute("aria-label")||"")));
  if(!play)return;
  closingStarted=true;
  d.addEventListener("click",event=>{
   const button=event.target.closest("button,[role=button],a,input[type=button]");
   if(!button||!/^return to archive$/i.test((button.textContent||button.value||"").trim()))return;
   event.preventDefault();event.stopImmediatePropagation();
   if(closingActive)closingBack?.();
  },true);
  play.click();
 }
 function prepareClosing(){
  if(closingLayer)return;
  closingLayer=el("div");closingLayer.style.cssText="position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;background:#080f12;visibility:hidden;pointer-events:none";
  document.body.append(closingLayer);
  closingFrame=mountHtmlPacket(closingLayer,{src:"./games/lost-observatory/packets/cinematics/"+endingPackets[1],onEvent:data=>{if(closingActive&&["hunt:return-to-archive","hunt:archive-return"].includes(data.type))closingBack?.();}});
  closingFrame.addEventListener("load",()=>{closingReady=true;startClosing();});
 }
 let skinTransition=0;
 function render(){
  audioControls?.show(screen==="archive"&&!puzzle&&!onboarding&&!replayOpening&&endingStage<0);
  const nextAudioRoom=endingStage>=0||onboarding&&!puzzle?null:puzzle?roomMap[activePuzzle?.id]||null:"archive";if(nextAudioRoom!==audioRoom){audioRoom=nextAudioRoom;audio?.stopCinematic();audio?.setRoom(nextAudioRoom);}
  if(puzzle&&activePuzzle?.id==='dawn-protocol')prepareClosing();else if(endingStage<0)disposeClosing();
  const generation=++skinTransition;
  const isSkin=game.id==="lost-observatory"&&!puzzle&&!onboarding&&!replayOpening&&endingStage<0&&["archive","journal","inventory","transmissions","scan"].includes(screen);
  const outgoingJournal=storyJournalFrame?.isConnected?storyJournalFrame:null;storyJournalFrame=null;
  const previous=isSkin?(outgoingJournal||wrapper.querySelector("iframe[data-ready-skin]")):null;
  if(previous){for(const child of [...wrapper.children])if(child!==previous)child.remove();}
  else if(outgoingJournal&&storyPuzzleFade){for(const child of [...wrapper.children])if(child!==outgoingJournal)child.remove();}
  else wrapper.replaceChildren();
  function prepareSkin(frame){
   frame.style.visibility="hidden";
   if(previous){frame.style.position="absolute";frame.style.inset="0";frame.style.zIndex="2";}
  }
  async function revealSkin(frame){
   const d=frame.contentDocument;
   if(!d)return;
   await Promise.allSettled([...d.images].map(img=>img.decode()));
   if(d.fonts)await d.fonts.ready;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   if(generation!==skinTransition||!frame.isConnected)return;
   if(["journal","scan","inventory","transmissions"].includes(screen)){const stage=d.querySelector("#stage")||d.querySelector("#cabinet")||d.body;const count=unreadCount(store.read());d.querySelectorAll("#hunt-unread-count").forEach(n=>n.remove());if(count){const c=d.createElement("span");c.id="hunt-unread-count";c.textContent=count;c.style.cssText="position:absolute;left:91%;top:87%;background:#9e2119;color:white;border:1px solid gold;border-radius:50%;padding:2px 5px;font:bold 12px sans-serif;pointer-events:none;z-index:999";stage.append(c);}}
   frame.dataset.readySkin="true";
   frame.style.visibility="visible";frame.style.position="";frame.style.inset="";frame.style.zIndex="";
   if(previous&&previous!==frame){await fadeIn(frame);previous.remove();}
  }
  if(endingStage>=0){
   const stage=el("main","opening-stage");stage.style.cssText="display:flex;flex-direction:column;height:100dvh;padding:0;max-width:none";
   const finish=()=>{disposeClosing();endingStage=-1;screen="archive";tab="characters";detail=null;remember();render();};
   if(endingStage===1){prepareClosing();closingBack=finish;closingActive=true;closingLayer.style.visibility="visible";closingLayer.style.pointerEvents="auto";startClosing();}
   else {mountHtmlPacket(stage,{src:"./games/lost-observatory/packets/cinematics/"+endingPackets[0]});stage.append(btn("Continue",()=>{endingStage=1;render();},"primary-button"));}
   wrapper.append(stage);return;
  }
  wrapper.className="app-shell "+(game.id==="lost-observatory"?"observatory-skin ":"")+"transition-"+(isSkin||transition==="none"?"none":"fade");
  if(puzzle){
   const full=el("main","puzzle-screen");
   const top=el("header","puzzle-header");
   top.append(btn("✕ Exit",()=>confirmPuzzleExit(),"exit-button"),el("span","puzzle-label",activePuzzle?.title||"Puzzle"));
   full.append(top);
   const inner=el("section","puzzle-placeholder");
   inner.append(el("h1","",activePuzzle?.title||"Puzzle workspace"));
   if(puzzleController?.completed){
    inner.append(el("p","puzzle-success",puzzleReplay?"✓ Replay solved":"✓ Puzzle completed"),el("p","muted",puzzleReplay?"Your original completion and shelf placement are unchanged.":"This discovery is already recorded. Reopening it never awards progress twice."));
    if(!puzzleReplay&&store.read().puzzles.completed.includes(activePuzzle?.id))inner.append(btn("Replay puzzle",()=>{puzzleReplay=true;puzzleController=createPuzzleController({puzzle:activePuzzle,store,storyChains:content.storyChains||[],replay:true});render();},"primary-button"));
    if(tutorialStep){inner.append(btn("Continue",()=>{if(!tutorialPreview)persist(s=>{if(!s.onboarding.completedScreens.includes(tutorialStep.id))s.onboarding.completedScreens.push(tutorialStep.id);s.onboarding.tutorialCompleted=true;});puzzle=false;activePuzzle=null;puzzleController=null;puzzleReplay=false;tutorialStep=null;if(tutorialPreview){tutorialPreview=false;if(replayOpening){replayIndex++;}else{screen="archive";tab="characters";detail=null;}}render();},"primary-button"));}
    if(activePuzzle?.advancesStory&&!puzzleReplay)inner.append(el("p","muted","Check Archive → Journal for story updates."));
   }else if(activePuzzle?.mechanic==="html-packet"){
    inner.replaceChildren();inner.style.cssText="display:flex;flex-direction:column;flex:1;min-height:0;padding:0;max-width:none;width:100%";
    full.style.cssText="display:flex;flex-direction:column;height:100dvh";
    const target=activePuzzle;
    const entranceReplay=puzzleReplay&&target.id==="observatory-entrance";
    const replaying=puzzleReplay;
    const replayAudio=entranceReplay?new Audio("./games/lost-observatory/packets/puzzles/00_observatory_entrance_UNLOCK_AND_OPEN_AUDIO_FINAL.mp3"):null;
    if(replayAudio)replayAudio.preload="auto";
    const immersive=entranceReplay||["records-room","observation-dome","private-laboratory","radio-room","circuit-chamber","dawn-protocol"].includes(target.id);
    if(immersive){top.remove();full.style.cssText="display:flex;flex-direction:column;height:100dvh;padding:0";}
    const packetFrame=mountHtmlPacket(inner,{src:target.mechanicConfig.src,puzzleId:target.id,inventory:()=>store.read().inventory.collected,onComplete:()=>{
     let completedChain=null;
     if(!puzzleReplay){const before=store.read().characters.revealed.slice();completedChain=completeWithStory(store,target,content.storyChains||[]).chain;if(target.id!=="dawn-protocol"&&allPlates()&&before.length&&store.read().puzzles.completed.filter(id=>["records-room","observation-dome","private-laboratory","radio-room","circuit-chamber"].includes(id)).length===5)dawnActivationPending=true;if(completedChain?.archiveAssignment)pendingArchiveReveal={id:completedChain.archiveAssignment,puzzleId:target.id,newPortrait:!before.includes(completedChain.archiveAssignment)};ensureTutorialShelf();if(target.id==="dawn-protocol")persist(s=>{s.finale.completed=true;});}
     if(immersive){const finish=()=>{if(target.id==="dawn-protocol"&&!replaying)endingStage=1;puzzle=false;activePuzzle=null;puzzleController=null;puzzleReplay=false;pendingInventoryReveal=completedChain&&target.id!=="dawn-protocol"?(target.rewards||[]).find(id=>store.read().inventory.collected.includes(id)):null;screen=pendingInventoryReveal?"inventory":"archive";tab="characters";detail=null;remember();render();};if(completedChain&&target.id!=="dawn-protocol")showStoryJournals(completedChain.closingEntries||[],finish);else if(entranceReplay){replayAudio.play().catch(()=>{});packetFrame.style.pointerEvents="none";setTimeout(()=>{if(packetFrame.isConnected){packetFrame.animate([{opacity:1},{opacity:0}],{duration:400,fill:"forwards"}).finished.then(()=>{if(packetFrame.isConnected)finish();});}},1800);}else finish();return;}
     top.append(btn("Continue",()=>{if(tutorialStep){if(!tutorialPreview)persist(s=>{if(!s.onboarding.completedScreens.includes(tutorialStep.id))s.onboarding.completedScreens.push(tutorialStep.id);s.onboarding.tutorialCompleted=true;});if(tutorialPreview&&replayOpening)replayIndex++;tutorialStep=null;tutorialPreview=false;}if(target.id==="dawn-protocol")endingStage=0;puzzle=false;activePuzzle=null;puzzleController=null;puzzleReplay=false;screen="archive";tab="characters";detail=null;remember();render();},"primary-button"));
    }});
    if(immersive){packetFrame.style.cssText="width:100%;height:100dvh;border:0;display:block";if(storyPuzzleFade){storyPuzzleFade=false;packetFrame.style.opacity="0";if(outgoingJournal)outgoingJournal.style.zIndex="99999";packetFrame.addEventListener("load",async()=>{packetFrame.style.opacity="1";if(outgoingJournal){outgoingJournal.style.pointerEvents="none";await outgoingJournal.animate([{opacity:1},{opacity:0}],{duration:450,fill:"forwards"}).finished;outgoingJournal.remove();}else await fadeIn(packetFrame);},{once:true});}packetFrame.addEventListener("load",()=>{const d=packetFrame.contentDocument;const level=({"records-room":.8,"observation-dome":.6,"radio-room":.35,"circuit-chamber":.3})[target.id];if(audio&&level){window.cue=(...args)=>{if(packetFrame.isConnected)audio.cue(...args,level)};window.speed=r=>audio.speed(r);d.addEventListener("pointerdown",()=>audio.unlock(),{passive:true});}if(target.id==="records-room"){const w=packetFrame.contentWindow;w.eval("const originalDial=dial;dial=function(l){if(completed)return;if(entered+l!==signal)return originalDial(l);completed=true;entered+=l;stop();render();const keys=Array.from($(\"keys\").querySelectorAll(\"button\"));const winning=signal.split(\"\").map(letter=>keys.find(b=>b.dataset.letter===letter||b.textContent.trim().charAt(0)===letter));keys.forEach(b=>b.disabled=true);$(\"erase\").disabled=true;const reduced=matchMedia(\"(prefers-reduced-motion: reduce)\").matches;if(!reduced){const rect=lamp.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));const f=document.createElement(\"div\");f.style.cssText=\"position:fixed;inset:0;z-index:2147483647;pointer-events:none;\";document.body.append(f);setTimeout(()=>{lamp.classList.add(\"on\");parent.cue(\"gong\",.06,1,4.98);const start=performance.now();let revealed=false;function glow(now){const t=now-start,p=Math.min(1,t/4980),radius=rect.width*.45+R*3.2*Math.pow(p,1.85),pulse=(t>2920&&t<3920)?1+.12*Math.pow(Math.sin((t-2920)*Math.PI/500),2):1;const opacity=Math.min(1,.15+.85*Math.pow(p,.8))*pulse;f.style.background=\"radial-gradient(circle at \"+x+\"px \"+y+\"px,rgba(255,255,250,1) 0px,rgba(255,250,225,.99) \"+radius*.38+\"px,rgba(255,221,137,.85) \"+radius*.60+\"px,rgba(255,184,67,.25) \"+radius*.85+\"px,transparent \"+radius+\"px)\";f.style.opacity=String(Math.min(1,opacity));if(p<1){requestAnimationFrame(glow);return;}if(!revealed){revealed=true;show(\"reward\");f.animate([{opacity:1},{opacity:1,offset:.15},{opacity:0}],{duration:650,fill:\"forwards\"}).finished.then(()=>f.remove());}}requestAnimationFrame(glow);},180);}winning.forEach((b,i)=>setTimeout(()=>{if(!b)return;b.style.filter=\"brightness(1.65)\";b.style.boxShadow=\"inset 0 0 12px #fff0a8,0 0 12px #ffc34c\";parent.cue(\"click\",.03,1+i*.09,.23);},reduced?0:180+i*500));setTimeout(()=>{parent.cue(\"pulse\",.00875,1,.45);setTimeout(()=>parent.cue(\"pulse\",.00875,1.1,.45),500);winning.forEach(b=>{if(b&&!reduced)b.animate([{filter:\"brightness(1.65)\"},{filter:\"brightness(2.4)\"},{filter:\"brightness(1.65)\"},{filter:\"brightness(2.4)\"},{filter:\"brightness(1.65)\"}],{duration:1000});});},reduced?100:3100);if(reduced)setTimeout(()=>show(\"reward\"),350);};");}if(target.id==="observation-dome"){packetFrame.contentWindow.eval("const originalConfirm=$(\"confirm\").onclick;$(\"confirm\").onclick=function(){if(solved)return;const c=current();if(!c||c.name!==\"Orion\")return originalConfirm();solved=true;drag=null;$(\"confirm\").disabled=true;if(matchMedia(\"(prefers-reduced-motion: reduce)\").matches){show(\"rewardStage\");return;}const front=atlas.slice().sort((a,b)=>project(b.lon,b.lat).depth-project(a.lon,a.lat).depth);const ordered=front.splice(0,5);const distance=(a,b)=>{const x=project(a.lon,a.lat),y=project(b.lon,b.lat);return (x.depth-y.depth)**2+2*(1-Math.cos((a.lon-b.lon)*Math.PI/180))+2*(1-Math.cos((a.lat-b.lat)*Math.PI/180));};while(front.length){let best=0,score=-1;for(let i=0;i<front.length;i++){const v=Math.min(...ordered.map(c=>distance(c,front[i])));if(v>score){score=v;best=i;}}ordered.push(front.splice(best,1)[0]);}const lit=new Set();function light(c){c.lines.forEach(l=>{l.setAttribute(\"stroke\",\"#e5f7ff\");l.setAttribute(\"stroke-width\",\"2.8\");l.setAttribute(\"opacity\",\"1\");l.setAttribute(\"stroke-dasharray\",\"none\")});c.dots.forEach(([h,s])=>{h.setAttribute(\"opacity\",\".65\");h.setAttribute(\"r\",\"11\");s.setAttribute(\"fill\",\"#fff\");s.setAttribute(\"r\",\"5\")});}parent.cue(\"swell\",.05,1,7.8);let t=0;const weights=ordered.map((c,i)=>Math.pow(.96,i));const total=weights.reduce((a,b)=>a+b,0);ordered.forEach((c,i)=>{t+=6500*weights[i]/total;setTimeout(()=>{lit.add(c);light(c);parent.cue(\"pulse\",.012*Math.pow(Math.max(0.015,1-Math.max(0,i-17)/71),2),1+Math.min(i,20)*.035,.18)},t)});setTimeout(()=>{const start=performance.now(),base=orientation.slice();let last=0,started=false;function spin(now){if(!started){started=true;parent.cue(\"whir\",.045,.65,6.3);}const p=Math.min(1,(now-start)/6300),angle=48*p*p*p*p;orientation=normalizeQuat(mulQuat([Math.cos(angle/2),0,Math.sin(angle/2),0],base));if(now-last>32||p===1){update();lit.forEach(c=>{if(project(c.lon,c.lat).depth>.15)light(c)});last=now;}svg.style.filter=\"brightness(\"+(1+2*p*p)+\") drop-shadow(0 0 \"+(4+35*p)+\"px #d7efff)\";parent.speed(.65+1.35*p*p);if(p<1)requestAnimationFrame(spin);}requestAnimationFrame(spin);},1500);setTimeout(()=>{const r=svg.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const f=document.createElement(\"div\");f.style.cssText=\"position:fixed;inset:0;z-index:2147483647;pointer-events:auto;background:#fff;transform-origin:\"+x+\"px \"+y+\"px;border-radius:50%;\";document.body.append(f);const anim=f.animate([{opacity:0,transform:\"scale(.015)\",borderRadius:\"50%\"},{opacity:.18,transform:\"scale(.13)\",borderRadius:\"50%\",offset:.30},{opacity:.52,transform:\"scale(.48)\",borderRadius:\"50%\",offset:.60},{opacity:1,transform:\"scale(3)\",borderRadius:\"0%\",offset:.85},{opacity:1,transform:\"scale(3)\",borderRadius:\"0%\",offset:.89},{opacity:0,transform:\"scale(3)\",borderRadius:\"0%\"}],{duration:3500,fill:\"forwards\"});setTimeout(()=>{parent.cue(\"burst\",.055,1,1.1);show(\"rewardStage\")},3050);anim.finished.then(()=>f.remove());},4700);};");}if(target.id==="radio-room"){packetFrame.contentWindow.eval("const originalCheck=$(\"check\").onclick;$(\"check\").onclick=async()=>{if(busy)return;if(stage!==2||!vals.every((v,i)=>v===rounds[stage].answer[i]))return originalCheck();lock(true);const e=epoch;$(\"status\").textContent=\"TRANSMISSION VERIFIED\";if(matchMedia(\"(prefers-reduced-motion: reduce)\").matches){show(\"reward\");return;}const order=[0,3,6,2,5,1,4];let elapsed=0,step=0;while(elapsed<4900){if(e!==epoch)return;const delay=Math.min(4900-elapsed,Math.max(105,340-elapsed*.048));const indices=[order[step%7]];if(elapsed>2100)indices.push(order[(step+3)%7]);if(elapsed>3600)indices.push(order[(step+5)%7]);indices.forEach(i=>{vals[i]=(vals[i]+1)%4;});render();gauge(vals[indices[0]]);parent.cue(\"switch\",.035,1+elapsed/15000,.18);await sleep(delay);elapsed+=delay;step++;}for(let beat=0;beat<4;beat++){if(e!==epoch)return;const level=beat%2?1:2;for(let i=0;i<7;i++){if(beat===3||i<=beat*2+1)vals[i]=level;else vals[i]=(vals[i]+1)%4;}render();gauge(level);parent.cue(\"breaker\",.04,1,.32);await sleep(400);}if(e!==epoch)return;vals.fill(3);render();gauge(3);parent.cue(\"static\",.05,1,1.45);parent.cue(\"breaker\",.05,1,.4);const lamps=[...document.querySelectorAll(\".lamp\")];lamps.forEach(l=>l.animate([{filter:\"brightness(1)\"},{filter:\"brightness(3)\"},{filter:\"brightness(2)\"}],{duration:500,fill:\"forwards\"}));levers.forEach(l=>l.style.filter=\"brightness(2)\");await sleep(500);if(e!==epoch)return;parent.cue(\"burst\",.055,1,1.1);const r=$(\"needle\").getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const f=document.createElement(\"div\");f.style.cssText=\"position:fixed;inset:0;z-index:2147483647;pointer-events:auto;background:radial-gradient(ellipse at \"+x+\"px \"+y+\"px,#fff 0%,#fff4ce 30%,#ffcb65 70%);transform-origin:\"+x+\"px \"+y+\"px;\";document.body.append(f);const anim=f.animate([{opacity:0,transform:\"scale(.05)\"},{opacity:1,transform:\"scale(3)\",offset:.45},{opacity:1,transform:\"scale(3)\",offset:.60},{opacity:0,transform:\"scale(3)\"}],{duration:1100,fill:\"forwards\"});setTimeout(()=>{if(e===epoch)show(\"reward\")},550);anim.finished.then(()=>f.remove());};");}if(target.id==="circuit-chamber"){packetFrame.contentWindow.eval("const originalRender=render;let circuitRun=0;const originalPage=page;page=function(p){if(p!==\"reward\")circuitRun++;return originalPage(p)};render=function(){const final=stage===2&&!solved&&cur().pairs.every((_,c)=>connected(c))&&new Set(Object.values(paths).flat()).size===cur().n**2;if(!final)return originalRender();solved=true;drag=null;originalRender();$(\"action\").textContent=\"CLEAR BOARD\";$(\"action\").style.pointerEvents=\"none\";$(\"status\").textContent=\"SYSTEM RESTORED\";if(matchMedia(\"(prefers-reduced-motion: reduce)\").matches){page(\"reward\");return;}const run=++circuitRun;const cells=[...board.children],routes=Object.values(paths),start=performance.now();const heard=new Set();let charging=false;function tick(now){if(run!==circuitRun)return;const t=(now-start)/1000;routes.forEach((route,c)=>{const begin=c*.58;const age=t-begin;if(age>=0&&!heard.has(c)){heard.add(c);parent.cue(\"contact\",.08,1+c*.06,.55);}const charge=Math.max(0,Math.min(1,age/.58));const eased=charge*charge;const surge=Math.max(0,Math.min(1,(t-3.8)/3));route.forEach((id,k)=>{const brightness=1+eased*4+surge*9;const glow=eased*10+surge*20;cells[id].firstElementChild.style.filter=\"brightness(\"+brightness+\") saturate(\"+(1-surge*.95)+\") drop-shadow(0 0 \"+glow+\"px \"+cur().colors[c]+\") drop-shadow(0 0 \"+(surge*15)+\"px white)\";});});if(t>=Math.max(0,routes.length*.58-2.75)&&!charging){charging=true;parent.cue(\"charge\",.07,1,6.8-Math.max(0,routes.length*.58-2.75));}if(t<6.8)requestAnimationFrame(tick);else{parent.cue(\"discharge\",.07,1,1.2);const f=document.createElement(\"div\");f.style.cssText=\"position:fixed;inset:0;z-index:2147483647;pointer-events:auto;background:radial-gradient(ellipse at 50% 46%,white 0%,#e3faff 35%,#a8dfff 75%);transform-origin:50% 46%;\";document.body.append(f);const anim=f.animate([{opacity:0,transform:\"scale(.05)\"},{opacity:1,transform:\"scale(3)\",offset:.45},{opacity:1,transform:\"scale(3)\",offset:.6},{opacity:0,transform:\"scale(3)\"}],{duration:1200,fill:\"forwards\"});setTimeout(()=>{if(run===circuitRun)page(\"reward\")},600);anim.finished.then(()=>f.remove());}}requestAnimationFrame(tick);};");}if(activationTest&&target.id==="circuit-chamber"&&!replaying){activationTest=false;packetFrame.contentWindow.eval("page(\"game\");stage=2;paths={0:[5,4,3,2,1,0,9,10,11,12,13,14,15,6,7,8,17,26,35,44,43],1:[19,18,27,36,45,46,47,38,39,40,49,48,57,56,55,54,63,72,73,74,75,76,77,78,79,80,71,62,53,52,51,42,33,24,23],2:[20,21,22,31,32,41,50,59,58,67,66,65,64],3:[37,28,29,30],4:[16,25,34]};solved=false;$(\"action\").textContent=\"CLEAR BOARD\";render();");}installPuzzleInstructions(packetFrame,target.id);if(entranceReplay){const style=d.createElement("style");style.textContent="body{background-color:#090e10;background-position:center;background-size:cover;background-repeat:no-repeat}#letter{position:fixed;inset:auto;left:0;top:calc((100% - 100dvh)/2);width:100%;height:100dvh;overflow-y:auto}#success{visibility:hidden!important}";d.head.append(style);const stage=d.querySelector("#stage");if(stage)d.body.style.backgroundImage=packetFrame.contentWindow.getComputedStyle(stage).backgroundImage;const exit=d.createElement("button");exit.textContent="✕";exit.setAttribute("aria-label","Exit puzzle");exit.style.cssText="position:fixed;top:8px;left:8px;z-index:2147483000;width:36px;height:36px;border:1px solid #cda65e;border-radius:5px;background:#17251fe8;color:#ffe1a0;font-size:22px";d.body.append(exit);}for(const button of d.querySelectorAll("button")){if(button.classList.contains("exit")||/exit/i.test(button.textContent+" "+button.id+" "+button.getAttribute("aria-label"))){button.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();confirmPuzzleExit();};}}});}
   }else if(activePuzzle?.mechanic==="compass-rotation"){
    for(const instruction of activePuzzle.instructions||[])if(instruction.type==="text")inner.append(el("p","muted",instruction.text));
    mountCompass(inner,{puzzle:activePuzzle,onSubmit:()=>{const result=puzzleController.submit();if(result.status==="completed"){ensureTutorialShelf();render();}}});
   }else if(activePuzzle?.mechanic==="answer-entry"){
    for(const instruction of activePuzzle.instructions||[])if(instruction.type==="text")inner.append(el("p","muted",instruction.text));
    const input=el("input","puzzle-answer");input.type="text";input.autocomplete="off";input.autocapitalize="characters";input.spellcheck=false;input.placeholder="Your answer";input.setAttribute("aria-label","Puzzle answer");
    const status=el("p","puzzle-feedback");status.setAttribute("role","status");
    const form=el("form","puzzle-form");form.append(input);
    const submit=btn("Submit answer",()=>{puzzleController.setAnswer(input.value);const result=puzzleController.submit();if(result.status==="completed")render();else status.textContent=result.message||"";},"primary-button");
    form.append(submit);form.addEventListener("submit",event=>{event.preventDefault();submit.click();});
    inner.append(form,status,el("p","fine-print","Exit discards your unfinished answer."));
   }else inner.append(el("p","muted","This mechanic is not installed yet. Exit without recording a completion."));
   full.append(inner);
   if(!onboarding&&!tutorialStep&&activePuzzle?.id!=="observatory-entrance"&&!(["records-room","observation-dome","private-laboratory","radio-room","circuit-chamber","dawn-protocol"].includes(activePuzzle?.id)&&!puzzleController?.completed)){
    const bottom=el("nav","bottom-nav");bottom.style.cssText="position:relative;flex:none;display:flex;min-height:56px";
    for(const [id,label] of [["archive","Archive"],["journal","Journal"],["scan","Scan"],["inventory","Inventory"],["transmissions","Messages"]]){
     bottom.append(btn(label,()=>{if(!store.read().puzzles.completed.includes(activePuzzle?.id)||puzzleReplay){confirmPuzzleExit();return;}puzzle=false;activePuzzle=null;puzzleController=null;puzzleReplay=false;switchScreen(id);},"nav-item"));
    }full.append(bottom);
   }
   wrapper.append(full);return;
  }
  if(onboarding||replayOpening){renderOpening();return;}
  if(game.id==="lost-observatory"&&screen==="archive"){
   const frame=mountHtmlPacket(wrapper,{src:"./games/lost-observatory/packets/skins/archive-v1/lost_observatory_ARCHIVE_SKIN_FINAL.html"});
   frame.style.cssText="width:100%;height:100dvh;border:0;display:block";
   prepareSkin(frame);
   frame.addEventListener("load",()=>{
    const w=frame.contentWindow,d=frame.contentDocument;
    if(!d.querySelector("#stage")){frame.remove();const body=el("main","app-content");renderArchive(body);wrapper.append(body);return;}
    const ids=["character-vale","character-clara","character-bell"],pids=["observatory-entrance","records-room","observation-dome","private-laboratory","radio-room","circuit-chamber"];
    let chosen=pendingArchiveReveal?.id||store.read().navigation.lastViewedCharacterId||store.read().navigation.latestTileCharacterId||ids[0];
    d.querySelector("#review")?.remove();
    let revealPhase=initialArchiveRevealPending?0:3;
    const draw=()=>{
     const s=store.read(),a=w.eval("A"),stage=d.querySelector("#stage");
     const revealedIds=revealPhase===0?[]:s.characters.revealed.filter(id=>!(pendingArchiveReveal?.newPortrait&&pendingArchiveReveal.id===id));
     const visibleTiles=revealPhase<3?[]:s.characters.tiles.filter(t=>t.puzzleId!==pendingArchiveReveal?.puzzleId);
     stage.replaceChildren();w.art([0,0,887,1774],a.bg);
     if(!revealedIds.includes(chosen))chosen=revealedIds[0]||ids[0];
     a.portraits.forEach(([b,u,v],i)=>{const id=ids[i],revealed=revealedIds.includes(id);w.art(b,revealed?v:u);if(revealed)w.hit(b,content.characters.find(c=>c.id===id)?.name||id,()=>{if(chosen===id){w.popup('<img alt="Character biography" src="'+a.bios[i]+'">');return;}chosen=id;persist(x=>{x.navigation.lastViewedCharacterId=id});draw();},chosen===id?"selected":"")});
     const tiles=visibleTiles.filter(t=>t.characterId===chosen);
     a.boxes.forEach((b,j)=>{const tile=tiles[j],i=pids.indexOf(tile?.puzzleId);if(i>=0){w.art(b,a.badges[i]);w.hit(b,content.puzzles.find(p=>p.id===tile.puzzleId)?.title||tile.puzzleId,()=>replayTile(tile.puzzleId))}else{w.art(b,new URL("lost_observatory_UNDISCOVERED_PUZZLE_BADGE_FINAL.png",frame.src).href)}});
     const count=pids.filter(id=>s.puzzles.completed.includes(id)).length;
     w.hit([75,1305,812,1420],"Dawn Protocol",()=>{const target=content.puzzles.find(p=>p.id==="dawn-protocol");if(!target)return;if(!allPlates()||dawnActivationPending){showDormantDawn(target);return;}audio?.uiEffect("03");activePuzzle=target;puzzleReplay=s.finale.completed;puzzleController=createPuzzleController({puzzle:target,store,storyChains:content.storyChains||[],replay:puzzleReplay});puzzle=true;beginStoryPuzzle()},allPlates()&&!dawnActivationPending?"powered":"");
     if(allPlates()&&!dawnActivationPending){const light=d.createElement("div");light.style.cssText="position:absolute;pointer-events:none;left:"+75/887*100+"%;top:"+1305/1774*100+"%;width:"+737/887*100+"%;height:"+115/1774*100+"%;border-radius:10px;background:#ffc85d30;mix-blend-mode:screen;box-shadow:0 0 15px 3px #ffc65c88";stage.append(light);}
     w.art(a.nav[0],a.nav[1]);const [x,y,X,Y]=a.nav[0];
     ["archive","journal","scan","inventory","transmissions"].forEach((id,i)=>w.hit([x+(X-x)*i/5,y,x+(X-x)*(i+1)/5,Y],id,()=>switchScreen(id),i===0?"selected":""));
     if(unreadCount(s)){const c=d.createElement("span");c.id="count";c.textContent=unreadCount(s);c.style.left="91%";c.style.top=y/1774*100+"%";stage.append(c)}
    };draw();revealSkin(frame);
    if(pendingArchiveReveal){
     const pending=pendingArchiveReveal;
     (async()=>{await revealSkin(frame);if(!frame.isConnected)return;const stage=d.querySelector("#stage"),a=w.eval("A"),i=ids.indexOf(pending.id);
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const glow=async(b,change,ms=1500)=>{const g=d.createElement("div");g.style.cssText="position:absolute;z-index:999;pointer-events:none;background:#ffe2a0;box-shadow:0 0 20px #ffd78a;border-radius:8px;left:"+b[0]/887*100+"%;top:"+b[1]/1774*100+"%;width:"+(b[2]-b[0])/887*100+"%;height:"+(b[3]-b[1])/1774*100+"%";stage.append(g);await g.animate([{opacity:0},{opacity:.9}],{duration:ms/2,fill:"forwards"}).finished;change?.();stage.append(g);await g.animate([{opacity:.9},{opacity:0}],{duration:ms/2,fill:"forwards"}).finished;g.remove();};
      stage.style.pointerEvents="none";await sleep(1000);
      if(pending.newPortrait){audio?.effect("21");await new Promise(r=>setTimeout(r,600));await glow(a.portraits[i][0],()=>{pending.newPortrait=false;chosen=pending.id;draw();});await sleep(1500);await glow(a.portraits[i][0],null,300);w.popup('<img alt="Character biography" src="'+a.bios[i]+'">');stage.style.pointerEvents="";await sleep(300);while([...d.querySelectorAll('img[alt="Character biography"]')].some(n=>n.getClientRects().length&&w.getComputedStyle(n).visibility!=="hidden"))await sleep(100);stage.style.pointerEvents="none";}
      chosen=pending.id;persist(s=>{s.navigation.lastViewedCharacterId=pending.id;});draw();await sleep(500);const index=store.read().characters.tiles.filter(t=>t.characterId===pending.id).findIndex(t=>t.puzzleId===pending.puzzleId);if(a.boxes[index]){audio?.effect("21");await new Promise(r=>setTimeout(r,600));await glow(a.boxes[index],()=>{pendingArchiveReveal=null;draw();});}else{pendingArchiveReveal=null;draw();}if(dawnActivationPending){await sleep(2000);dawnActivationPending=false;draw();const flash=d.createElement("div");flash.style.cssText="position:absolute;pointer-events:none;z-index:999;left:"+75/887*100+"%;top:"+1305/1774*100+"%;width:"+737/887*100+"%;height:"+115/1774*100+"%;border-radius:10px;background:#ffe3a0;mix-blend-mode:screen;box-shadow:0 0 28px 9px #ffc65c;opacity:0";stage.append(flash);activationSound();flash.animate([{opacity:.95,offset:0},{opacity:.18,offset:.18},{opacity:.75,offset:.38},{opacity:.15,offset:.57},{opacity:.55,offset:.75},{opacity:0,offset:1}],{duration:2600,fill:"forwards"}).finished.then(()=>flash.remove());}stage.style.pointerEvents="";
     })().catch(e=>{console.error(e);pendingArchiveReveal=null;draw();d.querySelector("#stage").style.pointerEvents="";});
    }
    if(initialArchiveRevealPending){
     const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
     const flash=async(b,ms,peak=0.9,change=null)=>{
      const stage=d.querySelector("#stage"),glow=d.createElement("div");
      glow.style.cssText="position:absolute;pointer-events:none;z-index:999;left:"+b[0]/887*100+"%;top:"+b[1]/1774*100+"%;width:"+(b[2]-b[0])/887*100+"%;height:"+(b[3]-b[1])/1774*100+"%;background:#ffe2a0;box-shadow:0 0 20px 5px #ffd78a;border-radius:8px;opacity:0";
      stage.append(glow);
      await glow.animate([{opacity:0},{opacity:peak}],{duration:ms/2,fill:"forwards"}).finished;
      if(change){change();stage.append(glow);}
      await glow.animate([{opacity:peak},{opacity:0}],{duration:ms/2,fill:"forwards"}).finished;glow.remove();
     };
     const run=async()=>{
      const a=w.eval("A"),id=store.read().navigation.latestTileCharacterId||store.read().characters.revealed[0],i=ids.indexOf(id);
      if(i<0)return;
      const stage=d.querySelector("#stage");stage.style.pointerEvents="none";
      await sleep(1000);chosen=id;
      audio?.effect("21");await new Promise(r=>setTimeout(r,600));await flash(a.portraits[i][0],1500,.9,()=>{revealPhase=1;draw();});
      await sleep(1500);await flash(a.portraits[i][0],300,.7);
      w.popup('<img alt="Character biography" src="'+a.bios[i]+'">');
      stage.style.pointerEvents="";
      const waitClose=()=>{
       const img=[...d.querySelectorAll('img[alt="Character biography"]')].find(n=>n.getClientRects().length&&w.getComputedStyle(n).visibility!=="hidden");
       if(img){setTimeout(waitClose,100);return;}
       (async()=>{await sleep(500);audio?.effect("21");await new Promise(r=>setTimeout(r,600));await flash(a.boxes[0],1500,.9,()=>{revealPhase=3;initialArchiveRevealPending=false;draw();});window.dispatchEvent(new CustomEvent("hunt:archive-reveal-complete"));
       const [x,y,X,Y]=a.nav[0],navBounds=n=>[x+(X-x)*n/5,y,x+(X-x)*(n+1)/5,Y];
       let notificationAudio;stage.addEventListener("click",()=>{try{notificationAudio=new (window.AudioContext||window.webkitAudioContext)();notificationAudio.resume().catch(()=>{});}catch{}},{capture:true,once:true});
       runInterfaceTour({stage,width:887,height:1774,steps:[
        {bounds:a.portraits[i][0],text:"Select a character’s portrait to explore their archive. Select it again to read their biography."},
        {bounds:a.boxes[0],text:"Completed puzzles appear in the character archives. Select a badge to replay its puzzle."},
        {bounds:navBounds(1),text:"Revisit discovered journal entries and follow the unfolding story."},
        {bounds:navBounds(3),text:"Items and clues you acquire during your adventure are stored here."},
        {bounds:navBounds(4),text:"Characters may send you messages to help guide your adventure. Check here when you receive one."},
        {bounds:navBounds(2),text:"Discover new puzzles by scanning their QR codes or manually entering their discovery codes."}
       ],onComplete:()=>{window.dispatchEvent(new CustomEvent("hunt:interface-tour-complete"));setTimeout(()=>{const guide=content.transmissions.find(t=>t.id==="transmission-observatory-guide");if(!guide)return;if(store.read().transmissions.active.some(x=>(typeof x==="string"?x:x.id||x.transmissionId)===guide.id))return;if(!persist(s=>s.transmissions.active.push(guide.id)))return;try{if(notificationAudio){const ctx=notificationAudio,t=ctx.currentTime;[659.25,880].forEach((hz,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),start=t+i*.13;o.type="sine";o.frequency.value=hz;g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(.13,start+.018);g.gain.exponentialRampToValueAtTime(.001,start+.32);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+.34);});}}catch{}if(screen==="archive"&&frame.isConnected&&!puzzle){const badge=d.createElement("span");badge.id="count";badge.textContent=unreadCount(store.read());badge.style.left="91%";badge.style.top=a.nav[0][1]/1774*100+"%";stage.append(badge);const navHit=[...stage.querySelectorAll("button,[role=button],.hit")].find(n=>/transmissions|messages/i.test((n.getAttribute("aria-label")||"")+" "+n.textContent));if(navHit){const glow=d.createElement("div");glow.style.cssText="position:absolute;pointer-events:none;z-index:998;left:81%;top:"+a.nav[0][1]/1774*100+"%;width:17%;height:"+((a.nav[0][3]-a.nav[0][1])/1774*100)+"%;background:radial-gradient(ellipse,#ffd66a99,transparent 72%);mix-blend-mode:screen";stage.append(glow);glow.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:1100}).finished.then(()=>glow.remove());}badge.animate([{opacity:0,transform:"scale(.6)"},{opacity:1,transform:"scale(1)"}],{duration:350});}else if(!puzzle)render();},2000);}});})();
      };
      setTimeout(waitClose,300);
     };
     window.addEventListener("hunt:archive-visible",()=>run().catch(console.error),{once:true});
    }
   });return;
  }
  if(game.id==="lost-observatory"&&screen==="journal"){
   const frame=mountHtmlPacket(wrapper,{src:"./games/lost-observatory/packets/skins/archive-v1/lost_observatory_JOURNAL_SKIN_FINAL.html"});
   frame.style.cssText="width:100%;height:100dvh;border:0;display:block";
   prepareSkin(frame);
   frame.addEventListener("load",()=>{
    const w=frame.contentWindow,d=frame.contentDocument,s=store.read();
    const journalMetadata=storyJournalMetadata;
    const journalNumber=j=>{const src=j.contentBlocks?.find(b=>b.type==="document")?.src||"";return /JOURNAL_001_FINAL/i.test(src)?"001":src.match(/\/(\d{3})_/)?.[1];};
    const ordered=(content.journals||[]).slice().sort((a,b)=>Number(journalNumber(a))-Number(journalNumber(b)));
    const unlocked=ordered.filter(j=>s.journals.unlocked.includes(j.id));
    const completed=new URLSearchParams(location.search).get("review")==="completed";
    d.querySelector(".review")?.remove();
    if(typeof w.setJournalState!=="function"){revealSkin(frame);return;}
    d.addEventListener("click",e=>{if(e.target.closest(".page.left,.page.right"))audio?.uiEffect("17");},true);
    w.setJournalState({unlockedCount:completed?18:unlocked.length+1,selectedIndex:0,messageCount:0});
    
    const listener=e=>{if(e.source!==w||e.origin!==location.origin)return;
     if(e.data?.type==="journal:navigate"){const id=e.data.screen==="messages"?"transmissions":e.data.screen;if(["archive","scan","inventory","transmissions"].includes(id))switchScreen(id);}
     if(e.data?.type==="journal:replay"){const i=Number(e.data.index);if(!Number.isInteger(i)||i<0)return;const j=ordered.find(entry=>Number(journalNumber(entry))===i&&(completed||s.journals.unlocked.includes(entry.id)));if(i>0&&!j)return;if(i===17){prepareClosing();closingBack=()=>{disposeClosing();};closingActive=true;closingLayer.style.visibility="visible";closingLayer.style.pointerEvents="auto";startClosing();return;}const modal=d.querySelector("#modal"),reader=d.querySelector("#reader");const src=i===0?"./games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html":j.contentBlocks?.find(b=>b.type==="document")?.src;if(src){if(i===0){reader.src=new URL(src,location.href).href;modal.classList.add("open");return;}
      const overlay=d.createElement("iframe");overlay.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9999;background:#201008";overlay.src=new URL("./games/lost-observatory/packets/skins/archive-v1/lost_observatory_JOURNAL_READER_SKIN_FINAL.html",location.href).href;
      fetch(new URL(src,location.href)).then(r=>{if(!r.ok)throw Error("journal");return r.text()}).then(html=>{const doc=new DOMParser().parseFromString(html,"text/html");const paper=doc.querySelector(".paper,.document,.letter,.journal-paper,article");if(!paper)throw Error("document body");const metadata=journalMetadata[journalNumber(j)];if(!metadata)throw Error("missing journal metadata");const body=paper.querySelector(".script");if(!body)throw Error("missing original journal body");const text=[...body.querySelectorAll("p")].map(p=>p.textContent).join("\n\n");if(!text.trim())throw Error("empty document");overlay.onload=()=>{overlay.contentWindow.setJournalReader({...metadata,text,mode:"replay"});};d.body.append(overlay);const close=e=>{if(e.source===overlay.contentWindow&&e.origin===location.origin&&e.data?.type==="journal-reader:return"){overlay.remove();w.removeEventListener("message",close);}};w.addEventListener("message",close);}).catch(()=>{reader.src=new URL(src,location.href).href;modal.classList.add("open");});}}
    };window.addEventListener("message",listener);const observer=new MutationObserver(()=>{if(!frame.isConnected){window.removeEventListener("message",listener);observer.disconnect()}});observer.observe(wrapper,{childList:true});revealSkin(frame);
   });return;
  }
  if(game.id==="lost-observatory"&&screen==="scan"){
   const frame=mountHtmlPacket(wrapper,{src:"./games/lost-observatory/packets/skins/lost_observatory_SCANNER_SKIN_FINAL.html"});
   frame.style.cssText="width:100%;height:100dvh;border:0;display:block";frame.allow="camera; autoplay";prepareSkin(frame);
   frame.addEventListener("load",()=>{
    if(!frame.isConnected||generation!==skinTransition)return;
    const d=frame.contentDocument,w=frame.contentWindow,main=d.querySelector("main"),nav=d.querySelector("nav"),status=d.querySelector("#status"),camera=d.querySelector("#camera"),video=d.querySelector("#video"),form=d.querySelector("#form"),input=d.querySelector("#code");
    if(!main||!nav||!status||!camera||!video||!form||!input){revealSkin(frame);return;}
    main.style.cssText="position:relative;width:min(100vw,50dvh);height:min(200vw,100dvh);margin:auto;grid-template-rows:15% minmax(0,1fr) 24% 15.7%;overflow:hidden";
    const root=new URL("./games/lost-observatory/packets/skins/archive-v1/",location.href);
    d.querySelector(".middle").style.background="linear-gradient(#30180e,#24150d)";d.querySelector(".view").style.height="94%";d.querySelector("header").style.background="url("+new URL("lost_observatory_JOURNAL_BACKGROUND_FINAL.png",root).href+") center top/100% 666.667% no-repeat";
    const footer=d.createElement("div");footer.style.cssText="position:absolute;inset:84.3% 0 0;background:url("+new URL("lost_observatory_JOURNAL_BACKGROUND_FINAL.png",root).href+") center bottom/100% 636.943% no-repeat";main.append(footer);
    nav.style.cssText="position:absolute;left:2.593%;top:87.204%;width:94.701%;height:8.286%;display:grid;grid-template-columns:repeat(5,1fr);background:url("+new URL("lost_observatory_BOTTOM_NAV_SKIN_FINAL.png",root).href+") center/100% 100% no-repeat;z-index:5";
    nav.querySelectorAll("button").forEach((button,i)=>{const id=["archive","journal","scan","inventory","transmissions"][i];button.onclick=()=>{if(id!=="scan")switchScreen(id);};if(i===2){button.style.outline="2px solid #ffdc77";button.style.boxShadow="0 0 12px 4px #eab43e";button.setAttribute("aria-current","page");}});
    input.inputMode="text";input.pattern="[A-Za-z0-9]{5}";input.placeholder="00000";const cleanInput=input.cloneNode(true);input.replaceWith(cleanInput);cleanInput.addEventListener("input",e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,5);});
    status.style.cssText="position:absolute;left:8%;right:8%;top:39%;text-align:center;font-size:clamp(11px,3.2vw,17px);background:#24150d;color:#f8dfa0;padding:4px;z-index:3";const setStatus=message=>{status.textContent=message;status.style.display=message?"block":"none";if(message){status.style.top="32%";status.style.minHeight="24%";} };setStatus(scanMessage||"");
    form.querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>audio?.uiEffect("12")));form.onsubmit=e=>{e.preventDefault();if(cleanInput.reportValidity()){stopScanner();handleDiscovery(cleanInput.value);}};
    camera.onclick=async()=>{audio?.uiEffect("12");stopScanner();camera.disabled=true;setStatus("Starting camera…");const session=openCameraScanner(video,{onCode:raw=>{camera.hidden=false;handleDiscovery(raw);},onError:message=>{camera.hidden=false;setStatus(message);}});scannerSession=session;try{await session.start();if(scannerSession===session){camera.hidden=true;setStatus("");}}catch(e){setStatus(e.message);camera.hidden=false;}finally{camera.disabled=false;}};
    revealSkin(frame);
   });return;
  }
  if(game.id==="lost-observatory"&&screen==="transmissions"){
   const frame=mountHtmlPacket(wrapper,{src:"./games/lost-observatory/packets/skins/lost_observatory_TRANSMISSION_READER_SKIN_FINAL.html"});
   frame.style.cssText="width:100%;height:100dvh;border:0;display:block";prepareSkin(frame);
   frame.addEventListener("load",async()=>{
    if(!frame.isConnected||generation!==skinTransition)return;
    const w=frame.contentWindow,d=frame.contentDocument;
    if(typeof w.renderMessages!=="function"){frame.style.visibility="visible";return;}
    const root=new URL("./games/lost-observatory/packets/skins/archive-v1/",location.href);
    const app=d.querySelector("#app"),nav=d.querySelector(".nav"),base=d.querySelector(".base");
    if(base)base.style.background="url("+new URL("lost_observatory_JOURNAL_BACKGROUND_FINAL.png",root).href+") center bottom/100% 636.943% no-repeat";
    nav.style.background="url("+new URL("lost_observatory_BOTTOM_NAV_SKIN_FINAL.png",root).href+") center/100% 100% no-repeat";
    nav.style.zIndex="5";
    // Read the exact approved portrait assets from the Archive skin, not generic packet silhouettes.
    const portraitSource=document.createElement("iframe");portraitSource.style.cssText="position:fixed;width:1px;height:1px;visibility:hidden;pointer-events:none";portraitSource.setAttribute("aria-hidden","true");
    const archivePortraits=await new Promise(resolve=>{const timer=setTimeout(()=>{portraitSource.remove();resolve(null);},8000);portraitSource.onload=()=>{try{const a=portraitSource.contentWindow.eval("A");if(!a?.portraits)return;clearTimeout(timer);const crop=async src=>{const img=new Image();img.src=new URL(src,portraitSource.src).href;await img.decode();const canvas=document.createElement("canvas");const left=Math.round(img.naturalWidth*.055),top=Math.round(img.naturalHeight*.045),width=Math.round(img.naturalWidth*.89),height=Math.round(img.naturalHeight*.68);canvas.width=width;canvas.height=height;canvas.getContext("2d").drawImage(img,left,top,width,height,0,0,width,height);return canvas.toDataURL("image/png");};Promise.all(a.portraits.map(([,u,v])=>Promise.all([crop(u),crop(v)]))).then(result=>{portraitSource.remove();resolve(result);}).catch(()=>{portraitSource.remove();resolve(null);});}catch{clearTimeout(timer);portraitSource.remove();resolve(null);}};portraitSource.src=new URL("lost_observatory_ARCHIVE_SKIN_FINAL.html",root).href;document.body.append(portraitSource);});
    if(!frame.isConnected||generation!==skinTransition)return;
    const state=store.read();
    const active=new Set((state.transmissions.active||[]).map(x=>typeof x==="string"?x:x.id||x.transmissionId));
    const items=(content.transmissions||[]).filter(t=>active.has(t.id)||t.id!=="transmission-observatory-guide"&&t.presentation?.persistent&&state.onboarding.completed).map(t=>{
     const c=content.characters.find(c=>c.id===(t.sender?.characterId||t.sender)),known=state.finale.completed||(state.characters.revealed||[]).includes(t.sender?.characterId||t.sender)||(state.characters.completed||[]).includes(t.sender?.characterId||t.sender);
     const body=(t.contentBlocks||[]).filter(b=>b.type==="text").map(b=>b.text).join("\n\n");
     return {id:t.id,sender:known?c?.name||"Undiscovered":"Undiscovered",title:t.title,preview:body.replace(/\s+/g," ").slice(0,72)+"…",body,portrait:archivePortraits?.[["character-vale","character-clara","character-bell"].indexOf(c?.id)]?.[known?1:0]||(known?(c?.portrait||c?.completedPortrait):c?.unknownPortrait),unread:active.has(t.id)&&!readMessages.has(t.id),guide:t.id==="transmission-observatory-guide"};
    });
    w.closeMessage?.();
    d.addEventListener("click",e=>{const b=e.target.closest("button,[role=button]");if(b&&!b.closest("nav,.nav")&&!/close|exit|dismiss|back|cancel|messages|script|print|readable|letter/i.test((b.getAttribute("aria-label")||"")+" "+b.textContent))audio?.uiEffect("17");},true);
    w.renderMessages(items);
    // Fit the longer undiscovered caption within the existing photo mount.
    const fitCaptions=()=>{for(const n of d.querySelectorAll("div,span,figcaption,p")){if(n.childElementCount===0&&n.textContent.trim()==="Undiscovered"&&n.getBoundingClientRect().width<220){n.style.fontSize=".60em";n.style.whiteSpace="nowrap";n.style.textAlign="center";n.style.letterSpacing="0";n.style.boxSizing="border-box";n.style.paddingInline="5%";}}};
    const captionObserver=new w.MutationObserver(fitCaptions);captionObserver.observe(d.body,{childList:true,subtree:true});fitCaptions();

    d.addEventListener("click",e=>{const target=e.target;const item=items.find(m=>m.unread&&[...function*(n){while(n&&n!==d.body){yield n;n=n.parentElement;}}(target)].some(n=>n.textContent.includes(m.title)&&n.textContent.includes(m.preview.slice(0,25))));if(!item)return;readMessages.add(item.id);item.unread=false;requestAnimationFrame(()=>{for(const n of d.querySelectorAll("span,div,small"))if(n.childElementCount===0&&n.textContent.trim()==="NEW")n.style.display="none";});},{capture:true});
    nav.querySelectorAll("button").forEach((button,i)=>{const id=["archive","journal","scan","inventory","transmissions"][i];button.onclick=()=>{if(id==="transmissions"){w.closeMessage();return;}switchScreen(id);};if(i===4){button.style.outline="2px solid #ffdc77";button.style.boxShadow="0 0 12px 4px #eab43e";button.style.borderRadius="5%";button.setAttribute("aria-current","page");}});
    revealSkin(frame);
   });return;
  }
  if(game.id==="lost-observatory"&&screen==="inventory"){
   const frame=mountHtmlPacket(wrapper,{src:"./games/lost-observatory/packets/skins/lost_observatory_INVENTORY_SKIN_FINAL.html"});
   frame.style.cssText="width:100%;height:100dvh;border:0;display:block";
   prepareSkin(frame);
   frame.addEventListener("load",()=>{
    if(!frame.isConnected||generation!==skinTransition)return;
    const w=frame.contentWindow,d=frame.contentDocument;
    const wrap=d.querySelector(".wrap"),nav=d.querySelector(".nav");
    if(!wrap||!nav||typeof w.renderInventory!=="function"){frame.style.visibility="visible";return;}
    d.querySelector(".controls")?.remove();
    d.body.style.cssText="margin:0;background:#30180e;display:block;min-height:100dvh";
    wrap.style.cssText="position:relative;width:min(100vw,50dvh);height:min(200vw,100dvh);margin:auto;overflow:hidden;background:#30180e";
    const sharedRoot=new URL("./games/lost-observatory/packets/skins/archive-v1/",location.href);
    const sharedBackdrop=new URL("lost_observatory_JOURNAL_BACKGROUND_FINAL.png",sharedRoot).href;
    const sharedNav=new URL("lost_observatory_BOTTOM_NAV_SKIN_FINAL.png",sharedRoot).href;
    const frameArt=(clip)=>{const img=d.createElement("img");img.alt="";img.src=sharedBackdrop;img.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;clip-path:"+clip;wrap.append(img);};
    frameArt("inset(0 0 85% 0)");
    frameArt("inset(84.3% 0 0 0)");
    nav.style.cssText="position:absolute;left:2.593%;top:87.204%;width:94.701%;height:8.286%;background:url("+sharedNav+") center/100% 100% no-repeat;z-index:2";

    const earned=new Set(store.read().inventory.collected),newId=pendingInventoryReveal;
    const names=()=> (content.inventory||[]).filter(item=>earned.has(item.id)).map(item=>item.name||item.title||item.id);
    const allNames=names();if(newId)earned.delete(newId);
    w.renderInventory(names());
    nav.style.display="flex";
    ["archive","journal","scan","inventory","transmissions"].forEach(id=>{
     const b=d.createElement("button");b.type="button";b.setAttribute("aria-label",id==="transmissions"?"Messages":id);b.style.cssText="flex:1;min-width:0;background:transparent;border:0;padding:0;cursor:pointer";if(id==="inventory"){b.style.outline="2px solid #ffdc77";b.style.boxShadow="0 0 12px 4px #eab43e";b.style.borderRadius="5%";b.setAttribute("aria-current","page");}b.onclick=()=>switchScreen(id);nav.append(b);
    });
    if(newId){
     (async()=>{await revealSkin(frame);if(!frame.isConnected)return;wrap.style.pointerEvents="none";await pause(350);
      const before=new Map([...wrap.querySelectorAll("img")].map(n=>[n,n.getAttribute("src")]));
      const beforeBg=new Map([...wrap.querySelectorAll("*")].map(n=>[n,n.style.backgroundImage]));
      w.renderInventory(allNames);
      const changed=[...wrap.querySelectorAll("img")].filter(n=>!before.has(n)||before.get(n)!==n.getAttribute("src"));
      const bg=[...wrap.querySelectorAll("*")].filter(n=>n.style.backgroundImage&&beforeBg.get(n)!==n.style.backgroundImage);
      const item=content.inventory.find(i=>i.id===newId);const plate=[...wrap.querySelectorAll("img.plate")].find(n=>n.alt===(item?.name||item?.title||item?.id));
      if(plate){audio?.uiEffect("20");await plate.animate([{filter:"brightness(2.5) drop-shadow(0 0 18px #ffd36c)",opacity:.3},{filter:"brightness(1) drop-shadow(0 0 0 transparent)",opacity:1}],{duration:1100}).finished;}else{await wrap.animate([{filter:"brightness(1)"},{filter:"brightness(1.45)"},{filter:"brightness(1)"}],{duration:700}).finished;}
      await pause(3000);if(!frame.isConnected)return;pendingInventoryReveal=null;wrap.style.pointerEvents="";screen="archive";tab="characters";detail=null;remember();render();
     })().catch(e=>{console.error(e);pendingInventoryReveal=null;screen="archive";render();});
    }else revealSkin(frame);
   });return;
  }
  if(game.id==="lost-observatory"&&new URLSearchParams(location.search).get("review")==="completed"&&["archive","journal","inventory","transmissions","scan"].includes(screen)){
   const name=screen==="transmissions"?"messages":screen;
   const frame=mountHtmlPacket(wrapper,{src:"./games/lost-observatory/packets/skins/lost_observatory_"+(name==="scan"?"SCANNER_SKIN_FINAL.html":name.toUpperCase()+"_SKIN_FINAL.html"),inventory:()=>store.read().inventory.collected});
   frame.style.cssText="width:100%;height:100dvh;border:0;display:block";frame.allow="camera; autoplay";
   frame.addEventListener("load",()=>{
    const w=frame.contentWindow,d=frame.contentDocument;
    const go=id=>{if(id==="messages")id="transmissions";if(["archive","journal","scan","inventory","transmissions","finale"].includes(id))switchScreen(id)};
    if(name==="archive"){
     w.stage(5);d.querySelector("#review").style.display="none";d.querySelector("#cabinet").style.cssText="width:min(100vw,76dvh);height:100dvh;margin:auto";d.body.style.cssText="margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center";w.stage(0);const doorArt=d.querySelector("#shelf button").style.backgroundImage;const paperArt="linear-gradient(135deg,#f4dfad,#bd8c4f)";const badgePhotos={"records-room":2,"observation-dome":3,"private-laboratory":5,"radio-room":6,"circuit-chamber":9};const photoSource=d.createElement("iframe");photoSource.style.display="none";photoSource.src="lost_observatory_JOURNAL_SKIN_FINAL.html";d.body.append(photoSource);photoSource.onload=()=>{const photos=photoSource.contentWindow.eval("previewPhotos");d.querySelectorAll("[data-badge-photo]").forEach(img=>img.src=photos[Number(img.dataset.badgePhoto)]);};w.stage(5);d.querySelector(".header").style.flex="220";d.querySelector(".portraits").style.flex="250";d.querySelector(".shelf").style.flex="590";d.querySelector(".base").style.flex="180";d.querySelector(".nav").style.cssText+=";flex:0 0 auto;aspect-ratio:1024/150";
     const state=store.read(), characters=["character-vale","character-clara","character-bell"];
     let chosen=state.navigation.latestTileCharacterId||characters[0];
     const draw=()=>{
      const character=content.characters.find(c=>c.id===chosen);
      d.querySelectorAll("#portraits button").forEach((button,i)=>{
       const c=content.characters.find(c=>c.id===characters[i]);if(!c)return;
       button.classList.toggle("selected",chosen===c.id);
       button.replaceChildren();const img=d.createElement("img");img.src=new URL(c.completedPortrait||c.portrait,location.href).href;img.alt=c.name;button.append(img);const label=d.createElement("span");label.textContent=c.name;button.append(label);
       button.onclick=()=>{if(chosen===c.id){w.show(c.name,[c.biography,...(c.biographySections||[]).flatMap(x=>[x.content,...(x.contentBlocks||[]).map(b=>b.text)]).filter(Boolean)].filter(Boolean).join("\\n\\n"));}else{chosen=c.id;draw();}};
      });
      const shelf=d.querySelector("#shelf");shelf.replaceChildren();
      state.characters.tiles.filter(t=>t.characterId===chosen).forEach((tile,i)=>{const p=content.puzzles.find(x=>x.id===tile.puzzleId);if(!p)return;const button=d.createElement("button");button.className="hit tile";button.style.left=(i?52.5:14)+"%";button.style.backgroundImage=p.id==="observatory-entrance"?doorArt:paperArt;button.setAttribute("aria-label",p.title);if(p.id!=="observatory-entrance"){const label=d.createElement("span");label.className="label";label.textContent=p.title;const img=d.createElement("img");img.dataset.badgePhoto=badgePhotos[p.id];img.alt="";img.style.cssText="position:absolute;left:7%;top:9%;width:86%;height:68%;object-fit:cover;border:3px double #94642f;filter:sepia(.2)";try{img.src=photoSource.contentWindow.eval("previewPhotos")[badgePhotos[p.id]]}catch{}button.append(img,label);}button.onclick=()=>replayTile(p.id);shelf.append(button);});
     };
     d.querySelectorAll("#nav button").forEach((button,i)=>button.onclick=()=>go(["archive","journal","scan","inventory","messages"][i]));
     d.querySelector(".base button").onclick=()=>replayTile("dawn-protocol");draw();
    }else if(name==="journal"){
     w.stage(2);d.querySelector(".review").style.display="none";d.querySelectorAll("nav button").forEach((b,i)=>b.onclick=()=>go(["archive","journal","scan","inventory","messages"][i]));
     const b=d.createElement("button");b.className="entry";b.textContent="Epilogue · Closing cinematic";b.onclick=()=>{endingStage=1;render()};d.querySelector("#entries").append(b);const entries=d.querySelector("#entries");const addEpilogue=()=>{if(!b.isConnected)entries.append(b)};new MutationObserver(addEpilogue).observe(entries,{childList:true});
    }else if(name==="inventory"){d.querySelectorAll("[data-count]").forEach(b=>b.remove());w.show(store.read().inventory.collected);}
    else if(name==="messages"){w.stage(2);d.querySelectorAll(".stage").forEach(b=>b.remove());}
    const listener=e=>{if(e.source!==w||e.origin!==location.origin)return;if(["hunt:navigate","observatory:navigate"].includes(e.data?.type))go(e.data.screen||e.data.tab);if(e.data?.type==="observatory:scan")handleDiscovery(e.data.code)};
    window.addEventListener("message",listener);const observer=new MutationObserver(()=>{if(!frame.isConnected){window.removeEventListener("message",listener);observer.disconnect()}});observer.observe(wrapper,{childList:true});
   });return;
  }
  const top=el("header","app-topbar");
  const identity=el("div","brand");identity.append(el("span","brand-mark","✦"),el("span","",game.name));top.append(identity);
  top.append(btn("Replay opening",()=>{stopScanner();replayIndex=0;replayOpening=true;render();},"dev-replay"));
  top.append(btn("Reset test run",resetDevProgress,"dev-replay"));
  if(game.tutorial?.enabled)top.append(btn("Complete tutorial",()=>{const step=opening.find(s=>s.type==="tutorial-puzzle");if(!step)return;stopScanner();activePuzzle=(content.puzzles||[]).find(p=>p.id===step.puzzleId);if(!activePuzzle)return;tutorialStep=step;tutorialPreview=false;puzzleReplay=store.read().puzzles.completed.includes(activePuzzle.id);puzzleController=createPuzzleController({puzzle:activePuzzle,store,storyChains:content.storyChains||[],replay:puzzleReplay,tutorialShelfCharacterId:(content.storyChains||[])[0]?.archiveAssignment});puzzle=true;render();},"dev-replay"));
  wrapper.append(top);
  const body=el("main","app-content");body.id="main-content";renderContent(body);wrapper.append(body);
  const bottom=el("nav","bottom-nav");bottom.setAttribute("aria-label","Main navigation");
  for(const t of nav){
   const b=btn("",()=>switchScreen(t.id),"nav-item"+(t.prominent?" prominent":"")+(screen===t.id?" active":""));
   b.setAttribute("aria-label",t.label);if(screen===t.id)b.setAttribute("aria-current","page");
   b.append(el("span","nav-icon",t.icon),el("span","nav-label",t.label));bottom.append(b);
  }
  wrapper.append(bottom);
 }
 if(activationTest){activePuzzle=content.puzzles.find(p=>p.id==="circuit-chamber");store.discoverPuzzle(activePuzzle.id);puzzleController=createPuzzleController({puzzle:activePuzzle,store,storyChains:content.storyChains||[],replay:false});puzzle=true;const chain=currentChain(content.storyChains,store.read());if(chain)persist(s=>{if(!s.story.openedChains.includes(chain.id))s.story.openedChains.push(chain.id);s.story.activeChainId=chain.id;for(const id of chain.openingEntries||[])if(!s.journals.unlocked.includes(id))s.journals.unlocked.push(id);});}
 render();
 if(!onboarding&&screen==="scan"&&game.id!=="lost-observatory")requestAnimationFrame(startScanner);
 const params=new URL(location.href).searchParams;
 const incoming=params.get("code");
 if(incoming){history.replaceState(null,"",location.pathname+location.hash);if(!onboarding){screen="scan";remember();render();handleDiscovery(incoming);}else{const parsed=parseDiscoveryInput(incoming,game.id,location.href);if(parsed.ok)persist(s=>{s.onboarding.pendingInitialQr=parsed.code;});}}
 window.addEventListener("pagehide",stopScanner);
}

export function installPuzzleInstructions(frame,id){
 const d=frame.contentDocument,w=frame.contentWindow;if(!d||d.getElementById("hunt-instructions"))return;
 const configs={"records-room":["#instructionStage","#beginPuzzle"],"observation-dome":["#instructionStage","#beginPuzzle"],"private-laboratory":["#packetIntro","#enterLab"],"radio-room":["#intro","#begin"],"circuit-chamber":["#screen","#begin"],"dawn-protocol-finale":["main",".next"],"dawn-protocol":["main",".next"],"observatory-entrance":["#hint","#closeHint"]};
 const config=configs[id];if(!config)return;
 const source=d.querySelector(config[0]),begin=d.querySelector(config[1]);if(!source||!begin)return;
 const copy=source.cloneNode(true);copy.removeAttribute("id");copy.hidden=false;copy.classList.remove("hidden");copy.style.backgroundImage=w.getComputedStyle(source).backgroundImage;
 const overlay=d.createElement("div");overlay.style.cssText="position:fixed;inset:0;z-index:2147483001;background:#101819;display:none;overflow:auto";
 copy.style.cssText+=";position:absolute;inset:0;width:100%;height:100%;max-height:none;transform:none;margin:0;";overlay.append(copy);
 for(const e of copy.querySelectorAll("[id]"))e.removeAttribute("id");
 for(const e of copy.querySelectorAll("button")){e.removeAttribute("onclick");e.disabled=true;e.style.pointerEvents="none";}
 const close=d.createElement("button"),open=d.createElement("button");
 const nav="position:fixed;z-index:2147483000;top:max(8px,env(safe-area-inset-top));border:1px solid #cda65e;border-radius:5px;background:#17251fee;color:#ffe1a0;font:bold 13px Georgia;padding:8px 12px;cursor:pointer;";
 open.id="hunt-instructions";open.textContent="Instructions";open.style.cssText=nav+"left:50%;transform:translateX(-50%);";
 close.textContent="Return to Puzzle";close.style.cssText=nav+"z-index:2147483002;top:auto;bottom:16px;left:50%;transform:translateX(-50%);";overlay.append(close);
 const closeOverlay=()=>{overlay.style.display="none";open.focus();};close.onclick=closeOverlay;
 open.onclick=()=>{overlay.style.display="block";close.focus();};
 d.body.append(open,overlay);
 const visible=e=>e&&e.getClientRects().length>0&&w.getComputedStyle(e).visibility!=="hidden";
 const sync=()=>{const reward=d.querySelector("#rewardStage:not([hidden]),#packetReward:not([hidden]),#reward:not([hidden]),#success.show");const hide=!!reward||(id==="observatory-entrance"?visible(d.querySelector("#letter")):visible(begin));if(open.hidden!==hide)open.hidden=hide;if(hide&&overlay.style.display!=="none")overlay.style.display="none";};
 new w.MutationObserver(sync).observe(d.body,{subtree:true,attributes:true,attributeFilter:["hidden","class","style"]});sync();
}
