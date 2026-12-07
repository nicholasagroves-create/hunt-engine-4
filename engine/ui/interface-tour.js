// Reusable, non-navigating spotlight walkthrough. Coordinates are in skin design units.
export function runInterfaceTour({stage,steps,width,height,onComplete}){
 const d=stage.ownerDocument;
 const overlay=d.createElement("div");
 overlay.setAttribute("role","button");overlay.setAttribute("aria-label","Continue interface tutorial");overlay.tabIndex=0;
 overlay.style.cssText="position:absolute;inset:0;z-index:2147483000;overflow:hidden;cursor:pointer;touch-action:manipulation;color:#fff0cf;font-family:Georgia,serif";
 const ring=d.createElement("div");
 ring.style.cssText="position:absolute;border:2px solid #f4d18a;border-radius:50%;box-shadow:0 0 0 200vmax rgba(0,0,0,.64),inset 0 0 12px #e9bd6277,0 0 12px #e9bd62;pointer-events:none;box-sizing:border-box";
 const copy=d.createElement("div");
 copy.style.cssText="position:absolute;left:8%;width:84%;text-align:center;text-shadow:0 2px 4px #000;font-size:clamp(17px,4.8vw,25px);line-height:1.4;pointer-events:none";
 const message=d.createElement("div"),hint=d.createElement("div");hint.textContent="Tap anywhere to continue";hint.style.cssText="font-size:.65em;opacity:.8;margin-top:1em;font-style:italic";
 hint.dataset.huntContinuePrompt='';
 const style=d.createElement('style');
 style.textContent=`[data-hunt-continue-prompt]{animation:hunt-continue-pulse 2s ease-in-out infinite alternate}
 @keyframes hunt-continue-pulse{from{opacity:.72}to{opacity:1}}
 @media(prefers-reduced-motion:reduce){[data-hunt-continue-prompt]{animation:none}}`;
 overlay.append(style);
 copy.append(message,hint);overlay.append(ring,copy);stage.append(overlay);
 let index=0,busy=false;
 function show(){
  const {bounds:b,text}=steps[index];const pad=8;
  ring.style.left=(b[0]-pad)/width*100+"%";ring.style.top=(b[1]-pad)/height*100+"%";
  ring.style.width=(b[2]-b[0]+2*pad)/width*100+"%";ring.style.height=(b[3]-b[1]+2*pad)/height*100+"%";
  copy.style.top=b[1]>height*.5?Math.max(8,b[1]/height*100-25)+"%":Math.min(70,b[3]/height*100+5)+"%";
  message.textContent=text;
  overlay.animate([{opacity:0},{opacity:1}],{duration:220,fill:"forwards"});
 }
 function advance(e){e.preventDefault();e.stopPropagation();if(busy)return;busy=true;
  overlay.animate([{opacity:1},{opacity:0}],{duration:160,fill:"forwards"}).finished.then(()=>{
   if(++index>=steps.length){overlay.remove();onComplete?.();return;}show();busy=false;
  });
 }
 overlay.addEventListener("click",advance);overlay.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")advance(e);});show();
}
