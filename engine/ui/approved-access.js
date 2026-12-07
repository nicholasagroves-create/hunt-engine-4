import {externalBrowserGuide} from './pwa-install.js';
import {redeemBetaPass} from '../core/staging-pass.js';

export function mountApprovedAccess(root, {storage, pendingKey, installation, recover, activate, error}) {
 const shell = document.createElement('main');
 shell.className = 'hunt-access-host';
 const message = document.createElement('p');
 message.className = 'hunt-access-message';
 message.setAttribute('role', 'status');
 const notify = text => { message.textContent = text; message.hidden = !text; };
 notify(error);
 const installed=installation.current().installed;
 const recoveryHelp=document.createElement('p');
 recoveryHelp.className='hunt-access-message';
 recoveryHelp.textContent='Already started in Safari or on another device? Enter your existing Adventure Pass ID and PIN to continue. If you played in Safari, connect to the internet there and let progress sync before recovering here.';
 const frame = document.createElement('iframe');
 frame.title = 'Adventure Access';
 frame.hidden = true;
 // Prevent interaction until the mock actions are replaced.
 frame.style.visibility = 'hidden';
 if (installation.current().embedded) shell.append(externalBrowserGuide(installation.current()));
 frame.addEventListener('load', () => {
  const access = frame.contentWindow;
  if (typeof access.show !== 'function' || typeof access.act !== 'function') {
   notify('Adventure Access could not load. Reload this page to try again.');
   return;
  }
  let pass;
  let busy = false;
  const originalAct = access.act;
  const actions = new Set(['entrance','recover','redeem','reveal','access','save']);
  // Bind to the unmodified prototype's lexical pass value. Only validated live credentials are used.
  const showPass = access.Function('livePass', 'pass = livePass; show("confirmation");');
  access.act = async action => {
   if (busy) return;
   notify('');
   if (action === 'purchase' || action === 'issue') { access.show('redeem'); return; }
   if (actions.has(action)) { originalAct(action); return; }
   busy = true;
   try {
    if (action === 'redeemSubmit') {
     const code = access.document.querySelector('#code').value;
     let pending = storage.getItem(pendingKey);
     if (!pending) {
      pending = crypto.randomUUID();
      storage.setItem(pendingKey, pending);
     }
     notify('Redeeming access code…');
     pass = await redeemBetaPass(code, pending);
     showPass({id:pass.publicId,pin:pass.pin});
    } else if (action === 'recoverSubmit') {
     const publicId = access.document.querySelector('#pid').value;
     const input = access.document.querySelector('#pin');
     const pin = input.value;
     input.value = '';
     notify('Recovering Adventure Pass…');
     await recover(publicId, pin);
    } else if (action === 'handoff' && pass) {
     notify('Activating Adventure Pass…');
     await activate(pass.publicId, pass.pin);
     pass = undefined;
    }
    notify('');
   } catch (error) {
    if (action === 'redeemSubmit' && error.message.startsWith('That access code is unavailable')) access.show('badcode');
    else if (action === 'recoverSubmit' && error.message.includes('Pass ID or PIN')) access.show('badpass');
    else notify(error.message);
   } finally { busy = false; }
  };
  if (error || installed) access.show('recover');
  frame.hidden = false;
  frame.style.visibility = '';
 }, {once:true});
 frame.src = new URL('../../games/lost-observatory/access/LO_ADVENTURE_ACCESS_PROTOTYPE_V8.html', import.meta.url).href;
 shell.append(frame);
 if(installed)shell.append(recoveryHelp);
 shell.append(message);
 root.replaceChildren(shell);
}
