const CACHE="hunt-engine-4-finalization-v82-asset-extraction";
const ROOT=new URL("./",self.location.href);
importScripts("./games/cache-assets.js");
const SHELL=[
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./engine/main.js",
  "./engine/ui/shell.js",
  "./engine/ui/scanner.js",
  "./engine/ui/compass.js",
  "./engine/core/discovery.js",
  "./engine/core/onboarding.js",
  "./engine/core/puzzle-controller.js",
  "./engine/core/story-controller.js",
  "./engine/core/state.js",
  "./engine/core/content.js",
  "./engine/core/validate.js",
  "./engine/styles/base.css",
  "./game-selection.js",
  "./engine/audio/controller.js",
  "./engine/audio/controls.js",
  "./engine/schemas/game.schema.json",
  "./engine/schemas/puzzle.schema.json",
  "./engine/schemas/story-chain.schema.json",
  "./engine/schemas/character.schema.json",
  "./engine/schemas/journal.schema.json",
  "./engine/schemas/inventory.schema.json",
  "./engine/schemas/transmission.schema.json",
  "./engine/schemas/achievement.schema.json",
  "./engine/schemas/skin.schema.json",
  "./engine/schemas/opening-screen.schema.json",
  "./games/cache-assets.js"
].concat(self.HUNT_ADVENTURE_ASSETS);
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(p=>new Request(new URL(p,ROOT).href,{cache:"reload"})))).then(()=>self.skipWaiting())));self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("hunt-engine-4-dev-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener("fetch",event=>{const u=new URL(event.request.url);if(event.request.method!=="GET"||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;event.respondWith(fetch(event.request,{cache:'no-cache'}).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(event.request,copy)));}return response;}).catch(async()=>{const cached=await caches.match(event.request,{cacheName:CACHE});if(cached)return cached;if(event.request.mode==="navigate"){const shell=await caches.match(new URL("./index.html",ROOT).href,{cacheName:CACHE});if(shell)return shell;}return new Response("Offline resource unavailable",{status:503});}));});