export function createCloudSync({storage,key,upload}){
 const read=()=>JSON.parse(storage.getItem(key)||'{"revision":0,"pending":null}');
 const write=s=>storage.setItem(key,JSON.stringify(s));
 let flight=null;
 return {
 stage(state){const s=read();write({...s,pending:structuredClone(state)});},
 status:read,
 flush(){
 if(flight)return flight;
 flight=(async()=>{
 const s=read();if(!s.pending)return {status:'clean'};
 let result;
 try{result=await upload({revision:s.revision,state:s.pending});}catch{return {status:'retry'};}
 if(!result?.ok)return {status:'blocked'};
 if(result.revision!==s.revision+1)return {status:'blocked'};
 const latest=read();
 if(latest.revision!==s.revision)return {status:'blocked'};
 write({revision:result.revision,pending:JSON.stringify(latest.pending)===JSON.stringify(s.pending)?null:latest.pending});
 return {status:'saved'};
 })().finally(()=>{flight=null;});
 return flight;
 }
 };
}
