export function attachSyncTriggers({sync,events=globalThis,intervalMs=30000,onError=()=>{}}){
 let stopped=false;
 const flush=()=>{if(stopped)return Promise.resolve();return Promise.resolve().then(()=>sync.flush()).catch(onError);};
 const online=()=>{void flush();};
 events.addEventListener('online',online);
 const timer=events.setInterval(online,intervalMs);
 void flush();
 return {stage(state){if(stopped)throw Error('Sync stopped');sync.stage(state);void flush();},flush,stop(){stopped=true;events.removeEventListener('online',online);events.clearInterval(timer);}};
}
