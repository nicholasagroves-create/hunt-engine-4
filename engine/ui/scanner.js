// Acquire the camera on the initiating tap. Decode locally, including on Safari.
async function qrReader(video) {
 if (typeof globalThis.BarcodeDetector === "function") {
  try {
   const detector=new BarcodeDetector({formats:["qr_code"]});
   return async()=> (await detector.detect(video))[0]?.rawValue;
  } catch {}
 }
 const {default:decode}=await import("../vendor/jsQR.js");
 const canvas=video.ownerDocument.createElement("canvas");
 const context=canvas.getContext("2d",{willReadFrequently:true});
 let last=0;
 return now=>{
  if(now-last<120)return;
  last=now;
  const ratio=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));
  const width=Math.max(1,Math.round(video.videoWidth*ratio));
  const height=Math.max(1,Math.round(video.videoHeight*ratio));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  context.drawImage(video,0,0,width,height);
  return decode(context.getImageData(0,0,width,height).data,width,height)?.data;
 };
}

function cameraMessage(error) {
 if(["NotAllowedError","PermissionDeniedError","SecurityError"].includes(error.name))
  return "Camera access was denied or restricted. On iPhone, check Safari’s website Camera setting and your device restrictions. On Android, check this site’s Camera permission. Or enter the printed discovery code.";
 if(["NotFoundError","DevicesNotFoundError"].includes(error.name))
  return "No camera is available. Enter the printed discovery code.";
 return "Camera could not start. Close other apps using it and try again, or enter the printed discovery code.";
}

const CAMERA_ENABLED='hunt:scanner-camera-enabled';

export function rememberScannerCamera(){
 try{localStorage.setItem(CAMERA_ENABLED,'1');}catch{}
}

export async function canAutoStartCamera(){
 try{
  return localStorage.getItem(CAMERA_ENABLED)==='1'&&
   (await navigator.permissions?.query({name:"camera"}))?.state==='granted';
 }catch{return false;}
}

export function openCameraScanner(video,{onCode,onError,onInactive,onGranted}){
 let stream=null,reader,stopped=false,frame=0,started=false;
 function stop(){
  stopped=true;
  cancelAnimationFrame(frame);
  if(stream)for(const track of stream.getTracks())track.stop();
  stream=null;video.srcObject=null;
  window.removeEventListener("pagehide",inactive);
  document.removeEventListener("visibilitychange",onVisibility);
  document.removeEventListener("freeze",inactive);
 }
 function inactive(){if(!stopped){stop();onInactive?.();}}
 function onVisibility(){if(document.hidden)inactive();}
 async function scan(now){
  if(stopped)return;
  try{
   if(video.readyState>=2){
    const code=await reader(now);
    if(!stopped&&code){stop();onCode(code);return;}
   }
  }catch{
   if(!stopped){stop();onError("Could not read camera frames. Reopen the camera or enter the printed discovery code.");}
   return;
  }
  if(!stopped)frame=requestAnimationFrame(scan);
 }

 async function start(){
  if(started||stopped||document.hidden)return false;
  started=true;
  if(!navigator.mediaDevices?.getUserMedia)throw Error("Camera access is unavailable. Enter the printed discovery code.");
  window.addEventListener("pagehide",inactive,{once:true});
  document.addEventListener("visibilitychange",onVisibility);
  document.addEventListener("freeze",inactive,{once:true});
  video.playsInline=true;
  video.muted=true;
  try{
   const acquired=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
   if(stopped){for(const track of acquired.getTracks())track.stop();return false;}
   stream=acquired;
   onGranted?.();
   for(const track of acquired.getVideoTracks())track.addEventListener("ended",()=>{
    if(!stopped){stop();onError("Camera access ended. Reopen the camera or enter the printed discovery code.");}
   },{once:true});
   video.srcObject=stream;
   await video.play();
   if(stopped)return false;
   reader=await qrReader(video);
   if(stopped)return false;
   frame=requestAnimationFrame(scan);
   return true;
  }catch(error){
   if(stopped)return false;
   stop();
   throw Error(cameraMessage(error));
  }
 }
 return {start,stop};
}
