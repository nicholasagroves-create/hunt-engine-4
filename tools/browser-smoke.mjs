import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
try {
 const page = await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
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

} finally {await browser.close();}
