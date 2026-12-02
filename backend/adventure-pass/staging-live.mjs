import pg from 'pg';
import {stagingPoolConfig} from './staging-pool-config.mjs';
import {startRuntime} from './staging-runtime.mjs';

async function main(){
 const config=stagingPoolConfig(process.env);
 const runtime=await startRuntime({createPool:async()=>new pg.Pool(config),onError:()=>{process.exitCode=1;}});
 if(process.argv.includes('--smoke')){
  try{
   const base='http://127.0.0.1:'+runtime.host.address().port;
   for(const path of ['/healthz','/readyz']){
    const response=await fetch(base+path,{signal:AbortSignal.timeout(5000)});
    if(response.status!==200)throw Error('Health check failed');
   }
   const response=await fetch(base+'/v1/progress',{signal:AbortSignal.timeout(5000)});
   if(response.status!==401)throw Error('Unauthenticated request was not rejected');
   console.log('Staging TLS connection, identity and HTTP readiness passed');
  }finally{await runtime.stop();}
  console.log('Staging shutdown passed');
 }else console.log('Staging runtime listening');
}
main().catch(()=>{console.error('Staging runtime failed; inspect configuration and provider connectivity privately');process.exitCode=1;});
