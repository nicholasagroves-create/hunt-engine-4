import {createCloudSync} from './cloud-sync.js';
import {createPassSaveStore} from './pass-storage.js';
import {attachSyncTriggers} from './sync-triggers.js';

const endpoint = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname ?? '')
  ? 'http://127.0.0.1:3016' : 'https://hunt-staging.onrender.com';
const passPattern = /^[A-Z]{2,8}-\d{6}$/;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function warmStaging() {
  void fetch(endpoint + '/readyz', {
    cache:'no-store', credentials:'omit', mode:'no-cors', redirect:'error', signal:AbortSignal.timeout(75000),
  }).catch(() => {});
}

export async function passRequest(path, {method = 'GET', token, body} = {}) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  if (body) headers['content-type'] = 'application/json';
  let response;
  try {
    response = await fetch(endpoint + path, {
      method, headers, body: body && JSON.stringify(body), cache: 'no-store',
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(path.startsWith('/v1/pass/') ? 75000 : 8000),
    });
  } catch {
    throw new Error('Could not reach adventure storage.');
  }
  if (response.status === 401) return null;
  if (response.status === 409 || response.status === 422) return {ok: false};
  if (!response.ok) throw new Error('Adventure storage is unavailable.');
  return response.json();
}

export async function redeemBetaPass(code, requestId, request = passRequest) {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,64}$/.test(normalized)) throw new Error('Enter your access code.');
  const result = await request('/v1/pass/redeem-beta', {
    method: 'POST', body: {code: normalized, requestId},
  });
  if (!result?.ok || !passPattern.test(result.publicId) || !/^\d{4}$/.test(result.pin)) {
    throw new Error('That access code is unavailable. Check the code and try again.');
  }
  return {publicId: result.publicId, pin: result.pin};
}

export async function recoverPass(publicId, pin, request = passRequest) {
  const passId = publicId.trim().toUpperCase().replace(/^([A-Z]{2,8})-?(\d{6})$/, '$1-$2');
  if (!passPattern.test(passId) || !/^\d{4}$/.test(pin)) {
    throw new Error('Enter your Adventure Pass ID and four-digit PIN.');
  }
  const session = await request('/v1/pass/recover', {method: 'POST', body: {publicId: passId, pin}});
  if (!session?.ok || !tokenPattern.test(session.token)) throw new Error('Pass ID or PIN was declined.');
  return {passId, token: session.token};
}

export function activePass(storage, key) {
  const value = JSON.parse(storage.getItem(key) ?? 'null');
  return passPattern.test(value?.passId) && tokenPattern.test(value?.token) ? value : null;
}

export async function openStagingPass({
  gameId, session, storage, request = passRequest, events = globalThis, onStatus,
}) {
  const {passId, token} = session;
  const key = 'hunt4:staging:progress:' + gameId + ':' + passId;
  const read = () => JSON.parse(storage.getItem(key) ?? '{"save":null,"sync":null}');
  const write = value => storage.setItem(key, JSON.stringify(value));
  const load = () => request('/v1/progress', {token});
  let remote;
  try {
    remote = await load();
  } catch (error) {
    if (!read().sync) throw error;
  }
  const local = read();
  if (remote === null) throw new Error('This session ended. Recover your pass to continue.');
  if (remote !== undefined) {
    const {state, revision} = remote;
    if (!remote.ok || remote.adventureId !== gameId || !Number.isSafeInteger(revision) || revision < 0 || !state ||
        (Object.keys(state).length ? state.gameId !== gameId : revision !== 0)) {
      throw new Error('This pass could not load progress for this adventure.');
    }
    if (!local.sync?.pending) {
      write({...local, save: Object.keys(state).length ? state : null, sync: {revision, pending: null}});
    }
  }

  // Commit the local save and its upload journal in the same storage write.
  let stagedSave;
  let stopped = false;
  const sync = createCloudSync({
    storage: {
      getItem: () => JSON.stringify(read().sync),
      setItem: (_key, json) => {
        if (stopped) throw new Error('Adventure storage is closed.');
        const record = read();
        write({save: stagedSave ?? record.save, sync: JSON.parse(json)});
      },
    },
    key,
    load,
    upload: body => request('/v1/progress', {method: 'PUT', token, body}),
  });
  const triggers = attachSyncTriggers({
    sync: {
      stage: sync.stage,
      async flush() {
        const result = await sync.flush();
        if (!stopped) onStatus(result.status);
      },
    },
    events,
    onError: () => { if (!stopped) onStatus('retry'); },
  });
  try {
    const store = createPassSaveStore({
      gameId, passId,
      storage: {
        getItem: () => {
          const save = read().save;
          return save === null ? null : JSON.stringify(save);
        },
        setItem: (_key, json) => {
          stagedSave = JSON.parse(json);
          try { triggers.stage(stagedSave); } finally { stagedSave = undefined; }
        },
      },
    });
    return {store, stop() {
      stopped = true;
      triggers.stop();
    }};
  } catch (error) {
    triggers.stop();
    throw error;
  }
}
