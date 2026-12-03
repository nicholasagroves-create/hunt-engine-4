import {isDeepStrictEqual} from 'node:util';
import {newSave} from '../../engine/core/state.js';
import {generateCredentials, hashPin} from './credentials.mjs';
import {databaseAdapter} from './database.mjs';

const base = 'https://hunt-staging.onrender.com';
const adventureId = 'staging-e2e';
// Fixed to prevent a restart from issuing another fixture before administrative cleanup.
const fixtureId = 'HE-846391';

export function hostedE2eEnabled(env) {
  if (env.HUNT_HOSTED_E2E !== 'run-once') return false;
  const direct = env.HUNT_DB_HOST === 'db.wgfekqnulwrpwlvtqjym.supabase.co' &&
    env.HUNT_DB_USER === 'hunt_staging_runtime';
  const pooled = env.HUNT_DB_HOST === 'aws-1-us-east-2.pooler.supabase.com' &&
    env.HUNT_DB_USER === 'hunt_staging_runtime.wgfekqnulwrpwlvtqjym';
  if (env.HUNT_ENV !== 'staging' || env.RENDER !== 'true' ||
      env.RENDER_EXTERNAL_URL !== base || env.HUNT_RENDER_INGRESS !== 'verified-free-staging' ||
      (!direct && !pooled)) {
    throw new Error('Hosted E2E requires isolated Render staging');
  }
  return true;
}

export async function runHostedE2e({db, pepper, origin, fetcher = fetch, onStep}) {
  async function request(path, method, status, body, token) {
    const headers = {origin};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = 'Bearer ' + token;
    const response = await fetcher(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status !== status || response.headers.get('access-control-allow-origin') !== origin) {
      await response.body?.cancel();
      throw new Error('Unexpected hosted response');
    }
    return response.json();
  }

  onStep('readiness');
  const ready = await fetcher(base + '/readyz', {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  if (!ready.ok || !(await ready.json()).ok) throw new Error('Hosted staging unavailable');

  onStep('issuance');
  const {pin} = generateCredentials('HE');
  await databaseAdapter(db).insertPass({
    adventureId,
    publicId: fixtureId,
    pinHash: hashPin(pin, pepper),
    source: 'internal',
  });

  const progress = '/v1/progress';
  async function recover() {
    const result = await request('/v1/pass/recover', 'POST', 200, {publicId: fixtureId, pin});
    if (!result.ok || !/^[A-Za-z0-9_-]{43}$/.test(result.token)) throw new Error('Invalid session response');
    return result.token;
  }

  onStep('first-recovery');
  const first = await recover();
  const initial = await request(progress, 'GET', 200, undefined, first);
  if (!initial.ok || initial.revision !== 0) throw new Error('Unexpected initial progress');

  onStep('save');
  const state = newSave(adventureId);
  state.revision = 1;
  state.puzzles.discovered.push('hosted-e2e');
  state.puzzles.completed.push('hosted-e2e');
  const saved = await request(progress, 'PUT', 200, {revision: 0, state}, first);
  if (!saved.ok || saved.revision !== 1) throw new Error('Unexpected save revision');
  await request(progress, 'PUT', 409, {revision: 0, state}, first);

  onStep('transfer');
  const second = await recover();
  if (second === first) throw new Error('Session did not rotate');
  await request(progress, 'GET', 401, undefined, first);
  await request(progress, 'PUT', 401, {revision: 1, state}, first);

  onStep('recovered-progress');
  const loaded = await request(progress, 'GET', 200, undefined, second);
  if (!loaded.ok || loaded.revision !== 1 || !isDeepStrictEqual(loaded.state, state)) {
    throw new Error('Recovered progress differs');
  }
}
