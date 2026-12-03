// Framework-neutral Fetch API adapter. Host must supply trusted requester identity.
export function createAdventurePassApi({passService,progressService,requesterIdentity,ingestAnalytics,allowedOrigins=[],maxBodyBytes=262144}){
 if(!passService||!progressService||typeof requesterIdentity!=='function')throw new Error('Trusted API dependencies required');
 if(!Number.isSafeInteger(maxBodyBytes)||maxBodyBytes<1)throw new Error('Invalid body limit');
 const origins=new Set(allowedOrigins);
 const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 async function body(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))throw 415;
  if(Number(req.headers.get('content-length'))>maxBodyBytes)throw 413;
  if(!req.body)throw 400;
  const reader=req.body.getReader();let size=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBodyBytes){await reader.cancel();throw 413;}chunks.push(value);}}
  finally{reader.releaseLock();}
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{throw 400;}
 }
 return async function handle(req,context){
  const origin=req.headers.get('origin');
  const headers={'cache-control':'no-store','content-type':'application/json','x-content-type-options':'nosniff','vary':'Origin'};
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  if(origin&&!origins.has(origin))return reply(403,{ok:false});
  if(origin)headers['access-control-allow-origin']=origin;
  try{
   const path=new URL(req.url).pathname;
   const recovery=path==='/v1/pass/recover',progress=path==='/v1/progress',beta=path==='/v1/pass/redeem-beta';
   const analytics=path==='/v1/analytics'&&typeof ingestAnalytics==='function';
   if(!recovery&&!progress&&!beta&&!analytics)return reply(404,{ok:false});
   const methods=recovery||beta||analytics?['POST']:['GET','PUT'];
   if(req.method==='OPTIONS'){
    if(!origin||!methods.includes(req.headers.get('access-control-request-method')))return reply(405,{ok:false});
    return new Response(null,{status:204,headers:{...headers,'access-control-allow-methods':methods.join(', '),'access-control-allow-headers':'Authorization, Content-Type'}});
   }
   if(!methods.includes(req.method)){headers.allow=methods.join(', ');return reply(405,{ok:false});}
   if(recovery||beta){
    const input=await body(req);
    if(beta&&(!exact(input,['code','requestId'])||typeof input.code!=='string'||input.code.length>64||
      typeof input.requestId!=='string'||input.requestId.length!==36))return reply(400,{ok:false});
    if(recovery&&(!exact(input,['publicId','pin'])||typeof input.publicId!=='string'||input.publicId.length>32||typeof input.pin!=='string'||input.pin.length>16))return reply(400,{ok:false});
    // Identity comes exclusively from the trusted host adapter, never request JSON.
    const requesterKey=await requesterIdentity(req,context);
    if(typeof requesterKey!=='string'||!requesterKey||requesterKey.length>256)return reply(503,{ok:false});
    if(beta){
     const result=await passService.redeemBeta({...input,requesterKey});
     if(!result?.ok)return reply(401,{ok:false});
     return reply(200,{ok:true,publicId:result.publicId,pin:result.pin});
    }
    const result=await passService.recover({...input,requesterKey});
    if(!result?.ok)return reply(401,{ok:false});
    if(!tokenPattern.test(result.token))return reply(500,{ok:false});
    return reply(200,{ok:true,token:result.token,expiresAt:result.expiresAt});
   }
   const match=/^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.headers.get('authorization')||'');
   if(!match)return reply(401,{ok:false});
   const token=match[1];
   if(analytics){
    const status=await ingestAnalytics(token,await body(req));
    return reply(status,{ok:status===200});
   }
   if(req.method==='GET'){
    const result=await progressService.load(token);
    return result?reply(200,{ok:true,state:result.state,revision:Number(result.revision),adventureId:result.adventure_id}):reply(401,{ok:false});
   }
   const input=await body(req);
   if(!exact(input,['revision','state'])||!Number.isSafeInteger(input.revision)||input.revision<0||!object(input.state))return reply(400,{ok:false});
   if(!await passService.authorize(token))return reply(401,{ok:false});
   let result;
   try{result=await progressService.save({token,...input});}catch(e){if(e?.message==='Invalid or regressive progress')return reply(422,{ok:false});throw e;}
   return result?.ok?reply(200,{ok:true,revision:result.revision}):reply(409,{ok:false});
  }catch(e){return reply([400,413,415].includes(e)?e:500,{ok:false});}
 };
}
