export function mountFloorplanHint(document){
 const detail=document.querySelector('.detail');
 const scroll=detail?.querySelector('.reader-scroll');
 if(!scroll)return;
 const article=scroll.querySelector('article');
 const view=document.defaultView;
 const hint=document.createElement('div');
 hint.className='hunt-floorplan-hint';
 hint.textContent='Scroll down to view map ↓';
 hint.hidden=true;
 const style=document.createElement('style');
 style.textContent=`
 .hunt-floorplan-hint{position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:max-content;
 max-width:100%;z-index:1;pointer-events:none;text-align:center;background:#2a1a0eee;color:#ffe3a3;
 border-radius:5px;padding:.22em .55em;font:clamp(11px,3cqw,15px) Georgia,serif;
 animation:hunt-map-pulse 2s ease-in-out infinite alternate}
 .hunt-floorplan-hint[hidden]{display:none}
 @keyframes hunt-map-pulse{from{opacity:.75}to{opacity:1}}
 @media(prefers-reduced-motion:reduce){.hunt-floorplan-hint{animation:none}}
 `;
 document.head.append(style);
 detail.append(hint);

 function update(){
  const button=article.querySelector('.floor-button');
  const bottom=Math.min(scroll.getBoundingClientRect().bottom,view.innerHeight);
  const hidden=detail.hidden||scroll.hidden||!button?.getClientRects().length||
   button.getBoundingClientRect().top<bottom;
  if(hint.hidden!==hidden)hint.hidden=hidden;
 }
 scroll.addEventListener('scroll',update,{passive:true});
 const observer=new view.MutationObserver(update);
 observer.observe(detail,{attributes:true,subtree:true,childList:true,attributeFilter:['hidden','class']});
 const size=new view.ResizeObserver(update);
 size.observe(scroll);
 size.observe(article);
 update();
}
