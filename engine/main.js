import {activeGame} from "../game-selection.js";
import {loadAdventure} from "./core/content.js";
import {createSaveStore} from "./core/state.js";
const params=new URLSearchParams(location.search);
const staging=params.get("backend")==="staging"||(!params.has("review")&&hasStagingSession());
function hasStagingSession(){
 try{return localStorage.getItem("hunt4:staging:session:"+activeGame)!==null;}catch{return false;}
}
const root=document.querySelector("#app");
try{
 const {game,content}=await loadAdventure(activeGame);
 const {store,analytics}=staging
  ? await (await import("./ui/staging-pass.js")).connectStagingPass(root,game)
  : {store:createSaveStore(game.id,{getItem:()=>null,setItem:()=>{}})};
 const {launchAdventure}=await import(new URL("../games/"+game.id+"/launch.js",import.meta.url));
 launchAdventure(root,{game,content,store,analytics,resume:staging});
}catch(error){
 root.replaceChildren();
 const main=document.createElement("main");main.className="loading";
 const h=document.createElement("h1");h.textContent="Unable to start adventure";
 const p=document.createElement("p");p.setAttribute("role","alert");p.textContent=error.message;
 main.append(h,p);root.append(main);console.error("Hunt adventure loading failed",error);
}
if("serviceWorker" in navigator && new URLSearchParams(location.search).get("review")!=="completed")navigator.serviceWorker.register(new URL("../service-worker.js",import.meta.url)).catch(console.error);
