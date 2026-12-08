import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';

const rc3Preview=process.argv.includes('--rc3-preview');
const beta001Preview=process.argv.includes('--beta-001-preview');
const ownerAcceptance=beta001Preview||rc3Preview||process.argv.includes('--owner-acceptance');
const preview=beta001Preview?'beta-001':rc3Preview?'rc3':'rc1';
const marker=beta001Preview?'BETA-001':rc3Preview?'RC3':'RC2';
const target=new URL(ownerAcceptance?'../acceptance-public/':'../beta-public/',import.meta.url);
const source=new URL('../',import.meta.url);
await mkdir(target,{recursive:true});
for(const path of ['engine','games','game-selection.js','icon-192.png','icon-512.png','manifest.webmanifest','manifest.staging.webmanifest','service-worker.js']){
 await cp(new URL(path,source),new URL(path,target),{recursive:true});
}
const index=await readFile(new URL('index.html',source),'utf8');
const html=index.replace('<html lang="en">',ownerAcceptance?`<html lang="en" data-hunt-owner-acceptance="${preview}">`:'<html lang="en" data-hunt-beta>')
 .replace('./manifest.webmanifest','./manifest.staging.webmanifest')
 .replace('<link rel="apple-touch-icon" href="./icon-192.png">','<link rel="apple-touch-icon" href="./games/lost-observatory/branding/apple-touch-icon.png">')
 .replace('<title>Hunt 4.0 DEV</title>','<meta name="apple-mobile-web-app-title" content="Lost Observatory"><title>Lost Observatory</title>');
if(ownerAcceptance){
 const manifestUrl=new URL('manifest.staging.webmanifest',target);
 const manifest=JSON.parse(await readFile(manifestUrl,'utf8'));
 Object.assign(manifest,{id:`./?acceptance=${preview}`,start_url:`./?acceptance=${preview}`,name:`Lost Observatory ${preview.toUpperCase()}`,short_name:`Lost Observatory ${preview.toUpperCase()}`});
 await writeFile(manifestUrl,JSON.stringify(manifest,null,2)+'\n');
 const worker=new URL('service-worker.js',target);
 const code=await readFile(worker,'utf8');
 await writeFile(worker,code.replace('hunt-engine-4-staging-pass-rc3',`hunt-lost-observatory-owner-${marker.toLowerCase()}`).replace('hunt-engine-4-dev-shell-','hunt-lost-observatory-owner-rc'));
 const policy=`<meta http-equiv="Content-Security-Policy" content="connect-src 'self'; form-action 'self'; object-src 'none'">`;
 await writeFile(new URL('index.html',target),html.replaceAll('Lost Observatory',`Lost Observatory ${preview.toUpperCase()}`).replace('</head>',`<meta name="hunt-acceptance-build" content="${marker}">`+policy+'<meta name="robots" content="noindex,nofollow"></head>'));
}else{
 await writeFile(new URL('index.html',target),html);
}
await writeFile(new URL('robots.txt',target),'User-agent: *\nDisallow: /\n');
