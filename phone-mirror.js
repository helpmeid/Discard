(() => {
  "use strict";
  const hostUrl="https://helpmeid.github.io/Discard/phone-mirror.html";
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const randomCode=()=>Array.from(crypto.getRandomValues(new Uint32Array(5)),v=>alphabet[v%26]).join("");
  const randomPin=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
  const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
  const peerId=c=>"discard-mirror-v1-"+c;
  const config={iceServers:[
    {urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]},
    {urls:["turn:openrelay.metered.ca:80","turn:openrelay.metered.ca:443","turns:openrelay.metered.ca:443?transport=tcp"],username:"openrelayproject",credential:"openrelayproject"}
  ]};
  let panel, peer, link, call, capture, role="", session="", pin="", room="", approved=false, epoch=0, timeout, pending=false;
  const standalone=document.body.hasAttribute("data-mirror-standalone");
  function show(){
    if(panel){panel.hidden=false;return;}
    const style=document.createElement("style");
    style.textContent=".pm-overlay{position:fixed;inset:0;z-index:2147483000;background:#090e19e8;display:grid;place-items:center;padding:12px;box-sizing:border-box;font:15px system-ui;color:#f0f5ff}.pm-overlay[hidden],.pm-overlay [hidden]{display:none!important}.pm-card{width:min(760px,100%);max-height:94vh;max-height:94dvh;overflow:auto;box-sizing:border-box;background:#172233;border:1px solid #354763;border-radius:20px;padding:20px;box-shadow:0 16px 60px #0008}.pm-row{display:flex;flex-wrap:wrap;align-items:center;gap:9px;margin:12px 0}.pm-card h2{margin:0;font-size:23px;color:#fff}.pm-card p{color:#c1cce0;line-height:1.45;margin:10px 0}.pm-card button,.pm-card input,.pm-card select{font:inherit;padding:11px 14px;border:1px solid #4a6384;border-radius:10px;background:#24364d;color:#fff;min-height:42px;box-sizing:border-box}.pm-card button{cursor:pointer}.pm-card button:disabled{opacity:.45;cursor:not-allowed}.pm-card .pm-primary{background:#386bd1;border-color:#6694ed;font-weight:700}.pm-card input{width:140px;text-transform:uppercase;letter-spacing:3px}.pm-card a{color:#a4ceff;overflow-wrap:anywhere}.pm-card video{width:100%;max-height:56vh;background:#080b12;object-fit:contain;border-radius:12px}.pm-card video:fullscreen{max-height:none;height:100%;width:100%;border-radius:0}.pm-code{font-size:26px;letter-spacing:4px;font-weight:800;color:#90e8e0}.pm-status{padding:10px;border-radius:9px;background:#0d1726;overflow-wrap:anywhere}";
    document.head.append(style);
    panel=document.createElement("div");panel.className="pm-overlay";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Phone Mirroring");
    panel.innerHTML='<div class="pm-card"><div class="pm-row" style="justify-content:space-between"><h2>📱 Phone Mirroring</h2><button data-pm="close" type="button">Close</button></div><p>Live, view-only screen sharing. Both devices must approve pairing. No recording or screen storage.</p><div class="pm-row"><button class="pm-primary" data-pm="receive" type="button">Watch on Chromebook</button><button data-pm="send" type="button">Share from phone</button></div><div data-pm="viewer" hidden><p>Enter this code in the native Discard Mirror app or on the phone sharing page:</p><div class="pm-code" data-pm="code">—</div><p><a data-pm="url" target="_blank" rel="noopener noreferrer">Open phone sharing page</a></p><button data-pm="copy" type="button">Copy phone link</button><p><a href="https://github.com/helpmeid/Discard/tree/main/ios-mirror" target="_blank" rel="noopener noreferrer">Native iPhone app — experimental build and installation information</a></p></div><div data-pm="sender" hidden><label>Chromebook code <input data-pm="input" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE"></label><button data-pm="pair" type="button">Pair</button><div class="pm-row"><label>Quality <select data-pm="quality"><option value="480">480p / 24 FPS</option><option value="720" selected>720p / 30 FPS</option><option value="1080">1080p / 60 FPS</option></select></label><label><input data-pm="audio" type="checkbox" style="width:auto;min-height:0"> Share audio if supported</label><button class="pm-primary" data-pm="start" type="button" disabled>Share Screen</button></div><p>Screen sharing requires browser support and permission. On iPhone use Safari on iOS 27 or later; Android browser support varies. Some apps or switching apps may interrupt capture.</p></div><div data-pm="verify" hidden><p>Check that this verification PIN matches the one on your other device:</p><div class="pm-code" data-pm="pin"></div><button class="pm-primary" data-pm="accept" type="button" hidden>PIN matches — approve</button></div><p class="pm-status" data-pm="status" role="status" aria-live="polite">Choose whether to watch or share.</p><video data-pm="video" playsinline autoplay muted hidden></video><div class="pm-row"><button data-pm="full" type="button" hidden>Fullscreen</button><button data-pm="sound" type="button" hidden>Unmute audio</button><button data-pm="stop" type="button" hidden>Disconnect / stop sharing</button></div></div>';
    document.body.append(panel);
    const on=(id,fn)=>el(id).addEventListener("click",fn);
    on("receive",receive);on("send",()=>choose("send"));on("pair",pair);on("accept",accept);on("start",start);
    on("stop",()=>reset("Disconnected. Pair again to restart."));
    on("close",()=>{reset();panel.hidden=true;if(standalone)panel.hidden=false;});
    on("copy",async()=>{try{await navigator.clipboard.writeText(el("url").href);status("Phone link copied.");}catch{status("Copy the phone link manually: "+el("url").href);}});
    on("sound",async()=>{const v=el("video");v.muted=!v.muted;el("sound").textContent=v.muted?"Unmute audio":"Mute audio";try{await v.play();}catch{status("Tap the video to resume playback.");}});
    on("full",async()=>{try{const v=el("video");if(document.fullscreenElement)await document.exitFullscreen();else if(v.requestFullscreen)await v.requestFullscreen();else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();else status("Fullscreen is not supported in this browser.");}catch{status("Fullscreen unavailable.");}});
    el("input").addEventListener("input",()=>{el("input").value=el("input").value.toUpperCase().replace(/[^A-Z]/g,"").slice(0,5);});
    el("input").addEventListener("keydown",e=>{if(e.key==="Enter")pair();});
    window.addEventListener("pagehide",()=>reset());
    if(standalone)el("close").hidden=true;
  }
  const el=id=>panel.querySelector('[data-pm="'+id+'"]');
  const status=t=>{if(panel)el("status").textContent=t;};
  function reset(message="Choose whether to watch or share."){
    epoch++;clearTimeout(timeout);approved=false;pending=false;role="";session="";pin="";room="";
    const oldCall=call,oldLink=link,oldPeer=peer,oldCapture=capture;call=link=peer=capture=null;
    if(oldCapture)oldCapture.getTracks().forEach(t=>t.stop());
    try{oldCall?.close();}catch{}try{oldLink?.close();}catch{}try{oldPeer?.destroy();}catch{}
    if(!panel)return;
    for(const id of ["viewer","sender","verify","accept","video","full","sound","stop"])el(id).hidden=true;
    el("video").srcObject=null;el("video").muted=true;el("sound").textContent="Unmute audio";
    el("start").disabled=true;el("pair").disabled=false;status(message);
  }
  function choose(which){
    reset();role=which;el("stop").hidden=false;el(which==="send"?"sender":"viewer").hidden=false;
    if(which==="send")status(navigator.mediaDevices?.getDisplayMedia?"Enter your Chromebook code and pair.":"This browser cannot capture its screen. Open the phone link in a supported browser.");
  }
  function timer(e,message,ms=30000){clearTimeout(timeout);timeout=setTimeout(()=>{if(epoch===e)reset(message);},ms);}
  function makePeer(id,e){
    if(typeof Peer!=="function"){reset("Connection library unavailable. Reload with internet access.");return null;}
    try{
      const p=id?new Peer(id,{config}):new Peer({config});peer=p;
      p.on("error",err=>{if(epoch===e&&peer===p)reset("Connection failed ("+(err.type||"network")+"). Try pairing again.");});
      p.on("disconnected",()=>{if(epoch===e&&peer===p){try{p.reconnect();}catch{reset("Signaling disconnected. Pair again.");}}});
      return p;
    }catch{reset("WebRTC is unavailable in this browser.");return null;}
  }
  function receive(){
    choose("receive");const e=epoch;room=randomCode();
    el("code").textContent="Connecting…";el("url").removeAttribute("href");el("copy").disabled=true;status("Creating a private receiver…");
    const p=makePeer(peerId(room),e);if(!p)return;
    timer(e,"Could not open a receiver. Try again.");
    p.on("open",()=>{if(epoch!==e)return;clearTimeout(timeout);el("code").textContent=room;el("url").href=hostUrl+"#"+room;el("copy").disabled=false;status("Waiting for your phone to pair.");});
    p.on("connection",c=>{
      if(epoch!==e||link||call||c.metadata?.kind!=="discard-mirror-v1"){c.close();return;}
      link=c;watchLink(c,e);
      c.on("data",m=>{
        if(epoch!==e||link!==c||approved||session||m?.type!=="hello"||!/^[0-9]{6}$/.test(m.pin)||!/^[a-f0-9]{32}$/.test(m.token))return;
        session=m.token;pin=m.pin;el("pin").textContent=pin;el("verify").hidden=false;el("accept").hidden=false;status("Compare the PIN on both devices before approving.");timer(e,"Pairing expired. Start again.",60000);
      });
      timer(e,"Phone did not complete pairing. Start again.");
    });
    p.on("call",c=>{
      if(epoch!==e||call){c.close();return;}
      if(c.metadata?.kind==="discard-native-v1"&&!link&&!session&&/^[0-9]{6}$/.test(c.metadata.pin)){
        call=c;pin=c.metadata.pin;el("pin").textContent=pin;el("verify").hidden=false;el("accept").hidden=false;watchCall(c,e);status("Native iPhone app requests pairing. Compare the PIN before approving.");timer(e,"Pairing expired. Start again.",60000);return;
      }
      if(!approved||!link?.open||c.peer!==link.peer||c.metadata?.token!==session){c.close();return;}
      call=c;watchCall(c,e);answerIncoming(c,e);
    });
  }
  function answerIncoming(c,e){c.on("stream",stream=>{
        if(epoch!==e||call!==c)return;clearTimeout(timeout);const v=el("video");v.srcObject=stream;v.hidden=false;el("full").hidden=false;el("sound").hidden=!stream.getAudioTracks().length;el("verify").hidden=true;v.play().catch(()=>{v.controls=true;});status("Live — phone screen connected.");
      });try{c.answer();}catch{reset("Unable to receive the stream. Pair again.");}
      timer(e,"No video received. Check the connection and pair again.",120000);
  }
  function watchLink(c,e){
    c.on("close",()=>{if(epoch===e&&link===c)reset("Other device disconnected. Pair again.");});
    c.on("error",()=>{if(epoch===e&&link===c)reset("Pairing connection failed. Try again.");});
  }
  function watchCall(c,e){
    c.on("close",()=>{if(epoch===e&&call===c)reset("Screen sharing ended.");});
    c.on("error",()=>{if(epoch===e&&call===c)reset("Screen stream failed. Try again.");});
  }
  function accept(){
    if(role==="receive"&&call?.metadata?.kind==="discard-native-v1"&&!approved){approved=true;el("accept").hidden=true;status("Approved. Start full-display capture in the iPhone app.");answerIncoming(call,epoch);return;}
    if(role!=="receive"||!link?.open||!session||approved)return;
    approved=true;el("accept").hidden=true;
    try{link.send({type:"approved",token:session});}catch{reset("Approval failed. Pair again.");return;}
    status("Paired. Tap Share Screen on your phone.");timer(epoch,"Sharing did not start. Pair again.",120000);
  }
  function pair(){
    if(role!=="send"||pending||link)return;
    const code=el("input").value.trim().toUpperCase();
    if(!/^[A-Z]{5}$/.test(code)){status("Enter the five-letter Chromebook code.");return;}
    if(!navigator.mediaDevices?.getDisplayMedia){status("Screen capture is unavailable here. Open this page in a supported browser, such as Safari on iOS 27+.");return;}
    const e=epoch;pending=true;el("pair").disabled=true;pin=randomPin();session=randomToken();
    el("pin").textContent=pin;el("verify").hidden=false;status("Connecting to Chromebook…");
    const p=makePeer(null,e);if(!p)return;
    timer(e,"Could not connect to that room. Check the code and try again.");
    p.on("open",()=>{
      if(epoch!==e)return;
      let c;try{c=p.connect(peerId(code),{reliable:true,metadata:{kind:"discard-mirror-v1"}});}catch{reset("Could not connect. Pair again.");return;}
      link=c;watchLink(c,e);
      c.on("open",()=>{if(epoch!==e)return;c.send({type:"hello",pin,token:session});status("Compare the PIN, then approve on the Chromebook.");timer(e,"Pairing expired. Try again.",60000);});
      c.on("data",m=>{if(epoch!==e||approved||m?.type!=="approved"||m.token!==session)return;approved=true;pending=false;clearTimeout(timeout);el("verify").hidden=true;el("start").disabled=false;status("Paired. Tap Share Screen and approve the system permission.");});
    });
  }
  async function start(){
    if(role!=="send"||!approved||!link?.open||pending||capture)return;
    const e=epoch;pending=true;el("start").disabled=true;
    const h=Number(el("quality").value),fps=h===1080?60:h===480?24:30;let stream;
    try{stream=await navigator.mediaDevices.getDisplayMedia({video:{height:{ideal:h},frameRate:{ideal:fps}},audio:el("audio").checked});}
    catch(err){if(epoch===e){pending=false;el("start").disabled=false;status("Could not capture screen ("+(err.name||"permission denied")+"). Try again in supported Safari or check screen permission.");}return;}
    if(epoch!==e){stream.getTracks().forEach(t=>t.stop());return;}
    capture=stream;pending=false;
    const track=stream.getVideoTracks()[0];if(!track){reset("No screen video was returned.");return;}
    track.addEventListener("ended",()=>{if(epoch===e)reset("Screen sharing stopped.");},{once:true});
    if(track.readyState==="ended"){reset("Screen sharing ended before connecting.");return;}
    try{call=peer.call(link.peer,stream,{metadata:{token:session}});if(!call)throw Error("No call");watchCall(call,e);status("Sharing live. Keep this page open; tap Disconnect to stop.");}catch{reset("Could not send the screen. Pair again.");}
  }
  document.getElementById("hubPhoneMirror")?.addEventListener("click",show);
  if(standalone){show();choose("send");const code=location.hash.slice(1).toUpperCase();if(/^[A-Z]{5}$/.test(code))el("input").value=code;}
})();