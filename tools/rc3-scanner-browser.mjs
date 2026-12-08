import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({executablePath:process.env.HUNT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox']});
const qr=['111111100010001111111','100000100110001000001','101110101111101011101','101110101010101011101','101110101100101011101','100000101011001000001','111111101010101111111','000000001100000000000','101111100111001111100','110100010001111000100','100010101110101100010','011101001111111001110','101000111010100100100','000000001110100100100','111111100101010011010','100000101010000111110','101110101111010010110','101110101001111101100','101110101110101100100','100000100111111001100','111111101010100000110'];
try {
 const page=await browser.newPage();
 await page.goto((process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3719')+'/manifest.webmanifest');
 await page.evaluate(async qr=>{
  const {openCameraScanner,canAutoStartCamera,rememberScannerCamera}=await import('/engine/ui/scanner.js');
  window.autoAllowed=canAutoStartCamera;
  window.permission='granted';
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:permission})}});
  const video=document.createElement('video'),launch=document.createElement('button');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=290;
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,290,290);ctx.fillStyle='black';
  qr.forEach((line,y)=>[...line].forEach((p,x)=>{if(p==='1')ctx.fillRect((x+4)*10,(y+4)*10,10,10)}));
  window.useCamera=()=>{const stream=canvas.captureStream(15);window.track=stream.getVideoTracks()[0];const timer=setInterval(()=>{if(window.track.readyState==='ended')clearInterval(timer);else ctx.fillRect(0,0,1,1);},40);return stream;};
  window.behavior='denied';
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
   window.gesture=navigator.userActivation.isActive;
   if(behavior==='denied')throw new DOMException('denied','NotAllowedError');
   if(behavior==='unavailable')throw new DOMException('unavailable','NotFoundError');
   return useCamera();
  }}});
  Object.defineProperty(window,'BarcodeDetector',{configurable:true,value:undefined,writable:true});
  launch.textContent='Camera';launch.onclick=()=>{
   window.result=null;
   openCameraScanner(video,{onGranted:rememberScannerCamera,onInactive:()=>window.result="inactive",onCode:code=>window.result=code,onError:message=>window.result=message})
    .start().catch(e=>window.result=e.message);
  };
  document.body.replaceChildren(launch,video);
 },qr);
 assert.equal(await page.evaluate(()=>autoAllowed()),false);
 for(const [behavior,expected] of [['denied','denied or restricted'],['unavailable','No camera'],['fallback','ABCDE'],['native','NATIVE']]){
  await page.evaluate(behavior=>{
   window.behavior=behavior;
   if(behavior==='native')window.BarcodeDetector=class{async detect(){return [{rawValue:'NATIVE'}]}};
  },behavior);
  await page.getByRole('button',{name:'Camera'}).click();
  await page.waitForFunction(expected=>window.result?.includes(expected),expected);
  assert.ok(await page.evaluate(()=>window.gesture));
  if(behavior==='fallback'||behavior==='native')assert.equal(await page.evaluate(()=>window.track.readyState),'ended');
 }
 assert.equal(await page.evaluate(()=>autoAllowed()),true);
 await page.evaluate(()=>{window.permission='prompt';window.BarcodeDetector=class{async detect(){return []}};});
 assert.equal(await page.evaluate(()=>autoAllowed()),false);
 await page.getByRole('button',{name:'Camera'}).click();
 await page.waitForFunction(()=>document.querySelector('video').readyState>=2);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
 assert.equal(await page.evaluate(()=>window.track.readyState),'ended');
 assert.equal(await page.evaluate(()=>window.result),'inactive');
 console.log('Gesture, denied/unavailable, offline QR decoder, camera reopening, native detector and track release passed.');
} finally {await browser.close();}
