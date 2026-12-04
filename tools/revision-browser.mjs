import assert from 'node:assert/strict';
const {chromium,devices}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3015';
const browser=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try {
 for(const name of ['iPhone 13','Pixel 7']){
  const page=await browser.newPage(devices[name]);
  await page.goto(origin+'/manifest.webmanifest');
  await page.evaluate(async()=>{
   const {installContext,recommendInstallation}=await import('/engine/ui/pwa-install.js');
   const css=document.createElement('link');
   css.rel='stylesheet';css.href='/engine/styles/pwa-install.css';document.head.append(css);
   const context=installContext(navigator,false);
   window.events=[];
   void recommendInstallation(document.body,{current:()=>context,listen:()=>()=>{},canPrompt:()=>false},
    {analytics:{event:name=>window.events.push(name)}});
  });
  await page.getByRole('heading',{name:'Your adventure awaits'}).waitFor();
  await page.getByRole('button',{name:'Install App',exact:true}).click();
  await page.getByRole('img',{name:'Lost Observatory app icon'}).waitFor();
  await page.getByText(name.startsWith('iPhone')?'In Safari, tap Share.':'Open the browser menu.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Continue in browser'}).click();
  assert.deepEqual(await page.evaluate(()=>window.events),['install_screen_viewed','install_pressed','install_instructions_viewed','install_continue_browser']);
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const root='/games/lost-observatory/packets/';
 await page.goto(origin+root+'puzzles/05_circuit_chamber_PUZZLE_PACKET_FINAL.html');
 await page.evaluate(()=>document.getElementById('begin').click());
 const pair=await page.evaluate(()=>globalThis.eval('cur().pairs[0][0]'));
 const size=await page.evaluate(()=>globalThis.eval('cur().n'));
 const rect=await page.locator('#board').boundingBox();
 const point=(x,y)=>[rect.x+(x+.5)*rect.width/size,rect.y+(y+.5)*rect.height/size];
 const [x,y]=pair;
 const [next,after]=await page.evaluate(([x,y])=>{
  const w=globalThis.eval('cur().n');
  const tile=(a,b)=>a>=0&&b>=0&&a<w&&b<w&&globalThis.eval('terminal('+String(b*w+a)+')')<0;
  const neighbors=(a,b)=>[[a+1,b],[a-1,b],[a,b+1],[a,b-1]].filter(([i,j])=>tile(i,j));
  for(const mid of neighbors(x,y)) for(const end of neighbors(...mid))if(end[0]!==x||end[1]!==y)return [mid,end];
  return [];
 },[x,y]);
 await page.mouse.move(...point(x,y));await page.mouse.down();await page.mouse.move(...point(...next));await page.mouse.up();
 assert.equal(await page.evaluate(()=>globalThis.eval('paths[0].length')),2);
 await page.mouse.move(...point(...next));await page.mouse.down();await page.mouse.move(...point(...after));await page.mouse.up();
 assert.equal(await page.evaluate(()=>globalThis.eval('paths[0].length')),3);
 await page.goto(origin+root+'puzzles/00_observatory_entrance_PUZZLE_PACKET_FINAL.html');
 await page.evaluate(()=>globalThis.eval('stage=2;stageDirection=-1;unwrapped=-126;updateThirdTumbler(draw())'));
 await page.locator('.step').nth(2).and(page.locator('.done')).waitFor();
 await page.evaluate(()=>globalThis.eval('unwrapped=-135;updateThirdTumbler(draw())'));
 assert.equal(await page.locator('.step').nth(2).evaluate(el=>el.classList.contains('done')),true);
 await page.goto(origin+root+'cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html?journal-replay=1');
 await page.evaluate(()=>window.addEventListener('message',e=>{window.result=e.data;}));
 await page.waitForFunction(()=>globalThis.eval('mode==="opening"'));
 await page.evaluate(()=>document.getElementById('skip').click());
 await page.waitForFunction(()=>window.result?.type==='observatory:journal-replay-ended');
 assert.equal(await page.locator('#begin').isVisible(),false);
 console.log('Android and iPhone install guidance, Circuit continuation, lock latch, and cinematic replay skip passed.');
} finally {await browser.close();}
