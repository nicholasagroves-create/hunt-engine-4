import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 await p.addInitScript(()=>{
  Object.defineProperty(navigator,'standalone',{value:true});
  window.loopStarts=0;window.loopStops=0;
  const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop;
  proto.start=function(...args){if(this.loop)window.loopStarts++;return start.apply(this,args);};
  proto.stop=function(...args){if(this.loop)window.loopStops++;return stop.apply(this,args);};
  const play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(...args){
   if(this instanceof HTMLAudioElement)window.playHadGesture=navigator.userActivation.isActive;
   return play.apply(this,args);
  };
 });
 const packet='/games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html';
 await p.goto(origin+packet);
 await p.locator('#play').click();
 await p.waitForFunction(()=>mode==='opening'&&!score.paused);
 await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
 await p.waitForFunction(()=>score.paused&&hiddenAt!==null);
 await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow')));
 await p.waitForFunction(()=>!score.paused&&hiddenAt===null);
 await p.locator('#skip').click();
 await p.waitForFunction(()=>mode==='title'&&loopSource&&ac.state==='running');
 await p.evaluate(()=>{window.originalLoop=loopSource;dispatchEvent(new PageTransitionEvent('pagehide'));});
 await p.waitForFunction(()=>ac.state==='suspended');
 await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow')));
 await p.waitForFunction(()=>ac.state==='running'&&loopSource===originalLoop);
 await p.route(origin+'/',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('<html lang="en">','<html lang="en" data-hunt-owner-acceptance="rc3">')});
 });
 await p.goto(origin+'/');
 await p.evaluate(async()=>{
  const {loadAdventure}=await import('/engine/core/content.js');
  const {createSaveStore}=await import('/engine/core/state.js');
  const {game}=await loadAdventure('lost-observatory');
  const store=createSaveStore(game.id,{getItem:()=>null,setItem:(_,value)=>localStorage.setItem('owner-rc3:hunt4:save:lost-observatory',value)});
  store.transact(s=>{s.onboarding.completed=true;s.onboarding.tutorialCompleted=true;s.navigation.lastMeaningfulScreen='archive';});
 });
 await p.reload();
 await p.getByRole('button',{name:'Resume Adventure',exact:true}).click();
 await p.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]').getByRole('button',{name:'journal',exact:true}).click();
 const journal=p.frameLocator('iframe[src*="JOURNAL_SKIN_FINAL"]');
 const preload=journal.frameLocator('iframe[data-replay-deferred]');
 await preload.locator('#play:enabled').waitFor({state:'attached'});
 await p.waitForFunction(()=>loopStarts===1);
 for(let attempt=0;attempt<2;attempt++){
  await journal.locator('#preview').click();
  await preload.locator('#skip').waitFor();
  assert.ok(await preload.locator('body').evaluate(()=>window.playHadGesture&&!score.paused));
  assert.equal(await p.evaluate(()=>loopStarts-loopStops),0);
  if(attempt===0)await preload.locator('#skip').click();
  else await preload.locator('body').evaluate(()=>finish());
  await journal.locator('iframe[data-journal-replay]').waitFor({state:'detached'});
  await p.waitForFunction(()=>loopStarts-loopStops===1);
 }
 console.log('Simulated lifecycle pauses title and score. Two gesture-started replays stopped fire ambience and restored it on skip and finish.');
}finally{await browser.close();}
