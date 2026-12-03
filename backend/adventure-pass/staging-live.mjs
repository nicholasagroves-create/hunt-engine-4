import pg from 'pg';
import http from 'node:http';
import {stagingPoolConfig} from './staging-pool-config.mjs';
import {startRuntime} from './staging-runtime.mjs';

const renderPort=process.env.PORT;
async function main(){
 const config=stagingPoolConfig(process.env);
 if(process.argv.includes('--smoke')&&process.env.RENDER==='true') process.env.PORT='18080';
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
  if(process.env.RENDER==='true') http.createServer((req,res)=>{res.statusCode=req.url==='/healthz'?200:404;res.end();}).listen(Number(renderPort||10000),'0.0.0.0');
 }else console.log('Staging runtime listening');
}
main().catch(error=>{const code=String(error?.code||''); const known=['Staging environment required','Explicit database hostname required','Dedicated staging login required','Database password required','Explicit trusted CA required','Missing or short HUNT_PASS_PEPPER','Missing or short HUNT_IDENTITY_SECRET','Distinct secrets required','Invalid port','Invalid allowed origin','Explicit HTTPS origin required','Role mismatch','Dedicated staging runtime role required','Health check failed','Unauthenticated request was not rejected','Connection terminated due to connection timeout','Connection terminated unexpectedly']; const safe=known.includes(error?.message)?error.message:/^(?:[0-9A-Z_]{3,50})$/.test(code)?code:'UNKNOWN'; console.error('Staging runtime failed; code='+safe);process.exitCode=1;});
