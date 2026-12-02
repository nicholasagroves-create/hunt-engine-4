import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
try {
 const page = await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
 const begin=page.getByRole('button',{name:'Begin Adventure',exact:true});
 await begin.waitFor({timeout:60000});
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Begin Adventure'&&!b.disabled),{},{timeout:60000});
 assert.equal(await page.locator('iframe').count(),2);
 assert.equal(await page.locator('iframe[title="Observatory Entrance"]').count(),1);
 await begin.click();
 await page.waitForFunction(()=>document.querySelector('iframe[title="Opening cinematic"]')?.style.visibility==='visible');
 // Exercise the real unlock handler with a solved dial state; not a gesture test.
 const tutorial=page.frameLocator('iframe[title="Observatory Entrance"]');
 const cinematic=page.frameLocator('iframe[title="Opening cinematic"]');
 await cinematic.locator('body').evaluate(d=>{
   const b=[...d.querySelectorAll('button,input,[role=button],a')].find(b=>/^begin adventure$/i.test((b.textContent||b.value||'').trim()));
   if(!b)throw Error('Missing cinematic title action');
   b.click();
 });
 await page.waitForFunction(()=>document.querySelector('iframe[title="Observatory Entrance"]')?.style.visibility==='visible');
 await tutorial.locator('#unlock').evaluate(b=>{
   b.ownerDocument.defaultView.eval('stage=2;stageDirection=-1;unwrapped=-126;angle=-126;draw()');
   b.click();
 });
 await page.waitForFunction(()=>document.querySelector('iframe[title="Observatory Entrance"]')?.style.visibility==='hidden');
 await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('ARCHIVE_SKIN_FINAL.html')&&f.contentDocument?.querySelector('#stage')),{},{timeout:180000});
 console.log('Entrance unlock and archive handoff passed');
 assert.deepEqual(errors,[]);
 console.log('Mobile startup, entrance preload and opening cinematic launch passed');
} finally {await browser.close();}
