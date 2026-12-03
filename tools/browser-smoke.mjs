import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
try {
 const page = await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
 // Verify actual worker installation and every declared adventure cache entry.
 await page.evaluate(async()=>{
   await navigator.serviceWorker.register('/service-worker.js');
 });
 await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',{}, {timeout:180000});
 const cacheAudit=await page.evaluate(async()=>{
   const cache=await caches.open('hunt-engine-4-staging-pass-v2');
   const manifest=await fetch('/games/cache-assets.js').then(r=>r.text());
   const paths=JSON.parse(manifest.slice(manifest.indexOf('['),manifest.lastIndexOf(']')+1));
   const missing=[];
   for(const path of [...paths,'./index.html','./engine/main.js','./engine/ui/interface-tour.js','./engine/ui/html-packet.js','./games/cache-assets.js']){
     if(!await cache.match(new URL(path,location.origin+'/').href))missing.push(path);
   }
   return {count:paths.length,missing};
 });
 assert.equal(cacheAudit.count,175);
 assert.deepEqual(cacheAudit.missing,[]);
 await page.context().setOffline(true);
 try {
   const offline=await page.evaluate(async()=>{
     const urls=['/index.html','/engine/main.js','/games/lost-observatory/game.json','/games/lost-observatory/packets/puzzles/06_dawn_protocol_finale_PUZZLE_PACKET_FINAL.html','/games/lost-observatory/audio/interactive-17.mp3','/regression-uncached-resource'];
     return Promise.all(urls.map(async url=>{
       const response=await fetch(url);
       return {status:response.status,bytes:(await response.arrayBuffer()).byteLength};
     }));
   });
   assert.ok(offline.slice(0,-1).every(r=>r.status===200&&r.bytes>0));
   assert.equal(offline.at(-1).status,503);
 } finally {await page.context().setOffline(false);}
 console.log('Service worker installation, 175 adventure cache entries and offline resource fallback passed');

 // Integrated content/state progression using real engine modules and adventure records.
 const progression=await page.evaluate(async()=>{
   const {loadAdventure}=await import('/engine/core/content.js');
   const {createSaveStore}=await import('/engine/core/state.js');
   const {openCurrentChain,completeWithStory}=await import('/engine/core/story-controller.js');
   const {game,content}=await loadAdventure('lost-observatory');
   const memory=new Map();
   const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
   const store=createSaveStore(game.id,storage);
   const order=['observatory-entrance','circuit-chamber','radio-room','records-room','private-laboratory','observation-dome','dawn-protocol'];
   const steps=[];
   for(const id of order){
     const chain=openCurrentChain(store,content.storyChains);
     const puzzle=content.puzzles.find(p=>p.id===id);
     const result=completeWithStory(store,puzzle,content.storyChains);
     const snapshot=store.read();
     const duplicate=completeWithStory(store,puzzle,content.storyChains);
     steps.push({id,awarded:result.awarded,chain:result.chain?.id,expected:chain?.id,duplicate:duplicate.awarded,unchanged:JSON.stringify(snapshot)===JSON.stringify(store.read()),journals:[...(chain?.openingEntries||[]),...(chain?.closingEntries||[])].every(j=>snapshot.journals.unlocked.includes(j)),tile:!chain?.archiveAssignment||snapshot.characters.tiles.some(t=>t.puzzleId===id&&t.characterId===chain.archiveAssignment)});
   }
   const final=store.read();
   return {steps,inventory:final.inventory.collected,chains:final.story.completedChains.length,expectedChains:content.storyChains.length,remaining:openCurrentChain(store,content.storyChains),reloadMatches:JSON.stringify(createSaveStore(game.id,storage).read())===JSON.stringify(final)};
 });
 assert.ok(progression.steps.every(s=>s.awarded&&s.chain===s.expected&&!s.duplicate&&s.unchanged&&s.journals&&s.tile));
 assert.deepEqual(progression.inventory.slice().sort(),['inventory-dawn','inventory-echo','inventory-light','inventory-north','inventory-seven']);
 assert.equal(progression.chains,progression.expectedChains);
 assert.equal(progression.remaining,null);
 assert.equal(progression.reloadMatches,true);
 console.log('Integrated story progression, alternate puzzle order, journal unlocks, shelf assignments, inventory and duplicate reward prevention passed');
 const begin=page.getByRole('button',{name:'Begin Adventure',exact:true});
 await begin.waitFor({timeout:60000});
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Begin Adventure'&&!b.disabled),{},{timeout:60000});
 assert.equal(await page.locator('iframe').count(),2);
 assert.equal(await page.locator('iframe[title="Observatory Entrance"]').count(),1);
 await begin.click();
 await page.waitForFunction(()=>document.querySelector('iframe[title="Opening cinematic"]')?.style.visibility==='visible');
 // Exercise the real unlock handler with a solved dial state; not a gesture test.
 const tutorial=page.frameLocator('iframe[title="Observatory Entrance"]');
 const cinematic=page.frameLocator('iframe[title="Opening cinematic"]');
 await cinematic.locator('body').evaluate(d=>{
   const b=[...d.querySelectorAll('button,input,[role=button],a')].find(b=>/^begin adventure$/i.test((b.textContent||b.value||'').trim()));
   if(!b)throw Error('Missing cinematic title action');
   b.click();
 });
 await page.waitForFunction(()=>document.querySelector('iframe[title="Observatory Entrance"]')?.style.visibility==='visible');
 await tutorial.locator('#unlock').evaluate(b=>{
   b.ownerDocument.defaultView.eval('stage=2;stageDirection=-1;unwrapped=-126;angle=-126;draw()');
   b.click();
 });
 await page.waitForFunction(()=>document.querySelector('iframe[title="Observatory Entrance"]')?.style.visibility==='hidden');
 await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('ARCHIVE_SKIN_FINAL.html')&&f.contentDocument?.querySelector('#stage')),{},{timeout:180000});
 console.log('Entrance unlock and archive handoff passed');

 const skin = name => page.frameLocator('iframe[data-ready-skin][src*="'+name+'_SKIN_FINAL.html"]');
 const archive = skin('ARCHIVE');
 await archive.locator('#close').waitFor({state:'visible',timeout:90000});
 await archive.locator('#close').click();
 const tour=archive.getByRole('button',{name:'Continue interface tutorial'});
 await tour.waitFor({timeout:60000});
 for(let i=0;i<6;i++){
   await tour.click();
   await page.waitForTimeout(400);
 }
 await tour.waitFor({state:'detached'});
 await archive.getByRole('button',{name:'journal',exact:true}).click();
 await skin('JOURNAL').locator('body').waitFor({timeout:60000});
 // Return through the actual journal navigation control.
 const journal=skin('JOURNAL');
 await journal.getByRole('button',{name:/^archive$/i}).click();
 await archive.getByRole('button',{name:'scan',exact:true}).click();
 const scanner=skin('SCANNER');
 await scanner.locator('#code').waitFor({timeout:60000});
 await scanner.locator('nav button').nth(3).click();
 const inventory=skin('INVENTORY');
 await inventory.locator('.nav button').nth(4).click({timeout:60000});
 const messages=skin('TRANSMISSION_READER');
 await messages.locator('.nav button').nth(0).click({timeout:60000});
 await archive.getByRole('button',{name:'archive',exact:true}).waitFor({timeout:60000});
 console.log('Interface tutorial and five-screen navigation passed');
 assert.deepEqual(errors,[]);
 console.log('Mobile startup, entrance preload and opening cinematic launch passed');

 // Exercise real adventure hooks against the real Records Room packet.
 // Isolated iframe avoids changing the player's story progression.
 await page.goto('http://127.0.0.1:8000/games/lost-observatory/content/puzzles.json');
 await page.evaluate(async()=>{
   const {presentation}=await import('/games/lost-observatory/presentation.js');
   const puzzles=await fetch('/games/lost-observatory/content/puzzles.json').then(r=>r.json());
   const target=puzzles.find(p=>p.id==='records-room');
   document.body.replaceChildren();
   const frame=document.createElement('iframe');
   frame.id='regression-packet';frame.style.cssText='width:100%;height:100vh;border:0';
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src=new URL(target.mechanicConfig.src,location.origin+'/').href;
   document.body.append(frame);await loaded;
   window.regressionCues=[];
   presentation.installPuzzleEffects(frame,target,{cue:(...args)=>window.regressionCues.push(args),speed:()=>{},unlock:()=>{}});
   presentation.installPuzzleInstructions(frame,target.id);
 });
 const records=page.frameLocator('#regression-packet');
 await records.locator('#begin').click();
 await records.locator('#hunt-instructions').waitFor({state:'visible'});
 await records.locator('#hunt-instructions').click();
 await records.locator('#instructions').waitFor({state:'visible'});
 await records.locator('#begin').click();
 await records.locator('#game').waitFor({state:'visible'});
 // Enter the packet's actual answer through its real dial handler.
 await records.locator('body').evaluate(b=>b.ownerDocument.defaultView.eval('for(const letter of signal)dial(letter)'));
 await records.locator('#reward').waitFor({state:'visible',timeout:20000});
 assert.ok(await page.evaluate(()=>regressionCues.some(c=>c[0]==='gong')));
 console.log('Records Room instructions, solved dial, reward and audio cue passed');
 assert.deepEqual(errors,[]);

 // Observation Dome: exercise real alignment validation and full reward effect.
 await page.evaluate(async()=>{
   const {presentation}=await import('/games/lost-observatory/presentation.js');
   const puzzles=await fetch('/games/lost-observatory/content/puzzles.json').then(r=>r.json());
   const target=puzzles.find(p=>p.id==='observation-dome');
   const frame=document.createElement('iframe');
   frame.id='regression-packet';frame.style.cssText='width:100%;height:100vh;border:0';
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src=new URL(target.mechanicConfig.src,location.origin+'/').href;
   document.body.replaceChildren(frame);await loaded;
   window.regressionCues=[];
   presentation.installPuzzleEffects(frame,target,{cue:(...args)=>window.regressionCues.push(args),speed:()=>{},unlock:()=>{}});
   presentation.installPuzzleInstructions(frame,target.id);
 });
 const dome=page.frameLocator('#regression-packet');
 await dome.locator('#beginPuzzle').click();
 await dome.locator('#hunt-instructions').click();
 await dome.locator('#instructionStage').waitFor({state:'visible'});
 await dome.locator('#beginPuzzle').click();
 await dome.locator('#game').waitFor({state:'visible'});
 // Center the actual target using the packet's own quaternion math.
 const aligned=await dome.locator('body').evaluate(b=>b.ownerDocument.defaultView.eval(`
   orientation=[1,0,0,0];
   {const c=atlas.find(c=>c.name==='Orion'),d=c.lon-1.05,k=Math.cos(c.lat),s=Math.sin(c.lat);
   orientation=arcRotation([k*Math.sin(d),s*Math.cos(.16)-k*Math.cos(d)*Math.sin(.16),s*Math.sin(.16)+k*Math.cos(d)*Math.cos(.16)],[0,0,1]);}
   update();current()?.name
 `));
 assert.equal(aligned,'Orion');
 await dome.locator('#confirm').click();
 await dome.locator('#rewardStage').waitFor({state:'visible',timeout:25000});
 assert.ok(await page.evaluate(()=>['swell','pulse','whir','burst'].every(name=>regressionCues.some(c=>c[0]===name))));
 console.log('Observation Dome instructions, alignment, reward and audio cues passed');
 assert.deepEqual(errors,[]);

 // Private Laboratory: deterministic generated pattern, real pad clicks and native tone calls.
 await page.evaluate(async()=>{
   const {presentation}=await import('/games/lost-observatory/presentation.js');
   const puzzles=await fetch('/games/lost-observatory/content/puzzles.json').then(r=>r.json());
   const target=puzzles.find(p=>p.id==='private-laboratory');
   const frame=document.createElement('iframe');
   frame.id='regression-packet';frame.style.cssText='width:100%;height:100vh;border:0';
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src=new URL(target.mechanicConfig.src,location.origin+'/').href;
   document.body.replaceChildren(frame);await loaded;
   presentation.installPuzzleEffects(frame,target,{cue:()=>{},speed:()=>{},unlock:()=>{}});
   presentation.installPuzzleInstructions(frame,target.id);
   const w=frame.contentWindow;
   let n=0;w.Math.random=()=>((n++%4)+.5)/4;
   w.regressionTones=[];
   const start=w.OscillatorNode.prototype.start;
   w.OscillatorNode.prototype.start=function(...args){w.regressionTones.push(this.frequency.value);return start.apply(this,args);};
   window.labCompletion=null;
   window.addEventListener('message',e=>{if(e.source===w&&e.data?.type==='hunt:puzzle-completed')window.labCompletion=e.data;});
 });
 const lab=page.frameLocator('#regression-packet');
 await lab.locator('#enterLab').click();
 await lab.locator('#hunt-instructions').click();
 await lab.locator('#packetIntro').waitFor({state:'visible'});
 await lab.locator('#enterLab').click();
 await lab.locator('#game').waitFor({state:'visible'});
 await lab.locator('#start').click();
 for(let round=1;round<=10;round++){
   await page.waitForFunction(r=>{const d=document.querySelector('#regression-packet').contentDocument;return d.querySelector('#cycle').textContent.trim()===r+' OF 10'&&d.querySelector('#status').textContent.trim()==='AWAITING INPUT';},round,{timeout:20000});
   for(let i=0;i<round;i++)await lab.locator('.tube').nth(i%4).click();
 }
 await lab.locator('#packetReward').waitFor({state:'visible',timeout:15000});
 assert.ok(await lab.locator('body').evaluate(b=>[330,440,554,659].every(f=>b.ownerDocument.defaultView.regressionTones.includes(f))));
 await lab.locator('#claimLabReward').click();
 await page.waitForFunction(()=>window.labCompletion?.solution==='SEVEN');
 assert.deepEqual(await page.evaluate(()=>labCompletion.rewardIds),['inventory-seven']);
 console.log('Private Laboratory instructions, ten rounds, tone calls, reward and completion message passed');
 assert.deepEqual(errors,[]);


 // Radio Room: actual transmission playback, switch clicks, rejection and final effect.
 await page.evaluate(async()=>{
   const {presentation}=await import('/games/lost-observatory/presentation.js');
   const puzzles=await fetch('/games/lost-observatory/content/puzzles.json').then(r=>r.json());
   const target=puzzles.find(p=>p.id==='radio-room');
   const frame=document.createElement('iframe');
   frame.id='regression-packet';frame.style.cssText='width:100%;height:100vh;border:0';
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src=new URL(target.mechanicConfig.src,location.origin+'/').href;
   document.body.replaceChildren(frame);await loaded;
   window.regressionCues=[];
   presentation.installPuzzleEffects(frame,target,{cue:(...args)=>window.regressionCues.push(args),speed:()=>{},unlock:()=>{}});
   presentation.installPuzzleInstructions(frame,target.id);
   const w=frame.contentWindow;
   w.regressionTones=[];
   const start=w.OscillatorNode.prototype.start;
   w.OscillatorNode.prototype.start=function(...args){w.regressionTones.push(this.frequency.value);return start.apply(this,args);};
   window.radioCompletion=null;
   window.addEventListener('message',e=>{if(e.source===w&&e.data?.type==='hunt:puzzle-completed')window.radioCompletion=e.data;});
 });
 const radio=page.frameLocator('#regression-packet');
 await radio.locator('#begin').click();
 await radio.locator('#hunt-instructions').click();
 await radio.locator('#intro').waitFor({state:'visible'});
 await radio.locator('#begin').click();
 await radio.locator('#check').click();
 await page.waitForFunction(()=>document.querySelector('#regression-packet').contentDocument.querySelector('#status').textContent==='SIGNAL MISMATCH');
 const radioAnswers=[[1,0,1,1,0,0,1],[2,0,1,2,1,0,2],[3,1,2,0,3,2,1]];
 const radioFrequencies=[[330,710],[310,500,790],[280,410,570,820]];
 for(let round=0;round<3;round++){
   await page.waitForFunction(r=>document.querySelector('#regression-packet').contentDocument.querySelector('#cycle').textContent==='TRANSMISSION '+(r+1)+' OF 3',round);
   await radio.locator('#listen').click();
   await page.waitForFunction(()=>!document.querySelector('#regression-packet').contentDocument.querySelector('#listen').disabled,{},{timeout:15000});
   const tones=await radio.locator('body').evaluate(b=>b.ownerDocument.defaultView.regressionTones.slice(-7));
   assert.deepEqual(tones,radioAnswers[round].map(v=>radioFrequencies[round][v]));
   for(let i=0;i<7;i++)for(let j=0;j<radioAnswers[round][i];j++)await radio.locator('.switch').nth(i).click();
   await radio.locator('#check').click();
 }
 await radio.locator('#reward').waitFor({state:'visible',timeout:20000});
 assert.ok(await page.evaluate(()=>['switch','breaker','static','burst'].every(name=>regressionCues.some(c=>c[0]===name))));
 await radio.locator('#claim').click();
 await page.waitForFunction(()=>window.radioCompletion?.solution==='ECHO');
 assert.deepEqual(await page.evaluate(()=>radioCompletion.rewardIds),['inventory-echo']);
 console.log('Radio Room instructions, rejection, three transmissions, switch inputs, reward cues and completion passed');
 assert.deepEqual(errors,[]);


 // Circuit Chamber: independently solved full-coverage routes, actual packet extension validation.
 await page.evaluate(async()=>{
   const {presentation}=await import('/games/lost-observatory/presentation.js');
   const puzzles=await fetch('/games/lost-observatory/content/puzzles.json').then(r=>r.json());
   const target=puzzles.find(p=>p.id==='circuit-chamber');
   const frame=document.createElement('iframe');
   frame.id='regression-packet';frame.style.cssText='width:100%;height:100vh;border:0';
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src=new URL(target.mechanicConfig.src,location.origin+'/').href;
   document.body.replaceChildren(frame);await loaded;
   window.regressionCues=[];
   presentation.installPuzzleEffects(frame,target,{cue:(...args)=>window.regressionCues.push(args),speed:()=>{},unlock:()=>{}});
   presentation.installPuzzleInstructions(frame,target.id);
   window.circuitCompletion=null;
   window.addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data?.type==='hunt:puzzle-completed')window.circuitCompletion=e.data;});
 });
 const circuit=page.frameLocator('#regression-packet');
 await circuit.locator('#begin').click();
 await circuit.locator('#hunt-instructions').click();
 await circuit.locator('#begin').waitFor({state:'visible'});
 await circuit.locator('#begin').click();
 const routes=[
 [[2,1,0,6,12,18,24,30,31,25],[7,13,19,20,26,27],[8,14,15,21],[11,5,4,3,9,10,16],[17,23,22],[32,33,34,28,29,35]],
 [[0,10,20,30,40,41,42,43,53,63,64,65],[5,4,3,2,1,11,21,31,32,33,23,24,25,26],[22,12,13,14,15,16,6,7,8,9,19,29,39,49],[17,27,37,36,35,34,44,54,55,56,66,76,75,74,73,72,62,52,51,50,60,70,80,90,91,92,93,94,95,96,97,98,99,89,79,69,59],[18,28,38,48,58,68,78,88,87,86,85,84,83,82,81,71,61],[45,46,47,57,67,77]],
 [[5,6,7,8,17,26,35,44,53,52,51,42,43],[19,10,1,0,9,18,27,36,45,46,47,48,49,40,31,22,23],[20,21,12,11,2,3,4,13,14,15,24,33,32,41,50,59,58,57,56,55,54,63,72,73,74,75,66,65,64],[37,28,29,38,39,30],[16,25,34],[68,67,76,77,78,79,80,71,62,61,60,69,70]]
 ];
 // Reject nonadjacent and wrong-color terminal moves; clear via actual button.
 assert.equal(await circuit.locator('body').evaluate(b=>b.ownerDocument.defaultView.eval('drag=0;paths[0]=[2];extend(8);extend(35);paths[0].length')),1);
 await circuit.locator('#action').click();
 for(let i=0;i<3;i++){
   const result=await circuit.locator('body').evaluate((b,rs)=>{
     const w=b.ownerDocument.defaultView;
     return w.eval('(()=>{const routes='+JSON.stringify(rs)+';for(let c=0;c<routes.length;c++){drag=c;paths[c]=[routes[c][0]];for(const cell of routes[c].slice(1))extend(cell);}return {solved,coverage:new Set(Object.values(paths).flat()).size,connected:cur().pairs.every((_,c)=>connected(c))};})()');
   },routes[i]);
   assert.deepEqual(result,{solved:true,coverage:[36,100,81][i],connected:true});
   if(i<2)await circuit.locator('#action').click();
 }
 await circuit.locator('#claim').waitFor({state:'visible',timeout:20000});
 assert.ok(await page.evaluate(()=>['contact','charge','discharge'].every(name=>regressionCues.some(c=>c[0]===name))));
 await circuit.locator('#claim').click();
 await page.waitForFunction(()=>window.circuitCompletion?.solution==='DAWN');
 assert.deepEqual(await page.evaluate(()=>circuitCompletion.rewardIds),['inventory-dawn']);
 console.log('Circuit Chamber instructions, invalid moves, three full boards, reward cues and completion passed');
 assert.deepEqual(errors,[]);


 // Dawn Protocol: inventory bridge, riddle review, rejection, keyboard reorder and completion handoff.
 await page.evaluate(async()=>{
   const puzzles=await fetch('/games/lost-observatory/content/puzzles.json').then(r=>r.json());
   const target=puzzles.find(p=>p.id==='dawn-protocol');
   const frame=document.createElement('iframe');
   frame.id='regression-packet';frame.style.cssText='width:100%;height:100vh;border:0';
   window.dawnMessages=[];
   window.addEventListener('message',e=>{if(e.source===frame.contentWindow)window.dawnMessages.push(e.data);});
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src=new URL(target.mechanicConfig.src,location.origin+'/').href;
   document.body.replaceChildren(frame);await loaded;
   const w=frame.contentWindow;
   w.regressionTones=[];
   const start=w.OscillatorNode.prototype.start;
   w.OscillatorNode.prototype.start=function(...args){w.regressionTones.push(this.type);return start.apply(this,args);};
 });
 const dawn=page.frameLocator('#regression-packet');
 await page.waitForFunction(()=>dawnMessages.some(m=>m?.type==='hunt:inventory-request'));
 await dawn.locator('.next').click();
 await dawn.locator('.next').click();
 assert.equal(await dawn.locator('.activate').isDisabled(),true);
 const supply=async ids=>page.evaluate(ids=>document.querySelector('#regression-packet').contentWindow.postMessage({type:'hunt:inventory-updated',rewardIds:ids},'*'),ids);
 await supply(['inventory-light','inventory-north','inventory-seven','inventory-echo']);
 await page.waitForFunction(()=>document.querySelector('#regression-packet').contentDocument.querySelectorAll('.card[data-word]:not([data-word=""])').length===4);
 assert.equal(await dawn.locator('.activate').isDisabled(),true);
 await supply(['inventory-light','inventory-north','inventory-seven','inventory-echo','inventory-dawn','inventory-light','invalid']);
 await page.waitForFunction(()=>!document.querySelector('#regression-packet').contentDocument.querySelector('.activate').disabled);
 await dawn.locator('.activate').click();
 await dawn.locator('.feedback').waitFor({state:'visible'});
 assert.match(await dawn.locator('.feedback').textContent(),/Sequence rejected/);
 assert.equal(await page.evaluate(()=>dawnMessages.some(m=>m?.type==='hunt:puzzle-completed')),false);
 await dawn.locator('.review').click();
 await dawn.locator('.next').click();
 const answer=['LIGHT','NORTH','SEVEN','ECHO','DAWN'];
 for(let i=0;i<answer.length;i++){
   const card=dawn.locator('.card[data-word="'+answer[i]+'"]');
   let pos=(await dawn.locator('.card').evaluateAll(bs=>bs.map(b=>b.dataset.word))).indexOf(answer[i]);
   while(pos>i){await card.press('ArrowUp');pos--;}
 }
 assert.deepEqual(await dawn.locator('.card').evaluateAll(bs=>bs.map(b=>b.dataset.word)),answer);
 await dawn.locator('.activate').click();
 await dawn.locator('main.running').waitFor();
 assert.equal(await dawn.locator('.activate').isDisabled(),true);
 await page.waitForFunction(()=>dawnMessages.some(m=>m?.type==='hunt:puzzle-completed'),{},{timeout:15000});
 const completion=await page.evaluate(()=>dawnMessages.filter(m=>m?.type==='hunt:puzzle-completed'));
 assert.equal(completion.length,1);
 assert.equal(completion[0].puzzleId,'dawn-protocol');
 assert.equal(completion[0].solution,answer.join(' '));
 assert.deepEqual(completion[0].rewardIds,[]);
 assert.deepEqual(await dawn.locator('body').evaluate(b=>b.ownerDocument.defaultView.regressionTones),['triangle','triangle','triangle','triangle','triangle','sine']);
 assert.deepEqual(errors,[]);
 console.log('Dawn Protocol inventory gating, riddle review, rejection, reorder, activation tones and completion handoff passed');


 // Closing packet: actual playback controls and archive-return signal.
 await page.evaluate(async()=>{
   const frame=document.createElement('iframe');
   frame.id='regression-closing';frame.style.cssText='width:100%;height:100vh;border:0';
   window.closingMessages=[];
   window.addEventListener('message',e=>{if(e.source===frame.contentWindow)closingMessages.push(e.data);});
   const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
   frame.src='/games/lost-observatory/packets/cinematics/07_closing_cinematic_CINEMATIC_PACKET_FINAL.html';
   document.body.replaceChildren(frame);await loaded;
 });
 const closing=page.frameLocator('#regression-closing');
 await closing.locator('#play').waitFor({state:'visible',timeout:60000});
 await closing.locator('#play').click({timeout:60000});
 await closing.locator('#skip').waitFor({state:'visible'});
 await closing.locator('#words').click();
 await closing.locator('#skip').click();
 await closing.locator('#begin').waitFor({state:'visible'});
 await closing.locator('#begin').click();
 await page.waitForFunction(()=>closingMessages.some(m=>m?.type==='observatory:closing-complete'&&m.next==='archive'&&m.journal==='journal-017'));
 assert.deepEqual(errors,[]);
 console.log('Closing cinematic playback, captions, skip and archive-return packet signal passed');

} finally {await browser.close();}
