const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const valid=r=>Number.isSafeInteger(r)&&r>=0;
export function initializeSync({storage,key,remote}){
 if(!valid(remote?.revision)||!remote.state||typeof remote.state!=='object'||Array.isArray(remote.state))throw Error('Invalid remote save');
 if(storage.getItem(key)!==null)return false;
 storage.setItem(key,JSON.stringify({revision:remote.revision,pending:null}));
 return true;
}
export function reconcileAcknowledgement({storage,key,attempt,remote}){
 const raw=storage.getItem(key);if(raw===null)return false;
 const current=JSON.parse(raw);
 if(!valid(attempt?.revision)||!attempt.state||current.revision!==attempt.revision||remote?.revision!==attempt.revision+1||canonical(remote.state)!==canonical(attempt.state))return false;
 storage.setItem(key,JSON.stringify({revision:remote.revision,pending:canonical(current.pending)===canonical(attempt.state)?null:current.pending}));
 return true;
}
