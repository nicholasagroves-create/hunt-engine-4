export function createHealth({check,timeoutMs=2000}){
 let draining=false,inflight=null;
 async function ready(){
  if(draining)return false;
  if(!inflight){
   const probe=Promise.resolve().then(check).then(v=>v===true,()=>false);
   inflight=probe;
   probe.finally(()=>{if(inflight===probe)inflight=null;});
  }
  let timer;
  try{return !draining&&await Promise.race([inflight,new Promise(resolve=>{timer=setTimeout(()=>resolve(false),timeoutMs);})])&&!draining;}
  finally{clearTimeout(timer);}
 }
 return {ready,drain(){draining=true;},get draining(){return draining;}};
}
export function gracefulShutdown(server,health,{timeoutMs=15000}={}){
 let stopping;
 return ()=>stopping??=(async()=>{
  health.drain();
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>server.closeAllConnections(),timeoutMs);
   server.close(error=>{clearTimeout(timer);if(error)reject(error);else resolve();});
   server.closeIdleConnections();
  });
 })();
}
