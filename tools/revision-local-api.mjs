import {readFile,readdir} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {createHttpHost} from '../backend/adventure-pass/http-host.mjs';
import {createPassService} from '../backend/adventure-pass/service.mjs';
import {createProgressService} from '../backend/adventure-pass/progress-service.mjs';
import {createAnalyticsService} from '../backend/adventure-pass/analytics.mjs';
import {campaignDigest} from '../backend/adventure-pass/campaign.mjs';

export async function createRevisionTestApi() {
 const {PGlite}=await import(process.env.HUNT_PGLITE_MODULE??'@electric-sql/pglite');
 const db=new PGlite();
 const pepper='synthetic-local-candidate-pepper-only';
 try{
  await db.exec('create role anon; create role authenticated; create role service_role;');
  const migrations=new URL('../supabase/migrations/',import.meta.url);
  for(const name of (await readdir(migrations)).filter(name=>name.endsWith('.sql')).sort()){
   await db.exec(await readFile(new URL(name,migrations),'utf8'));
  }
  const code='RC1-LOCAL';
  await db.query("insert into hunt_private.adventures (id,title,active) values ('lost-observatory','Lost Observatory',true) on conflict do nothing");
  await db.query("insert into hunt_private.campaigns(adventure_id,name,code_digest,max_redemptions,billing_mode) values('lost-observatory','Synthetic RC fixture',$1,10,'complimentary')",[campaignDigest(code,pepper)]);
  const host=createHttpHost({
   passService:createPassService({db,pepper,verifyPayment:async()=>null}),
   progressService:createProgressService({db,pepper}),
   ingestAnalytics:createAnalyticsService({db,pepper}),
   identitySecret:'synthetic-local-candidate-identity-only',
   allowedOrigins:[process.env.HUNT_RC_ORIGIN??'http://127.0.0.1:3015','http://localhost:3015']
  });
  host.listen(3016,'127.0.0.1');
  await once(host,'listening');
  return {host,db,code,close:async()=>{await new Promise(resolve=>host.close(resolve));await db.close();}};
 }catch(error){await db.close();throw error;}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const fixture=await createRevisionTestApi();
 console.log('Isolated test API ready. Synthetic access code: '+fixture.code);
}
