// Wrap a dedicated staging pool. Never expose unrestricted clients to services.
export function stagingDatabase(pool){
 if(!pool||typeof pool.connect!=='function')throw new Error('Dedicated pool required');
 async function connect(){
  const client=await pool.connect();
  try{
   const result=await client.query('SELECT current_user AS role, session_user AS login');
   if(result.rows[0]?.role!=='hunt_staging_runtime'||result.rows[0]?.login!=='hunt_staging_runtime')throw new Error('Role mismatch');
   return {query:(...args)=>client.query(...args),release:()=>client.release(true)};
  }catch(error){client.release(true);throw error;}
 }
 return {connect,async query(...args){const client=await connect();try{return await client.query(...args);}finally{client.release();}}};
}
