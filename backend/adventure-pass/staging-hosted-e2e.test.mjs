import assert from 'node:assert/strict';
import test from 'node:test';
import {verifyPin} from './credentials.mjs';
import {hostedE2eEnabled, runHostedE2e} from './staging-hosted-e2e.mjs';

test('hosted E2E requires explicit opt-in and the staging service and database', () => {
  const env = {
    HUNT_HOSTED_E2E: 'run-once',
    HUNT_ENV: 'staging',
    RENDER: 'true',
    RENDER_EXTERNAL_URL: 'https://hunt-staging.onrender.com',
    HUNT_RENDER_INGRESS: 'verified-free-staging',
    HUNT_DB_HOST: 'aws-1-us-east-2.pooler.supabase.com',
    HUNT_DB_USER: 'hunt_staging_runtime.wgfekqnulwrpwlvtqjym',
  };
  assert.equal(hostedE2eEnabled(env), true);
  assert.equal(hostedE2eEnabled({...env, HUNT_HOSTED_E2E: 'off'}), false);
  for (const key of Object.keys(env).filter(key => key !== 'HUNT_HOSTED_E2E')) {
    assert.throws(() => hostedE2eEnabled({...env, [key]: 'other'}), /isolated Render staging/);
  }
});

test('hosted E2E uses the restricted issuance function and verifies transferred progress', async () => {
  const pepper = 'test-only-pepper-for-hosted-check';
  const origin = 'https://pwa.example';
  let pass;
  let state;
  let token;
  const db = {
    async query(sql, values) {
      assert.match(sql, /hunt_private\.issue_pass/);
      pass = values;
      assert.equal(pass[0], 'staging-e2e');
      assert.deepEqual(pass.slice(3), ['internal', null]);
      return {rows: [{id: 'fixture'}]};
    },
  };
  const fetcher = async (url, {method, headers, body, redirect}) => {
    assert.equal(redirect, 'error');
    assert.equal(new URL(url).origin, 'https://hunt-staging.onrender.com');
    const path = new URL(url).pathname;
    if (path === '/readyz') return Response.json({ok: true});
    assert.equal(headers.origin, origin);
    const response = (data, status = 200) => Response.json(data, {
      status, headers: {'access-control-allow-origin': origin},
    });
    if (path === '/v1/pass/recover') {
      const input = JSON.parse(body);
      assert.equal(method, 'POST');
      assert.equal(input.publicId, pass[1]);
      assert.equal(verifyPin(input.pin, pass[2], pepper), true);
      token = (token ? 'b' : 'a').repeat(43);
      return response({ok: true, token});
    }
    assert.equal(path, '/v1/progress');
    if (headers.authorization !== 'Bearer ' + token) return response({ok: false}, 401);
    if (method === 'GET') return response({ok: true, state: state ?? {}, revision: state ? 1 : 0});
    assert.equal(method, 'PUT');
    if (state) return response({ok: false}, 409);
    const update = JSON.parse(body);
    assert.equal(update.revision, 0);
    state = update.state;
    return response({ok: true, revision: 1});
  };
  const steps = [];
  await runHostedE2e({db, pepper, origin, fetcher, onStep: step => steps.push(step)});
  assert.deepEqual(steps, ['readiness', 'issuance', 'first-recovery', 'save', 'transfer', 'recovered-progress']);
});
