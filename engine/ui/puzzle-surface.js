const surfaces='button,[role=button],.hit,canvas,svg,#dial,#board,#track,#game,#unlock,#keypad,.step,#reading,#dialDisplay,#display';
const selectable='input,textarea,[contenteditable]';

export function protectPuzzleSurface(document){
 if(document.querySelector('[data-hunt-puzzle-protection]'))return;
 const style=document.createElement('style');
 style.dataset.huntPuzzleProtection='';
 style.textContent=`
 :where(${surfaces}), :where(${surfaces}) * { user-select:none;-webkit-user-select:none;-webkit-touch-callout:none; }
 :is(${surfaces}) img { -webkit-user-drag:none; }
 :is(${selectable}), :is(${selectable}) * { user-select:text;-webkit-user-select:text;-webkit-touch-callout:default; }
 `;
 document.head.append(style);
 document.addEventListener('selectstart',event=>{
  const target=event.target.closest?event.target:event.target.parentElement;
  if(target?.closest(surfaces)&&!target.closest(selectable))event.preventDefault();
 });
 document.addEventListener('dragstart',event=>{
  if(event.target.closest?.('img')&&event.target.closest(surfaces))event.preventDefault();
 });
}
