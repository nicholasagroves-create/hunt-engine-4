// Approved packets remain unchanged. Only the active same-origin frame can report completion.
export function mountHtmlPacket(host,{src,puzzleId,inventory=()=>[],onComplete=()=>{},onEvent=()=>{}}){
 const url=new URL(src,location.href);
 if(url.origin!==location.origin)throw Error("Packet must be same-origin");
 const frame=document.createElement("iframe");
 frame.title=puzzleId||"Adventure packet";
 frame.style.cssText="display:block;width:100%;height:100%;min-height:0;border:0;flex:1";
 frame.allow="autoplay";
 let completed=false;
 const sendInventory=()=>frame.contentWindow?.postMessage({type:"hunt:inventory-updated",rewardIds:inventory()},url.origin);
 function receive(event){
  if(event.origin!==url.origin||event.source!==frame.contentWindow||!frame.isConnected)return;
  const data=event.data;
  if(!data||typeof data!=="object")return;
  if(data.type==="hunt:inventory-request"){sendInventory();return;}
  if(data.type==="hunt:puzzle-completed"){
   if(completed||data.puzzleId!==puzzleId)return;
   onComplete(data);completed=true;return;
  }
  onEvent(data);
 }
 window.addEventListener("message",receive);
 frame.addEventListener("load",()=>{
  sendInventory();
  if(puzzleId==="observatory-entrance"){
   frame.contentWindow.addEventListener("lost-observatory:tutorial-complete",()=>{if(!completed&&frame.isConnected){onComplete({puzzleId});completed=true;}});
  }
 });
 const observer=new MutationObserver(()=>{if(!frame.isConnected){window.removeEventListener("message",receive);observer.disconnect();}});
 host.append(frame);observer.observe(document.body,{childList:true,subtree:true});frame.src=url.href;
 return frame;
}
