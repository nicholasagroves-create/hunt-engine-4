import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719';
const browser=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',
 args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try{
 const p=await browser.newPage();
 await p.goto(origin+'/games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html');
 await p.locator('#play').click();
 await p.locator('#skip').click();
 await p.waitForFunction(()=>mode==='title'&&loopSource&&ac.state==='running');
 await p.evaluate(async()=>{
  window.actualSource=loopSource;window.actualGain=loopGain.gain.value;
  Object.defineProperty(document,'hidden',{configurable:true,value:true});
  document.dispatchEvent(new Event('visibilitychange'));
  await ac.suspend();
  Object.defineProperty(document,'hidden',{configurable:true,value:false});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await p.waitForFunction(()=>ac.state==='running'&&interruptedMedia===null);
 assert.ok(await p.evaluate(()=>actualSource===loopSource&&loopGain.gain.value===actualGain&&loopSource.loop&&score.paused));
 console.log('Title audio resumed its existing loop and gain after a simulated interruption.');
}finally{await browser.close();}
