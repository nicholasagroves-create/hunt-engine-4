import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingPoolConfig} from './staging-pool-config.mjs';
const env={HUNT_ENV:'staging',HUNT_DB_HOST:'db.example.invalid',HUNT_DB_USER:'hunt_staging_runtime',HUNT_DB_PASSWORD:'test-only',HUNT_DB_CA:'-----BEGIN CERTIFICATE-----\nfixture\n-----END CERTIFICATE-----'};
test('requires explicit staging configuration',()=>{
 for(const patch of [{HUNT_ENV:'production'},{HUNT_DB_HOST:'localhost'},{HUNT_DB_HOST:'https://db.example.invalid'},{HUNT_DB_USER:'postgres'},{HUNT_DB_PASSWORD:''},{HUNT_DB_CA:''}])assert.throws(()=>stagingPoolConfig({...env,...patch}));
});
test('enforces verified TLS and bounded pool',()=>{
 const c=stagingPoolConfig({...env,PGSSLMODE:'disable'});
 assert.equal(c.ssl.rejectUnauthorized,true);assert.equal(c.ssl.ca,env.HUNT_DB_CA);
 assert.equal(c.max,5);assert.equal(c.connectionTimeoutMillis,5000);
 assert.equal(c.user,'hunt_staging_runtime');
});
