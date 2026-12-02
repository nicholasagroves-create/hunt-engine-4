import assert from 'node:assert/strict';
import pg from 'pg';
import {createPassService} from './service.mjs';
const pool=new pg.Pool();
const pepper='integration-only-secret-not-for-production';
const service=createPassService({db:pool,pepper,verifyPayment:async ref=>ref==='integration-payment'?{verified:true,adventureId:'integration',reference:ref}:null});
try{
 await pool.query("insert into hunt_private.adventures values ('integration','Integration',true)");
 await assert.rejects(service.issue({adventureId:'integration',prefix:'IT',paymentRef:'invalid'}));
 const pass=await service.issue({adventureId:'integration',prefix:'IT',paymentRef:'integration-payment'});
 assert.match(pass.publicId,/^IT-\d{6}$/);
 const args={publicId:pass.publicId,pin:pass.pin,requesterKey:'integration-requester'};
 const a=await service.recover(args);assert.equal(a.ok,true);
 assert.equal((await service.authorize(a.token)).pass_id,pass.id);
 const b=await service.recover(args);assert.equal(b.ok,true);
 assert.equal(await service.authorize(a.token),null);
 assert.equal((await service.authorize(b.token)).pass_id,pass.id);
 assert.equal(await service.authorize('invalid'),null);
 console.log('Composed service integration passed');
}finally{await pool.end();}
