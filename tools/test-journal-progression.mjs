import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium,devices}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3015';
const saveKey='owner-rc1:hunt4:save:lost-observatory';
const originalShell=process.env.HUNT_BASELINE_SHELL?await readFile(process.env.HUNT_BASELINE_SHELL,'utf8'):null;
let upgradeShell=process.env.HUNT_UPGRADE_RC1_SHELL?await readFile(process.env.HUNT_UPGRADE_RC1_SHELL,'utf8'):null;
const chapters=JSON.parse(process.env.HUNT_CHAPTERS??'[1,2,3,4,5,6]');
const expectFailure=process.env.HUNT_EXPECT_JOURNAL_FAILURE==='true';
const browser=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const context=await browser.newContext({...devices['Pixel 7'],serviceWorkers:'block',ignoreHTTPSErrors:true});
 await context.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
 await context.route(origin+'/',async route=>{
  const r=await route.fetch();
  await route.fulfill({response:r,body:(await r.text()).replace('<html lang="en">','<html lang="en" data-hunt-owner-acceptance>')});
 });
 if(originalShell||upgradeShell)await context.route(origin+'/engine/ui/shell.js',r=>{
  const shell=originalShell??upgradeShell;
  return shell?r.fulfill({contentType:'text/javascript',body:shell}):r.continue();
 });
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/manifest.webmanifest');
 for(const chapter of chapters){
  const fixture=await page.evaluate(async ({chapter,saveKey})=>{
   const [{loadAdventure},{createSaveStore},{completeWithStory}]=await Promise.all([
     import('/engine/core/content.js'),import('/engine/core/state.js'),import('/engine/core/story-controller.js')
   ]);
   const {game,content}=await loadAdventure('lost-observatory');
   localStorage.removeItem(saveKey);
   const store=createSaveStore(game.id,{getItem:()=>null,setItem:(_,value)=>localStorage.setItem(saveKey,value)});
   const chains=[...content.storyChains].sort((a,b)=>a.sequence-b.sequence);
   for(const puzzle of content.puzzles.slice(0,chapter))completeWithStory(store,puzzle,chains);
   const target=content.puzzles[chapter],chain=chains[chapter];
   const affected=chapter===1;
   store.transact(s=>{
    s.onboarding.completed=true;s.onboarding.tutorialCompleted=true;
    s.navigation.lastMeaningfulScreen=chapter===6?'archive':'scan';
    if(affected){
     s.story.openedChains.push(chain.id);s.story.activeChainId=chain.id;
     s.journals.unlocked.push(...chain.openingEntries);s.puzzles.discovered.push(target.id);
    }
   });
   return {target,chain,before:store.read()};
  },{chapter,saveKey});
  async function openPuzzle(){
   await page.goto(origin+'/');
   await page.getByRole('button',{name:'Resume Adventure',exact:true}).click();
   if(chapter===6){
    await page.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]').getByRole('button',{name:'Dawn Protocol',exact:true}).click();
   }else{
    const scanner=page.frameLocator('iframe[src*="SCANNER_SKIN_FINAL"]');
    await scanner.locator('#code').fill(fixture.target.discoveryCode);
    await scanner.locator('#form').evaluate(form=>form.requestSubmit());
   }
  }
  await openPuzzle();
  if(upgradeShell){
   const failure=page.waitForEvent('pageerror',error=>/stopViewing is not defined/.test(error.message));
   await page.frameLocator('iframe[src*="JOURNAL_READER_SKIN_FINAL"]').last().locator('.next').click();
   await failure;
   const prior=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
   assert.ok(!prior.journals.read.includes(fixture.chain.openingEntries[0]));
   errors.length=0;
   upgradeShell=null;
   await openPuzzle();
   console.log('Reopened the actual RC1-affected save with RC2 in the same storage context.');
  }
  const reader=page.frameLocator('iframe[src*="JOURNAL_READER_SKIN_FINAL"]').last();
  if(expectFailure){
   await reader.locator('.next').click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('owner-rc1:hunt4:save:lost-observatory')).story.activeChainId!==null);
   assert.ok(errors.some(e=>/stopViewing is not defined/.test(e)),JSON.stringify(errors));
   assert.equal(await page.locator('iframe[title="'+fixture.target.id+'"]').count(),0);
   const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
   assert.ok(!saved.journals.read.includes(fixture.chain.openingEntries[0]));
   console.log('Reproduced: Continue throws before persisting the journal read or launching the puzzle.');
   break;
  }
  for(const id of fixture.chain.openingEntries){
   const number=id.slice(-3);
   await reader.locator('#num').getByText(new RegExp(number)).waitFor();
   await reader.locator('.next').click();
  }
  await page.locator('iframe[title="'+fixture.target.id+'"]').waitFor();
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
  assert.deepEqual(saved.puzzles.completed,fixture.before.puzzles.completed);
  assert.deepEqual(saved.inventory.collected,fixture.before.inventory.collected);
  assert.deepEqual(saved.story.completedChains,fixture.before.story.completedChains);
  for(const id of fixture.chain.openingEntries)assert.ok(saved.journals.read.includes(id));
  if(chapter===1&&originalShell)console.log('Working beta baseline: Continue records the journal and reaches gameplay.');
  else console.log('Chapter',chapter+1,'journal-to-puzzle transition passed for',fixture.target.id);
 }
 if(!expectFailure)assert.deepEqual(errors,[]);
} finally {await browser.close();}
