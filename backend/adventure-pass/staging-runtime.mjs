import {deploymentConfig} from './deployment-config.mjs';
import {stagingDatabase} from './staging-db.mjs';
import {startStaging} from './staging-startup.mjs';
import {installLifecycle} from './staging-lifecycle.mjs';

// Provider-specific pool construction and public ingress are deliberately external.
export async function startRuntime({env=process.env,createPool,signals=process,onError}={}){
 deploymentConfig(env);
 if(typeof createPool!=='function')throw new Error('Explicit pool factory required');
 const pool=await createPool();
 let host;
 try{
  if(typeof pool?.end!=='function')throw new Error('Owned pool required');
  host=await startStaging({env,db:stagingDatabase(pool)});
  const lifecycle=installLifecycle({host,pool,signals,onError});
  return {host,async stop(){try{await lifecycle.stop();}finally{lifecycle.dispose();}}};
 }catch(error){
  try{if(host)await host.shutdown();}finally{if(typeof pool?.end==='function')await pool.end();}
  throw error;
 }
}
