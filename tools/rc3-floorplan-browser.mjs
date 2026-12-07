import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719';
const b=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try {
 for(const reducedMotion of ['no-preference','reduce']){
  const p=await b.newPage({reducedMotion,viewport:{width:320,height:530}});
  await p.goto(origin+'/games/lost-observatory/packets/skins/lost_observatory_TRANSMISSION_READER_SKIN_FINAL.html');
  await p.evaluate(async()=>{
   const {mountFloorplanHint}=await import('/engine/ui/floorplan-hint.js');
   const source=await fetch('/games/lost-observatory/packets/transmissions/01_observatory_guide_TRANSMISSION_PACKET_FINAL.json').then(r=>r.json());
   renderMessages([{id:'guide',sender:'Arthur Bell',title:'Guide',body:source.contentBlocks[0].text,guide:true}]);
   closeMessage();
   mountFloorplanHint(document);
  });
  const hint=p.getByText('Scroll down to view map ↓');
  assert.ok(!(await hint.isVisible()));
  await p.getByRole('button',{name:/Arthur Bell.*Guide/}).click();
  await hint.waitFor();
  assert.equal(await hint.evaluate(e=>getComputedStyle(e).animationName),reducedMotion==='reduce'?'none':'hunt-map-pulse');
  await p.locator('.reader-scroll').evaluate(e=>{e.scrollTop=e.scrollHeight});
  await hint.waitFor({state:'hidden'});
  await p.getByRole('button',{name:'View Floorplan'}).click();
  await p.locator('iframe[title="Transmission"]').waitFor();
  assert.ok(!(await hint.isVisible()));
  await p.close();
 }
 console.log('Arthur map hint appears below the fold, clears on scroll and preserves the map action.');
}finally{await b.close();}
