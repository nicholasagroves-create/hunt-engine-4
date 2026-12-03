import assert from 'node:assert/strict';
import test from 'node:test';
import {newSave} from '../../engine/core/state.js';
import {openStagingPass, recoverPass} from '../../engine/core/staging-pass.js';

const gameId = 'lost-observatory';
const session = {passId: 'LO-012345', token: 'a'.repeat(43)};
const makeStorage = () => {
  const data = new Map();
  return {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
};
const makeEvents = () => Object.assign(new EventTarget(), {setInterval, clearInterval});

test('an offline save survives reopening, then uploads and hydrates on a second device', async () => {
  const storage = makeStorage();
  let remote = {ok: true, adventureId: gameId, revision: 0, state: {}};
  let online = true;
  let uploaded;
  let retried;
  const retry = new Promise(resolve => { retried = resolve; });
  const saved = new Promise(resolve => { uploaded = resolve; });
  const request = async (_path, {method, body, token}) => {
    assert.equal(token, session.token);
    if (!online) throw new Error('Offline');
    if (method !== 'PUT') return remote;
    assert.equal(body.revision, remote.revision);
    remote = {...remote, revision: remote.revision + 1, state: body.state};
    return {ok: true, revision: remote.revision};
  };
  const open = (storage, events = makeEvents()) => openStagingPass({
    gameId, session, storage, events, request,
    onStatus: status => {
      if (status === 'saved') uploaded();
      if (status === 'retry') retried();
    },
  });
  const first = await open(storage);
  online = false;
  first.store.completePuzzle({puzzleId: 'observatory-entrance'});
  first.stop();

  const events = makeEvents();
  const reopened = await open(storage, events);
  assert.deepEqual(reopened.store.read().puzzles.completed, ['observatory-entrance']);
  await retry;
  await new Promise(resolve => setImmediate(resolve));
  online = true;
  events.dispatchEvent(new Event('online'));
  await saved;
  reopened.stop();

  const second = await open(makeStorage());
  assert.deepEqual(second.store.read(), remote.state);
  second.stop();
});

test('a pass for another adventure cannot open or hydrate this adventure', async () => {
  await assert.rejects(openStagingPass({
    gameId, session, storage: makeStorage(), events: makeEvents(),
    request: async () => ({ok: true, revision: 0, adventureId: 'other', state: {}}),
  }), /could not load progress/);
  await assert.rejects(openStagingPass({
    gameId, session, storage: makeStorage(), events: makeEvents(),
    request: async () => null,
  }), /session ended/);
});

test('recovery normalizes the ID and returns only the pass ID and current token', async () => {
  const recovered = await recoverPass(' lo012345 ', '4321', async (path, input) => {
    assert.equal(path, '/v1/pass/recover');
    assert.deepEqual(input, {method: 'POST', body: {publicId: session.passId, pin: '4321'}});
    return {ok: true, token: session.token, expiresAt: 'later'};
  });
  assert.deepEqual(recovered, session);
  await assert.rejects(recoverPass('LO012345', '4321', async () => null), /declined/);
});

test('a failed storage write leaves the save and upload journal unchanged', async () => {
  const storage = makeStorage();
  let rejectWrites = false;
  const guarded = {
    getItem: storage.getItem,
    setItem: (key, value) => {
      if (rejectWrites) throw new Error('quota');
      storage.setItem(key, value);
    },
  };
  const runtime = await openStagingPass({
    gameId, session, storage: guarded, events: makeEvents(), onStatus: () => {},
    request: async (_path, {method}) => {
      assert.notEqual(method, 'PUT');
      return {ok: true, adventureId: gameId, revision: 0, state: {}};
    },
  });
  try {
    rejectWrites = true;
    assert.throws(() => runtime.store.completePuzzle({puzzleId: 'p1'}), /could not be saved/);
    assert.deepEqual(runtime.store.read(), newSave(gameId));
  } finally {
    runtime.stop();
  }
});
