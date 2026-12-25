/* Update the public files only. A fresh document always needs an explicit reload. */
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const sw=navigator.serviceWorker;
  const offline=message=>{
    window.liftOfflineStatus=message;
    const node=get('lift-pwa-status');
    if(node)node.textContent=message;
  };
  const status=(message,checking=false)=>{
    window.liftUpdateStatus=message;
    window.liftChecking=checking;
    if(get('update-status'))get('update-status').textContent=message;
    if(get('update-check'))get('update-check').disabled=checking;
    if(get('update-apply'))get('update-apply').hidden=!window.liftUpdateReady;
    if(get('update-notice'))get('update-notice').hidden=!window.liftUpdateReady;
  };
  const offer=()=>{
    window.liftUpdateReady=true;
    status('New files are ready. Finish your work, then apply the update.');
  };
  let registration,checking=false;
  const ready=()=>{
    if(!sw.controller)return;
    offline('Ready to use offline on this device.');
    sw.controller.postMessage?.('lift:version');
  };
  const error=()=>{
    checking=false;
    if(!sw?.controller)offline('Offline setup is incomplete. Reconnect and try again.');
    status('Could not finish the update. Reconnect and check again. Your saved records stay on this device.');
  };
  const watch=worker=>{
    if(!worker)return;
    status('Downloading the app for offline use…',true);
    worker.addEventListener('statechange',()=>{
      if(worker.state==='activated'){
        checking=false;ready();
        if(!window.liftUpdateReady)status('Offline files installed.');
      }
      if(worker.state==='redundant')error();
    });
  };
  window.liftApplyUpdate=()=>{
    if(!window.liftUpdateReady)return;
    if(!storageOK||protectedSave){status('Export a backup before reloading. This session has unsaved changes.');return}
    if(get('dialog')?.open){status('Finish or close the open form first.');return}
    if(confirm('Reload ProsperSeed with the new files? Saved records stay on this device.'))window.location.reload();
  };
  window.liftCheckUpdate=async()=>{
    if(checking)return;
    if(navigator.onLine===false){status('You’re offline. Reconnect to check for updates.');return}
    if(!registration){status('Reconnect and reopen ProsperSeed to complete offline setup.');return}
    checking=true;status('Checking for updates…',true);
    try{
      await registration.update();
      if(!registration.installing&&!registration.waiting){
        if(window.liftUpdateReady)offer();else status('No newer version found.');
        checking=false;ready();
      }
    }catch{error()}
  };
  if(!window.isSecureContext||!sw||location.protocol==='file:'){
    offline('Offline installation requires a supported browser and an HTTPS website.');
    return;
  }
  offline('Preparing offline access. Stay connected for now.');
  sw.addEventListener('message',e=>{
    if(e.source===sw.controller&&e.data?.type==='lift:version'&&typeof e.data.version==='string'&&e.data.version!==LIFT_COACH_VERSION)offer();
  });
  sw.addEventListener('controllerchange',ready);
  sw.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
    registration=reg;watch(reg.installing);
    reg.addEventListener('updatefound',()=>watch(reg.installing));
    ready();sw.ready.then(ready);
  }).catch(()=>{if(sw.controller)ready();else error()});
})();

