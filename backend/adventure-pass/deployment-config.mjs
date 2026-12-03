// Staging only; public proxy identity must be reviewed before exposure.
export function deploymentConfig(env=process.env){
 const secret=k=>{const v=env[k];if(typeof v!=='string'||Buffer.byteLength(v)<32)throw new Error('Missing or short '+k);return v;};
 if(env.HUNT_ENV!=='staging')throw new Error('Staging environment required');
 const pepper=secret('HUNT_PASS_PEPPER'),identitySecret=secret('HUNT_IDENTITY_SECRET');
 if(pepper===identitySecret)throw new Error('Distinct secrets required');
 const port=Number(env.PORT||8080);
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port');
 const allowedOrigins=[...(env.HUNT_ALLOWED_ORIGINS||'').split(','),env.HUNT_STAGING_PWA_ORIGIN,env.HUNT_BETA_ORIGIN].filter(Boolean).map(v=>{
 const u=new URL(v);if(u.protocol!=='https:'||u.origin!==v)throw new Error('Invalid allowed origin');return v;
 });
 return {host:'127.0.0.1',port,pepper,identitySecret,allowedOrigins,verifyPayment:async()=>null};
}
