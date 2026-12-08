import {captureInstallation} from './ui/pwa-install.js';
import {activeGame} from "../game-selection.js";
import {loadAdventure} from "./core/content.js";
import {createSaveStore} from "./core/state.js";
const params=new URLSearchParams(location.search);
const ownerAcceptance=document.documentElement.hasAttribute("data-hunt-owner-acceptance");
const previewId=document.documentElement.dataset.huntOwnerAcceptance;
const ownerBuild=["rc3","beta-001"].includes(previewId)?previewId:"rc1";
const staging=!ownerAcceptance&&(document.documentElement.hasAttribute("data-hunt-beta")||params.get("backend")==="staging"||(!params.has("review")&&hasStagingSession()));
function hasStagingSession(){
 try{return localStorage.getItem("hunt4:staging:session:"+activeGame)!==null;}catch{return false;}
}
const root=document.querySelector("#app");
const installation=staging||ownerAcceptance?captureInstallation(window):null;
if(ownerAcceptance)installation.localOnly=ownerBuild.toUpperCase();
if(staging||ownerAcceptance){
 document.title=ownerAcceptance?`Lost Observatory ${ownerBuild.toUpperCase()}`:"Lost Observatory";
 document.querySelector('link[rel="apple-touch-icon"]').href=new URL("../games/lost-observatory/branding/apple-touch-icon.png",import.meta.url);
 installation.appName=document.title;
 const appleTitle=document.querySelector('meta[name="apple-mobile-web-app-title"]')??document.createElement("meta");
 appleTitle.name="apple-mobile-web-app-title";
 appleTitle.content=document.title;
 document.head.append(appleTitle);
 document.querySelector('link[rel="manifest"]').href=new URL("../manifest.staging.webmanifest",import.meta.url);
 const style=document.createElement("link");
 style.rel="stylesheet";
 style.href=new URL("./styles/pwa-install.css",import.meta.url);
 document.head.append(style);
}
if("serviceWorker" in navigator && params.get("review")!=="completed")navigator.serviceWorker.register(new URL("../service-worker.js",import.meta.url)).catch(console.error);
try{
 const {game,content}=await loadAdventure(activeGame);
 if(ownerAcceptance&&!installation.current().installed&&!localStorage.getItem(`hunt:owner-${ownerBuild}:install-dismissed`)){
  const {recommendInstallation}=await import("./ui/pwa-install.js");
  await recommendInstallation(root,installation);
  localStorage.setItem(`hunt:owner-${ownerBuild}:install-dismissed`,"1");
 }
 const localSave=ownerAcceptance ? {
  getItem:key=>localStorage.getItem(`owner-${ownerBuild}:`+key),
  setItem:(key,value)=>localStorage.setItem(`owner-${ownerBuild}:`+key,value),
 } : {getItem:()=>null,setItem:()=>{}};
 const {store,analytics}=staging
  ? await (await import("./ui/staging-pass.js")).connectStagingPass(root,game,installation)
  : {store:createSaveStore(game.id,localSave)};
 const {launchAdventure}=await import(new URL("../games/"+game.id+"/launch.js",import.meta.url));
 launchAdventure(root,{game,content,store,analytics,installation,resume:staging||ownerAcceptance});
}catch(error){
 root.replaceChildren();
 const main=document.createElement("main");main.className="loading";
 const h=document.createElement("h1");h.textContent="Unable to start adventure";
 const p=document.createElement("p");p.setAttribute("role","alert");p.textContent=error.message;
 main.append(h,p);root.append(main);console.error("Hunt adventure loading failed",error);
}
