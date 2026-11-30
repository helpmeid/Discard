(() => {
  "use strict";
  const INTERVAL = 5000, SNOOZE = 5 * 60 * 1000;
  const runningScript = document.querySelector('script[src*="app.js?v="]');
  const current = document.documentElement.dataset.discardVersion || (runningScript && new URL(runningScript.src).searchParams.get("v"));
  const versionParts = v => /^\d+\.\d+\.\d+$/.test(v || "") ? v.split(".").map(Number) : null;
  function newer(a,b) {
    const x=versionParts(a),y=versionParts(b);
    if(!x||!y)return false;
    for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];
    return false;
  }
  if(!versionParts(current))return;
  const rawBase="https://raw.githubusercontent.com/helpmeid/Discard/";
  const localLoader=location.protocol==="file:"||document.baseURI.startsWith(rawBase);
  let releaseRef=null,lastIndexCheck=0,lastApiCheck=0;
  let available=null, deferredVersion=null, deferredUntil=0, pending=false, lastCheck=0, controller=null, refreshing=false;
  try{
    const saved=JSON.parse(sessionStorage.getItem("discard-update-snooze")||"null");
    if(saved&&newer(saved.version,current)&&Number.isFinite(saved.until)){deferredVersion=saved.version;deferredUntil=saved.until;}
  }catch{}
  const style=document.createElement("style");
  style.textContent = '#discardUpdateNotice{position:fixed;z-index:2147483646;top:12px;right:12px;width:min(365px,calc(100vw - 24px));padding:16px;border:1px solid var(--line,#cbd5e1);border-radius:16px;box-shadow:0 10px 38px #0004;background:var(--white,#fff);color:var(--ink,#23303c);font:14px/1.4 system-ui,sans-serif;text-align:left}#discardUpdateNotice[hidden]{display:none!important}#discardUpdateNotice h3{margin:0 0 5px;font-size:16px;font-weight:750;color:inherit}#discardUpdateNotice p{margin:0 0 12px;color:var(--muted,#64748b);font-size:13px}#discardUpdateNotice .du-actions{display:flex;gap:8px;flex-wrap:wrap}#discardUpdateNotice button{flex:1;min-width:105px;padding:10px;border:1px solid var(--line,#cbd5e1);border-radius:9px;cursor:pointer;font:600 13px system-ui;background:var(--field,#f4f6f8);color:var(--ink,#23303c)}#discardUpdateNotice button.du-primary{background:var(--green,#245c48);color:#fff;border-color:transparent}#discardUpdateNotice button:focus-visible{outline:2px solid #2685ee;outline-offset:2px}#discardUpdateNotice button:disabled{opacity:.6;cursor:wait}';
  document.head.append(style);
  const notice=document.createElement("section");
  notice.id="discardUpdateNotice";notice.hidden=true;
  notice.setAttribute("role","region");notice.setAttribute("aria-label","Discard update");
  notice.innerHTML='<h3>A new Discard update is ready</h3><p id="duDescription" role="status" aria-live="polite"></p><div class="du-actions"><button type="button" class="du-primary" id="duRefresh">Refresh now</button><button type="button" id="duLater">Later</button></div>';
  document.body.append(notice);
  const desc=notice.querySelector("#duDescription"),refresh=notice.querySelector("#duRefresh"),later=notice.querySelector("#duLater");
  const status=document.createElement("span");status.style.cssText="display:block;font-size:11px;color:var(--muted,#64748b);margin-top:5px";
  status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const manual=document.createElement("button");manual.type="button";manual.className="profile-btn";manual.textContent="Check for updates";
  const logClose=document.querySelector("#updateLogClose");
  if(logClose){logClose.before(manual,status);manual.style.marginBottom="6px";}
  function show(force=false){
    if(!available||!newer(available,current))return;
    if(!force&&deferredVersion===available&&Date.now()<deferredUntil)return;
    if(!force&&!notice.hidden)return;
    desc.textContent="Version "+available+" is available (you're on "+current+"). Refresh to install it. Your current call or game may be interrupted.";
    notice.hidden=false;
  }
  later.addEventListener("click",()=>{
    deferredVersion=available;deferredUntil=Date.now()+SNOOZE;
    try{sessionStorage.setItem("discard-update-snooze",JSON.stringify({version:deferredVersion,until:deferredUntil}));}catch{}
    notice.hidden=true;
    status.textContent="Update "+available+" postponed for 5 minutes.";
  });
  refresh.addEventListener("click",()=>{
    if(refreshing||!available)return;
    refreshing=true;refresh.disabled=later.disabled=true;
    desc.textContent="Refreshing Discard…";
    try{sessionStorage.removeItem("discard-update-snooze");}catch{}
    // A unique document URL bypasses a stale browser/CDN copy of index.html.
    // Keep existing query parameters and hash; the app's versioned scripts load normally.
    if(localLoader){
      try{if(releaseRef)sessionStorage.setItem("discard-loader-release-ref",releaseRef);}catch{}
      location.reload();return;
    }
    const url=new URL(location.href);
    url.searchParams.set("_discard_update",available+"-"+Date.now());
    location.replace(url.href);
  });
  async function check(force=false){
    if(refreshing||pending||(!force&&document.hidden))return;
    if(!force&&Date.now()-lastCheck<2000)return;
    pending=true;lastCheck=Date.now();manual.disabled=true;
    if(force)status.textContent="Checking for updates…";
    controller=new AbortController();
    const timeout=setTimeout(()=>controller?.abort(),12000);
    try{
      let deployed=null, candidateRef=null;
      async function request(url,asJson=false){
        const u=new URL(url);u.searchParams.set("_discard_check",String(Date.now()));
        const res=await fetch(u.href,{cache:"no-store",credentials:"omit",signal:controller.signal});
        if(!res.ok)throw Error("Update check failed");
        return asJson?res.json():res.text();
      }
      async function readIndex(url){
        const doc=new DOMParser().parseFromString(await request(url),"text/html");
        const src=doc.querySelector('script[src*="app.js?v="]')?.getAttribute("src");
        return src?new URL(src,url).searchParams.get("v"):null;
      }
      if(localLoader){
        // The release manifest is tiny and points at an immutable, complete source snapshot.
        try{
          const m=await request(rawBase+"main/release.json",true);
          if(versionParts(m.version)&&/^[a-f0-9]{40}$/.test(m.ref)){
            deployed=m.version;candidateRef=m.ref;
          }
        }catch{}
        // Compatibility: releases made without a manifest are still detected.
        if(force||!deployed||Date.now()-lastIndexCheck>=30000){
          lastIndexCheck=Date.now();
          try{const v=await readIndex(rawBase+"main/index.html");if(versionParts(v)&&(!deployed||newer(v,deployed))){deployed=v;candidateRef=null;}}catch{}
        }
        // Bypass the mutable raw branch cache with a real commit SHA periodically.
        // Keep API usage below the anonymous 60/hour limit for a single active client.
        if(Date.now()-lastApiCheck>=90000){
          lastApiCheck=Date.now();
          try{
            const info=await request("https://api.github.com/repos/helpmeid/Discard/commits/main",true);
            if(/^[a-f0-9]{40}$/.test(info.sha)){
              const v=await readIndex(rawBase+info.sha+"/index.html");
              if(versionParts(v)&&(!deployed||newer(v,deployed)||v===deployed&&!candidateRef)){deployed=v;candidateRef=info.sha;}
            }
          }catch{}
        }
      }else deployed=await readIndex(new URL("index.html",document.baseURI).href);
      if(!versionParts(deployed))throw Error("Version missing");
      if(newer(deployed,current)){
        if(!available||newer(deployed,available)){
          available=deployed;
          releaseRef=candidateRef;
          notice.hidden=true;
        }
        if(deployed===available&&candidateRef)releaseRef=candidateRef;
        show(force);
        status.textContent="Version "+available+" is available.";
      }else if(force){
        if(available)show(true);
        status.textContent=available?"Version "+available+" was detected.":"You're up to date ("+current+").";
      }
    }catch{
      if(force)status.textContent="Couldn't check for updates. Try again when connected.";
    }finally{clearTimeout(timeout);controller=null;pending=false;manual.disabled=false;}
  }
  manual.addEventListener("click",()=>check(true));
  // Remind when the snooze expires, even if a later poll temporarily fails.
  const tick=()=>{if(!document.hidden){show();check();}};
  setInterval(tick,INTERVAL);
  window.addEventListener("focus",tick);
  window.addEventListener("online",tick);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)tick();});
  // Remove the one-time cache-buster after loading, without triggering navigation.
  try{const url=new URL(location.href);if(url.searchParams.has("_discard_update")){url.searchParams.delete("_discard_update");history.replaceState(history.state,"",url.href);}}catch{}
  check();
})();