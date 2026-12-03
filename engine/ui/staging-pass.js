import {activePass, openStagingPass, recoverPass} from '../core/staging-pass.js';

export async function connectStagingPass(root, gameId) {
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
      return runtime.store;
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
    main.append(heading, form);
    root.replaceChildren(main);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      status.textContent = 'Recovering pass…';
      try {
        const session = await recoverPass(id.value, pin.value);
        runtime = await open(session);
        storage.setItem(key, JSON.stringify(session));
        pin.value = '';
        resolve(runtime.store);
      } catch (error) {
        runtime?.stop();
        status.textContent = error.message;
        submit.disabled = false;
      }
    });
  });
}
