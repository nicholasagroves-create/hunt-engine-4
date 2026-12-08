import assert from 'node:assert/strict';
const {chromium,devices}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const b=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try {
 for(const device of ['iPhone 13','Pixel 7']){
  const p=await b.newPage(devices[device]);
  await p.goto((process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719')+'/manifest.webmanifest');
  const state=await p.evaluate(async()=>{
   const {protectPuzzleSurface}=await import('/engine/ui/puzzle-surface.js');
   document.body.innerHTML='<article>Journal text</article><div id="game"><div id="dial">Dial</div><input><div class="step"><span>II</span></div><div id="reading">14</div></div>';
   protectPuzzleSurface(document);
   const dial=document.querySelector('#dial'),input=document.querySelector('input');
   const prevented=!dial.dispatchEvent(new Event('selectstart',{bubbles:true,cancelable:true}));
   return [prevented,getComputedStyle(dial).userSelect,getComputedStyle(input).userSelect,
    getComputedStyle(document.querySelector('article')).userSelect,
    getComputedStyle(dial).touchAction, getComputedStyle(document.querySelector('.step span')).userSelect,
    getComputedStyle(document.querySelector('#reading')).userSelect];
  });
  assert.deepEqual(state,[true,'none','text','auto','auto','none','none']);
  await p.close();
 }
 console.log('Scoped selection protection leaves input, journal text and touch action intact.');
}finally{await b.close();}
