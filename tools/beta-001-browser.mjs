import assert from "node:assert/strict";
const {chromium,webkit,devices}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??"playwright");
const origin=process.env.HUNT_RC_ORIGIN??"http://127.0.0.1:3758";
const baseline=process.env.HUNT_BETA001_BASELINE==="1";
const build=baseline?"rc3":"beta-001";
const key=`owner-${build}:hunt4:save:lost-observatory`;
const guide="transmission-observatory-guide";
const iosEngine=process.env.HUNT_BETA001_WEBKIT==="1";
const browser=iosEngine?await webkit.launch():await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??"/usr/bin/chromium"});
try{
 for(const [device,standalone,revision] of [
  ["Pixel 7",false,1],["Pixel 7",true,40],["iPhone 13",false,40],["iPhone 13",true,1],
 ].filter(([device])=>!process.env.HUNT_BETA001_FRESH_ONLY&&(!iosEngine||device==="iPhone 13"))){
  const context=await browser.newContext({...devices[device],serviceWorkers:"block",ignoreHTTPSErrors:process.env.HUNT_TEST_PROXY_TLS==="1"});
  await context.addInitScript(({standalone,build})=>{
   if(standalone)Object.defineProperty(navigator,"standalone",{value:true});
   localStorage.setItem(`hunt:owner-${build}:install-dismissed`,"1");
  },{standalone,build});
  const page=await context.newPage();
  const external=[];
  page.on("request",r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==origin)external.push(r.url());});
  await page.goto(origin+"/robots.txt");
  const before=await page.evaluate(async({key,revision})=>{
   const {newSave}=await import("/engine/core/state.js");
   const s=newSave("lost-observatory");
   s.revision=revision;s.player.access="active";
   s.onboarding.completed=s.onboarding.tutorialCompleted=true;
   s.navigation.lastMeaningfulScreen=revision===1?"archive":"journal";
   s.navigation.archiveTab="characters";s.navigation.latestTileCharacterId="character-clara";
   s.puzzles.discovered=s.puzzles.completed=["observatory-entrance"];
   s.story.openedChains=s.story.completedChains=["story-chain-01"];
   s.characters.revealed=["character-clara"];
   s.characters.tiles=[{puzzleId:"observatory-entrance",characterId:"character-clara"}];
   s.journals.unlocked=["journal-001"];
   localStorage.setItem(key,JSON.stringify(s));return s;
  },{key,revision});
  const resume=async target=>{
   await target.goto(origin+"/?backend=staging");
   await target.getByRole("button",{name:"Resume Adventure",exact:true}).click();
  };
  const read=target=>target.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  await resume(page);
  assert.deepEqual(await read(page),baseline?before:{...before,revision:before.revision+1,
   transmissions:{...before.transmissions,active:[guide]}});
  if(revision===1){
   await page.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]').getByRole("button",{name:"transmissions",exact:true}).click();
  }else{
   await page.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]').getByRole("button",{name:"journal",exact:true}).click();
   const journal=page.frameLocator('iframe[src*="JOURNAL_SKIN_FINAL"]');
   await journal.locator("nav button").last().click();
  }
  const messages=page.frameLocator('iframe[src*="TRANSMISSION_READER_SKIN_FINAL"]');
  if(baseline){
   await messages.getByText("No transmissions", {exact:false}).or(messages.locator(".base")).first().waitFor();
   assert.equal(await messages.locator(".subject").getByText("A Guide to the Observatory",{exact:true}).count(),0);
  }else{
   await messages.locator(".subject").getByText("A Guide to the Observatory",{exact:true}).waitFor();
  }
  if(standalone&&revision===1&&!iosEngine){
   const progress=await read(page);
   await messages.locator(".nav button").first().click();
   const archive=page.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]');
   await archive.getByRole("button",{name:"Observatory Entrance",exact:true}).click();
   await page.frameLocator('iframe[title="observatory-entrance"]').locator("#unlock").evaluate(button=>{
    button.ownerDocument.defaultView.eval("stage=2;stageDirection=-1;unwrapped=-126;angle=-126;draw()");
    button.click();
   });
   await archive.getByRole("button",{name:"Observatory Entrance",exact:true}).waitFor();
   const replayed=await read(page);
   for(const section of ["puzzles","story","characters","journals","inventory","achievements","transmissions"]){
    assert.deepEqual(replayed[section],progress[section]);
   }
  }
  const after=await read(page);
  await page.close();
  const reopened=await context.newPage();
  await resume(reopened);
  assert.deepEqual(await read(reopened),after);
  assert.deepEqual(external,[]);
  console.log(`${build}: revision ${revision}, ${device}, ${standalone?"standalone simulated":"browser"}`);
  await context.close();
 }
 if(!baseline&&process.env.HUNT_BETA001_FRESH==="1"){
  for(const boundary of (process.env.HUNT_BETA001_BOUNDARIES??"checkpoint,biography,walkthrough,tour-complete,uninterrupted").split(",")){
   const context=await browser.newContext({...devices["Pixel 7"],serviceWorkers:"block"});
   await context.addInitScript(()=>localStorage.setItem("hunt:owner-beta-001:install-dismissed","1"));
   const page=await context.newPage();
   const errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   page.setDefaultTimeout(60000);
   await page.goto(origin+"/");
   const cinema=page.frameLocator('iframe[title="Opening cinematic"]');
   await cinema.locator("#play:enabled").waitFor({state:"attached"});
   await page.getByRole("button",{name:"Begin Adventure",exact:true}).click();
   if(boundary==="uninterrupted"){
    // Drive the natural end callback without waiting through the soundtrack.
    await cinema.locator("#skip").evaluate(button=>button.ownerDocument.defaultView.eval("finish()"));
   }else await cinema.locator("#skip").evaluate(button=>button.click());
   await cinema.locator("#begin").click();
   const lock=page.frameLocator('iframe[title="Observatory Entrance"]');
   await lock.locator("#unlock").evaluate(button=>{
    button.ownerDocument.defaultView.eval("stage=2;stageDirection=-1;unwrapped=-126;angle=-126;draw()");
    button.click();
   });
   const read=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.onboarding.completed,key);
   const before=await read(page);
   assert.deepEqual(before.puzzles.completed,["observatory-entrance"]);
   assert.deepEqual(before.transmissions.active,[guide]);
   const archive=page.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]');
   if(boundary!=="checkpoint"){
    await archive.getByRole("img",{name:"Character biography"}).waitFor();
    assert.equal(await archive.locator("#count").count(),0);
    if(boundary!=="biography"){
     await archive.locator("#close").click();
     const next=archive.getByRole("button",{name:"Continue interface tutorial"});
     await next.waitFor();
     if(boundary==="walkthrough")await next.click();
     else{
      const prompts=[
       "Select a character’s portrait","Completed puzzles appear","Revisit discovered journal",
       "Items and clues you acquire","Characters may send you messages","Discover new puzzles"
      ];
      for(const prompt of prompts){
       await next.getByText(prompt,{exact:false}).waitFor();
       await next.click();
      }
      await next.waitFor({state:"detached"});
      if(boundary==="uninterrupted")await archive.locator("#count").waitFor();
     }
    }
   }
   if(boundary!=="uninterrupted"){
    await page.evaluate(()=>dispatchEvent(new Event("pagehide")));
    await page.close();
    const reopened=await context.newPage();
    await reopened.goto(origin+"/");
    await reopened.getByRole("button",{name:"Resume Adventure",exact:true}).click();
    await reopened.frameLocator('iframe[src*="ARCHIVE_SKIN_FINAL"]').locator("#count").waitFor();
    assert.deepEqual(await read(reopened),before);
   }
   assert.deepEqual(errors,[]);
   console.log("Fresh-run boundary passed:",boundary);
   await context.close();
  }
 }
}finally{await browser.close();}
