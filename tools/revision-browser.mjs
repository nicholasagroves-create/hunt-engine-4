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
  if(name.startsWith('iPhone'))assert.equal(await page.getByRole('button',{name:'Install App',exact:true}).count(),0);
  else await page.getByRole('button',{name:'Install App',exact:true}).click();
  await page.getByRole('img',{name:'Lost Observatory app icon'}).waitFor();
  await page.getByText(name.startsWith('iPhone')?'In Safari, tap Share.':'Open the browser menu.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Continue in browser'}).click();
  assert.deepEqual(await page.evaluate(()=>window.events),['install_screen_viewed',...(!name.startsWith('iPhone')?['install_pressed']:[]),'install_instructions_viewed','install_continue_browser']);
  await page.close();
 }
 if(process.env.HUNT_PGLITE_MODULE){
  const {createRevisionTestApi}=await import('./revision-local-api.mjs');
  const fixture=await createRevisionTestApi();
  try {
   const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
   const first=await context.newPage();
   await first.goto(origin+'/?backend=staging');
   const access=first.frameLocator('iframe[title="Adventure Access"]');
   await access.getByRole('button',{name:'Redeem an access code'}).click();
   await access.getByLabel('Enter Access Code').fill(fixture.code);
   await access.getByRole('button',{name:'Redeem code'}).click();
   await access.getByRole('button',{name:'View pass'}).click();
   const [id,pin]=await access.locator('.cred').allTextContents();
   await access.getByRole('button',{name:'Continue',exact:true}).click();
   await access.getByRole('button',{name:'Start',exact:true}).click();
   await first.getByRole('heading',{name:'Your adventure awaits'}).waitFor();
   assert.equal(await first.getByRole('button',{name:'Install App',exact:true}).count(),0);
   await first.getByText('In Safari, tap Share.').waitFor();
   const handoff=await context.newPage();
   await handoff.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
   await handoff.goto(origin+'/?backend=staging');
   await handoff.getByRole('button',{name:'Begin Adventure',exact:true}).waitFor();
   assert.equal(await handoff.locator('iframe[title="Adventure Access"]').count(),0);
   await handoff.close();
   await first.getByRole('button',{name:'Continue in browser'}).click();
   await first.getByRole('button',{name:'Begin Adventure',exact:true}).click();
   await first.frameLocator('iframe[title="Opening cinematic"]').locator('#skip').click();
   await first.frameLocator('iframe[title="Opening cinematic"]').getByText('Best experienced with sound on.').waitFor();
   await first.frameLocator('iframe[title="Opening cinematic"]').locator('#begin').click();
   const lock=first.frameLocator('iframe[title="Observatory Entrance"]');
   await lock.locator('#unlock').evaluate(button=>{
    button.ownerDocument.defaultView.eval('stage=2;stageDirection=-1;unwrapped=-126;angle=-126;draw()');
    button.click();
   });
   await first.waitForFunction(id=>JSON.parse(localStorage.getItem('hunt4:staging:progress:lost-observatory:'+id))?.save?.onboarding.completed,id,{timeout:30000});
   await first.waitForFunction(id=>!JSON.parse(localStorage.getItem('hunt4:staging:progress:lost-observatory:'+id))?.sync?.pending,id,{timeout:30000});
   await first.getByRole('button',{name:'Audio settings'}).click();
   await first.getByRole('button',{name:/^Install App/}).click();
   await first.getByRole('heading',{name:'Your adventure awaits'}).waitFor();
   await first.getByRole('button',{name:'Return to gameplay'}).click();
   await first.locator('iframe[src*="ARCHIVE_SKIN_FINAL.html"]').waitFor();
   const synced=await first.evaluate(id=>{
    const {puzzles,story,inventory,journals}=JSON.parse(localStorage.getItem('hunt4:staging:progress:lost-observatory:'+id)).save;
    return {puzzles,story,inventory,journals};
   },id);
   const second=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
   await first.close();
   await second.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
   const reopened=await second.newPage();
   await reopened.goto(origin+'/?backend=staging');
   await reopened.getByText(/Enter your existing Adventure Pass ID and PIN/).waitFor();
   const recovery=reopened.frameLocator('iframe[title="Adventure Access"]');
   await recovery.getByLabel('Enter Pass ID').fill(id);
   await recovery.getByLabel('Enter PIN').fill(pin);
   await recovery.getByRole('button',{name:'Continue',exact:true}).click();
   await reopened.getByRole('button',{name:'Resume Adventure',exact:true}).waitFor();
   assert.equal(await reopened.getByRole('heading',{name:'Your adventure awaits'}).count(),0);
   await reopened.getByRole('button',{name:'Resume Adventure',exact:true}).click();
   await reopened.getByRole('button',{name:'Audio settings'}).click();
   assert.equal(await reopened.getByRole('button',{name:/^Install App/}).count(),0);
   await reopened.getByRole('button',{name:'Done',exact:true}).click();
   const archive=reopened.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL.html"]');
   await archive.getByRole('button',{name:'journal',exact:true}).click();
   const journal=reopened.frameLocator('iframe[src*="JOURNAL_SKIN_FINAL.html"]');
   const before=await reopened.evaluate(id=>{
    const {puzzles,story,inventory,journals}=JSON.parse(localStorage.getItem('hunt4:staging:progress:lost-observatory:'+id)).save;
    return {puzzles,story,inventory,journals};
   },id);
   assert.deepEqual(before,synced);
   await journal.locator('body').evaluate(()=>parent.postMessage({type:'journal:replay',index:0},location.origin));
   const replay=journal.frameLocator('iframe[title="Opening cinematic"]');
   await replay.locator('#skip').click();
   await journal.locator('iframe[title="Opening cinematic"]').waitFor({state:'detached'});
   const after=await reopened.evaluate(id=>{
    const {puzzles,story,inventory,journals}=JSON.parse(localStorage.getItem('hunt4:staging:progress:lost-observatory:'+id)).save;
    return {puzzles,story,inventory,journals};
   },id);
   assert.deepEqual(after,before);

   const passRows=(await fixture.db.query("SELECT count(*)::int AS n FROM hunt_private.passes WHERE adventure_id='lost-observatory'")).rows;
   assert.equal(passRows[0].n,1);
   for(const table of ['redemptions','adventures','progress']){
    const {rows}=await fixture.db.query(`SELECT count(*)::int AS n FROM hunt_private.${table}`);
    assert.equal(rows[0].n,1,table);
   }
   await second.close();
   await context.close();
  } finally {await fixture.close();}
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
 assert.equal(await page.locator('#sound-note').isVisible(),false);
 await page.reload();
 await page.evaluate(()=>window.addEventListener('message',e=>{window.result=e.data;}));
 await page.waitForFunction(()=>globalThis.eval('mode==="opening"'));
 await page.evaluate(()=>globalThis.eval('finish()'));
 await page.waitForFunction(()=>window.result?.type==='observatory:journal-replay-ended'&&!window.result.skipped);
 assert.equal(await page.locator('#begin').isVisible(),false);
 await page.goto(origin+root+'cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html');
 await page.locator('#play').click();
 await page.evaluate(()=>document.getElementById('skip').click());
 assert.equal(await page.locator('#begin').isVisible(),true);
 assert.equal(await page.locator('#sound-note').isVisible(),true);
 console.log('Android/iPhone guidance, Circuit continuation, lock latch, cinematic replay finish/skip and first-time sound note passed.');
 if(process.env.HUNT_PGLITE_MODULE)console.log('Isolated redemption, title/tutorial, install-later UI, separate-storage recovery and installed menu passed.');
} finally {await browser.close();}
