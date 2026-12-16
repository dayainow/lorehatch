import { desktop } from './platform.mjs';
let promptEvent=null;
let registration=null,offeredWorker=null,pendingUpdate=null,reloading=false;
export const installed=()=>!!desktop||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export function installationAvailable(){return !!promptEvent;}
export async function installApp(){
 if(!promptEvent)return false;
 const event=promptEvent;promptEvent=null;await event.prompt();await event.userChoice;return true;
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;window.dispatchEvent(new Event('lorehatch-install-ready'));});
window.addEventListener('appinstalled',()=>{promptEvent=null;window.dispatchEvent(new Event('lorehatch-installed'));});
function reloadOnce(){
 if(reloading)return;
 reloading=true;location.reload();
}
export function applyUpdate(mayReload=()=>true){
 if(reloading)return true;
 if(!registration||!offeredWorker||!mayReload())return false;
 // A peer may already have activated the worker that this page offered.
 // Reload only in response to this page's explicit request, after saving.
 if(navigator.serviceWorker.controller===offeredWorker){reloadOnce();return true;}
 if(registration.waiting!==offeredWorker)return false;
 if(pendingUpdate?.worker===offeredWorker)return true;
 pendingUpdate={worker:offeredWorker,mayReload};
 try{offeredWorker.postMessage({type:'SKIP_WAITING'});}
 catch{pendingUpdate=null;return false;}
 return true;
}
export async function registerApp(){
 if(desktop||!('serviceWorker' in navigator))return;
 try{
  registration=await navigator.serviceWorker.register(new URL('../service-worker.js',import.meta.url),{updateViaCache:'none'});
  const ready=()=>{
   const waiting=registration.waiting;
   if(!waiting||waiting===offeredWorker||!navigator.serviceWorker.controller)return;
   offeredWorker=waiting;window.dispatchEvent(new Event('lorehatch-update-ready'));
  };
  const watchInstalling=()=>registration.installing?.addEventListener('statechange',ready);
  registration.addEventListener('updatefound',watchInstalling);
  watchInstalling();ready();
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   const request=pendingUpdate;pendingUpdate=null;
   if(request&&navigator.serviceWorker.controller===request.worker&&request.mayReload())reloadOnce();
  });
 }catch{window.dispatchEvent(new Event('lorehatch-offline-unavailable'));}
}
