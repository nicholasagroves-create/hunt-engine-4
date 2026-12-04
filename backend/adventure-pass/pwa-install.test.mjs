import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {captureInstallation, installContext} from '../../engine/ui/pwa-install.js';

const ios = {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'};

test('installation recognizes iOS, Android, embedded browsers and standalone launches', () => {
 assert.deepEqual(installContext(ios,false),{platform:'ios',embedded:false,browserFamily:'other_browser',installed:false});
 assert.deepEqual(installContext({...ios,standalone:true},false),{platform:'ios',embedded:false,browserFamily:'other_browser',installed:true});
 assert.deepEqual(installContext({userAgent:'Macintosh Safari',platform:'MacIntel',maxTouchPoints:5},true),
  {platform:'ios',embedded:false,browserFamily:'safari',installed:true});
 assert.deepEqual(installContext({userAgent:'Android Chrome [FBAN/MessengerForAndroid;FBAV/500]'},false),
  {platform:'android',embedded:true,browserFamily:'embedded',installed:false});
 assert.equal(installContext({userAgent:'Android Chrome'},false).embedded,false);
});

test('Android prompts remain available until a player requests one', async () => {
 const window = Object.assign(new EventTarget(),{
  navigator:{userAgent:'Android Chrome'},matchMedia:()=>({matches:false}),
 });
 const installation = captureInstallation(window);
 let prompts=0;
 const event=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{
  prompt:async()=>{prompts++;return {outcome:'accepted'};},
 });
 window.dispatchEvent(event);
 assert.equal(event.defaultPrevented,true);
 assert.equal(prompts,0);
 assert.equal(installation.canPrompt(),true);
 await installation.install();
 assert.equal(prompts,1);
 assert.equal(installation.canPrompt(),false);
 assert.equal(installation.current().installed,false);
 assert.equal(installation.confirmed(),false);
 window.dispatchEvent(new Event('appinstalled'));
 assert.equal(installation.confirmed(),true);
 assert.equal(installation.current().installed,false);
});

test('embedded browsers never have a native prompt intercepted', () => {
 const window=Object.assign(new EventTarget(),{
  navigator:{userAgent:'Android; wv [FBAV/500]'},matchMedia:()=>({matches:false}),
 });
 const installation=captureInstallation(window);
 const event=new Event('beforeinstallprompt',{cancelable:true});
 window.dispatchEvent(event);
 assert.equal(event.defaultPrevented,false);
 assert.equal(installation.canPrompt(),false);
});

test('approved Adventure Access HTML is byte-identical and the install start stays in the staging scope', () => {
 const source=readFileSync(new URL('../../games/lost-observatory/access/LO_ADVENTURE_ACCESS_PROTOTYPE_V8.html',import.meta.url));
 assert.equal(createHash('sha256').update(source).digest('hex'),'ebfea4e4e0275bfbcccb425352df9df3f513d42afcba6318510645307ebc988d');
 const manifest=JSON.parse(readFileSync(new URL('../../manifest.staging.webmanifest',import.meta.url),'utf8'));
 for (const base of ['https://example.test/manifest.staging.webmanifest','https://example.test/hunt/manifest.staging.webmanifest']) {
  const start=new URL(manifest.start_url,base);
  assert.ok(start.href.startsWith(new URL(manifest.scope,base).href));
  assert.equal(start.searchParams.get('backend'),'staging');
 }
});
