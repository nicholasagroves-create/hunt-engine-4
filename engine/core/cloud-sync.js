import {initializeSync,reconcileAcknowledgement} from './sync-recovery.js';
export function createCloudSync({storage,key,upload,load}){
 const read=()=>JSON.parse(storage.getItem(key)||'{"revision":0,"pending":null}');
 const write=s=>storage.setItem(key,JSON.stringify(s));
 let flight=null;
 return {
 initialize(remote){return initializeSync({storage,key,remote});},
 stage(state){const s=read();write({...s,pending:structuredClone(state)});},
 status:read,
 flush(){
 if(flight)return flight;
 flight=(async()=>{
 let s=read();if(!s.pending)return {status:'clean'};
 if(load&&s.attempt){
 let remote;try{remote=await load();}catch{return {status:'retry'};}
 if(!remote)return {status:'blocked'};
 if(reconcileAcknowledgement({storage,key,attempt:s.attempt,remote}))return {status:'saved'};
 if(remote.revision!==s.revision)return {status:'blocked'};
 s=read();
 }
 const attempt=s.attempt||{revision:s.revision,state:s.pending};
 if(load)write({...s,attempt});
 let result;
 try{result=await upload(attempt);}catch{return {status:'retry'};}
 if(!result?.ok||result.revision!==s.revision+1)return {status:'blocked'};
 const latest=read();
 if(latest.revision!==s.revision)return {status:'blocked'};
 write({revision:result.revision,pending:JSON.stringify(latest.pending)===JSON.stringify(attempt.state)?null:latest.pending});
 return {status:'saved'};
 })().finally(()=>{flight=null;});
 return flight;
 }
 };
}
