import {createAnalyticsService} from './analytics.mjs';
import {createHealth,gracefulShutdown} from './health.mjs';
import {deploymentConfig} from './deployment-config.mjs';
import {createPassService} from './service.mjs';
import {createProgressService} from './progress-service.mjs';
import {renderIdentityCandidate} from './render-identity.mjs';
import {createHttpHost} from './http-host.mjs';

// Local staging composition only. No public proxy or database credentials are provisioned here.
export async function startStaging({env=process.env,db}={}){
 const config=deploymentConfig(env);
 if(!db||typeof db.query!=='function'||typeof db.connect!=='function')throw new Error('Explicit staging database adapter required');
 if(!config.allowedOrigins.length)throw new Error('Explicit HTTPS origin required');
 const result=await db.query("select current_user as role");
 if(result.rows?.[0]?.role!=='hunt_staging_runtime')throw new Error('Dedicated staging runtime role required');
 const passService=createPassService({db,pepper:config.pepper,verifyPayment:config.verifyPayment});
 const progressService=createProgressService({db,pepper:config.pepper});
 const health=createHealth({check:async()=> (await db.query('select current_user as role')).rows?.[0]?.role==='hunt_staging_runtime'});
 const hosted=env.HUNT_RENDER_INGRESS==='verified-free-staging';
 if(hosted&&env.RENDER!=='true')throw new Error('Render ingress requires Render runtime');
 const host=createHttpHost({identityAdapter:hosted?renderIdentityCandidate:null,health,passService,progressService,ingestAnalytics:createAnalyticsService({db,pepper:config.pepper}),identitySecret:config.identitySecret,allowedOrigins:config.allowedOrigins});
 await new Promise((resolve,reject)=>{
  host.once('error',reject);
  host.listen(config.port,hosted?'0.0.0.0':config.host,()=>{host.removeListener('error',reject);resolve();});
 });
 host.shutdown=gracefulShutdown(host,health);
 return host;
}
