// Pure configuration only; no network or credentials are accessed by this module.
export function stagingPoolConfig(env){
 if(env.HUNT_ENV!=='staging')throw Error('Staging environment required');
 const host=env.HUNT_DB_HOST,user=env.HUNT_DB_USER,password=env.HUNT_DB_PASSWORD,ca=env.HUNT_DB_CA;
 if(typeof host!=='string'||!/^([a-z0-9-]+\.)+[a-z0-9-]+$/i.test(host))throw Error('Explicit database hostname required');
 const pooler=host==='aws-1-us-east-2.pooler.supabase.com';
 const expectedUser=pooler?'hunt_staging_runtime.wgfekqnulwrpwlvtqjym':'hunt_staging_runtime';
 if(user!==expectedUser)throw Error('Dedicated staging login required');
 if(typeof password!=='string'||!password.length)throw Error('Database password required');
 if(typeof ca!=='string'||!ca.includes('-----BEGIN CERTIFICATE-----')||!ca.includes('-----END CERTIFICATE-----'))throw Error('Explicit trusted CA required');
 return {host,user,password,database:'postgres',port:5432,ssl:{ca,rejectUnauthorized:true},max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:10000,query_timeout:12000,application_name:'hunt-staging'};
}
