import {mountApprovedAccess} from './approved-access.js';
import {externalBrowserGuide, recommendInstallation} from './pwa-install.js';
import {startPassAnalytics, observeProgress} from '../core/analytics.js';
import {passRequest, warmStaging} from '../core/staging-pass.js';
import {activePass, openStagingPass, recoverPass} from '../core/staging-pass.js';

export async function connectStagingPass(root, game, installation) {
  const gameId = game.id;
  const key = 'hunt4:staging:session:' + gameId;
  let storage;
  try { storage = globalThis.localStorage; } catch {}
  const locks = navigator.locks;
  if (!storage || !locks) {
    const guide = externalBrowserGuide(installation.current());
    const heading = document.createElement('h1');
    heading.textContent = 'Open Lost Observatory in your browser';
    guide.prepend(heading);
    root.replaceChildren(guide);
    return new Promise(() => {});
  }

  let release;
  let finish;
  const acquired = new Promise(resolve => { finish = resolve; });
  const waitForLock = new AbortController();
  const deadline = setTimeout(() => waitForLock.abort(), 1500);
  const lock = locks.request(key, {signal:waitForLock.signal}, async () => {
    clearTimeout(deadline);
    finish(true);
    await new Promise(resolve => { release = resolve; });
  });
  try {
    await Promise.race([acquired, lock]);
  } catch (error) {
    if (waitForLock.signal.aborted) throw new Error('This adventure is already open in another tab.');
    throw error;
  } finally { clearTimeout(deadline); }

  const notice = document.createElement('p');
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:fixed;inset:auto 0 0;z-index:10000;margin:0;padding:.65rem;text-align:center;background:#10242d;color:white;pointer-events:none';
  notice.hidden = true;
  document.body.append(notice);
  let runtime;
  const withAnalytics = (session, recovered = false) => {
    const analytics = startPassAnalytics({game, passId:session.passId, token:session.token, storage,
      send:(batch, token) => passRequest('/v1/analytics', {method:'POST', body:batch, token})});
    const context=installation.current(), modeKey=key+':browser-install-intent:'+session.passId;
    if(context.installed)analytics.event('installed_app_launched',undefined,context.browserFamily);
    const start=analytics.start;
    let browserMode=false;
    analytics.start=()=>{
      if(!context.installed&&!browserMode){
        browserMode=true;
        analytics.event('browser_gameplay',undefined,context.browserFamily);
      }
      start();
    };
    try {
      const previousIntent=Number(storage.getItem(modeKey));
      if(context.installed&&previousIntent&&Date.now()-previousIntent<86400000){
        storage.removeItem(modeKey);
        analytics.event('install_transition',undefined,context.browserFamily);
      }
    } catch {}
    const record=analytics.event;
    analytics.event=(kind,content,detail)=>{
      if(kind==='install_pressed')try { storage.setItem(modeKey,String(Date.now())); } catch {}
      record(kind,content,detail);
    };
    if (recovered) analytics.event('session_recover');
    return {store:observeProgress(runtime.store, analytics), analytics};
  };
  const open = session => openStagingPass({
    gameId, session, storage,
    onStatus(status) {
      const message = {
        retry: 'Progress saved on this device. Sync will retry.',
        blocked: 'Progress saved on this device. Reload to recover your pass or check for a newer save.',
      }[status];
      notice.textContent = message ?? '';
      notice.hidden = !message;
    },
  });
  addEventListener('pagehide', () => {
    runtime?.stop();
    release();
  }, {once: true});
  addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });

  let previousError;
  try {
    const session = activePass(storage, key);
    if (session) {
      runtime = await open(session);
      return withAnalytics(session);
    }
  } catch (error) {
    previousError = error.message;
  }

  warmStaging();
  return new Promise(resolve => {
    const pendingKey = key + ':beta-request';
    async function authorize(publicId, pin) {
      const session = await recoverPass(publicId, pin);
      runtime = await open(session);
      try {
        storage.setItem(key, JSON.stringify(session));
      } catch (error) {
        runtime.stop();
        throw error;
      }
      return session;
    }
    mountApprovedAccess(root, {
      storage, pendingKey, installation, error:previousError,
      async recover(publicId, pin) {
        resolve(withAnalytics(await authorize(publicId, pin), true));
      },
      async activate(publicId, pin) {
        const session = await authorize(publicId, pin);
        try { storage.removeItem(pendingKey); } catch {}
        if (installation.current().installed) {
          resolve(withAnalytics(session));
          return;
        }
        // Save the session and yield the tab lock before another app window opens.
        const {analytics}=withAnalytics(session);
        runtime.stop();
        runtime = undefined;
        release();
        await lock;
        await recommendInstallation(root, installation,{analytics});
        void analytics.flush();
        location.reload();
      },
    });
  });
}
