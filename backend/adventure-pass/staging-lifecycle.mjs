// The hosting entrypoint owns the pool and installs these handlers after startup.
export function installLifecycle({host,pool,signals=process,onError=()=>{process.exitCode=1}}){
 if(typeof host?.shutdown!=='function'||typeof pool?.end!=='function')throw new Error('Shutdown dependencies required');
 let stopping;
 function stop(){
  return stopping??=Promise.resolve().then(async()=>{
   try{await host.shutdown();}finally{await pool.end();}
  });
 }
 const handler=()=>{stop().catch(onError);};
 signals.once('SIGTERM',handler);
 signals.once('SIGINT',handler);
 return {stop,dispose(){signals.removeListener('SIGTERM',handler);signals.removeListener('SIGINT',handler);}};
}
