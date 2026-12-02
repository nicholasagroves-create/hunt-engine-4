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
 assert.deepEqual(errors,[]);
 console.log('Mobile startup, entrance preload and opening cinematic launch passed');
} finally {await browser.close();}
