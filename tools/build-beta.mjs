import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';

const target=new URL('../beta-public/',import.meta.url);
const source=new URL('../',import.meta.url);
await mkdir(target,{recursive:true});
for(const path of ['engine','games','game-selection.js','icon-192.png','icon-512.png','manifest.webmanifest','manifest.staging.webmanifest','service-worker.js']){
 await cp(new URL(path,source),new URL(path,target),{recursive:true});
}
const index=await readFile(new URL('index.html',source),'utf8');
await writeFile(new URL('index.html',target),index.replace('<html lang="en">','<html lang="en" data-hunt-beta>')
 .replace('./manifest.webmanifest','./manifest.staging.webmanifest')
 .replace('<link rel="apple-touch-icon" href="./icon-192.png">','<link rel="apple-touch-icon" href="./games/lost-observatory/branding/apple-touch-icon.png">')
 .replace('<title>Hunt 4.0 DEV</title>','<meta name="apple-mobile-web-app-title" content="Lost Observatory"><title>Lost Observatory</title>'));
await writeFile(new URL('robots.txt',target),'User-agent: *\nDisallow: /\n');
