import {digestToken} from './credentials.mjs';
import {validateProgress} from './progress-policy.mjs';
export function createProgressService({db,pepper}){
 const digest=token=>typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token)?digestToken(token,pepper):null;
 async function load(token){
 const d=digest(token);if(!d)return null;
 const r=await db.query('select p.*,v.adventure_id from hunt_private.load_progress($1) p cross join hunt_private.validate_session($1) v',[d]);
 return r.rows[0]??null;
 }
 return {load,async save({token,revision,state}){
 const d=digest(token);if(!d)return {ok:false};
 if(!Number.isSafeInteger(revision)||revision<0)return {ok:false};
 const current=await load(token);
 if(!current||String(current.revision)!==String(revision))return {ok:false};
 validateProgress(current.state,state,current.adventure_id);
 const r=await db.query('select hunt_private.save_progress($1,$2,$3::jsonb) as revision',[d,revision,JSON.stringify(state)]);
 const next=r.rows[0].revision;
 return next===null?{ok:false}:{ok:true,revision:Number(next)};
 }};
}
