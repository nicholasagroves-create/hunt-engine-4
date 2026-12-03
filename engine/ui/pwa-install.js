export function installContext(browser, standalone) {
 const agent = browser.userAgent ?? '';
 const ios = /iPhone|iPad|iPod/i.test(agent) ||
  browser.platform === 'MacIntel' && browser.maxTouchPoints > 1;
 const platform = ios ? 'ios' : /Android/i.test(agent) ? 'android' : 'other';
 const embedded = /FBAN|FBAV|FB_IAB|FB4A|FBMD|Messenger|Instagram|Threads|TikTok|MicroMessenger|\bwv\b/i.test(agent);
 return {platform, embedded, installed:Boolean(standalone || browser.standalone)};
}

export function captureInstallation(window) {
 let prompt;
 let installed = false;
 const listeners = new Set();
 const current = () => installContext(window.navigator,
  installed || window.matchMedia('(display-mode: standalone)').matches);
 const update = () => listeners.forEach(listener => listener());
 window.addEventListener('beforeinstallprompt', event => {
  if (current().embedded || current().installed) return;
  event.preventDefault();
  prompt = event;
  update();
 });
 window.addEventListener('appinstalled', () => {
  prompt = undefined;
  installed = true;
  update();
 });
 return {
  current,
  canPrompt: () => Boolean(prompt),
  listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  async install() {
   const event = prompt;
   prompt = undefined;
   if (!event) return;
   try {
    const result = await event.prompt();
    const choice = result ?? await event.userChoice;
    if (choice?.outcome === 'accepted') installed = true;
   } finally { update(); }
  },
 };
}

function element(tag, text, className) {
 const node = document.createElement(tag);
 if (text) node.textContent = text;
 if (className) node.className = className;
 return node;
}

export function externalBrowserGuide(context) {
 const destination = context.platform === 'ios' ? 'Safari' : 'Chrome or your usual browser';
 const guide = element('aside', '', 'hunt-install-guide hunt-install-embedded');
 const text = 'Open the app menu (⋯) and choose Open in browser. You can also copy this link and open it in ' + destination + '.';
 guide.append(element('p', text));
 const button = element('button', 'Copy adventure link');
 button.type = 'button';
 const link = new URL('../../?backend=staging', import.meta.url);
 const status = element('span');
 status.setAttribute('role', 'status');
 button.addEventListener('click', async () => {
  try {
   await navigator.clipboard.writeText(link.href);
   status.textContent = 'Link copied.';
  } catch {
   const input = element('input');
   input.value = link.href;
   input.readOnly = true;
   input.setAttribute('aria-label', 'Adventure link');
   button.replaceWith(input);
   input.select();
   status.textContent = 'Copy this link into your browser.';
  }
 });
 guide.append(button, status);
 return guide;
}

function manualSteps(context) {
 const steps = element('ol', '', 'hunt-install-steps');
 const add = (symbol, text) => {
  const item = element('li');
  const icon = element('span', symbol);
  icon.setAttribute('aria-hidden', 'true');
  item.append(icon, element('span', text));
  steps.append(item);
 };
 if (context.platform === 'ios') {
  add('↑', 'In Safari, tap Share.');
  add('＋', 'Choose Add to Home Screen.');
  add('✓', 'Turn on Open as Web App if shown, then tap Add.');
 } else {
  add('⋮', 'Open the browser menu.');
  add('＋', 'Choose Install app or Add to Home screen, if available.');
 }
 return steps;
}

export function recommendInstallation(root, installation) {
 if (installation.current().installed) return Promise.resolve();
 return new Promise(resolve => {
  const guide = element('main', '', 'hunt-install-guide hunt-install-panel');
  const inner = element('div');
  const icon = element('img');
  icon.alt = '';
  icon.width = icon.height = 56;
  icon.src = new URL('../../icon-192.png', import.meta.url).href;
  const actions = element('div');
  const details = element('div');
  inner.append(icon, element('h1', 'Install Hunt'), element('p', 'Recommended for easy access and offline play.'),
   actions, details, element('p', 'Keep your Adventure Pass ID and PIN. If Hunt asks for them after installation, choose I have an adventure pass.'));
  guide.append(inner);
  root.replaceChildren(guide);

  const show = () => {
   const {installed, embedded} = installation.current();
   actions.replaceChildren();
   details.replaceChildren();
   if (embedded) details.append(externalBrowserGuide(installation.current()));
   else if (installed) details.append(element('p', 'Open Hunt from your Home Screen, or continue here.'));
   else if (installation.canPrompt()) {
    const install = element('button', 'Install Hunt', 'primary-button');
    install.type = 'button';
    install.addEventListener('click', async () => {
     install.disabled = true;
     try { await installation.install(); } catch {}
    });
    actions.append(install);
   } else details.append(manualSteps(installation.current()));
   const next = element('button', 'Continue in browser', 'primary-button');
   next.type = 'button';
   next.addEventListener('click', () => { unsubscribe(); resolve(); }, {once:true});
   actions.append(next);
  };
  const unsubscribe = installation.listen(show);
  show();
 });
}
