import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719';
const browser=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage({ignoreHTTPSErrors:process.env.HUNT_TEST_PROXY_TLS==='1'});
 await page.goto(origin+'/games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html');
 await page.locator('#play').click();
 await page.locator('#skip').click();
 await page.waitForFunction(()=>mode==='title'&&loopSource&&ac.state==='running');
 await page.evaluate(()=>{window.testInitialLoop=loopSource;});
 const samples=[];
 for(let i=0;i<=10;i++){
  if(i)await page.waitForTimeout(30_000);
  const sample=await page.evaluate(()=>({mode,foreground:!document.hidden,wall:performance.now(),
   state:ac.state,position:ac.currentTime,sameSource:loopSource===testInitialLoop,
   loops:loopSource?.loop,gain:loopGain.gain.value,scorePaused:score.paused}));
  assert.equal(sample.mode,'title');
  assert.ok(sample.foreground&&sample.sameSource&&sample.loops&&sample.scorePaused);
  assert.equal(sample.state,'running');
  assert.ok(Math.abs(sample.gain-.8)<.001);
  if(i)assert.ok(sample.position>samples.at(-1).position);
  samples.push(sample);
  console.log(JSON.stringify(sample));
 }
 assert.ok(samples.at(-1).wall-samples[0].wall>=300_000);
}finally{await browser.close();}
