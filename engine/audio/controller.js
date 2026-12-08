export function createAudioController(base,analytics){
 let ctx,master,amb,fx,cin,manifest,room=null,ambient=null,epoch=0,whir,creakTimer;const buffers=new Map(),playing=new Set();let uiSource=null,uiEpoch=0,resuming,interrupted=false;
 const settings={ambience:1,effects:1,cinematic:1,muted:false};try{Object.assign(settings,JSON.parse(localStorage.getItem('hunt-audio-settings')||'{}'))}catch{}
 const ready=fetch(new URL('manifest.json',base)).then(r=>{if(!r.ok)throw Error('Audio manifest unavailable');return r.json()}).then(m=>manifest=m);ready.catch(console.warn);
 function init(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();ctx.addEventListener('statechange',()=>{if(ctx.state==='interrupted'||ctx.state==='suspended')markInterrupted();
    if(ctx.state==='running')recover();});master=ctx.createGain();master.connect(ctx.destination);amb=ctx.createGain();fx=ctx.createGain();cin=ctx.createGain();for(const g of [amb,fx,cin])g.connect(master);apply();}return resumeAudio()}
 function apply(){if(!ctx)return;master.gain.value=settings.muted?0:1;amb.gain.value=settings.ambience;fx.gain.value=settings.effects;cin.gain.value=settings.cinematic;}
 async function buffer(file){if(!buffers.has(file))buffers.set(file,fetch(new URL(file,base)).then(r=>{if(!r.ok)throw Error(file);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).catch(e=>{buffers.delete(file);throw e}));return buffers.get(file)}
 async function unlock(){try{await init();await ready;await Promise.allSettled([...Object.values(manifest.cinematic),...Object.values(manifest.interactive).map(e=>e.file),...Object.values(manifest.ambienceReferences).map(e=>e.loopFile)].map(buffer));if(room&&!ambient)await setRoom(room,true)}catch(e){console.warn('Hunt audio',e)}}
 function markInterrupted() {
  if(!interrupted){interrupted=true;analytics?.event("audio_interrupt");}
 }
 function resumeAudio(gesture=false) {
  if(document.hidden||!ctx)return Promise.resolve();
  if(ctx.state==='running'){
   if(interrupted){interrupted=false;analytics?.event("audio_recover");}
   return Promise.resolve();
  }
  if(resuming&&!gesture)return resuming;
  const attempt=ctx.resume().then(()=>{
   if(ctx.state==='running'&&interrupted){interrupted=false;analytics?.event("audio_recover");}
  }).finally(()=>{if(resuming===attempt)resuming=undefined;});
  return resuming=attempt;
 }
 function recover(){if(ctx&&!document.hidden)void resumeAudio().catch(()=>{});}
 function recoverFromGesture(event){if(event.isTrusted&&ctx&&!document.hidden)void resumeAudio(true).catch(()=>{});}
 document.addEventListener('pointerdown',unlock,{passive:true});
 for(const type of ['touchend','click','keydown'])document.addEventListener(type,recoverFromGesture,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return;
  if(document.hidden){
   markInterrupted();
   if(ctx.state==='running')void ctx.suspend().then(recover).catch(()=>{});
  }else recover();
 });
 window.addEventListener('pageshow',recover);
 window.addEventListener('focus',recover);
 async function setRoom(next,force=false,immediate=false){if(next===room&&!force)return;room=next;clearTimeout(creakTimer);const token=++epoch; if(!ctx)return;const old=ambient;ambient=null;if(old){if(immediate){old.g.gain.value=0;old.s.stop();}else{old.g.gain.setTargetAtTime(0,ctx.currentTime,.15);old.s.stop(ctx.currentTime+.8)}}if(!next)return;try{await ready;const b=await buffer(manifest.ambienceReferences[next].loopFile);if(token!==epoch)return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.loop=true;s.connect(g);g.connect(amb);g.gain.setValueAtTime(0,ctx.currentTime);g.gain.linearRampToValueAtTime(1,ctx.currentTime+.8);s.start();ambient={s,g};if(next==='archive')scheduleCreak(token)}catch(e){console.warn(e)}}
 function scheduleCreak(token){creakTimer=setTimeout(async()=>{if(token!==epoch||room!=='archive')return;try{if(!document.hidden&&ctx.state==='running'){const e=manifest.archiveCreak,b=await buffer(e.file);if(token!==epoch)return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=e.gain;s.connect(g);g.connect(amb);s.start();}}catch(e){console.warn(e)}if(token===epoch)scheduleCreak(token)},30000+Math.random()*60000)}
 function stopInterface(){++uiEpoch;if(uiSource){try{uiSource.stop()}catch{}uiSource=null;}}
 async function effect(id,ui=false){if(document.hidden)return;if(ui)stopInterface();const token=uiEpoch;try{await init();await ready;const entry=manifest.interactive[id];if(!entry)return;const b=await buffer(entry.file);if(ui&&token!==uiEpoch)return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=entry.gain*(id==="01"?.5:1);s.connect(g);g.connect(fx);if(ui){uiSource=s;s.onended=()=>{if(uiSource===s)uiSource=null}}if(id==="21"){const t=ctx.currentTime;g.gain.setValueAtTime(entry.gain*.12,t);g.gain.linearRampToValueAtTime(entry.gain,t+.75);}s.start(0,entry.offset||0,entry.duration||b.duration-(entry.offset||0))}catch(e){console.warn(e)}}
 function stopCinematic(){for(const s of playing){try{s.stop()}catch{}}playing.clear();whir=null;}
 async function cue(k,v,rate,d,level){try{if(!ctx||!manifest||document.hidden)return;const c=manifest.cinematicSettings,b=await buffer(manifest.cinematic[c.keys[k]]),a=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime,off=c.offsets[k]||0;a.buffer=b;a.playbackRate.value=rate;a.connect(g);g.connect(cin);let dur=Math.min(d,(b.duration-off)/rate);if(k==='whir')dur=d;if(k==='charge'||k==='gong'){a.playbackRate.value=Math.min(rate,(b.duration-off)/d);dur=d}v*=level;g.gain.setValueAtTime(k==='gong'||k==='charge'?v*.04:v,t);if(k==='gong'||k==='charge')g.gain.linearRampToValueAtTime(v,t+dur*(k==='gong'?.98:.92));g.gain.setValueAtTime(v,t+Math.max(0,dur-.045));g.gain.linearRampToValueAtTime(0,t+dur);if(k==='whir')a.loop=true;a.start(t,off);a.stop(t+dur);playing.add(a);a.onended=()=>playing.delete(a);if(k==='whir')whir=a}catch(e){console.warn(e)}}
 return {unlock,recoverFromGesture,setRoom,effect,stopInterface,uiEffect:id=>effect(id,true),cue,stopCinematic,speed:r=>{if(whir)whir.playbackRate.setTargetAtTime(r,ctx.currentTime,.05)},settings,setSettings:s=>{Object.assign(settings,s);apply();try{localStorage.setItem('hunt-audio-settings',JSON.stringify(settings))}catch{}}};
}
