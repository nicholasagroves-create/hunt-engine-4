import {createServer} from 'node:http';
import {createHmac} from 'node:crypto';
import {Readable} from 'node:stream';
import {createAdventurePassApi} from './api.mjs';

// Direct listener by default. Optional identity adapter requires a verified ingress boundary.
export function createHttpHost({passService,progressService,ingestAnalytics,identitySecret,allowedOrigins=[],health=null,maxBodyBytes=262144,identityAdapter=null}){
 if(typeof identitySecret!=='string'||Buffer.byteLength(identitySecret)<32)throw new Error('Identity secret required');
 if(identityAdapter!==null&&typeof identityAdapter!=='function')throw new Error('Invalid identity adapter');
 const api=createAdventurePassApi({passService,progressService,ingestAnalytics,allowedOrigins,maxBodyBytes,
 requesterIdentity:(_req,context)=>context.address?createHmac('sha256',identitySecret).update(context.address.replace(/^::ffff:/,'')).digest('hex'):null});
 const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  const fail=status=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','connection':'close'});res.end('{"ok":false}');};
  try{
   if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))return fail(400);
   if(!['GET','PUT','POST','OPTIONS'].includes(req.method))return fail(405);
   const hasBody=['PUT','POST'].includes(req.method);
   if(Number(req.headers['content-length'])>maxBodyBytes)return fail(413);
   if(!hasBody&&(req.headers['transfer-encoding']||Number(req.headers['content-length'])>0))return fail(400);
   const pathname=req.url.split('?')[0];
   if(health&&req.method==='GET'&&['/healthz','/readyz'].includes(pathname)){
    const ok=pathname==='/healthz'||await health.ready();
    res.writeHead(ok?200:503,{'content-type':'application/json','cache-control':'no-store'});
    return res.end(JSON.stringify({ok}));
   }
   if(health?.draining)return fail(503);
   const headers=new Headers();
   for(const [key,value] of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);
   const request=new Request('http://hunt.invalid'+req.url,{method:req.method,headers,...(hasBody?{body:Readable.toWeb(req),duplex:'half'}:{})});
   let address=req.socket.remoteAddress;
   if(identityAdapter){try{address=identityAdapter(req.headers,req.socket.remoteAddress);if(typeof address!=='string'||!address)return fail(403);}catch{return fail(403);}}
   const response=await api(request,{address});
   const output=Buffer.from(await response.arrayBuffer());
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(output);
  }catch{if(!res.headersSent)fail(500);else res.destroy();}
 });
 server.setTimeout(20000,socket=>socket.destroy());
 server.keepAliveTimeout=5000;
 return server;
}
