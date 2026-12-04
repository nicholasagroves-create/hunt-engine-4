import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';

const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const path=new URL('../games/lost-observatory/packets/cinematics/00_opening_cinematic_CINEMATIC_PACKET_FINAL.html',import.meta.url);
const html=await readFile(path,'utf8');
const split=html.indexOf('<script>',html.indexOf('<div id="gate">'));
assert.ok(split>0);
const parts=[html.slice(0,split),html.slice(split)];
const server=createServer((req,res)=>{
 if(req.url==='/release'){
  for(const send of pending.splice(0))send();
  res.end('ok');return;
 }
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
 res.write(parts[0]);
 pending.push(()=>res.end(parts[1]));
});
const pending=[];
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.goto(origin+'/?journal-replay=1',{waitUntil:'commit'});
 await page.locator('#gate').waitFor({state:'attached'});
 const visible=await page.locator('#gate').isVisible();
 assert.equal(visible,process.env.HUNT_EXPECT_REPLAY_FLASH==='true');
 await page.request.get(origin+'/release');
 await page.locator('#skip').waitFor();
 await page.evaluate(()=>window.addEventListener('message',e=>{window.result=e.data;}));
 await page.locator('#skip').click();
 await page.waitForFunction(()=>window.result?.type==='observatory:journal-replay-ended'&&window.result.skipped);
 assert.equal(await page.locator('#begin').isVisible(),false);
 console.log(visible?'Reproduced the visible intermediate gate while loading the playback script.':'Replay gate remained hidden during the streamed load; Skip returned without a title screen.');
}finally{
 for(const send of pending.splice(0))send();
 await browser.close();
 server.close();
}
