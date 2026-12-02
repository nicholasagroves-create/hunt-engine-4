import {createServer} from 'node:http';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
const secret=process.env.HUNT_PROBE_SECRET;
if(!secret||Buffer.byteLength(secret)<32)throw Error('Probe secret required');
const port=Number(process.env.PORT||10000);
const digest=value=>createHmac('sha256',secret).update(value).digest('hex');
const fingerprint=value=>typeof value==='string'&&isIP(value.trim().replace(/^::ffff:/,''))?digest(value.trim().replace(/^::ffff:/,'')):null;
createServer({requestTimeout:5000,headersTimeout:5000,maxHeaderSize:8192},(req,res)=>{
 const pathname=(req.url||'').split('?')[0];
 const route=pathname==='/healthz'?'health':req.url==='/probe'?'probe':req.url==='/'?'root':'other';
 const send=(status,body)=>{console.log(JSON.stringify({event:'probe-request',route,hasQuery:req.url.includes('?'),method:req.method,status}));res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body));};
 if(req.method==='GET'&&pathname==='/healthz')return send(200,{ok:true});
 if(req.method!=='GET'||req.url!=='/probe')return send(404,{ok:false});
 if(!timingSafeEqual(Buffer.from(digest(req.headers.authorization||'')),Buffer.from(digest('Bearer '+secret))))return send(401,{ok:false});
 const chain=String(req.headers['x-forwarded-for']||'').split(',').slice(0,32).map(fingerprint);
 return send(200,{peer:fingerprint(req.socket.remoteAddress),forwarded:chain,cloudflare:fingerprint(req.headers['cf-connecting-ip']),trueClient:fingerprint(req.headers['true-client-ip'])});
}).listen(port,'0.0.0.0');
