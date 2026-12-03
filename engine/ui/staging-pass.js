import {startPassAnalytics, observeProgress} from '../core/analytics.js';
import {passRequest} from '../core/staging-pass.js';
import {activePass, openStagingPass, recoverPass, redeemBetaPass} from '../core/staging-pass.js';

export async function connectStagingPass(root, game) {
  const gameId = game.id;
  const key = 'hunt4:staging:session:' + gameId;
  const storage = globalThis.localStorage;
  const locks = navigator.locks;
  if (!locks) throw new Error('This browser cannot safely open a staging adventure pass.');

  let release;
  let finish;
  const acquired = new Promise(resolve => { finish = resolve; });
  const lock = locks.request(key, {ifAvailable: true}, async entry => {
    finish(Boolean(entry));
    if (entry) await new Promise(resolve => { release = resolve; });
  });
  if (!await Promise.race([acquired, lock])) {
    throw new Error('This adventure is already open in another tab.');
  }

  const notice = document.createElement('p');
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:fixed;inset:auto 0 0;z-index:10000;margin:0;padding:.65rem;text-align:center;background:#10242d;color:white;pointer-events:none';
  notice.hidden = true;
  document.body.append(notice);
  let runtime;
  const withAnalytics = (session, recovered = false) => {
    const analytics = startPassAnalytics({game, passId:session.passId, token:session.token, storage,
      send:(batch, token) => passRequest('/v1/analytics', {method:'POST', body:batch, token})});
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

  return new Promise(resolve => {
    const main = document.createElement('main');
    main.className = 'loading';
    const heading = document.createElement('h1');
    heading.textContent = 'Recover your Adventure Pass';
    const form = document.createElement('form');
    const field = (labelText, options) => {
      const label = document.createElement('label');
      label.textContent = labelText;
      const input = document.createElement('input');
      Object.assign(input, options, {required: true});
      label.append(document.createElement('br'), input);
      form.append(label, document.createElement('br'));
      return input;
    };
    const id = field('Adventure Pass ID', {autocomplete: 'off', maxLength: 16});
    const pin = field('PIN', {type: 'password', inputMode: 'numeric', pattern: '[0-9]{4}', maxLength: 4});
    const submit = document.createElement('button');
    submit.className = 'primary-button';
    submit.textContent = 'Recover pass';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = previousError ?? '';
    form.append(submit, status);
    let activating = false;
    const activate = async (publicId, passPin, recovered = true) => {
      if (activating) throw new Error('An Adventure Pass is already being activated.');
      activating = true;
      try {
        const session = await recoverPass(publicId, passPin);
        runtime = await open(session);
        storage.setItem(key, JSON.stringify(session));
        return withAnalytics(session, recovered);
      } catch (error) {
        runtime?.stop();
        activating = false;
        throw error;
      }
    };
    main.append(heading, form, betaAccess({storage, key, activate, resolve}));
    root.replaceChildren(main);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      status.textContent = 'Recovering pass…';
      try {
        const store = await activate(id.value, pin.value);
        pin.value = '';
        resolve(store);
      } catch (error) {
        status.textContent = error.message;
        submit.disabled = false;
      }
    });
  });
}


function betaAccess({storage, key, activate, resolve}) {
  const pendingKey = key + ':beta-request';
  const section = document.createElement('details');
  const toggle = document.createElement('summary');
  toggle.textContent = 'Redeem an Access Code';
  const form = document.createElement('form');
  const label = document.createElement('label');
  label.textContent = 'Access Code';
  const input = document.createElement('input');
  input.required = true;
  input.maxLength = 64;
  input.autocomplete = 'off';
  label.append(document.createElement('br'), input);
  const submit = document.createElement('button');
  submit.className = 'primary-button';
  submit.textContent = 'Redeem code';
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  form.append(label, document.createElement('br'), submit, message);
  section.append(toggle, form);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    message.textContent = 'Redeeming access code…';
    try {
      let pending = storage.getItem(pendingKey);
      if (!pending) {
        pending = crypto.randomUUID();
        storage.setItem(pendingKey, pending);
      }
      const {publicId, pin} = await redeemBetaPass(input.value, pending);
      const pass = document.createElement('p');
      pass.textContent = 'Adventure Pass ID ' + publicId + ' · PIN ' + pin;
      const guidance = document.createElement('p');
      guidance.textContent = 'Save your Pass ID and PIN to recover your adventure later.';
      const begin = document.createElement('button');
      begin.type = 'button';
      begin.className = 'primary-button';
      begin.textContent = 'Activate Adventure Pass';
      form.replaceChildren(pass, guidance, begin, message);
      message.textContent = '';
      begin.addEventListener('click', async () => {
        begin.disabled = true;
        message.textContent = 'Activating pass…';
        try {
          const store = await activate(publicId, pin, false);
          try { storage.removeItem(pendingKey); } catch {}
          pass.textContent = '';
          resolve(store);
        } catch (error) {
          message.textContent = error.message;
          begin.disabled = false;
        }
      });
    } catch (error) {
      message.textContent = error.message;
      submit.disabled = false;
    }
  });
  return section;
}
