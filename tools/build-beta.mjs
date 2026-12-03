import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';

const target=new URL('../beta-public/',import.meta.url);
const source=new URL('../',import.meta.url);
await mkdir(target,{recursive:true});
for(const path of ['engine','games','game-selection.js','icon-192.png','icon-512.png','manifest.webmanifest','manifest.staging.webmanifest','service-worker.js']){
 await cp(new URL(path,source),new URL(path,target),{recursive:true});
}
const index=await readFile(new URL('index.html',source),'utf8');
await writeFile(new URL('index.html',target),index.replace('<html lang="en">','<html lang="en" data-hunt-beta>'));
await writeFile(new URL('robots.txt',target),'User-agent: *\nDisallow: /\n');
