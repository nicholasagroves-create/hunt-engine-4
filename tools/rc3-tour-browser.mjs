import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const b=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try {
 for(const reducedMotion of ['no-preference','reduce']){
  const p=await b.newPage({reducedMotion,viewport:{width:320,height:568}});
  await p.goto((process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719')+'/manifest.webmanifest');
  await p.evaluate(async()=>{
   const {runInterfaceTour}=await import('/engine/ui/interface-tour.js');
   runInterfaceTour({stage:document.body,width:320,height:568,
    steps:[{bounds:[20,30,90,90],text:'One'},{bounds:[20,30,90,90],text:'Two'}],
    onComplete:()=>{window.completed=true}});
  });
  const hint=p.getByText('Tap anywhere to continue');
  await hint.waitFor();
  assert.equal(await hint.evaluate(e=>getComputedStyle(e).animationName),
   reducedMotion==='reduce'?'none':'hunt-continue-pulse');
  const overlay=p.getByRole('button',{name:'Continue interface tutorial'});
  await overlay.click();
  await p.getByText('Two',{exact:true}).waitFor();
  await hint.waitFor();
  await overlay.press('Enter');
  await hint.waitFor({state:'detached'});
  assert.ok(await p.evaluate(()=>window.completed));
  await p.close();
 }
 console.log('Clara walkthrough prompt, small viewport, tap, keyboard and reduced motion passed.');
}finally{await b.close();}
