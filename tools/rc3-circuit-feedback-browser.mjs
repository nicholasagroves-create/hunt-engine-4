import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
 for(const reducedMotion of ['no-preference','reduce']){
  const p=await b.newPage({reducedMotion,viewport:{width:320,height:550}});
  await p.goto('http://127.0.0.1:3719/games/lost-observatory/packets/puzzles/05_circuit_chamber_PUZZLE_PACKET_FINAL.html');
  const board=p.locator('#board');
  await p.evaluate(()=>{
   document.querySelector('#begin').click();
   // Replace the first board in this test page alone with a two-path fixture.
   stages[0]={title:'fixture',n:2,pairs:[[[0,0],[1,0]],[[0,1],[1,1]]],colors:['#ff0','#0ff']};
   window.connections=0;addEventListener('message',e=>{if(e.data?.type==='hunt:circuit-connected')window.connections++;});
   paths={0:[0]};drag=0;render();
  });
  assert.equal(await board.getAttribute('data-stage-restored'),null);
  await p.evaluate(()=>{extend(2);drag=null;extend(1);});
  await p.evaluate(()=>new Promise(r=>setTimeout(r,30)));
  assert.equal(await p.evaluate(()=>window.connections),0);
  await p.evaluate(()=>{drag=0;extend(1);render();});
  await p.waitForFunction(()=>window.connections===1);
  assert.equal(await board.getAttribute('data-stage-restored'),null);
  await p.evaluate(()=>{paths[1]=[2];drag=1;extend(3);});
  await p.waitForFunction(()=>window.connections===2);
  assert.equal(await board.getAttribute('data-stage-restored'),'');
  assert.equal(await board.evaluate(e=>getComputedStyle(e).animationName),reducedMotion==='reduce'?'none':'restore-feedback');
  assert.equal(await board.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
  await p.getByText('SYSTEM RESTORED').waitFor();
  await p.close();
 }
 console.log('Circuit success feedback appears only on complete boards and stays static under reduced motion.');
}finally{await b.close();}
