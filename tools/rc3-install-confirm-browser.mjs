import assert from 'node:assert/strict';
const {chromium,devices}=await import(process.env.HUNT_PLAYWRIGHT_MODULE??'playwright');
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try {
 const p=await b.newPage({...devices['Pixel 7'],viewport:{width:320,height:550}});
 await p.goto('http://127.0.0.1:3719/manifest.webmanifest');
 await p.evaluate(async()=>{
  const {captureInstallation,recommendInstallation}=await import('/engine/ui/pwa-install.js');
  const viewport=document.createElement('meta');viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';document.head.append(viewport);
  const installation=captureInstallation(window);
  installation.appName='Lost Observatory RC3';
  const css=document.createElement('link');css.rel='stylesheet';css.href='/engine/styles/pwa-install.css';document.head.append(css);
  const native=new Event('beforeinstallprompt');
  native.prompt=async()=>({outcome:'accepted'});
  dispatchEvent(native);
  recommendInstallation(document.body,installation);
 });
 await p.getByRole('button',{name:'Install App',exact:true}).click();
 assert.equal(await p.getByRole('heading',{name:'Installation complete'}).count(),0);
 await p.evaluate(()=>dispatchEvent(new Event('appinstalled')));
 await p.getByRole('heading',{name:'Installation complete'}).waitFor();
 assert.equal(await p.getByRole('button',{name:'Install App',exact:true}).count(),0);
 const text=p.getByText('On your home screen, tap Lost Observatory RC3 to open it.');
 const rect=await text.boundingBox();
 assert.ok(rect&&rect.y>=0&&rect.y+rect.height<=550);
 await p.getByRole('button',{name:'Continue in browser'}).click();
 console.log('Confirmed installation is required, then app label, steps and icon replace the redundant install button.');
}finally{await b.close();}
