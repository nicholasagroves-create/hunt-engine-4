import {createSaveStore} from './state.js';
const valid=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(v);
export function createPassSaveStore({gameId,passId,storage=globalThis.localStorage}){
 if(!valid(gameId)||!valid(passId)||!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('Pass storage unavailable');
 const prefix='hunt4:pass:'+encodeURIComponent(passId)+':';
 return createSaveStore(gameId,{getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,value)});
}
