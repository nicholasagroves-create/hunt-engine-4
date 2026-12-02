import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCredentials,hashPin,verifyPin,newSessionToken,digestToken,normalizePublicId} from './credentials.mjs';
const secret='test-only-secret-not-for-production-123456';
test('credential formats and normalization',()=>{for(let i=0;i<100;i++){const c=generateCredentials();assert.match(c.publicId,/^LO-\d{6}$/);assert.match(c.pin,/^\d{4}$/);}assert.equal(normalizePublicId('lo000123'),'LO-000123');});
test('salted PIN hashes preserve leading zeros',()=>{const a=hashPin('0012',secret),b=hashPin('0012',secret);assert.notEqual(a,b);assert.equal(verifyPin('0012',a,secret),true);assert.equal(verifyPin('0013',a,secret),false);assert.equal(verifyPin('0012',a,secret+'x'),false);assert.equal(verifyPin('0012','invalid',secret),false);assert.throws(()=>hashPin('0012','short'));});
test('session tokens are random and digested',()=>{const a=newSessionToken(),b=newSessionToken();assert.notEqual(a,b);assert.match(a,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(digestToken(a,secret),a);assert.equal(digestToken(a,secret),digestToken(a,secret));});
