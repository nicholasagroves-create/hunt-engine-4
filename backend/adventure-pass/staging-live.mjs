import {campaignDigest} from './campaign.mjs';
import pg from 'pg';
import http from 'node:http';
import {stagingPoolConfig} from './staging-pool-config.mjs';
import {startRuntime} from './staging-runtime.mjs';

import {deploymentConfig} from './deployment-config.mjs';
import {stagingDatabase} from './staging-db.mjs';
import {hostedE2eEnabled, runHostedE2e} from './staging-hosted-e2e.mjs';

const renderPort=process.env.PORT;
async function main(){
 const config=stagingPoolConfig(process.env);
 const internalCode=process.env.HUNT_INTERNAL_CAMPAIGN_CODE;
 if(internalCode && process.env.RENDER==='true' && process.env.RENDER_EXTERNAL_URL==='https://hunt-staging.onrender.com'){
  if(!/^[A-F0-9]{32}$/.test(internalCode))throw Error('Invalid internal campaign bootstrap');
  console.info('Internal campaign digest '+campaignDigest(internalCode,process.env.HUNT_PASS_PEPPER));
 }
 const hostedE2e=hostedE2eEnabled(process.env);
 if(hostedE2e && process.argv.includes('--smoke')) throw new Error('Hosted E2E is incompatible with smoke mode');
 if(process.argv.includes('--smoke')&&process.env.RENDER==='true') process.env.PORT='18080';
 let pool;
 const runtime=await startRuntime({createPool:async()=>{pool=new pg.Pool(config);return pool;},onError:()=>{process.exitCode=1;}});
 if(hostedE2e){
  let stage='configuration';
  try{
   const {pepper,allowedOrigins}=deploymentConfig(process.env);
   await runHostedE2e({db:stagingDatabase(pool),pepper,origin:allowedOrigins[0],onStep:step=>{stage=step;}});
   console.log('Hosted staging E2E passed');
  }catch{
   console.error('Hosted staging E2E failed at '+stage);
  }
 }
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
