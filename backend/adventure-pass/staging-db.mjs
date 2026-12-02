// Wrap a dedicated staging pool. Never expose unrestricted clients to services.
export function stagingDatabase(pool){
 if(!pool||typeof pool.connect!=='function')throw new Error('Dedicated pool required');
 async function connect(){
  const client=await pool.connect();
  try{
   await client.query('SET ROLE service_role');
   const result=await client.query('SELECT current_user AS role');
   if(result.rows[0]?.role!=='service_role')throw new Error('Role mismatch');
   return {query:(...args)=>client.query(...args),release:()=>client.release(true)};
  }catch(error){client.release(true);throw error;}
 }
 return {connect,async query(...args){const client=await connect();try{return await client.query(...args);}finally{client.release();}}};
}
