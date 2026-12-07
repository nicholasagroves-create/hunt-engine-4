export function installContext(browser, standalone) {
 const agent = browser.userAgent ?? '';
 const ios = /iPhone|iPad|iPod/i.test(agent) ||
  browser.platform === 'MacIntel' && browser.maxTouchPoints > 1;
 const platform = ios ? 'ios' : /Android/i.test(agent) ? 'android' : 'other';
 const embedded = /FBAN|FBAV|FB_IAB|FB4A|FBMD|Messenger|Instagram|Threads|TikTok|MicroMessenger|\bwv\b/i.test(agent);
 const browserFamily=embedded?'embedded':/Edg/i.test(agent)?'edge':/Firefox|FxiOS/i.test(agent)?'firefox':/Chrome|CriOS/i.test(agent)?'chrome':/Safari/i.test(agent)?'safari':'other_browser';
 return {platform, embedded, browserFamily, installed:Boolean(standalone || browser.standalone)};
}

export function captureInstallation(window) {
 let prompt;
 let installed = false;
 let confirmationReported=false;
 const listeners = new Set();
 const current = () => installContext(window.navigator,
  window.matchMedia('(display-mode: standalone)').matches);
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
  confirmed: () => installed,
  consumeConfirmation() {
   if(!installed||confirmationReported)return false;
   confirmationReported=true;
   return true;
  },
  listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  async install() {
   const event = prompt;
   prompt = undefined;
   if (!event) return;
   try {
    const result = await event.prompt();
    const choice = result?.outcome ? result : await event.userChoice;
    return choice?.outcome;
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
  add('⌂', 'Return to your home screen and tap Lost Observatory.');
 } else {
  add('⋮', 'Open the browser menu.');
  add('＋', 'Choose Install app or Add to Home screen, if available.');
 }
 return steps;
}

export function recommendInstallation(root, installation, {analytics, later=false}={}) {
 if (installation.current().installed) return Promise.resolve();
 const record=kind=>analytics?.event(kind,undefined,installation.current().browserFamily);
 record(later?'install_later_pressed':'install_screen_viewed');
 return new Promise(resolve => {
  const iPhoneGuide=installation.current().platform==='ios';
  const guide = element(later?'dialog':'main', '', 'hunt-install-guide hunt-install-panel');
  const inner = element('div');
  const artwork = '../../games/lost-observatory/branding/';
  const logo = element('img', '', 'hunt-install-logo');
  logo.alt = 'The Lost Observatory';
  logo.src = new URL(artwork+'logo-install.png', import.meta.url).href;
  const icon = element('img', '', 'hunt-install-app-icon');
  icon.alt = 'Lost Observatory app icon';
  icon.width = icon.height = 64;
  icon.src = new URL(artwork+'icon-192.png', import.meta.url).href;
  const install = element('button','Install App','hunt-install-primary');
  const next = element('button',later?'Return to gameplay':'Continue in browser','hunt-install-secondary');
  install.type=next.type='button';
  const details = element('div');
  const feedback=element('p');
  feedback.setAttribute('role','status');
  inner.append(logo,element('h1','Your adventure awaits'),
   element('p','Install The Lost Observatory for the best gameplay experience.'),
   ...(iPhoneGuide?[]:[install]),element('p','Free to install · No app store required','hunt-install-support'),
   feedback,details,element('p',installation.localOnly?`${installation.localOnly} uses a separate save on this device. For the full test, install first and start from its home-screen icon.`:'If asked after installation, choose I have an adventure pass and use your saved Adventure Pass ID and PIN.','hunt-install-support'),next);
  guide.append(inner);
  if(later){document.body.append(guide);guide.showModal();}
  else root.replaceChildren(guide);

  let instructions=false, confirmed=false;
  function showInstructions() {
   if(instructions)return;
   instructions=true;
   record('install_instructions_viewed');
   const context=installation.current();
   if(iPhoneGuide)details.append(element('h2','Add to Home Screen in Safari'));
   details.append(icon);
   if(context.embedded)details.append(externalBrowserGuide(context));
   if(!context.embedded||iPhoneGuide)details.append(manualSteps(context));
   if(!context.embedded && context.platform!=='ios'){
    details.append(element('p','If the option is missing, try opening this adventure in a supported browser.'));
   }
  }
  function refresh() {
   if(confirmed||!installation.confirmed?.())return;
   confirmed=true;
   if(installation.consumeConfirmation?.()??true)record('install_confirmed');
   install.disabled=true;
   feedback.textContent='Installation confirmed. Open Lost Observatory to begin.';
   details.replaceChildren();
   const steps=element('ol','','hunt-install-steps');
   for(const instruction of [
    'Return to your home screen.','Swipe up to open your list of apps.',
    'Find Lost Observatory.','Press and hold the icon, then select Add to Home or drag it onto your home screen.',
    'Tap the Lost Observatory icon to begin your adventure.'
   ]) steps.append(element('li',instruction));
   details.append(icon,steps,element('p','If the icon is already on your home screen, simply tap it. App menus vary by phone.'));
  }
  const unsubscribe=installation.listen(refresh);
  const finish=()=>{
   if(!later)record('install_continue_browser');
   unsubscribe();
   if(later)guide.remove();
   resolve();
  };
  next.addEventListener('click',finish,{once:true});
  guide.addEventListener('cancel',event=>{event.preventDefault();finish();},{once:true});
  install.addEventListener('click',async()=>{
   record('install_pressed');
   if(!installation.canPrompt()){showInstructions();return;}
   install.disabled=true;
   feedback.textContent='Waiting for your browser’s installation prompt…';
   try {
    const result=await installation.install();
    if(result==='dismissed'){
     record('install_prompt_dismissed');
     feedback.textContent='Installation was dismissed. You can continue in your browser.';
    } else if(!confirmed)feedback.textContent='Check your browser for installation status.';
   } catch {
    feedback.textContent='The installation prompt is unavailable.';
    showInstructions();
   } finally {install.disabled=confirmed;}
  });
  if(iPhoneGuide)showInstructions();
  refresh();
 });
}
