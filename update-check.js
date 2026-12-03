(() => {
  "use strict";
  const INTERVAL = 10000, SNOOZE = 5 * 60 * 1000;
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
  let prepared=null,available=null,published=null, deferredVersion=null, deferredUntil=0, pending=false, lastCheck=0, controller=null, refreshing=false;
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
  notice.innerHTML='<h3>A new Discard update is ready</h3><p id="duDescription" role="status" aria-live="polite"></p><div class="du-actions"><button type="button" class="du-primary" id="duRefresh">Install update</button><button type="button" id="duLater">Later</button></div>';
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
    desc.textContent="Version "+available+" is available (you’re on "+current+"). "+(prepared?.ref===published?.ref?"Ready to install.":"Install to download and verify the update.")+" Your current call or game may be interrupted.";
    notice.hidden=false;
  }
  later.addEventListener("click",()=>{
    deferredVersion=available;deferredUntil=Date.now()+SNOOZE;
    try{sessionStorage.setItem("discard-update-snooze",JSON.stringify({version:deferredVersion,until:deferredUntil}));}catch{}
    notice.hidden=true;
    status.textContent="Update "+available+" postponed for 5 minutes.";
  });
  const validRef=r=>typeof r==="string"&&/^[a-f0-9]{40}$/.test(r);
  async function prepare(m){
    if(!validRef(m.ref)||!versionParts(m.version))throw Error("Invalid published release");
    const base=rawBase+m.ref+"/",abort=new AbortController(),deadline=setTimeout(()=>abort.abort(),180000);
    const fetchText=async path=>{let error;for(let attempt=0;attempt<2&&!abort.signal.aborted;attempt++){try{const response=await fetch(base+path,{cache:attempt?"reload":"default",credentials:"omit",signal:abort.signal});if(!response.ok)throw Error(path+": HTTP "+response.status);const value=await response.text();if(!value.trim())throw Error(path+" is empty");return value;}catch(e){error=e;}}throw error||Error(path+": download cancelled");};
    try{
      let page=await fetchText("index.html");
      const version=page.match(/<script src="app\.js\?v=(\d+\.\d+\.\d+)"><\/script>/)?.[1];
      if(version!==m.version)throw Error("HTML version mismatch");
      const scripts=[...page.matchAll(/<script src="((?!https?:)[^"]+)"><\/script>/g)];
      const entries=scripts.map(x=>x[1].split("?")[0]);
      const styles=[...page.matchAll(/<link rel="stylesheet" href="((?!https?:)[^"]+)"/g)].map(x=>x[1].split("?")[0]);
      const files=[...new Set([...entries,...styles,"apex-racing.html"])];
      const content=new Map();let cursor=0,finished=0;
      await Promise.all(Array.from({length:Math.min(4,files.length)},async()=>{while(cursor<files.length){const path=files[cursor++];content.set(path,await fetchText(path));desc.textContent="Downloading Discard "+m.version+" · "+(++finished)+"/"+files.length+" files";}}));
      const actual=content.get("app.js")?.match(/const APP_VERSION\s*=\s*["']([^"']+)/)?.[1];
      if(actual!==version||!entries.includes("update-check.js"))throw Error("App version mismatch");
      for(const [file,marker] of [["apex-racing.html","apex-build"]]){const game=content.get(file),build=game.match(new RegExp('name="'+marker+'" content="([^"]+)"'))?.[1];if(!build||!page.includes('name="'+marker+'" content="'+build+'"'))throw Error(file+" build mismatch");}
      for(let n=0;n<scripts.length;n++){const safe=content.get(entries[n]).replace(/<\/script/gi,"<\\/script").replace(/<!--/g,"<\\!--");page=page.replace(scripts[n][0],()=>"<script>"+safe+"</"+"script>")}
      return {version,ref:m.ref,page:page.replace("<head>",'<head><base href="'+base+'" data-discard-ref="'+m.ref+'">')};
    }finally{clearTimeout(deadline);abort.abort();}
  }
  refresh.addEventListener("click",async()=>{
    if(refreshing||!published||published.version!==available)return;
    refreshing=true;refresh.disabled=later.disabled=true;
    desc.textContent="Downloading and verifying Discard "+available+"…";
    try{
      if(prepared?.ref!==published.ref)prepared=await prepare(published);
      const {version,ref,page}=prepared;
      try{sessionStorage.removeItem("discard-update-snooze");sessionStorage.setItem("discard-loader-release-ref",ref);}catch{}
      try{localStorage.setItem("discard-loader-cache",page);sessionStorage.setItem("discard-prepared-release",JSON.stringify({version,ref}));}catch{}
      desc.textContent="Installing Discard "+version+"…";
      if(localLoader){const url=new URL(location.href);url.searchParams.set("ref",ref);url.searchParams.set("_discard_update",version);location.replace(url.href);return;}
      const url=new URL("discard-loader.html",location.href);url.searchParams.set("release",version);url.searchParams.set("ref",ref);location.replace(url.href);
    }catch(e){desc.textContent="Update "+available+" could not download: "+(e.message||"network error")+". Retry installation.";status.textContent=desc.textContent;refreshing=false;refresh.disabled=later.disabled=false;}
  });
  async function check(force=false){
    if(refreshing||pending||(!force&&document.hidden))return;
    if(!force&&Date.now()-lastCheck<2000)return;
    pending=true;lastCheck=Date.now();manual.disabled=true;
    if(force)status.textContent="Checking published releases…";
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),10000);
    try{
      const url=rawBase+"main/release.json?_discard_check="+Date.now();
      const res=await fetch(url,{cache:"no-store",credentials:"omit",signal:ctrl.signal});
      if(!res.ok)throw Error("Manifest unavailable");
      const m=await res.json();clearTimeout(timeout);
      if(!validRef(m.ref)||!versionParts(m.version))throw Error("Invalid manifest");
      if(!newer(m.version,current)){if(force)status.textContent="You're up to date ("+current+").";return;}
      published=m;available=m.version;releaseRef=m.ref;
      status.textContent="Version "+available+" is available. Install to download and verify.";
      show(force);
    }catch(e){status.textContent="Update check failed: "+(e.message||"network error")+". Try again."; }
    finally{clearTimeout(timeout);pending=false;manual.disabled=false;}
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