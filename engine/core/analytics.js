import {batchSize, engineVersion} from './analytics-protocol.js';

const idleLimit = 60000;
const checkpoint = 15000;
const noop = () => {};

export function createAnalytics({storage, key, send, version = 1, platform = 'other',
 events = globalThis, document = globalThis.document, now = Date.now, uuid = () => crypto.randomUUID()} = {}) {
 const session = uuid();
 const queueKey = key + ':events';
 const stateKey = key + ':state';
 const read = (name, fallback) => JSON.parse(storage.getItem(name) ?? JSON.stringify(fallback));
 const write = (name, value) => storage.setItem(name, JSON.stringify(value));
 const safe = fn => (...args) => { try { return fn(...args); } catch {} };
 const previous = safe(() => read(stateKey, null))();
 let hidden = Boolean(document?.hidden);
 let paused = hidden;
 let started = Boolean(previous?.started);
 let playing = false;
 let attempt;
 let journal;
 let last = now();
 let activity = last;
 let accumulated = 0;
 let flight;
 let failures = 0;
 let retryAt = 0;

 const record = safe((kind, fields = {}, at = now()) => {
  const entry = {id: uuid(), session, kind, at, version, engine: engineVersion, platform, ...fields};
  const queue = read(queueKey, []);
  if (queue.length < 12000) write(queueKey, [...queue, entry]);
 });
 const identify = () => attempt ? {content: attempt.content, attempt: attempt.id} : {};
 const journalSample=(current,force=false)=>{
  if(!journal)return;
  if(!hidden){
   journal.ms+=Math.max(0,Math.min(current,activity+idleLimit,journal.last+checkpoint)-journal.last);
  }
  journal.last=current;
  if((force||!journal.frame.isConnected)&&journal.ms>0){
   record('journal_active_time',{content:journal.content,ms:Math.min(journal.ms,idleLimit)});
   journal.ms=0;
  }
  if(!journal.frame.isConnected)journal=undefined;
 };
 const sample = safe((force = false) => {
  const current = now();
  journalSample(current,force);
  const ms = Math.max(0, Math.min(current, activity + idleLimit, last + checkpoint) - last);
  if (playing && !hidden) accumulated += ms;
  if (force && accumulated > 0) {
   record('active_time', {...identify(), ms:Math.min(accumulated, idleLimit)});
   accumulated = 0;
  }
  last = current;
  if (playing && force) write(stateKey, {started: true, paused, at: current, session, ...identify()});
 });
 const flush = () => {
  if (flight || now() < retryAt) return flight;
  flight = Promise.resolve().then(async () => {
   const batch = read(queueKey, []).slice(0, batchSize);
   if (!batch.length) return;
   if (!(await send(batch))?.ok) throw Error('Analytics unavailable');
   const accepted = new Set(batch.map(event => event.id));
   write(queueKey, read(queueKey, []).filter(event => !accepted.has(event.id)));
   failures = 0;
   if (read(queueKey, []).length) events.setTimeout(flush, 0);
  }).catch(() => {
   failures++;
   retryAt = now() + Math.min(300000, checkpoint * 2 ** Math.min(failures - 1, 5));
  }).finally(() => { flight = undefined; });
  return flight;
 };
 const interact = () => { sample(); activity = now(); };
 const interrupt = detail => {
  sample(true);
  if (!paused && playing) record('session_interrupt', {...identify(), detail});
  hidden = paused = true;
  sample(true);
  void flush();
 };
 const resume = () => {
  if (paused && playing) record('session_resume', {...identify(), detail: 'visible'});
  hidden = paused = false;
  last = activity = now();
  if(journal)journal.last=last;
 };
 if (previous?.started) {
  if (!previous.paused) {
   const {content,attempt,session: previousSession} = previous;
   record('session_interrupt', {detail:'restart', session:previousSession, ...(content&&{content,attempt})}, previous.at);
  }
  record('session_resume', {detail: 'restart'});
 }
 document?.addEventListener('visibilitychange', () => document.hidden ? interrupt('background') : resume());
 const online = () => { retryAt = 0; void flush(); };
 events.addEventListener('online', online);
 events.addEventListener('pagehide', () => interrupt('pagehide'));
 events.addEventListener('pageshow', event => { if (event.persisted && !document?.hidden) resume(); });
 const observed = new WeakSet();
 const observe = safe(target => {
  if (!target || observed.has(target)) return;
  observed.add(target);
  for (const name of ['pointerdown', 'pointerup', 'keydown', 'input']) target.addEventListener(name, interact, true);
  if (target !== document) {
   target.defaultView?.addEventListener('error', onError, true);
   target.defaultView?.addEventListener('unhandledrejection', onRejection);
  }
 });
 const onError = event => record('technical_error', {detail: event.target?.tagName ? 'resource' : 'runtime'});
 events.addEventListener('error', onError, true);
 const onRejection = () => record('technical_error', {detail: 'runtime'});
 events.addEventListener('unhandledrejection', onRejection);
 observe(document);
 events.setInterval(() => { sample(true); void flush(); }, checkpoint);
 void flush();

 const submission = safe((outcome, content) => {
  if (!attempt || content && content !== attempt.content) return;
  interact();
  const fields={...identify(),...(attempt.replay&&{detail:'replay'})};
  record('puzzle_attempt',fields);
  if (outcome === 'correct' || outcome === 'incorrect') record('puzzle_' + outcome, fields);
  attempt.outcome = outcome;
 });
 return {
  observe,
  watchJournal: safe((frame,content)=>{
   journalSample(now(),true);
   observe(frame.contentDocument);
   activity=now();
   journal={frame,content,last:activity,ms:0};
   const current=journal;
   const finish=safe(()=>{
    observer?.disconnect();
    if(journal===current){journalSample(now(),true);journal=undefined;}
   });
   const Observer=frame.ownerDocument?.defaultView?.MutationObserver;
   const observer=Observer?new Observer(()=>{if(!frame.isConnected)finish();}):null;
   if(observer)observer.observe(frame.ownerDocument.documentElement,{childList:true,subtree:true});
   return finish;
  }),
  circuitRound: safe((detail,content)=>{
   if(attempt?.content===content)record('circuit_subround',{...identify(),detail});
  }),
  event: safe((kind, content, detail) => record(kind, {...(content && {content}), ...(detail && {detail})})),
  start: safe(() => {
   if (playing) return;
   if (!started) record('adventure_start');
   started = playing = true;
   last = activity = now();
   sample(true);
  }),
  open: safe((content, replay = false) => {
   if (attempt?.content === content && attempt.replay === replay) return;
   sample(true);
   attempt = {id: uuid(), content, replay};
   record(replay ? 'puzzle_replay' : 'puzzle_open', identify());
  }),
  submission,
  finish: safe((exit, requireCorrect = false, abandoned = false) => {
   if (!attempt) return;
   if (!exit && requireCorrect && attempt.outcome !== 'correct') submission('correct');
   sample(true);
   if(exit&&abandoned)record('puzzle_abandoned',{...identify(),...(attempt.replay&&{detail:'replay'})});
   record(exit ? 'puzzle_exit' : 'puzzle_complete', {...identify(), ...(attempt.replay && {detail:'replay'})});
   attempt = undefined;
  }),
  completeAdventure: safe(() => { sample(true); record('adventure_complete'); }),
  flush,
 };
}

export function startPassAnalytics({game, passId, token, storage, send}) {
 try {
  const agent = navigator.userAgent;
  const platform = /Android/i.test(agent) ? 'android' :
   /iPhone|iPad|iPod/i.test(agent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 ? 'ios' :
   /Windows|Macintosh|Linux|CrOS/i.test(agent) ? 'desktop' : 'other';
  return createAnalytics({storage, key: 'hunt4:analytics:' + game.id + ':' + passId,
   version: game.version, platform, send: batch => send(batch, token)});
 } catch { return {event:noop,start:noop,open:noop,submission:noop,finish:noop,completeAdventure:noop,observe:noop,flush:noop}; }
}

export function observeProgress(store, analytics) {
 if (!analytics) return store;
 const wrap = method => (...args) => {
  let before;
  try { before = store.read(); } catch {}
  const result = store[method](...args);
  if (before) try {
   const after = store.read();
   for (const id of after.puzzles.discovered) {
    if (!before.puzzles.discovered.includes(id)) analytics.event('puzzle_discover', id);
   }
   if (after.finale.completed && !before.finale.completed) analytics.completeAdventure();
  } catch {}
  return result;
 };
 return {...store, transact:wrap('transact'), discoverPuzzle:wrap('discoverPuzzle'), completePuzzle:wrap('completePuzzle')};
}
