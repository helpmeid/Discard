"use strict";



/* Persistent mesh calls, with independent camera and screen media connections. */
const discardCalls = (() => {
 let a=null, audioContext=null, meterFrame=0;
 const meters=new Map();
 function clearMeter(box){const m=meters.get(box);if(m){try{m.source.disconnect();m.analyser.disconnect();}catch{}meters.delete(box);}}
 function watchVoice(box,stream){if(!stream.getAudioTracks().length)return;try{audioContext??=new (window.AudioContext||window.webkitAudioContext)();audioContext.resume().catch(()=>{});const source=audioContext.createMediaStreamSource(stream),analyser=audioContext.createAnalyser();analyser.fftSize=512;source.connect(analyser);meters.set(box,{source,analyser,data:new Float32Array(512),level:0,stream});if(!meterFrame)meterFrame=requestAnimationFrame(drawMeters);}catch{}}
 function drawMeters(){meterFrame=0;for(const [box,m] of meters){if(!box.isConnected){clearMeter(box);continue;}m.analyser.getFloatTimeDomainData(m.data);let sum=0;for(const v of m.data)sum+=v*v;const rms=m.stream.getAudioTracks().some(t=>t.enabled&&!t.muted&&t.readyState==="live")?Math.sqrt(sum/m.data.length):0;m.level=Math.max(rms,m.level*.82);const strength=Math.min(1,m.level*12);box.classList.toggle("call-speaking",m.level>.018);box.style.setProperty("--voice-level",String(strength));box.style.setProperty("--voice-spread",(3+strength*9)+"px");}if(meters.size)meterFrame=requestAnimationFrame(drawMeters);}

 const panel=document.createElement("section"),status=document.createElement("div"),videos=document.createElement("div"),controls=document.createElement("div");
 panel.setAttribute("aria-label","Discard call");
 const style=document.createElement("style");style.textContent=`
 #discard-call-stage{position:fixed;inset:64px 16px 16px;z-index:2147483000;background:#17181c;color:#f2f3f5;border:1px solid #35373e;border-radius:16px;padding:16px;box-shadow:0 12px 48px #0009;display:none;flex-direction:column;gap:12px;box-sizing:border-box}
 #discard-call-stage .call-status{font-weight:700;font-size:16px;padding:4px 8px}
 #discard-call-stage .call-videos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));grid-auto-rows:minmax(120px,1fr);gap:10px;flex:1;min-height:0;overflow:auto}
 #discard-call-stage .call-controls{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px;flex-shrink:0}
 #discard-call-stage button{border:0;border-radius:24px;background:#35373e;color:white;padding:12px 18px;font-weight:600;cursor:pointer}
 #discard-call-stage button:hover{background:#50535d} #discard-call-stage button:disabled{opacity:.4;cursor:default}
 #discard-call-stage button.call-end{background:#da373c;color:white} #discard-call-stage button.call-end:hover{background:#a1282c}
 #discard-call-stage .call-tile{position:relative;display:grid;place-items:center;background:#25262d;border-radius:12px;overflow:hidden;min-height:100px}
 #discard-call-stage .call-tile video{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
 #discard-call-stage .call-name{position:absolute;bottom:10px;left:10px;background:#0009;padding:5px 9px;border-radius:6px;z-index:1;font-size:13px}
 #discard-call-stage .call-avatar{display:grid;place-items:center;background:#5865f2;width:64px;height:64px;border-radius:50%;font-size:28px;font-weight:bold}
 #discard-call-stage{background:linear-gradient(145deg,#20222b,#101116);border-color:#414451} #discard-call-stage .call-status{background:#282b35;border-radius:12px;padding:14px;letter-spacing:.02em} #discard-call-stage .call-controls{background:#22242d;border-radius:16px} #discard-call-stage button[aria-pressed="true"]{background:#5865f2} #discard-call-stage .call-tile{border:1px solid #414451;background:radial-gradient(ellipse at center,#383d51,#20222b)} #discard-call-stage .call-avatar{box-shadow:0 0 0 8px #5865f222} #discard-call-stage button:focus-visible{outline:2px solid #aab3ff;outline-offset:3px}
 #discard-call-stage .call-share-expand{position:absolute;top:12px;right:12px;z-index:3;background:#20222bee;color:white;border:1px solid #777;border-radius:8px;padding:9px 14px;cursor:pointer}
 #discard-call-stage .call-tile.call-share-full{position:fixed;inset:0;z-index:2147483647;width:100vw;height:100dvh;max-width:none;max-height:none;border:0;border-radius:0;background:#000}
 #discard-call-stage .call-share-full video{object-fit:contain}
 #discard-call-stage.call-mini{inset:auto 12px 12px auto;width:min(440px,calc(100vw - 24px));padding:8px}
 #discard-call-stage.call-mini .call-videos{display:none!important}
 #discard-call-stage{background:#111319;border-radius:22px;padding:20px;gap:16px} #discard-call-stage .call-status{background:transparent;font-size:19px;padding:6px 8px} #discard-call-stage .call-videos{gap:14px} #discard-call-stage .call-tile{background:radial-gradient(ellipse at center,#303747,#1c202a);border-radius:18px;transition:border-color .15s} #discard-call-stage .call-avatar{width:clamp(64px,12vw,112px);height:clamp(64px,12vw,112px);border:3px solid #ffffff18;box-sizing:border-box;box-shadow:0 0 0 7px #ffffff08;transition:box-shadow .09s,border-color .09s} #discard-call-stage .call-speaking .call-avatar{border-color:#39e58c;box-shadow:0 0 0 var(--voice-spread,4px) #39e58c55,0 0 24px #39e58c44} #discard-call-stage .call-speaking{border-color:#39e58c} #discard-call-stage .call-name{left:14px;bottom:12px;border-radius:20px;padding:7px 12px} #discard-call-stage .call-controls{align-self:center;max-width:100%;background:#20242e;padding:12px;border:1px solid #ffffff10;border-radius:24px} #discard-call-stage button{background:#343a48;min-height:44px} #discard-call-stage .call-end{background:#e34b55} @media(prefers-reduced-motion:reduce){#discard-call-stage .call-avatar{transition:none}}
 @media(max-width:600px){#discard-call-stage{inset:48px 6px 6px;padding:8px}#discard-call-stage button{padding:10px 12px}}
 `;document.head.append(style);panel.id="discard-call-stage";status.className="call-status";videos.className="call-videos";controls.className="call-controls";panel.append(status,videos,controls);document.body.append(panel);
 function button(label,fn){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;if(/hang up|cancel|decline/i.test(label))b.className="call-end";controls.append(b);return b;}
 function tile(label,stream,muted,id){const box=document.createElement("div"),name=document.createElement("div"),v=document.createElement("video"),avatar=document.createElement("div");box.className="call-tile";name.className="call-name";name.textContent=label;avatar.className="call-avatar";const profile=id?personOf(id):currentUser;setAvatar(avatar,profile?.displayName||label,profile?.avatar);v.autoplay=true;v.playsInline=true;v.muted=muted;v.srcObject=stream;if(!stream.getVideoTracks().length)v.style.opacity="0";box.append(avatar,v,name);if(!muted&&label.endsWith(" · screen")&&stream.getVideoTracks().length){const expand=document.createElement("button");expand.type="button";expand.className="call-share-expand";expand.textContent="Fullscreen";expand.setAttribute("aria-label","Fullscreen shared screen");const toggle=()=>{const on=box.classList.toggle("call-share-full");expand.textContent=on?"Exit fullscreen":"Fullscreen";expand.setAttribute("aria-pressed",String(on));};expand.onclick=toggle;v.ondblclick=toggle;box.addEventListener("keydown",e=>{if(e.key==="Escape"&&box.classList.contains("call-share-full")){e.stopPropagation();toggle();}});expand.addEventListener("click",()=>expand.focus());box.append(expand);}videos.append(box);watchVoice(box,stream);v.play().catch(()=>{if(stream.getVideoTracks().length&&!stream.getAudioTracks().length){v.muted=true;v.play().catch(()=>{});}else{v.controls=true;}});return box;}
 function chat(id){return state?.chats.find(c=>c.id===id);}
 function allowed(id,cid){const c=chat(cid);return !!(currentUser&&ownsAccountSession()&&c?.members.includes(currentUser.id)&&c.members.includes(id)&&id!==currentUser.id&&officialTrusted(id)&&(c.members.length>2||state.friends[id]));}
 function send(id,type,extra={}){if(a&&allowed(id,a.cid))return sendTo(id,{t:"call-"+type,cid:a.cid,room:a.room,...extra});}
 function update(){if(a)status.textContent=(chat(a.cid)?.name||"Call")+" · "+(a.joined?1+a.members.size:0)+" participants";}
 function closeLink(key){const l=a?.links.get(key);if(!l)return;a.links.delete(key);l.box?.remove();try{l.call.close();}catch{}}
 function remove(id){if(!a)return;a.members.delete(id);a.pending.delete(id);for(const [key,l] of a.links)if(l.id===id)closeLink(key);update();}
 function end(){const old=a;if(!old)return;for(const id of new Set([...old.members,...old.pending]))send(id,"leave");a=null;for(const box of meters.keys())clearMeter(box);if(meterFrame)cancelAnimationFrame(meterFrame);meterFrame=0;if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}clearTimeout(old.timer);for(const l of old.links.values())try{l.call.close();}catch{};for(const stream of Object.values(old.media))stream?.getTracks().forEach(t=>t.stop());videos.replaceChildren();controls.replaceChildren();panel.style.display="none";}
 function create(cid,room,host){a={cid,room,host,members:new Set(),pending:new Set(),links:new Map(),media:{voice:null,camera:null,screen:null},busy:new Set(),joined:false};panel.classList.remove("call-mini");panel.style.display="flex";videos.hidden=false;videos.style.display="grid";videos.replaceChildren();controls.replaceChildren();return a;}
 function attach(s,call,id,kind,out){const key=id+":"+kind+":"+(out?"out":"in");if(s.links.has(key)){call.close();return;}const l={id,call,box:null,created:Date.now()};s.links.set(key,l);call.on("stream",stream=>{if(a!==s||out&&kind!=="voice")return;if(l.box?.querySelector("video")?.srcObject===stream)return;l.box?.remove();l.box=tile((personOf(id)?.displayName||id)+" · "+kind,stream,false,id);if(kind==="screen"){const pc=call.peerConnection;const tuneReceiver=()=>{for(const receiver of pc?.getReceivers()||[]){if(receiver.track?.kind!=="video")continue;try{if("jitterBufferTarget" in receiver)receiver.jitterBufferTarget=50;else if("playoutDelayHint" in receiver)receiver.playoutDelayHint=0.05;}catch{}}};tuneReceiver();pc?.addEventListener("connectionstatechange",tuneReceiver);}});const gone=()=>{if(a===s&&s.links.get(key)===l){s.links.delete(key);l.box?.remove();}};call.on("close",gone);call.on("error",()=>{gone();try{call.close();}catch{}});}
 function dial(s,id,kind){if(a!==s||!s.joined||!s.members.has(id)||!allowed(id,s.cid)||!s.media[kind]||!peer?.open)return;const key=id+":"+kind+":out";if(s.links.has(key))return;try{const call=peer.call(id,s.media[kind],{metadata:{discardCall:2,cid:s.cid,room:s.room,kind}});if(call){attach(s,call,id,kind,true);if(kind==="screen"){const pc=call.peerConnection;const tune=async()=>{try{const sender=pc?.getSenders().find(x=>x.track?.kind==="video");if(!sender)return;const p=sender.getParameters();if(!p.encodings?.length)return;p.degradationPreference="maintain-framerate";for(const e of p.encodings){e.maxBitrate=1200000;e.maxFramerate=24;const settings=sender.track.getSettings();e.scaleResolutionDownBy=Math.max(1,(settings.width||1280)/1280,(settings.height||720)/720);}await sender.setParameters(p);}catch{}};if(pc){pc.addEventListener("connectionstatechange",()=>{if(pc.connectionState==="connected")tune();});if(pc.connectionState==="connected")tune();}}}}catch{}}
 function connect(s,id){if(a!==s||!allowed(id,s.cid))return;if(s.members.has(id)){s.pending.delete(id);return;}s.members.add(id);s.pending.delete(id);setTimeout(()=>{if(a!==s)return;if(currentUser.id<id)dial(s,id,"voice");dial(s,id,"camera");dial(s,id,"screen");},700);update();}
 async function toggle(s,kind,b){if(a!==s||s.busy.has(kind))return;s.busy.add(kind);b.disabled=true;let fresh;try{if(s.media[kind]){const old=s.media[kind];s.media[kind]=null;for(const [key,l] of s.links)if(key.endsWith(":"+kind+":out"))closeLink(key);old.getTracks().forEach(t=>t.stop());s[kind+"Tile"]?.remove();b.textContent=kind==="camera"?"Camera":"Share screen";return;}
 fresh=kind==="camera"?await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},frameRate:{ideal:15,max:24}},audio:false}):await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1280,max:1920},height:{ideal:720,max:1080},frameRate:{ideal:24,max:24}},audio:false});
 if(a!==s)return;s.media[kind]=fresh;s[kind+"Tile"]=tile("You · "+kind,fresh,true);if(kind==="camera")s[kind+"Tile"].querySelector("video").style.transform="scaleX(-1)";const track=fresh.getVideoTracks()[0];if(kind==="screen"){try{track.contentHint="motion";}catch{}}const captured=fresh;track.onended=()=>{if(a===s&&s.media[kind]===captured)toggle(s,kind,b);};b.textContent=kind==="camera"?"Camera off":"Stop share";for(const id of s.members)dial(s,id,kind);fresh=null;
 }catch(e){if(a===s)status.textContent=e.message||"Media unavailable";}finally{fresh?.getTracks().forEach(t=>t.stop());s.busy.delete(kind);b.disabled=false;b.setAttribute("aria-pressed",String(Boolean(s.media[kind])));}}
 async function join(s){const mic=await navigator.mediaDevices.getUserMedia({audio:true,video:false});if(a!==s){mic.getTracks().forEach(t=>t.stop());return false;}s.media.voice=mic;s.joined=true;tile("You · "+(currentUser.displayName||currentUser.username||"Me"),mic,true,currentUser.id);clearTimeout(s.timer);controls.replaceChildren();button("Mute",function(){const t=mic.getAudioTracks()[0];t.enabled=!t.enabled;this.textContent=t.enabled?"Mute":"Unmute";this.setAttribute("aria-pressed",String(!t.enabled));});const cam=button("Camera",()=>toggle(s,"camera",cam)),screen=button("Share screen",()=>toggle(s,"screen",screen));screen.disabled=!navigator.mediaDevices?.getDisplayMedia;button("Minimize",function(){const mini=panel.classList.toggle("call-mini");this.textContent=mini?"Expand":"Minimize";});button("Hang up",end);update();return true;}
 async function start(cid){if(a){status.textContent="Already in a call";return;}const c=chat(cid);if(!c||!peer?.open)return window.alert("Calling unavailable");const ids=c.members.filter(id=>allowed(id,cid)&&conns.get(id)?.conn.open).slice(0,5);if(!ids.length)return window.alert("No connected members");const s=create(cid,randomId(24),currentUser.id);button("Cancel",end);try{if(!await join(s))return;for(const id of ids){s.pending.add(id);send(id,"invite");}status.textContent="Ringing · waiting for participants…";s.timer=setTimeout(()=>{if(a===s){s.pending.clear();if(!s.members.size){end();window.alert("No one answered the call.");}}},45000);}catch(e){end();window.alert(e.message);}}
 function receive(id,d){if(!allowed(id,d.cid)||typeof d.room!=="string"||d.room.length>80)return;
 if(d.t==="call-invite"){if(a)return;const s=create(d.cid,d.room,id);status.textContent="Incoming call · "+(personOf(id)?.displayName||id);s.pending.add(id);s.timer=setTimeout(()=>{if(a===s)end();},45000);button("Accept",async()=>{controls.replaceChildren();button("Cancel",end);try{if(await join(s)){send(id,"accept");}}catch(e){end();window.alert(e.message);}});button("Decline",end);return;}
 const s=a;if(!s||s.cid!==d.cid||s.room!==d.room)return;
 if(d.t==="call-accept"&&s.host===currentUser.id&&(s.pending.has(id)||s.members.has(id))&&s.joined){const existing=[...s.members].filter(other=>other!==id);send(id,"roster",{ids:existing});for(const other of existing)send(other,"roster",{ids:[id]});connect(s,id);return;}
 if(d.t==="call-roster"&&id===s.host&&s.joined&&Array.isArray(d.ids)){connect(s,id);for(const other of d.ids.slice(0,5))if(typeof other==="string")connect(s,other);return;}
 if(d.t==="call-leave"&&(s.members.has(id)||s.pending.has(id))){remove(id);if(!s.members.size&&!s.pending.size)end();}
 }
 function incoming(call){const d=call.metadata,s=a,id=call.peer;if(!s||!s.joined||d?.discardCall!==2||d.cid!==s.cid||d.room!==s.room||!allowed(id,s.cid)||!s.members.has(id)||!["voice","camera","screen"].includes(d.kind)){call.close();return;}const kind=d.kind;const key=id+":"+kind+":in";if(s.links.has(key)){const old=s.links.get(key);if(old.call.peerConnection?.connectionState==="connected"){call.close();return;}closeLink(key);}attach(s,call,id,kind,false);try{if(kind==="voice")call.answer(s.media.voice);else call.answer();}catch{call.close();}}
 function diagnostics(){if(!a)return{active:false};const s=a;return{active:true,host:s.host===currentUser?.id?"local":"remote",joined:s.joined,memberIds:[...s.members],pendingIds:[...s.pending],media:Object.fromEntries(Object.entries(s.media).map(([kind,stream])=>[kind,Boolean(stream)])),links:[...s.links].map(([key,link])=>({peerId:link.id,kind:key.split(":")[1],direction:key.endsWith(":out")?"outbound":"inbound",open:Boolean(link.call.open),createdAt:link.created,peerConnection:link.call.peerConnection}))};}
 window.addEventListener("pagehide",end);window.setInterval(()=>{if(!a)return;if(!currentUser||!ownsAccountSession()||!chat(a.cid)?.members.includes(currentUser.id)){end();return;}const s=a;for(const id of s.members)if(!allowed(id,s.cid))remove(id);if(!s.joined)return;const now=Date.now();for(const [key,l] of s.links){const pc=l.call.peerConnection;const state=pc?.connectionState;const ice=pc?.iceConnectionState;if(state==="failed"||state==="closed"||ice==="failed"||ice==="closed"||((state==="disconnected"||ice==="disconnected")&&now-(l.disconnectedSince??=now)>5000)||(!l.call.open&&now-l.created>12000&&state!=="connected"))closeLink(key);else if(state!=="disconnected"&&ice!=="disconnected")l.disconnectedSince=null;}if(s.host!==currentUser.id&&s.pending.has(s.host)&&!s.members.has(s.host)&&now-(s.lastAccept||0)>3000){s.lastAccept=now;send(s.host,"accept");}for(const id of s.members){if(currentUser.id<id)dial(s,id,"voice");dial(s,id,"camera");dial(s,id,"screen");}if(s.host===currentUser.id&&now-(s.lastRoster||0)>5000){s.lastRoster=now;for(const id of s.members)send(id,"roster",{ids:[...s.members].filter(other=>other!==id)});}},1000);
 return {start,incoming,receive,end,diagnostics};
})();

const authView = document.querySelector("#authView");
const chatView = document.querySelector("#chatView");
const authForm = document.querySelector("#authForm");
const authMessage = document.querySelector("#authMessage");
const authSubmit = document.querySelector("#authSubmit");
const usernameInput = document.querySelector("#username");
const profileList = document.querySelector("#profileList");
const profileEmpty = document.querySelector("#profileEmpty");
const profileDisplayNameInput = document.querySelector("#displayName");
const importFileInput = document.querySelector("#importFile");
const unlockAccountButton = document.querySelector("#unlockAccountButton");
const chatList = document.querySelector("#chatList");
const messageArea = document.querySelector("#messageArea");
const messageForm = document.querySelector("#messageForm");
const messageInput = document.querySelector("#messageInput");
const newChatForm = document.querySelector("#newChatForm");
const newChatName = document.querySelector("#newChatName");
const friendsPanel = document.querySelector("#friendsPanel");
const friendForm = document.querySelector("#friendForm");
const friendMessage = document.querySelector("#friendMessage");
const friendUsername = document.querySelector("#friendUsername");
const requestList = document.querySelector("#requestList");
const friendsList = document.querySelector("#friendsList");
const memberChoices = document.querySelector("#memberChoices");
const conversationActions = document.querySelector("#conversationActions");
const groupManagement = document.querySelector("#groupManagement");
const groupMemberList = document.querySelector("#groupMemberList");
const groupAddMembers = document.querySelector("#groupAddMembers");
const groupAddMemberChoices = document.querySelector("#groupAddMemberChoices");
const groupAddNote = document.querySelector("#groupAddNote");
const groupAddButton = document.querySelector("#groupAddButton");
const settingsPanel = document.querySelector("#settingsPanel");
const settingsStatus = document.querySelector("#settingsStatus");
const displayNameInput = document.querySelector("#displayNameInput");
const settingControls = {
  theme: document.querySelector("#themePreference"),
  accent: document.querySelector("#accentPreference"),
  cursorEnabled: document.querySelector("#cursorEnabled"),
  cursorStyle: document.querySelector("#cursorPreference"),
  cursorFinish: document.querySelector("#cursorFinish"),
  particlesEnabled: document.querySelector("#particlesEnabled"),
  particleStyle: document.querySelector("#particlePreference"),
  cursorColorMode: document.querySelector("#cursorColorMode"),
  cursorColor: document.querySelector("#cursorColor"),
  cursorSize: document.querySelector("#cursorSize"),
  particleColorMode: document.querySelector("#particleColorMode"),
  particleColor: document.querySelector("#particleColor"),
  particleCount: document.querySelector("#particleCount"),
  particleSize: document.querySelector("#particleSize"),
  particleTrail: document.querySelector("#particleTrail"),
  fontSize: document.querySelector("#fontSizePreference"),
  bubbleShape: document.querySelector("#bubblePreference"),
  compact: document.querySelector("#compactPreference"),
  tabDisguise: document.querySelector("#tabDisguise"),
  disguiseTarget: document.querySelector("#disguiseTarget"),
  notifications: document.querySelector("#notifications"),
  backgroundStyle: document.querySelector("#backgroundStyle"),
  backgroundColor: document.querySelector("#backgroundColor"),
  backgroundEndColor: document.querySelector("#backgroundEndColor"),
  backgroundMidColor: document.querySelector("#backgroundMidColor"),
  backgroundMidEnabled: document.querySelector("#backgroundMidEnabled"),
  backgroundAngle: document.querySelector("#backgroundAngle"),
  backgroundAnimated: document.querySelector("#backgroundAnimated"),
  backgroundSpeed: document.querySelector("#backgroundSpeed"),
  backgroundTone: document.querySelector("#backgroundTone"),
  panelOpacity: document.querySelector("#panelOpacity"),
  panelBlur: document.querySelector("#panelBlur"),
  borderStrength: document.querySelector("#borderStrength")
};
const defaultPreferences = {
  theme: "meadow",
  accent: "#245c48",
  cursorEnabled: false,
  cursorStyle: "classic",
  cursorFinish: "clean",
  particlesEnabled: true,
  particleStyle: "sparkle",
  cursorColorMode: "accent",
  cursorColor: "#f2c94c",
  cursorSize: 28,
  particleColorMode: "accent",
  particleColor: "#f2c94c",
  particleCount: 6,
  particleSize: 15,
  particleTrail: false,
  fontSize: "regular",
  bubbleShape: "soft",
  compact: false,
  tabDisguise: false,
  disguiseTarget: "minga",
  notifications: true,
  mutedIds: [],
  pinnedIds: [],
  backgroundStyle: "solid",
  backgroundColor: "#f2f3ed",
  backgroundEndColor: "#d7eddf",
  backgroundMidColor: "#f3d9e4",
  backgroundMidEnabled: false,
  backgroundAngle: 135,
  backgroundAnimated: false,
  backgroundSpeed: "medium",
  backgroundTone: "auto",
  panelOpacity: 80,
  panelBlur: 12,
  borderStrength: 0
};

const cursorStyles = ["system", "classic", "arrow", "pixel", "crosshair", "ring", "dot", "sparkle", "star", "heart", "diamond", "paw", "bolt", "moon"];
const particleStyles = ["sparkle", "heart", "bubble", "leaf", "star", "confetti", "snow", "music", "flame"];
function sanitizeEffectPreferences(input, base) {
  const hex = (value, fallback) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
  const range = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== "" && value !== null ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;
  return {
    cursorStyle: cursorStyles.includes(input.cursorStyle) ? input.cursorStyle : (cursorStyles.includes(base.cursorStyle) ? base.cursorStyle : "classic"),
    cursorFinish: ["clean", "glossy", "neon"].includes(input.cursorFinish) ? input.cursorFinish : (["clean","glossy","neon"].includes(base.cursorFinish) ? base.cursorFinish : "clean"),
    cursorColorMode: ["accent", "custom"].includes(input.cursorColorMode) ? input.cursorColorMode : base.cursorColorMode,
    cursorColor: hex(input.cursorColor, base.cursorColor),
    cursorSize: range(input.cursorSize, 16, 96, base.cursorSize),
    particleStyle: particleStyles.includes(input.particleStyle) ? input.particleStyle : (particleStyles.includes(base.particleStyle) ? base.particleStyle : "sparkle"),
    particleColorMode: ["accent", "rainbow", "custom"].includes(input.particleColorMode) ? input.particleColorMode : base.particleColorMode,
    particleColor: hex(input.particleColor, base.particleColor),
    particleCount: range(input.particleCount, 2, 16, base.particleCount),
    particleSize: range(input.particleSize, 10, 32, base.particleSize),
    particleTrail: typeof input.particleTrail === "boolean" ? input.particleTrail : base.particleTrail
  };
}

const backgroundStyles = ["solid", "linear", "radial", "conic", "mesh"];
function sanitizeBackgroundPreferences(input, base) {
  const hex = (value, fallback) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
  const range = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== "" && value !== null ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;
  const style = input.backgroundStyle === "gradient" ? "linear" : input.backgroundStyle;
  return {
    backgroundStyle: backgroundStyles.includes(style) ? style : base.backgroundStyle === "gradient" ? "linear" : base.backgroundStyle,
    backgroundColor: hex(input.backgroundColor, base.backgroundColor),
    backgroundEndColor: hex(input.backgroundEndColor, base.backgroundEndColor),
    backgroundMidColor: hex(input.backgroundMidColor, base.backgroundMidColor),
    backgroundMidEnabled: typeof input.backgroundMidEnabled === "boolean" ? input.backgroundMidEnabled : base.backgroundMidEnabled,
    backgroundAngle: range(input.backgroundAngle, 0, 360, base.backgroundAngle),
    backgroundAnimated: typeof input.backgroundAnimated === "boolean" ? input.backgroundAnimated : base.backgroundAnimated,
    backgroundSpeed: ["slow", "medium", "fast"].includes(input.backgroundSpeed) ? input.backgroundSpeed : base.backgroundSpeed,
    backgroundTone: ["auto", "light", "dark"].includes(input.backgroundTone) ? input.backgroundTone : base.backgroundTone,
    panelOpacity: range(input.panelOpacity, 20, 100, base.panelOpacity),
    panelBlur: range(input.panelBlur, 0, 30, base.panelBlur),
    borderStrength: range(input.borderStrength, 0, 100, base.borderStrength ?? 0)
  };
}

function buildBackground(p) {
  const c1 = p.backgroundColor, c2 = p.backgroundEndColor, mid = p.backgroundMidEnabled ? `${p.backgroundMidColor}, ` : "";
  const stops = `${c1}, ${mid}${c2}`;
  switch (p.backgroundStyle) {
    case "linear": return `linear-gradient(${p.backgroundAngle}deg, ${stops})`;
    case "radial": return `radial-gradient(circle at 30% 20%, ${stops})`;
    case "conic": return `conic-gradient(from ${p.backgroundAngle}deg at 50% 50%, ${c1}, ${p.backgroundMidEnabled ? p.backgroundMidColor : c2}, ${c2}, ${c1})`;
    case "mesh": {
      const m = p.backgroundMidColor;
      return `radial-gradient(at 18% 14%, ${c1} 0, transparent 55%), radial-gradient(at 86% 18%, ${m} 0, transparent 52%), radial-gradient(at 78% 92%, ${c2} 0, transparent 55%), radial-gradient(at 8% 86%, ${m} 0, transparent 50%), ${c1}`;
    }
    default: return c1;
  }
}

function backgroundLuminance(hex) {
  const channels = hex.slice(1).match(/.{2}/g).map(value => parseInt(value, 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

const themePresets = [
  { name: "Aurora", style: "mesh", c1: "#0f3d3e", c2: "#3b1f5e", mid: "#1fa88a", accent: "#7ef0c6", animated: true },
  { name: "Sunset", style: "linear", c1: "#ff9a62", mid: "#ff5e8a", c2: "#5b2a86", midOn: true, angle: 160, accent: "#ffe3a3", animated: true },
  { name: "Lagoon", style: "linear", c1: "#d4f5ee", c2: "#a9d6f5", angle: 150, accent: "#1d7a8a" },
  { name: "Candy", style: "mesh", c1: "#ffd1e8", c2: "#d6c9ff", mid: "#c8f4ff", accent: "#c2407e", animated: true },
  { name: "Forest", style: "linear", c1: "#14301f", c2: "#2f5d3a", angle: 160, accent: "#b7e5a3" },
  { name: "Ember", style: "radial", c1: "#4a1020", c2: "#120408", mid: "#c0392b", midOn: true, accent: "#ffb38a" },
  { name: "Nebula", style: "conic", c1: "#1b1342", c2: "#0d2a52", mid: "#5b2a86", midOn: true, angle: 0, accent: "#c4a8ff", animated: true },
  { name: "Mocha", style: "linear", c1: "#efe3d3", c2: "#d6bfa5", angle: 135, accent: "#7a4a2b" },
  { name: "Neon", style: "mesh", c1: "#0b0b1e", c2: "#12122e", mid: "#ff2d95", accent: "#35f0ff", animated: true },
  { name: "Mint", style: "solid", c1: "#e2f6ea", accent: "#2a8a5c" },
  { name: "Slate", style: "solid", c1: "#1f2530", accent: "#8fb4ff" },
  { name: "Peach", style: "radial", c1: "#fff0e4", c2: "#ffc9b0", accent: "#c2543a" }
];

let currentUser = null;
let serverMode = false;
let multiplayerTransportMode = "p2p";
let alternateTransportReady = false, alternateTransportStarting = false;
let alternateTransportCleanup = null, alternateTransportSocket = null;
let alternateTransportTimer = null, alternateTransportPresenceTimer = null, alternateTransportReconnectTimer = null, alternateTransportConnectTimer = null;
let alternateTransportPolling = false, alternateTransportQueue = [];
let alternateTransportGeneration = 0;
let alternateTransportConfig = { url: "", token: "" };
const multiplayerTransportNames = {
  p2p: "Peer-to-peer", "supabase-realtime": "Supabase Realtime",
  "supabase-polling": "Supabase HTTPS polling", websocket: "WebSocket relay",
  "https-polling": "HTTPS relay polling"
};
function multiplayerStorageKey(name) { return `discard-multiplayer-${name}:${currentUser?.id || "default"}`; }
function loadMultiplayerTransportSettings() {
  try {
    multiplayerTransportMode = localStorage.getItem(multiplayerStorageKey("transport")) || "p2p";
    if (!Object.hasOwn(multiplayerTransportNames, multiplayerTransportMode)) multiplayerTransportMode = "p2p";
    alternateTransportConfig = { url: localStorage.getItem(multiplayerStorageKey("relay-url")) || "", token: localStorage.getItem(multiplayerStorageKey("relay-token")) || "" };
  } catch { multiplayerTransportMode = "p2p"; alternateTransportConfig = { url: "", token: "" }; }
}
function updateMultiplayerTransportUI() {
  const select = document.getElementById("multiplayerTransportSelect");
  const status = document.getElementById("multiplayerTransportStatus");
  const config = document.getElementById("multiplayerRelaySettings");
  const url = document.getElementById("multiplayerRelayUrl");
  const token = document.getElementById("multiplayerRelayToken");
  if (select) select.value = multiplayerTransportMode;
  if (status) status.textContent = multiplayerTransportMode === "p2p" ? "Default · Original PeerJS behavior" : (alternateTransportReady ? "Connected · " : "Selected · ") + multiplayerTransportNames[multiplayerTransportMode];
  if (config) config.hidden = !["websocket", "https-polling"].includes(multiplayerTransportMode);
  if (url && url.value !== alternateTransportConfig.url) url.value = alternateTransportConfig.url;
  if (token && token.value !== alternateTransportConfig.token) token.value = alternateTransportConfig.token;
}
function stopAlternateTransport() {
  alternateTransportGeneration++;
  alternateTransportReady = false; alternateTransportStarting = false; alternateTransportPolling = false;
  clearInterval(alternateTransportTimer); clearInterval(alternateTransportPresenceTimer); clearTimeout(alternateTransportReconnectTimer); clearTimeout(alternateTransportConnectTimer);
  alternateTransportTimer = alternateTransportPresenceTimer = alternateTransportReconnectTimer = alternateTransportConnectTimer = null;
  try { alternateTransportCleanup?.(); } catch {}
  alternateTransportCleanup = null;
  try { alternateTransportSocket?.close(); } catch {}
  alternateTransportSocket = null;
  for (const [id, entry] of conns) if (entry.alternate) conns.delete(id);
}
function setAlternateTransportStatus(message, ready = false) {
  const changed = alternateTransportStatusText !== message || alternateTransportReady !== ready;
  alternateTransportStatusText = message; alternateTransportReady = ready;
  if (ready) { transportMetrics.lastConnectedAt = Date.now(); transportMetrics.reconnectAttempts = 0; }
  if (changed) recordTransportEvent(ready ? "info" : "warn", message);
  renderNetworkStatus(); updateMultiplayerTransportUI();
}
function scheduleAlternateReconnect() {
  if (alternateTransportReconnectTimer || multiplayerTransportMode === "p2p" || !currentUser) return;
  transportMetrics.reconnectAttempts++;
  const delay = Math.min(60000, 5000 * Math.pow(2, Math.min(4, transportMetrics.reconnectAttempts - 1)));
  recordTransportEvent("warn", "Reconnect scheduled", { delayMs: delay, attempt: transportMetrics.reconnectAttempts });
  alternateTransportReconnectTimer = setTimeout(() => { alternateTransportReconnectTimer = null; stopAlternateTransport(); void startAlternateTransport(); }, delay);
}
function receiveAlternatePacket(senderId, payload) {
  if (!state || !idPattern.test(senderId || "") || senderId === state.me.id || !payload || typeof payload !== "object" || typeof payload.t !== "string") return;
  const known = !!state.friends[senderId] || publicDeadZonePeers.has(senderId) || payload.t === "friend-request" || state.requests.some(item => item.id === senderId) || state.chats.some(chat => chat.members.includes(senderId));
  if (!known) { recordTransportEvent("warn", "Ignored packet from an unrecognized sender", { sender: String(senderId).slice(0, 8) + "…" }); return; }
  let entry = conns.get(senderId);
  if (!entry || !entry.conn?.open) {
    entry = { conn: { open: true }, lastSeen: Date.now(), verified: true, nonce: null, alternate: true };
    conns.set(senderId, entry);
  } else {
    entry.lastSeen = Date.now();
  }
  transportMetrics.lastReceivedAt = Date.now();
  if (payload.t === "transport-presence") { notify(); return; }
  transportMetrics.packetsReceived++;
  try { handleData(senderId, payload); } catch (error) { console.warn("Discard alternate packet rejected:", error); recordTransportEvent("error", "Incoming packet handler failed", { error: error?.message || String(error) }); }
}
function relayBaseUrl() {
  const parsed = new URL(alternateTransportConfig.url.trim()), local = ["localhost", "127.0.0.1"].includes(parsed.hostname);
  if (multiplayerTransportMode === "websocket") {
    if (parsed.protocol !== "wss:" && !(local && parsed.protocol === "ws:")) throw new Error("Use a secure WSS relay URL.");
  } else if (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:")) throw new Error("Use an HTTPS relay URL.");
  return parsed.href.replace(/\/$/, "");
}
async function alternateTransportWait(promise, timeoutMs, message) {
  let slow = false;
  const timer = setTimeout(() => { slow = true; recordTransportEvent("warn", message + " is taking longer than expected", { thresholdMs: timeoutMs }); }, timeoutMs);
  try {
    const result = await promise;
    if (slow) recordTransportEvent("info", message + " eventually completed");
    return result;
  } finally { clearTimeout(timer); }
}
async function alternateTransportFetch(url, options = {}, timeoutMs = 10000) {
  return alternateTransportWait(fetch(url, options), timeoutMs, "Relay HTTP request");
}
async function sendAlternatePacket(id, payload, fromQueue = false) {
  if (!ownsAccountSession() || !idPattern.test(id || "") || id === currentUser?.id) return false;
  const generation = alternateTransportGeneration, accountId = currentUser.id;
  let encoded; try { encoded = JSON.stringify(payload); } catch { return false; }
  if (!encoded || new TextEncoder().encode(encoded).byteLength > 32768) return false;
  if (!alternateTransportReady) {
    if (!fromQueue && alternateTransportQueue.length < 300) { alternateTransportQueue.push({ id, payload }); recordTransportEvent("info", "Packet queued until transport reconnects", { queueLength: alternateTransportQueue.length }); return true; }
    if (!fromQueue) recordTransportEvent("error", "Transport queue is full", { queueLimit: 300 });
    return false;
  }
  try {
    if (multiplayerTransportMode === "supabase-realtime" || multiplayerTransportMode === "supabase-polling") {
      await alternateTransportWait(window.discardSupabaseMigration.sendMultiplayerPacket(accountId, id, payload), 10000, "Supabase packet send timed out.");
    } else if (multiplayerTransportMode === "websocket") {
      if (!alternateTransportSocket || alternateTransportSocket.readyState !== WebSocket.OPEN) throw new Error("Relay socket is not connected.");
      alternateTransportSocket.send(JSON.stringify({ type: "send", to: id, payload }));
    } else if (multiplayerTransportMode === "https-polling") {
      const response = await alternateTransportFetch(relayBaseUrl() + "/api/send", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + alternateTransportConfig.token }, body: JSON.stringify({ userId: accountId, recipientId: id, payload }) });
      if (!response.ok) throw new Error("HTTPS relay rejected packet (" + response.status + ").");
    }
    if (generation !== alternateTransportGeneration || currentUser?.id !== accountId) return false;
    transportMetrics.packetsSent++; transportMetrics.lastSentAt = Date.now();
    return true;
  } catch (error) {
    if (generation !== alternateTransportGeneration || currentUser?.id !== accountId) return false;
    transportMetrics.sendFailures++;
    console.warn("Discard alternate transport send failed:", error);
    recordTransportEvent("error", "Packet send failed", { recipient: String(id).slice(0, 8) + "…", error: error?.message || String(error) });
    setAlternateTransportStatus("Disconnected · " + (error.message || "send failed"), false);
    if (!fromQueue && alternateTransportQueue.length < 300) alternateTransportQueue.push({ id, payload });
    scheduleAlternateReconnect(); return false;
  }
}
async function flushAlternateTransportQueue() {
  if (!alternateTransportReady || !alternateTransportQueue.length) return;
  const generation = alternateTransportGeneration, pending = alternateTransportQueue.splice(0, 300);
  for (let i = 0; i < pending.length; i++) {
    const sent = await sendAlternatePacket(pending[i].id, pending[i].payload, true);
    if (generation !== alternateTransportGeneration) return;
    if (!sent) { alternateTransportQueue.unshift(...pending.slice(i)); break; }
  }
}
async function pollAlternateTransport() {
  if (alternateTransportPolling || !alternateTransportReady || !currentUser) return;
  const generation = alternateTransportGeneration, accountId = currentUser.id;
  alternateTransportPolling = true;
  try {
    transportMetrics.lastPollAt = Date.now();
    let events = [];
    if (multiplayerTransportMode === "supabase-realtime" || multiplayerTransportMode === "supabase-polling") events = await alternateTransportWait(window.discardSupabaseMigration.pollMultiplayerPackets(accountId), 10000, "Supabase packet poll timed out.");
    else if (multiplayerTransportMode === "https-polling") {
      const response = await alternateTransportFetch(relayBaseUrl() + "/api/poll?userId=" + encodeURIComponent(accountId), { headers: { "Authorization": "Bearer " + alternateTransportConfig.token }, cache: "no-store" });
      if (!response.ok) throw new Error("HTTPS relay polling failed (" + response.status + ").");
      const result = await response.json(); events = Array.isArray(result.events) ? result.events : [];
    }
    if (generation !== alternateTransportGeneration || currentUser?.id !== accountId) return;
    transportMetrics.lastPollSuccessAt = Date.now();
    if (events.length) recordTransportEvent("info", "Received queued multiplayer packets", { count: events.length });
    for (const event of events) receiveAlternatePacket(event.senderId || event.from, event.payload);
  } catch (error) {
    if (generation !== alternateTransportGeneration || currentUser?.id !== accountId) return;
    transportMetrics.pollFailures++;
    console.warn("Discard alternate transport poll failed:", error);
    recordTransportEvent("error", "Transport receive check failed", { error: error?.message || String(error) });
    setAlternateTransportStatus("Disconnected · " + (error.message || "poll failed"), false); scheduleAlternateReconnect();
  } finally { if (generation === alternateTransportGeneration) alternateTransportPolling = false; }
}
function announceAlternatePresence() {
  if (!alternateTransportReady || !state) return;
  for (const id of wantedPeers()) void sendAlternatePacket(id, { t: "transport-presence", at: Date.now() });
}
async function startAlternateTransport() {
  if (!state || !currentUser || multiplayerTransportMode === "p2p" || alternateTransportStarting || alternateTransportReady) return;
  const generation = alternateTransportGeneration, accountId = currentUser.id, mode = multiplayerTransportMode;
  const stillCurrent = () => generation === alternateTransportGeneration && currentUser?.id === accountId && multiplayerTransportMode === mode;
  alternateTransportStarting = true; transportMetrics.startedAt = Date.now(); recordTransportEvent("info", "Starting alternate transport", { mode: multiplayerTransportMode }); setAlternateTransportStatus("Connecting · " + multiplayerTransportNames[multiplayerTransportMode], false);
  try {
    if (multiplayerTransportMode === "supabase-realtime" || multiplayerTransportMode === "supabase-polling") {
      const service = window.discardSupabaseMigration;
      if (!service?.sendMultiplayerPacket || !service?.pollMultiplayerPackets) throw new Error("Update your Supabase migration before using this transport.");
      if (!await service.isLiveAccount(accountId)) throw new Error("Connect and migrate this profile in Server Sync first.");
      if (!stillCurrent()) return;
      if (mode === "supabase-realtime") {
        const cleanup = await service.subscribeMultiplayerPackets(accountId, () => { if (stillCurrent()) void pollAlternateTransport(); }, error => { if (!stillCurrent()) return; recordTransportEvent("error", "Supabase realtime subscription failed", { error: error?.message || String(error) }); setAlternateTransportStatus("Realtime unavailable · " + error.message, false); scheduleAlternateReconnect(); });
        if (!stillCurrent()) { try { cleanup?.(); } catch {} return; }
        alternateTransportCleanup = cleanup;
      }
      alternateTransportStarting = false; setAlternateTransportStatus("Connected · " + multiplayerTransportNames[mode], true);
      await pollAlternateTransport();
      if (!stillCurrent()) return;
      alternateTransportTimer = setInterval(() => { if (stillCurrent()) void pollAlternateTransport(); }, mode === "supabase-realtime" ? 12000 : 900);
      alternateTransportPresenceTimer = setInterval(announceAlternatePresence, 15000);
    } else if (multiplayerTransportMode === "websocket") {
      if (!alternateTransportConfig.url.trim() || !alternateTransportConfig.token.trim()) throw new Error("Enter and save your relay URL and user token.");
      if (!stillCurrent()) return;
      const socket = new WebSocket(relayBaseUrl()); alternateTransportSocket = socket;
      alternateTransportConnectTimer = setTimeout(() => {
        if (alternateTransportSocket === socket && !alternateTransportReady) {
          alternateTransportStarting = false; recordTransportEvent("error", "WebSocket relay authentication timed out");
          setAlternateTransportStatus("Relay authentication timed out", false); socket.close(); scheduleAlternateReconnect();
        }
      }, 12000);
      socket.addEventListener("open", () => {
        if (!stillCurrent() || alternateTransportSocket !== socket) return;
        recordTransportEvent("info", "WebSocket opened; authenticating relay account");
        try { socket.send(JSON.stringify({ type: "auth", userId: accountId, token: alternateTransportConfig.token })); }
        catch (error) { recordTransportEvent("error", "WebSocket authentication send failed", { error: error?.message || String(error) }); socket.close(); }
      });
      socket.addEventListener("message", event => {
        let data; try { data = JSON.parse(event.data); } catch { return; }
        if (alternateTransportSocket !== socket || multiplayerTransportMode !== "websocket") return;
        if (data.type === "ready") {
          clearTimeout(alternateTransportConnectTimer); alternateTransportConnectTimer = null;
          alternateTransportStarting = false; setAlternateTransportStatus("Connected · WebSocket relay", true);
          void flushAlternateTransportQueue(); announceAlternatePresence(); alternateTransportPresenceTimer = setInterval(announceAlternatePresence, 15000);
        } else if (data.type === "packet") receiveAlternatePacket(data.from, data.payload);
        else if (data.type === "error") {
          clearTimeout(alternateTransportConnectTimer); alternateTransportConnectTimer = null;
          alternateTransportStarting = false; recordTransportEvent("error", "Relay rejected the WebSocket session or packet", { error: String(data.message || "rejected") });
          setAlternateTransportStatus("Relay error · " + String(data.message || "rejected"), false); scheduleAlternateReconnect();
        }
      });
      socket.addEventListener("error", () => {
        if (!stillCurrent() || alternateTransportSocket !== socket) return;
        clearTimeout(alternateTransportConnectTimer); alternateTransportConnectTimer = null;
        alternateTransportStarting = false; recordTransportEvent("error", "WebSocket network error");
        setAlternateTransportStatus("WebSocket relay connection failed.", false); scheduleAlternateReconnect();
      });
      socket.addEventListener("close", event => {
        if (stillCurrent() && alternateTransportSocket === socket) {
          clearTimeout(alternateTransportConnectTimer); alternateTransportConnectTimer = null;
          alternateTransportStarting = false; alternateTransportReady = false;
          recordTransportEvent("warn", "WebSocket relay closed", { code: event.code, reason: event.reason || "No close reason" });
          setAlternateTransportStatus("Relay disconnected · reconnecting…", false); scheduleAlternateReconnect();
        }
      });
    } else if (multiplayerTransportMode === "https-polling") {
      if (!alternateTransportConfig.url.trim() || !alternateTransportConfig.token.trim()) throw new Error("Enter and save your relay URL and user token.");
      relayBaseUrl(); alternateTransportStarting = false; alternateTransportReady = true;
      await pollAlternateTransport();
      if (!stillCurrent()) return;
      if (alternateTransportReady) {
        setAlternateTransportStatus("Connected · HTTPS relay polling", true); await flushAlternateTransportQueue(); announceAlternatePresence();
        alternateTransportTimer = setInterval(() => { void pollAlternateTransport(); }, 900);
        alternateTransportPresenceTimer = setInterval(announceAlternatePresence, 15000);
      }
    }
    if (alternateTransportStarting) alternateTransportStarting = false;
    if (alternateTransportReady && stillCurrent()) { for (const id of Object.keys(state.friends)) greet(id); await flushAlternateTransportQueue(); }
  } catch (error) {
    if (!stillCurrent()) return;
    alternateTransportStarting = false; setAlternateTransportStatus("Unavailable · " + (error.message || "transport setup failed"), false);
  }
}
async function setMultiplayerTransport(mode) {
  if (!currentUser || !Object.hasOwn(multiplayerTransportNames, mode)) return;
  const previousMode = multiplayerTransportMode;
  localStorage.setItem(multiplayerStorageKey("transport"), mode); multiplayerTransportMode = mode;
  recordTransportEvent("info", "Multiplayer transport changed", { from: previousMode, to: mode });
  stopAlternateTransport(); alternateTransportQueue = [];
  if (mode === "p2p") {
    alternateTransportStatusText = "Not selected";
    const ready = Boolean(peer?.open && !peer.disconnected && !peer.destroyed);
    setNet(ready ? "Connected" : "Disconnected — connecting...", ready);
    updateMultiplayerTransportUI(); startPeer(); connectAll(); return;
  }
  setAlternateTransportStatus("Connecting · " + multiplayerTransportNames[mode], false);
  updateMultiplayerTransportUI();
  void startAlternateTransport();
}
function saveMultiplayerRelaySettings() {
  const url = document.getElementById("multiplayerRelayUrl")?.value.trim() || "";
  const token = document.getElementById("multiplayerRelayToken")?.value.trim() || "";
  alternateTransportConfig = { url, token };
  localStorage.setItem(multiplayerStorageKey("relay-url"), url); localStorage.setItem(multiplayerStorageKey("relay-token"), token);
  if (["websocket", "https-polling"].includes(multiplayerTransportMode)) { stopAlternateTransport(); void startAlternateTransport(); }
  updateMultiplayerTransportUI();
}
function updateServerAccountLabel() {
  const label = document.getElementById("serverAccountLabel");
  if (label) label.hidden = !serverMode;
  const toggle = document.getElementById("connectionModeToggle");
  if (toggle) { toggle.disabled = !currentUser || !localStorage.getItem(`discard-server-account:${currentUser.id}`); toggle.textContent = serverMode ? "Switch to P2P only" : "Enable server sync"; }
  const status = document.getElementById("connectionModeStatus"); if(status) status.textContent = serverMode ? "Server + peer-to-peer" : "Peer-to-peer only";
}
let serverRealtimeUnsubscribe = null;
let serverPresenceTimer = null;
let snapshot = { friends: [], requests: [], chats: [], user: null };
const gameActivity = new Map();
const friendHostingRegistry = new window.DiscardFriendHosting.Registry();
const friendHostingSessions = friendHostingRegistry.sessions;
const myHostingSessions = new Map();
const FRIEND_HOSTING_LEASE_MS = window.DiscardFriendHosting.LEASE_MS;
const FRIEND_HOSTING_REFRESH_MS = 30000;
const friendHostingGames = window.DiscardFriendHosting.GAMES;
let openFriendHostingPicker = null;
function friendHostingKey(hostId, gameId, sessionId) {
  return `${hostId}:${gameId}:${sessionId}`;
}
function validFriendHostingSession(session, hostId) {
  return window.DiscardFriendHosting.validSession(session, hostId);
}
function activeFriendHostingSession(session) {
  return !!session && state?.friends?.[session.hostId] && isOnline(session.hostId)
    && friendHostingSessions.get(friendHostingKey(session.hostId, session.gameId, session.sessionId)) === session
    && validFriendHostingSession(session, session.hostId);
}
function closeFriendHostingPicker(picker) {
  if (!picker) return;
  window.clearTimeout(picker.emptyTimer);
  picker.emptyTimer = 0;
  picker.panel?.remove();
  if (openFriendHostingPicker === picker) openFriendHostingPicker = null;
}
function dismissEmptyFriendHostingPicker(picker) {
  if (picker.emptyTimer) return;
  picker.emptyTimer = window.setTimeout(() => {
    picker.emptyTimer = 0;
    if (openFriendHostingPicker !== picker || !picker.panel.isConnected) return;
    const hasSession = [...friendHostingSessions.values()]
      .some(session => session.gameId === picker.gameId && activeFriendHostingSession(session));
    if (hasSession) {
      refreshFriendHostingPicker();
      return;
    }
    closeFriendHostingPicker(picker);
  }, 5000);
}
function refreshFriendHostingPicker() {
  const picker = openFriendHostingPicker;
  if (!picker?.panel?.isConnected) { openFriendHostingPicker = null; return; }
  const sessions = [...friendHostingSessions.values()]
    .filter(session => session.gameId === picker.gameId && activeFriendHostingSession(session))
    .sort((a, b) => a.hostName.localeCompare(b.hostName) || a.timestamp - b.timestamp);
  picker.list.replaceChildren();
  if (!sessions.length) {
    const empty = document.createElement("p");
    empty.textContent = "No accepted friends are online and hosting this game.";
    empty.style.cssText = "margin:6px 0;color:#b9c9dc;font-size:12px";
    picker.list.append(empty);
    if (!picker.emptyTimer) {
      picker.status.textContent = "Closing in 5 seconds…";
      dismissEmptyFriendHostingPicker(picker);
    }
    return;
  }
  if (picker.emptyTimer) {
    window.clearTimeout(picker.emptyTimer);
    picker.emptyTimer = 0;
  }
  if (picker.status.textContent === "Closing in 5 seconds…") picker.status.textContent = "";
  for (const session of sessions) {
    const button = document.createElement("button");
    button.type = "button";
    button.style.cssText = "display:flex;width:100%;flex-direction:column;align-items:flex-start;gap:2px;margin:3px 0;padding:8px;border:1px solid #536a82;border-radius:8px;background:#1d2b3d;color:#eef6ff;text-align:left;cursor:pointer";
    const title = document.createElement("strong");
    title.textContent = session.hostName;
    const detail = document.createElement("small");
    detail.textContent = `Online · ${session.gameName} · ${session.status === "in-game" ? "In game" : "Hosting"}`;
    detail.style.color = "#b9c9dc";
    button.append(title, detail);
    button.addEventListener("click", async () => {
      const current = friendHostingSessions.get(friendHostingKey(session.hostId, session.gameId, session.sessionId));
      if (!activeFriendHostingSession(current)) {
        picker.status.textContent = "That session is no longer available. Choose another friend.";
        refreshFriendHostingPicker();
        return;
      }
      if (button.disabled) return;
      if (picker.input) {
        picker.input.value = current.joinCode;
        const EventType = picker.input.ownerDocument.defaultView?.Event || Event;
        picker.input.dispatchEvent(new EventType("input", { bubbles: true }));
      }
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      detail.textContent = "Connecting…";
      picker.status.textContent = `Connecting to ${current.hostName}…`;
      try {
        const result = await picker.join(current);
        if (result === false) throw new Error("The game could not start its join process.");
        if (openFriendHostingPicker === picker) closeFriendHostingPicker(picker);
      } catch (error) {
        if (openFriendHostingPicker === picker && button.isConnected) {
          button.disabled = false;
          button.removeAttribute("aria-busy");
          detail.textContent = `Online · ${current.gameName} · ${current.status === "in-game" ? "In game" : "Hosting"}`;
          picker.status.textContent = error?.message || "Could not join that session. Try again.";
        }
      }
    });
    picker.list.append(button);
  }
}
function clearFriendHostingFor(hostId) {
  friendHostingRegistry.clearHost(hostId);
  refreshFriendHostingPicker();
}
function receiveFriendHosting(from, data) {
  if (!state?.friends?.[from]) return;
  if (friendHostingRegistry.receive(from, data)) refreshFriendHostingPicker();
}
function publishFriendHostingSession(session) {
  if (!state || session.hostId !== state.me.id) return;
  const packet = { t: "friend-hosting", ...session };
  for (const friendId of Object.keys(state.friends)) {
    if (friendId !== state.me.id) sendTo(friendId, packet);
  }
}
function startFriendHosting(gameId, gameName, sessionId, joinCode, status = "hosting") {
  if (!state?.me || !friendHostingGames.has(gameId)
    || typeof gameName !== "string" || !gameName.trim() || gameName.length > 48
    || typeof sessionId !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(sessionId)
    || typeof joinCode !== "string" || !/^[0-9]{5}$/.test(joinCode)
    || !["hosting", "in-game"].includes(status)) {
    console.warn("Discard Join Friend: invalid hosting announcement details.");
    return false;
  }
  const now = Date.now();
  const session = {
    hostId: state.me.id,
    hostName: (viewPerson(state.me.id)?.displayName || state.me.displayName || state.me.username).slice(0, 32),
    gameId,
    gameName: gameName.trim(),
    sessionId,
    joinCode,
    status,
    timestamp: now,
    expiresAt: now + FRIEND_HOSTING_LEASE_MS
  };
  myHostingSessions.set(friendHostingKey(session.hostId, gameId, sessionId), session);
  publishFriendHostingSession(session);
  return true;
}
function stopFriendHosting(gameId, sessionId) {
  if (!state?.me || typeof gameId !== "string" || typeof sessionId !== "string") return;
  const key = friendHostingKey(state.me.id, gameId, sessionId);
  const session = myHostingSessions.get(key);
  if (!session) return;
  myHostingSessions.delete(key);
  for (const friendId of Object.keys(state.friends || {})) {
    if (friendId !== state.me.id) sendTo(friendId, {
      t: "friend-hosting-stop", hostId: state.me.id, gameId, sessionId, timestamp: Date.now()
    });
  }
}
function stopAllFriendHosting() {
  for (const session of [...myHostingSessions.values()]) {
    stopFriendHosting(session.gameId, session.sessionId);
  }
}
function showFriendHostingPicker({ gameId, gameName, input = null, join, anchor }) {
  if (typeof join !== "function" || !friendHostingGames.has(gameId)
    || !anchor || typeof anchor.getBoundingClientRect !== "function") {
    console.warn("Discard Join Friend: picker requires a supported game and an anchor.");
    return;
  }
  closeFriendHostingPicker(openFriendHostingPicker);
  const panel = document.createElement("div");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", `Friends hosting ${gameName}`);
  panel.style.cssText = "position:fixed;z-index:100000;max-width:min(310px,calc(100vw - 24px));width:290px;max-height:min(65vh,420px);overflow:auto;padding:10px;border:1px solid #687f9b;border-radius:10px;background:#111b2a;color:#eef6ff;box-shadow:0 10px 32px #0009";
  const header = document.createElement("div");
  header.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px";
  const heading = document.createElement("strong");
  heading.textContent = `Friends hosting ${gameName}`;
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "×";
  closeButton.setAttribute("aria-label", "Close Join Friend list");
  closeButton.style.cssText = "display:grid;place-items:center;flex:none;width:26px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:#b9c9dc;font:inherit;font-size:20px;line-height:1;cursor:pointer";
  const list = document.createElement("div");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.style.cssText = "margin:6px 0 0;color:#ffd88b;font-size:12px";
  header.append(heading, closeButton);
  panel.append(header, list, status);
  document.body.append(panel);
  const bounds = anchor.getBoundingClientRect();
  panel.style.left = `${Math.max(12, Math.min(bounds.left, innerWidth - 302))}px`;
  panel.style.top = `${Math.max(12, Math.min(bounds.bottom + 5, innerHeight - 430))}px`;
  const picker = { gameId, gameName, input, join, panel, list, status, emptyTimer: 0 };
  openFriendHostingPicker = picker;
  closeButton.addEventListener("click", () => closeFriendHostingPicker(picker));
  refreshFriendHostingPicker();
}
function attachFriendHostingInput({ gameId, gameName, input, join }) {
  if (!input || input.dataset.friendJoinAttached === "true") return;
  if (!friendHostingGames.has(gameId) || typeof join !== "function") {
    console.warn("Discard Join Friend: input requires a supported game and a join handler.");
    return;
  }
  input.dataset.friendJoinAttached = "true";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Join Friend";
  button.setAttribute("aria-label", `Join a friend hosting ${gameName}`);
  button.style.cssText = "margin:4px;padding:7px 10px;border:1px solid #7189a4;border-radius:7px;background:#263a52;color:#f2f7ff;font:inherit;font-size:12px;white-space:nowrap;cursor:pointer";
  input.insertAdjacentElement("afterend", button);
  button.addEventListener("click", () => {
    showFriendHostingPicker({ gameId, gameName, input, join, anchor: button });
  });
}
window.discardJoinFriend = {
  host: startFriendHosting,
  stop: stopFriendHosting,
  attachInput: attachFriendHostingInput,
  showPicker: showFriendHostingPicker
};
window.addEventListener("pagehide", stopAllFriendHosting);
window.setInterval(() => {
  const now = Date.now();
  friendHostingRegistry.expire(now, hostId => !!state?.friends?.[hostId]);
  for (const [key, session] of myHostingSessions) {
    if (session.expiresAt <= now || session.hostId !== state?.me?.id) {
      myHostingSessions.delete(key);
      continue;
    }
    if (now - session.timestamp >= FRIEND_HOSTING_REFRESH_MS) {
      session.timestamp = now;
      session.expiresAt = now + FRIEND_HOSTING_LEASE_MS;
      publishFriendHostingSession(session);
    }
  }
  refreshFriendHostingPicker();
}, 5000);
let myGameActivity = '';
window.setDiscardGameActivity = name => {
  myGameActivity = typeof name === 'string' ? name.slice(0,48) : '';
  if (!state) return;
  for (const id of Object.keys(state.friends)) sendTo(id, { t:'activity', game:myGameActivity });
  renderedKeys.friends = '';
  refreshSnapshot();
};
function friendGame(id){const a=gameActivity.get(id);return a&&isOnline(id)&&Date.now()-a.at<120000?a.game:'';}
const otherGameModals=[['gameModal','Garlic Fone'],['partyGameModal','Party Games'],['unoModal','Uno'],['hangModal','Hangman']];
function watchGamePresence(){
  const sync=()=>{
    const playing=otherGameModals.find(([id])=>{const el=document.getElementById(id);return el&&!el.classList.contains('hidden')&&!el.hidden;});
    if(playing&&myGameActivity!==playing[1])window.setDiscardGameActivity(playing[1]);
    else if(!playing&&otherGameModals.some(([,name])=>name===myGameActivity))window.setDiscardGameActivity('');
  };
  for(const [id] of otherGameModals){
    const el=document.getElementById(id);
    if(el)new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['class','hidden','style']});
  }
  sync();
}
watchGamePresence();
window.setInterval(()=>{
  if(state&&myGameActivity)for(const id of Object.keys(state.friends))sendTo(id,{t:'activity',game:myGameActivity});
},45000);
let activeChatId = null;
let refreshing = false;
let refreshQueued = false;
let renderedKeys = {};
let friendsLoadStatus = "loading";
let renderedChatId = null;
let preferenceSaveTimer = null;

const APP_VERSION = "9.2.4";
const UPDATE_LOG = [
  { version: "9.2.4", notes: ["Kept the Movies library inside Discard and enabled storage-access permission for its embedded player."] },
  { version: "9.2.1", notes: ["Stabilized selectable multiplayer transports, added detailed connection diagnostics and error history, and fixed Fractured multiplayer simulation."] },
  { version: "9.2.0", notes: ["Added selectable multiplayer transports: Supabase Realtime, Supabase HTTPS polling, WebSocket relay and HTTPS relay polling. Peer-to-peer remains the default and its original path is preserved."] },
  { version: "9.1.10", notes: ["Steer pieces in real time in 3-Player Chess. Walk into enemy pieces to capture them and keep your king alive."] },
  { version: "9.1.9", notes: ["Move any time in 3-Player Chess, both on one device and in online rooms."] },
  { version: "9.1.8", notes: ["Added 3-Player Chess with White, Red, and Blue sets, local turns, and five-digit online rooms."] },
  { version: "9.1.7", notes: ["Get notified when a friend comes online. Multiplayer room codes now use five digits."] },
  { version: "9.1.6", notes: ["The sidebar connection status follows PeerJS signaling, including when no friends are connected."] },
  { version: "9.1.5", notes: ["The sidebar shows Connected only while a peer-to-peer connection is active."] },
  { version: "9.1.4", notes: ["Upgraded Block Mystery bots with role-aware decisions, smarter pursuit and escape routes, better target awareness, and tactical Murderer abilities."] },
  { version: "9.1.3", notes: ["Improved Join Friend reliability with real connection confirmation, clearer retry feedback, and stronger Block Mystery lobby handling."] },
  { version: "9.1.2", notes: ["Added a local PeerJS 1.5.4 backup when unpkg.com cannot load."] },
  { version: "9.1.1", notes: ["Removed the standalone Uno entry from Experimental Games."] },
  { version: "9.1.0", notes: ["Slipstream: drift, off-road and drag builds, new wheels and handling, two cities, mountain roads and a dirt trail."] },
  { version: "9.0.1", notes: ["APEX Collision: new Three.js driving engine, four-wheel suspension, Meridian Bay, garage upgrades and friend rooms."] },
  { version: "9.0.0", notes: ["Uno: completely redesigned mode, lobby, room-code and host/join experience, with friend join support and pregame options.", "Fixed Uno lobby retries, room join validation and friend-only access."] },
  { version: "8.3.3", notes: ["Slipstream: Sunport Free Drive with tire grip, momentum, handbrake turns, jumps and two-player cruising."] },
  { version: "8.3.2", notes: ["Slipstream replaces Apex Collision with four detailed cars, three routes, solo and friend races, and adaptive Chromebook graphics."] },
  { version: "8.3.1", notes: ["Expanded the Friends page with live online presence, P2P status, ping, game activity, and server details."] },
  { version: "8.3.0", notes: ["Added a dedicated Friends page to main navigation and removed the Home friends list and duplicate sidebar buttons.", "Friend Join lists now close after five seconds when empty and include a close button."] },
  { version: "8.2.8", notes: ["Polished the diagnostics dashboard and added a passcode gate."] },
  { version: "8.2.7", notes: ["Added a detailed, privacy-redacted diagnostics panel for internet health, peer signaling, WebRTC connections, sync, storage, and device state."] },
  { version: "8.2.6", notes: ["Restored v8.0.0 peer-connection behavior while preserving later app features."] },
  { version: "8.2.5", notes: ["Peer signaling now has one delayed startup retry and one in-place reconnect per disconnect, without an automatic retry loop. Game-joining retries remain enabled."] },
  { version: "8.2.4", notes: ["Peer signaling now makes one in-place reconnect attempt per disconnect; it never enters a destroy/recreate loop. Game-joining retries remain enabled."] },
  { version: "8.2.3", notes: ["Removed automatic retries for app-level Peer signaling. Use Retry connections to restart it manually; game-joining retries remain enabled."] },
  { version: "8.2.2", notes: ["Peer signaling no longer automatically destroys and recreates the shared peer. Use Retry connections for a manual reset; game-joining retries remain enabled."] },
  { version: "8.2.1", notes: ["Slower peer connections now have up to 10 seconds to establish before retrying; retries back off so clients can reach hosts that are still coming online."] },
  { version: "8.2.0", notes: ["Fixed Peer signaling reconnect loops: retries now wait for confirmed signaling recovery, restart after a 3.5-second stall, and use backoff."] },
  { version: "8.1.0", notes: ["Click the sidebar version to open the update history.", "Multiplayer connections retry after a 3.5-second stall using the same join code, including signaling.", "Hosts can kick players from supported multiplayer lobbies."] },
  { version: "8.0.0", notes: ["Join accepted friends' active multiplayer sessions directly from each game's join-code field."] },
  { version: "7.5.16", notes: ["Uniform game card sizes across the Games tab."] },
  { version: "7.5.15", notes: ["Improved monster hearing, memory, corner stalking and attack collision."] },
  { version: "7.5.14", notes: ["Online friends appear below pinned chats and above offline chats."] },
  { version: "7.5.13", notes: ["Stealth monster phases, locker searches, inventory supplies, environment marks and adaptive graphics."] },
  { version: "7.5.12", notes: ["Camera-facing chunk streaming and independent monster navigation."] },
  { version: "7.5.11", notes: ["Two-stage cabinet looting, item prompts, persistent monster tracking and Shift sprint."] },
  { version: "7.5.9", notes: ["Wall-mounted persistent lockers, full viewport and monster stalking."] },
  { version: "7.5.8", notes: ["Rotating 3D character locker and unlockable accessories."] },
  { version: "7.5.7", notes: ["Imported animated horned demon with blended movement and attack clips."] },
  { version: "7.5.6", notes: ["Cinematic blackout recovery, no monster teleporting, spined creature and hidden locked exit."] },
  { version: "7.5.5", notes: ["Searchable loot lockers, spare batteries, collectible coins and suit purchases."] },
  { version: "7.5.4", notes: ["Backrooms extended glitch warning and scarier creature model."] },
  { version: "7.5.4", notes: ["Consistent yellow Backrooms materials, earlier interference and scarier creature."] },
  { version: "7.5.3", notes: ["Redesigned Backrooms card, room-code lobby and customizable hazmat locker."] },
  { version: "7.5.2", notes: ["Backrooms monster sight-based pursuit, sprinting, smoother navigation and organic gait."] },
  { version: "7.5.1", notes: ["Open classic Backrooms layouts, patterned wallpaper and manual E pickups."] },
  { version: "7.5.0", notes: ["Version milestone for the Backrooms expansion."] },
  { version: "7.1.39", notes: ["Remove abruptly appearing fake explorers and phantom radar teammates in Backrooms."] },
  { version: "7.1.38", notes: ["Backrooms connected creature joints, improved pickups, wall collision and sanity recovery in lit rooms."] },
  { version: "7.1.37", notes: ["Backrooms monster strikes, injured crawling, blood effects and improved creature animation."] },
  { version: "7.1.36", notes: ["Backrooms survival expansion: sanity, hallucinations, revives, spectating, environmental zones and horror audio."] },
  { version: "7.1.35", notes: ["Backrooms: open rooms, darker lighting, proximity radar, hazmat suits and rare mimic entity."] },
  { version: "7.1.34", notes: ["Backrooms WebGL 3D overhaul, first-person mouse controls and streamed geometry."] },
  { version: "7.1.27", notes: ["Infinite Backrooms chunks and optional manual server migration."] },
  { version: "7.1.26", notes: ["Fix Backrooms Escape game tab registration and opening."] },
  { version: "7.1.25", notes: ["Backrooms Escape pregame lobby with player roster and host-controlled start."] },
  { version: "7.1.24", notes: ["Backrooms Escape with procedural mazes, cooperative exploration, flashlight batteries and shared lighting."] },
  { version: "7.1.23", notes: ["Fractured multiplayer lobbies, host-controlled rounds and smooth movement."] },
  { version: "7.1.22", notes: ["Synchronize Home and Messages live friend presence."] },
  { version: "7.1.21", notes: ["Restored gray offline presence indicators."] },
  { version: "7.1.20", notes: ["Fractured joins the main Games library with shared multiplayer survival and a dedicated tab; improved game tab cleanup."] },
  { version: "7.1.19", notes: ["Stronger chess and checkers AI, optional checkers captures, redesigned board and animated pieces."] },
  { version: "7.1.18", notes: ["Open Home by default on startup."] },
  { version: "7.1.17", notes: ["Added clear green online and red offline avatar indicators on Home and in direct chats."] },
  { version: "7.1.16", notes: ["Removed duplicate connection details from the chat sidebar; full connection status remains on Home."] },
  { version: "7.1.15", notes: ["Redesigned Home with level, connection and clickable friend panels; added peer counts, retry, nicknames, pins and unread badges."] },
  { version: "7.1.14", notes: ["Add nine playtime, exploration and level achievements to account profiles and Home."] },
  { version: "7.1.13", notes: ["Account XP and levels based on combined playtime, with progress bars and most played games on Home and profiles."] },
  { version: "7.1.12", notes: ["Dock Games beside the friend sidebar and reconnect stale peer sessions automatically."] },
  { version: "7.1.11", notes: ["Add Home, Messages and Games navigation, friend connection dashboard and peer ping display."] },
  { version: "7.1.10", notes: ["Restore heartbeat replies across account modes and measure peer latency."] },
  { version: "7.1.9", notes: ["Retry pending peer messages on active connections and refresh delivery status immediately after acknowledgment."] },
  { version: "7.1.8", notes: ["Show loading immediately on profile selection and render cached chats before server synchronization."] },
  { version: "7.1.7", notes: ["Animated account loading screen, parallel friendship loading and reversible P2P-only connection mode."] },
  { version: "7.1.6", notes: ["Show friend loading and retry states during server synchronization."] },
  { version: "7.1.5", notes: ["Load migrated friends independently of chat history."] },
  { version: "7.1.4", notes: ["Reduce repeated server snapshot requests and preserve the last successful snapshot during timeouts."] },
  { version: "7.1.3", notes: ["Republish migrated-account friendship synchronization fix."] },
  { version: "7.1.2", notes: ["Preserve local friends and group chats during migrated-account synchronization."] },
  { version: "7.1.1", notes: ["Functional enclosed hiding closets with entrance doors and occupant concealment.", "Restored missing release notes."] },
  { version: "7.0.11", notes: ["Added roofs at wall height across Block Mystery maps."] },
  { version: "7.0.10", notes: ["Fixed wall gaps and overlapping decorative doors."] },
  { version: "7.0.9", notes: ["Automatic map rotation replaces voting; more varied room layouts."] },
  { version: "7.0.8", notes: ["Fixed a round-start rendering crash and updated version numbering."] },
  { version: "6.7.37", notes: ["Added interactive doors and initial closet spaces."] },
  { version: "6.7.36", notes: ["Added killer rush and sense abilities."] },
  { version: "6.7.35", notes: ["Added stylized hit effects."] },
  { version: "6.7.34", notes: ["Introduced irregular map footprints."] },
  { version: "6.7.33", notes: ["Expanded map variety and horror lighting."] },
  { version: "6.7.32", notes: ["Changed knife throw control to E."] },
  { version: "6.7.31", notes: ["Locked first-person spectating to the selected player."] },
  { version: "6.7.30", notes: ["First-person horror gameplay and throwable knives."] },
  { version: "6.7.29", notes: ["Screen sharing performance improvements."] },
  { version: "6.7.28", notes: ["Fixed mixed-account unread notifications."] },
  { version: "6.7.27", notes: ["Restored Ctrl+F fullscreen and added screen-share fullscreen."] },
  { version: "6.7.26", notes: ["Improved screen sharing frame-rate settings."] },
  { version: "6.7.22", notes: ["Preserved local conversation pins during server refreshes and forced chat rendering after message sends."] },
  { version: "6.7.21", notes: ["Improved phone safe-area colors and prevented accidental page zoom."] },
  { version: "6.7.20", notes: ["Install verified updates directly in local HTML loaders instead of reloading the old file."] },
  { version: "6.7.19", notes: ["Fixed stale conversation rendering and queued overlapping refreshes; server messages no longer imply delivery without recipient confirmation."] },
  { version: "6.7.18", notes: ["Mirrored your own camera preview, combined peer and server online indicators, and removed a redundant snapshot download after sending messages."] },
  { version: "6.7.17", notes: ["Restored private friend nicknames in server-backed chats and friend lists."] },
  { version: "6.7.16", notes: ["Redesigned release notes with a featured latest release and clearer history.", "Improved call controls, responsive participant layout, media feedback and ringing timeout cleanup."] },
  { version: "6.7.11", notes: ["Automatically opens server migration for each local profile; signing in completes migration without a separate upload step."] },
  { version: "6.7.10", notes: ["Migrated accounts now use Supabase for friends, chats, messages, presence, typing, notifications, attachments, and game invitations; calls and live gameplay remain peer-to-peer. Existing local data stays intact during migration."] },
  { version: "6.7.9", notes: ["Added optional Supabase account backup migration without removing local data."] },
  { version: "6.7.8", notes: ["Prepared cloud profile registration and migration without deleting local profiles."] },
  { version: "6.7.7", notes: ["Experimental cloud messaging, persistent profiles, friend requests and group chats; refresh and profile validation fixes."] },
  { version: "6.7.6", notes: ["Discord-style calling layout, prominent red Hang up button, participant tiles, and persistent minimized calls."] },
  { version: "6.7.3", notes: ["Press R in solo Block Blast and confirm with Enter to restart."] },
  { version: "6.7.2", notes: ["Rebalanced Block Blast scoring for higher runs and improved simultaneous placement in Shared Board co-op."] },
  { version: "6.7.1", notes: ["Refreshed chat, profiles, tabs, and the Games library. New puzzle HUDs, brighter block pieces, and clearer score feedback for Block Blast and Tetris."] },
  { version: "6.7.0", notes: ["Redesigned the Games library and refreshed game interfaces. Chess, Checkers, Connect 4, Cat Courtyards, and Brick Toss now each open in their own game tab."] },
  { version: "6.6.9", notes: ["Smoother Tetris with frame-driven controls and efficient board updates. Improved board-game visuals, Cat Courtyards marking, and Brick Toss feedback."] },
  { version: "6.6.8", notes: ["Redesigned Cat Courtyards with animated cats and puzzle feedback. Added computer opponents to Chess, Checkers, and Connect 4."] },
  { version: "6.6.7", notes: ["Cat Courtyards now generates progressively larger levels, with three lives, double-tap guesses, and drag marking."] },
  { version: "6.6.6", notes: ["Online join codes for Chess, Checkers, and Connect 4. Brick Toss now has training, wins, eggs, and pets. Cat Courtyards now hides the cats."] },
  { version: "6.6.5", notes: ["Added Chess, Checkers, Connect 4, Cat Courtyards, and Brick Toss to Games."] },
  { version: "6.6.4", notes: ["Block Mystery: start immediately when all players vote, slower and less accurate NPCs, improved lobby joining. Apex loading fix."] },
  { version: "6.6.3", notes: ["Inline required game and mobile styles for local loaders."] },
  { version: "6.6.2", notes: ["Block Mystery: scoped game styles, improved error recovery and reduced menu rendering load."] },
  { version: "6.6.1", notes: ["Block Mystery: rebuilt the third-person camera, movement, touch controls, weapon slot, arena lighting, and interface."] },
  { version: "6.6.0", notes: ["Added Block Mystery, an original 3D deduction game with solo NPC rounds, five-letter multiplayer lobbies, map voting, and customizable characters."] },
  { version: "6.5.1", notes: ["Removed keyboard instruction text from the profile picker."] },
  { version: "6.5.0", notes: ["Centered console profile picker with circular avatars, glowing blue selection and an add-profile tile."] },
  { version: "6.4.9", notes: ["Blue full-screen console profile picker with horizontal keyboard navigation."] },
  { version: "6.4.8", notes: ["Console-style profile chooser with animated Discard background, saved avatars and local activity status."] },
  { version: "6.4.7", notes: ["Press Enter on the profile chooser to open your most recently used profile."] },
  { version: "6.4.6", notes: ["Fixed local profile selection opening the wrong profile handler."] },
  { version: "6.4.5", notes: ["Choose a local profile from the new password-free start screen."] },
  { version: "6.4.4", notes: ["Local password changes and one-time recovery codes."] },
  { version: "6.4.3", notes: ["Apex: F1 Grand Prix and Thunder Dome circuits, stronger nitrous and directional minimap arrows."] },
  { version: "6.3.12", notes: ["Offline AI: correct invalid relative asset URL in ONNX WebAssembly module initialization; reuse existing offline packs."] },
  { version: "6.3.11", notes: ["Offline AI: explicit local WASM binary initialization, storage timeouts, individual-file import fallback, detailed startup diagnostics and inference watchdog."] },
  { version: "6.3.10", notes: ["Block Blast co-op: preserve the held piece and pointer capture when a teammate places a block; update shared board cells in place and recheck placement previews."] },
  { version: "6.3.9", notes: ["Discard AI: offline model and runtime folder import, local storage and no remote AI resource fallback; low-memory Chromebook inference."] },
  { version: "6.3.8", notes: ["Improved update delivery: lower concurrent downloads, longer timeouts, retries, progress indicators and explicit release references. Includes Chromebook low-memory Discard AI."] },
  { version: "6.2.17", notes: ["Discard AI: 4 GB Chromebook low-memory mode, limited attention context and short generation, automatic model unloading when idle or switching tabs, and efficient streaming."] },
  { version: "6.2.16", notes: ["Discard AI: real on-device SmolLM2 language model with WASM worker inference, token streaming, cancellation, conversation context, download status and no API key."] },
  { version: "6.2.15", notes: ["Added Shifting Worlds with free robot and vehicle customization, open-world multiplayer combat and embedded Discard game tab.", "Apex: fixed startup exhaust variable and enforced per-gear redline speed limits."] },
  { version: "6.2.14", notes: ["Experimental Games rebuilt into six independent genres, with a password-protected catalog inside Games, local playtime and online score challenges."] },
  { version: "6.2.13", notes: ["Apex: named saved car collection, full customization snapshots, thumbnails and equip/view controls."] },
  { version: "6.2.12", notes: ["Apex: stronger nitrous, dynamic boost FOV, blue screen edges and exhaust flames, gear-shift backfire and manual transmission (Q/E)."] },
  { version: "6.2.11", notes: ["Apex: start/finish line lap timing, stable race positions, synchronized lap clocks and reduced physics/network workload."] },
  { version: "6.2.10", notes: ["Validate local AI model configuration downloads and report invalid server responses."] },
  { version: "6.2.9", notes: ["Replaced Gemini API chat with experimental local Discard AI; no API key required. Initial model download required."] },
  { version: "6.2.8", notes: ["Improved Gemini API connection, model selection, connection testing, and error reporting."] },
  { version: "6.1.17", notes: ["Gemini now connects directly with a personal API key; no backend setup required for personal testing. Automatic model selection and disconnect control."] },
  { version: "6.1.16", notes: ["Added Gemini AI chat tab with a configurable private backend, session conversation history, copy responses and cancel requests. Backend setup required."] },
  { version: "6.1.15", notes: ["Game keyboard shortcuts take priority; Apex: $2,000 clean finish, individual lap/sprint pace rewards, smoother multiplayer prediction and swept barrier collisions."] },
  { version: "6.1.14", notes: ["Added a locked Experimental Games tab with six procedural 3D arena prototypes, solo and online room options, and per-account local active playtime."] },
  { version: "6.1.13", notes: ["Apex: smoother multiplayer prediction, faster updates, post-race spectating, fastest-lap, lapping and clean-finish cash bonuses."] },
  { version: "6.1.12", notes: ["Profile pictures: crop, drag, zoom, rotate and preview before applying."] },
  { version: "6.1.11", notes: ["Apex: independent bundled glTF reader, reliable car fallback, race startup without waiting for model downloads, engine retry and startup diagnostics."] },
  { version: "6.1.10", notes: ["Apex: follow the front half of a split vehicle with a stable chase camera; restore the selected view on repair."] },
  { version: "6.1.9", notes: ["Apex: impact-localized six-zone roof collapse, buckled panels, preserved wheel sizes, stronger floor resistance, energy-based structural damage and synchronized deformation."] },
  { version: "6.0.18", notes: ["Apex: persistent chassis and roof collapse, vehicle-on-vehicle landing crush, stronger deformation, spatial obstacle indexing, snapshot coalescing and adaptive effects budgets."] },
  { version: "6.0.17", notes: ["Apex: vehicle fire and structural breakup, armor upgrades, reverse-to-forward transmission fix and closer Battle Bus camera."] },
  { version: "6.0.16", notes: ["Apex: free-roam recovery repairs and uprights your car at its current position and heading, aligning with local terrain instead of returning to the airstrip."] },
  { version: "6.0.15", notes: ["Apex: low-latency realtime data channel with reliable lobby fallback, historical guest reconciliation, coherent interpolation, packet sequence protection, latency display and lighter multiplayer processing. Late joins no longer pause active free roam."] },
  { version: "6.0.14", notes: ["Apex: $15,000 nitrous upgrade for every car, Shift/controller/touch boost controls, traction-limited power, rechargeable tank and multiplayer synchronization."] },
  { version: "6.0.13", notes: ["Apex: 4.8 km Summit Playground, extra jumps and activity zones, mid-session vehicle switching and travel, late multiplayer joins, and continuous tire tread marks from individual wheel slip."] },
  { version: "6.0.12", notes: ["Apex: load committed vehicle assets first, preserve vehicle meshes during render recovery, isolate optional graphics errors and extend the Battle Bus chase camera."] },
  { version: "6.0.11", notes: ["Apex: four-wheel sprung suspension and physical terrain contact, independent airborne motion, hill traction and gravity, underbody impacts, weight transfer and improved tire-force steering."] },
  { version: "6.0.10", notes: ["Apex: center-of-mass rigid-body crash rotation with terrain contact and friction, synchronized 3D tumbling, redesigned Battle Bus first-person view and mirrors, and corrected chase/bumper cameras."] },
  { version: "6.0.9", notes: ["Apex: Summit Playground, a 2.4 km free-roam world with driveable mountains, hills, six jumps, airstrip, dirt arena, slalom, crash blocks, AI and multiplayer."] },
  { version: "6.0.8", notes: ["Apex: dedicated Battle Bus first-person cab, improved momentum-based rollovers and automatic two-second AI recovery when stuck or wrecked."] },
  { version: "6.0.7", notes: ["Apex: 18 new paint patterns including flames, lightning, digital camo, honeycomb, carbon weave and rally liveries; consistent shader-based patterns on imported and built-in vehicles."] },
  { version: "6.0.6", notes: ["Apex: equip snowplows, V-plows or heavy armored plows on any car; visible garage parts, saved upgrades, extra mass, collision reach and frontal damage protection."] },
  { version: "6.0.5", notes: ["Apex: imported high-detail model sources for all 19 additional vehicles; common paint, lighting, wheel and damage hooks, with explicit lightweight fallback status."] },
  { version: "6.0.4", notes: ["Apex: independent local graphics for each player, longer view distance, sharper textures, optional fixed resolution and anti-aliasing, improved Ultra shadow and mirror performance, and spatial scenery batching."] },
  { version: "6.0.3", notes: ["Apex: all 23 vehicles have local model assets; 19 new lightweight models, shared garage/AI/multiplayer rendering, paint and damage integration, and model retries."] },
  { version: "6.0.2", notes: ["Apex: $50,000 Battle Bus, rollover physics, explosions and repairable wrecks."] },
  { version: "6.0.1", notes: ["Apex: smoother guest driving, buffered remote cars, fixed-step prediction and reduced network congestion."] },
  { version: "6.0.0", notes: ["Apex: restored Canyon Sprint, Midnight Expressway and Forest Highway, with lighter scenery, safer race startup and finish-line handling."] },
  { version: "5.9.9", notes: ["Apex: restored pre-sprint build to address loading regression; reset repairs retained. Sprint routes temporarily withdrawn."] },
  { version: "5.9.8", notes: ["Apex: three new point-to-point sprint routes with independent start and finish lines, distance remaining, AI and multiplayer support."] },
  { version: "5.9.7", notes: ["Apex: resetting a car restores body and engine durability to 100%, removes dents and clears damage while keeping the existing reset penalty."] },
  { version: "5.9.6", notes: ["Apex: all 22 stock cars available in multiplayer, independent fallback geometry, safer model swaps and standard paint shading, upgraded engine, gearshift, tire, wind, turbo and crash audio."] },
  { version: "5.9.5", notes: ["Apex: fixed invalid body triangle indices that prevented car bodies from rendering. Geometry checks passed for all 22 stock cars; garage rendering and resize fixes."] },
  { version: "5.9.4", notes: ["Apex: winner finish time, live results for all drivers, frozen personal finish clock and accurate minute rollover."] },
  { version: "5.9.3", notes: ["Apex: validate car geometry and wheel rigs before model swaps; keep a visible built-in car if a download fails; isolate customization and damage errors; corrected wheel arch and rim placement."] },
  { version: "5.9.2", notes: ["Update notifications now appear as soon as the published manifest is found. Installation verifies the full pinned release, retries failed downloads, and reports errors."] },
  { version: "5.9.1", notes: ["Apex Collision: corrected version-specific cache tag and retry handling; failed loads show the actual error instead of opening a restricted or stale iframe page."] },
  { version: "5.9.0", notes: ["Apex Collision: all 22 cars have individually shaped built-in 3D coachwork, separate windows and pillars, open wheel arches, detailed tires and rims, individual headlights and body trim."] },
  { version: "5.8.9", notes: ["Apex Collision: 22 cars, instant built-in models and fallback rendering, 14 new customization categories, wheel designs and size, body kits, cockpit performance and graphics recovery, scenery clearance on every circuit. Rumble: six arenas, moving hazards, improved combat and ground detection."] },
  { version: "5.8.8", notes: ["Rumble Rooftops: redesigned 3D party menu, six selectable costumes with live preview, mouse and keyboard tap/hold controls, controller support, sprinting, crouching, kicks, dropkicks and release-to-throw."] },
  { version: "5.8.7", notes: ["Rumble: contact-based strikes, better grabs and throws, dynamic camera, and Scrap Yard arena. Apex: detailed procedural 3D trees, richer circuit scenery, Autumn Valley, and refined driving and multiplayer wall prediction."] },
  { version: "5.8.6", notes: ["Added Rumble Rooftops: original 3D physics party brawler, articulated fighters, grabbing, punching, lifting, throwing, three arenas, bots and 2–6 player friend rooms."] },
  { version: "5.8.5", notes: ["Removed screen mirroring and the experimental iPhone companion app."] },
  { version: "5.8.3", notes: ["Apex Collision playtime now displays hours and minutes only. Removed Iron Oath from Games and saved game tabs."] },
  { version: "5.8.2", notes: ["Apex: improved drift initiation, progressive rear grip, countersteering, recovery and wheel surface sampling. Iron Oath: smoother physical attack transitions, held finishing stances, adjustable move timing and improved stepping. Both games require matching multiplayer versions."] },
  { version: "5.8.1", notes: ["Apex Collision: reliable lobby handshakes, automatic join retries, connection timeouts, host signaling recovery, isolated guest failures, and reusable race rooms. Update both players before joining."] },
  { version: "5.8.0", notes: ["Live typing indicators for direct messages and group chats, including chat list previews. Typing status expires automatically and draft text is never transmitted."] },
  { version: "5.7.9", notes: ["Restored lightweight loader. Update notifications now wait for verified startup files and matching game builds. Iron Oath: joint-driven standing skeleton, redesigned armored fighters, improved locomotion, and directional keyboard/controller combat."] },
  { version: "5.7.8", notes: ["Improved Chromebook HTML loader and update installation: verified release manifest fallback, remembered installed snapshot, limited concurrent downloads, per-file retry, installation progress and protection against loading an older cached version."] },
  { version: "5.7.7", notes: ["Apex Collision 1.4: four independently simulated tires, wheel inertia and slip, drivetrain torque, weight transfer, damped suspension, improved steering and braking, physical car-to-car impulses, independent wheel animation, and updated multiplayer vehicle state."] },
  { version: "5.7.6", notes: ["Iron Oath: articulated collision capsules, weapon and shield impulses, improved player separation, manual turning and directional keyboard controls. Updates now install from a verified GitHub commit rather than waiting for a website refresh."] },
  { version: "5.7.5", notes: ["Iron Oath: contact-based cuts, piercing and blunt impacts, critical hits, persistent wounds, progressive blood loss and collapse. Added saved active gameplay counters for Iron Oath and Apex Collision in Games."] },
  { version: "5.7.4", notes: ["Iron Oath: replaced scripted strikes with 120 Hz position-based weapon dynamics, spring-controlled arms, physical weapon and shield contact, impact-speed damage, balance, ragdoll knockouts and direct mouse/touch weapon control. Online rooms use the new physics protocol."] },
  { version: "5.7.3", notes: ["Added Iron Oath, an original 3D tactical arena fighter with directional strikes, weapon clashes, localized injuries, armor and weapons, AI practice, touch controls and peer-to-peer friend duels."] },
  { version: "5.7.2", notes: ["Apex Collision: smoother speed-sensitive steering, progressive tire slip, more natural low-speed turns, improved countersteering, three response presets, relative touch-wheel control and standard gamepad inputs."] },
  { version: "5.7.1", notes: ["Fixed Apex game loading with multiple source fallbacks and longer fetch timeouts. Game tabs now remain open when switching, with separate close buttons and no automatic removal."] },
  { version: "5.7.0", notes: ["Removed Brotato. Apex Collision: torque-based gears, weight transfer, speed-sensitive steering, suspension and brake tuning, paint patterns, wheel finishes, uncapped rendering, loading progress, synchronized race readiness, guest-side driving prediction and smoother online updates."] },
  { version: "5.6.9", notes: ["Removed website browsing mode and the experimental Brotato multiplayer launcher. Compact chat/game tabs, larger touch targets, keyboard-aware phone layout, and improved Games menu. Brotato remains a solo external game embed."] },
  { version: "5.6.8", notes: ["Brotato opens in a Discard game tab with an embedded external browser port and a separate in-tab experimental multiplayer room. External embedding and actual multiplayer depend on the game provider."] },
  { version: "5.6.7", notes: ["Brotato: added a browser-port launch link with no local installation. The separate experimental co-op bridge still requires a compatible authorized build."] },
  { version: "5.6.6", notes: ["Added the Brotato room launcher to Games. Peer-to-peer co-op bridge; hosting requires an authorized HTML5 game build, which is not bundled."] },
  { version: "5.6.5", notes: ["Apex Collision: Alpine Pass, Harbor Run, and Pine Ridge, braking boards, wet and kerb grip, cockpit road feedback, and engine and tire audio."] },
  { version: "5.6.4", notes: ["Apex Collision: cars keep their paint after crashes, with directional sparks, smoother camera movement, and impact-location feedback."] },
  { version: "5.6.3", notes: ["Apex Collision: corrected steering, richer Ultra collision effects and persistent road debris, detailed car models with a retry button, and live cockpit mirrors that scale with graphics quality."] },
  { version: "5.6.2", notes: ["Apex Collision: live FPS counter and frame limiter, adaptive render resolution, optimized track lookup and AI, localized GLB mesh crumpling and scuffs, bent wheels and dimmed damaged lights, and a redesigned first-person cockpit with gauges and an Ultra rearview mirror."] },
  { version: "5.6.1", notes: ["Apex Collision: V or C cycles camera views; all eight cars now use detailed GLB models, including the original four slots, with animated wheels, paint customization and model-loading fallbacks."] },
  { version: "5.6.0", notes: ["Apex Collision garage overhaul: interactive 3D car previews, eight cars, optional CC0 GLB models, money and purchases, custom builds, friend-race destruction and custom-car rules, five cameras including 3D cockpit, and analog touch steering."] },
  { version: "5.5.7", notes: ["Faster update detection through a lightweight release manifest, commit-pinned downloads for the local launcher, and a fallback check against GitHub’s latest branch commit. Refresh now and Later remain optional."] },
  { version: "5.5.6", notes: ["Apex Collision graphics overhaul: detailed car bodywork and wheels, textured circuits, distinct sky lighting, reflections, night headlights, Ultra shadows, skid marks and graphics presets."] },
  { version: "5.5.5", notes: ["Redesigned Apex Collision phone controls and HUD, added simultaneous touch inputs, camera and recovery buttons, resume race, and prevented unwanted button highlighting."] },
  { version: "5.5.4", notes: ["Fixed Apex Collision loading in the local HTML launcher and added a retry screen for failed game downloads."] },
  { version: "5.5.3", notes: ["Added a phone-friendly full-width chat list and conversation view, back navigation, larger touch controls, keyboard-aware layout and home screen metadata. Existing accounts can be transferred with a backup."] },
  { version: "5.5.2", notes: ["Discard checks for deployed updates every 10 seconds while open and when returning to the tab. Choose Refresh now or Later, or check manually in the update log. Refresh requests bypass cached HTML."] },
  { version: "5.5.1", notes: ["Added Apex Collision: 3D racing, three circuits, four custom cars, vehicle damage, AI opponents and online rooms."] },
  { version: "5.5.0", notes: ["Website Mode search opens in a browser tab, website tabs offer a direct browser link, and saved tabs return after unlocking."] },
  { version: "5.4.9", notes: ["Improved Website Mode unlock and fixed website view visibility on sign-in."] },
  { version: "5.4.8", notes: ["Added password-gated Website Mode with web tabs, address search, back/forward navigation, and saved website tabs. Sites that block embedding still require opening externally."] },
  { version: "5.4.7", notes: ["Fixed player two’s piece placement in Block Blast 1v1, kept rival updates from interrupting drags, and synchronized match results."] },
  { version: "5.4.6", notes: ["Block Blast pieces now move smoothly with the pointer instead of snapping between cells while dragging."] },
  { version: "5.4.5", notes: ["Ctrl+F now toggles in-app fullscreen for the currently selected Discard or game tab without activating browser find."] },
  { version: "5.4.4", notes: ["Version updated to 5.4.4."] },
  { version: "4.8.67", notes: ["Fixed nested Block Blast viewport clipping so game menus and play screens scroll within their tab, including fake fullscreen, without scrolling the entire Discard browser."] },
  { version: "4.8.66", notes: ["Tab hover previews now use stable cards with real canvas thumbnails where supported instead of broken cloned UI. Message notifications return to the Discard tab when clicked."] },
  { version: "4.8.65", notes: ["Clicking an in-app message notification or desktop notification switches back to the Discard tab; in-app notifications continue opening the relevant conversation."] },
  { version: "4.8.64", notes: ["Keep the outer Discard page fixed while allowing Block Blast and other game tabs to scroll vertically, including in fake fullscreen mode."] },
  { version: "4.8.63", notes: ["Hover a Discard or game tab for a visual preview. Fake-browser fullscreen now fills the page with the currently selected tab, including individual games, and displays an exit control above the game."] },
  { version: "4.8.62", notes: ["Lock outer Discard page scrolling while keeping chats internally scrollable, replace real-browser fullscreen with an in-app fullscreen mode, and repair fullscreen settings button text and layout."] },
  { version: "4.8.61", notes: ["Unread message count now appears as a red badge on the permanent Discard tab while gaming. Messages remain unread until Discard is viewed, with better keyboard isolation in the browser address field."] },
  { version: "4.8.60", notes: ["Browser tabs now persist after refresh, reopen the previously selected game, and offer Edge-style Light/Dark/System appearance plus fullscreen settings; removed Back and Forward controls. Game exit buttons now say Close Tab."] },
  { version: "4.8.59", notes: ["Edge-inspired browser appearance: two-tier toolbar, rounded tabs, address bar, Back/Forward/Reload/Home controls, responsive layout, and searchable internal locations."] },
  { version: "4.8.58", notes: ["Discard browser redesign: permanent home tab, closable game tabs, one-click game launcher, tab switching, and keyboard shortcuts."] },
  { version: "4.8.57", notes: ["Block Blast: endless multiplayer with no timer and shared 8x8 co-op board. Added Tetris with keyboard/touch controls, hold, levels, high scores and saved playtime."] },
  { version: "4.8.56", notes: ["Fixed Block Blast multiplayer matches ending seconds after starting: 1v1 and co-op now receive the full two-minute round timer."] },
  { version: "4.8.55", notes: ["Block Blast: total active playtime now saves by account and shows in the Games hub, Block Blast menu and gameplay."] },
  { version: "4.8.54", notes: ["Block Blast: removed all sounds and added a prominent combo tracker with eight multiplier segments and safe-move reminders."] },
  { version: "4.8.53", notes: ["Block Blast overhaul: exact clear scoring, eight-tier combos with two safe misses, perfect clears, animated celebrations, smooth drag return, saved combo state, sound and reduced motion controls."] },
  { version: "4.8.52", notes: ["Block Blast: saved solo runs with Continue/New Game preview of score and board, board-screen no-scroll layout, larger Main Menu button and removed plus-shaped piece."] },
  { version: "4.8.51", notes: ["Block Blast drag fix: quick tap toggles selection, holding or dragging never leaves pieces selected after an invalid drop, grid snapping improved, and 1x1 pieces appear more often."] },
  { version: "4.8.50", notes: ["Block Blast: removed the 3-across, 2-down T piece and fitted the full-screen main menu to the viewport to avoid scrolling."] },
  { version: "4.8.49", notes: ["Block Blast: send room codes directly to a friend’s chat, smoother touch/mouse dragging, classic block piece library, upgraded full-screen menus and gameplay layouts. Removed bottom tagline."] },
  { version: "4.8.48", notes: ["Block Blast overhaul: drag-and-drop blocks, particle effects, combo celebrations, crown best score, main menu, 1v1 and shared 10x10 multiplayer, host/join flow, optional match chat, and automatic return to menu after losing."] },
  { version: "4.8.47", notes: ["Added Block Blast: solo puzzle mode and 1v1 friend battles with five-letter room codes, live scores, and a two-minute timer."] },
  { version: "4.8.46", notes: ["Dead Zone: mythic copies of the already-active type can now drop or be forged and merge to level 5 without counting higher levels as extra mythics. Fixed Mantis Blades melee strikes being canceled before damage."] },
  { version: "4.8.45", notes: ["Cursor Studio redesign: redrawn cursor artwork, visually selectable gallery of 14 shapes, Clean/Glossy/Neon finishes, sharper classic and modern arrows, accurate click hotspots and updated instant preview. Existing saved cursor colors and sizes are preserved."] },
  { version: "4.8.44", notes: ["Custom Cursor Studio: colored classic arrow and system pointer options, pixel/crosshair/lightning/moon styles, 16–96px size slider with size presets, nine one-click cursor colors, real-time cursor preview and better clickable-pointer feedback."] },
  { version: "4.8.43", notes: ["Meme Tower Defense: replace emoji-only battlefield characters with original hand-drawn Canvas miniatures, individual tower and enemy silhouettes, drawn portraits in equipped units and collection, and new per-weapon animated projectiles, energy beams, explosive rings, frost bolts and sparkling impacts."] },
  { version: "4.8.42", notes: ["Meme Tower Defense: choose Endless Mode or Finish Run after beating wave 40. Endless continues with steadily stronger enemies, bosses, auto-wave support and solo round saves; revamped animated tower armor, rarity glows, enemy health bars and boss appearances."] },
  { version: "4.8.41", notes: ["Meme Tower Defense: both Leave and Exit now say Back to Games Menu, and both return directly to the Discard games menu while preserving eligible solo saves."] },
  { version: "4.8.40", notes: ["Meme Tower Defense: move wave controls below team chat, add seven progression-gated crate tiers and reduced early rewards, enforce shared tower placement caps by rarity, add 12 towers, 10 enemy varieties and 2 maps, rebalance late waves, and show multiplayer placement-limit warnings."] },
  { version: "4.8.39", notes: ["Redesigned Meme Tower Defense layout: large unobstructed center map, dedicated left tower upgrade inspector, fixed right-side match controls and multiplayer chat, responsive Chromebook/mobile layout, and improved full-screen menu spacing."] },
  { version: "4.8.38", notes: ["Meme Tower Defense: live multiplayer team chat with Enter shortcut, safe No Tower selection, instant auto-start between waves, save and resume active solo rounds, automatic round checkpoints, XP and levels with 3-7 equipped tower slots, updated loadout menu, improved main-menu visuals and level progress."] },
  { version: "4.8.37", notes: ["Meme Tower Defense: tower special abilities expanded with area damage, slows, critical hits, chain attacks and income generation; updated map and crate systems. Free Draw's selected tool now highlights correctly."] },
  { version: "4.8.36", notes: ["Meme Tower Defense: left-side upgrade inspector, fixed bottom-right wave controls, 25 tower types and 21 enemy varieties, unlockable meme crates and collection, wave-earned crate money, highest-wave stats, five maps, and multiplayer lobbies with map/difficulty choices.", "Free Draw: fixed incorrect tool selection highlighting and added visible active tool indicator."] },
  { version: "4.8.35", notes: ["Free Draw: text tool with multiline text, font choices and size; hex color picker and eyedropper; Shift to constrain circles, squares and straight lines."] },
  { version: "4.8.34", notes: ["Meme Tower Defense: 4 difficulties, auto waves, targeting modes, 2 new meme towers, 3 extra enemies, wave records, solo checkpoint saves, reconnect retries, host-exit handling, and improved visual effects and multiplayer performance."] },
  { version: "4.8.33", notes: ["Meme Tower Defense overhaul: neon city map, animated tower effects, placement previews, 2 new towers, 3 new enemy types, 67 Surge team ability, better wave UI and a persistent playtime counter."] },
  { version: "4.8.32", notes: ["Dead Zone burnt bodies expire after 16 seconds (32 max). Added co-op Meme Tower Defense with 2025–26 meme towers, 40 waves, Verity special unit, and a 5-letter friend join code. Free Draw now tracks time played."] },
  { version: "4.8.31", notes: ["Added Free Draw: high-resolution canvas, smooth brushes, shapes, colors, layers, undo/redo, PNG export, and a local saved-drawings gallery."] },
  { version: "4.8.30", notes: ["Dead Zone: multiplayer zombie hitboxes now respect walls, doors, and barriers before contact damage is applied."] },
  { version: "4.8.29", notes: ["Font picker now previews every font name in its own typeface, including the selected font. Your font choice remains private to your browser."] },
  { version: "4.8.28", notes: ["Expanded personal fonts to 48 choices plus the Discard default, grouped into everyday, serif, monospace, display, and handwriting styles. Font choices still affect only your browser. Online fonts fall back to a local font when offline."] },
  { version: "4.8.27", notes: ["Settings: choose a personal display font. Your choice stays in this browser and only changes your view; messages and other people\u2019s fonts are unchanged."] },
  { version: "4.8.26", notes: ["SmartPass cover fills the viewport and more closely matches the reference, without a return button or personal name. Date and time update live. Favicon updates reliably and ignores late unread badge callbacks while disguised. Use your configured disguise keybind to leave the cover."] },
  { version: "4.8.25", notes: ["Matched the SmartPass cover Home and Calendar icons to the reference. Disguise changes only the browser tab branding; the Discard logo and name inside the app stay unchanged."] },
  { version: "4.8.24", notes: ["SmartPass disguise now uses the supplied logo and matching tab title. Added a SmartPass home cover with Welcome, the current date, and a return button; the cover keybind follows your selected disguise."] },
  { version: "4.8.23", notes: ["Settings: choose SmartPass or Minga for the tab disguise, or turn it off to restore Discard. SmartPass also changes the sign-in and sidebar branding.", "Fixed mismatched app cache versions that made the auto-updating loader fall back to an older saved release."] },
  { version: "4.8.22", notes: ["Dead Zone: repaired stale Mythic limits in existing save slots so level 5 Legendaries can upgrade when no Mythic remains; blocked upgrades now explain why."] },
  { version: "4.8.21", notes: ["Dead Zone: level 5 Legendary weapons now have a clearly labeled MERGE LEGENDARY INTO MYTHIC action in the inventory, with selectable Mythic results."] },
  { version: "4.8.20", notes: ["Dead Zone: selling the last Mythic frees the Mythic slot so another can be found or forged through upgrades and roulette."] },
  { version: "4.8.19", notes: ["Dead Zone: Sandevistan now slows the Inferno Flamethrower\u2019s flowing flame particles, emission and fading to 12% speed for everyone."] },
  { version: "4.8.18", notes: ["Dead Zone: released flamethrower flames now keep travelling and fade naturally for a fraction of a second instead of instantly disappearing."] },
  { version: "4.8.17", notes: ["Dead Zone: wider flamethrower cone; flame visuals stop on trigger release; nearby zombies now take fire damage even when inside the weapon nozzle."] },
  { version: "4.8.16", notes: ["Dead Zone: wider fluid flamethrower, better particle flow and no detached trails when turning or releasing fire; gameplay text selection and dragging disabled."] },
  { version: "4.8.15", notes: ["Dead Zone: rebuilt flamethrower with persistent, moving flame particles; direct and damage-over-time fire kills leave charcoal ash piles saved and synced for teammates."] },
  { version: "4.8.14", notes: ["Dead Zone: flame particles now roll forward as turbulent tongues instead of a solid cone. Burning zombies have more visible animated fire."] },
  { version: "4.8.13", notes: ["Dead Zone: rebuilt flamethrower with a continuous turbulent flame cone and direct ignition damage, removing short-lived fireball visuals."] },
  { version: "4.8.12", notes: ["Dead Zone: Inferno Flamethrower has a fuller, flickering three-jet spray with glowing flame tongues. Story Mode was removed from new matches; Endless is the default."] },
  { version: "4.8.11", notes: ["Dead Zone: flamethrower now ignites zombies for 4.5 seconds, with visible animated flames and continuing burn damage that can finish enemies off. Burning state syncs to teammates."] },
  { version: "4.8.10", notes: ["Dead Zone: Mantis Blades now replace melee attacks with a blade on each arm without locking guns or weapon switching. The Inferno Flamethrower sprays a continuous tapered flame stream instead of fireballs."] },
  { version: "4.8.9", notes: ["Dead Zone: Sandevistan now slows affected players’ melee swing animations, attack windups, and melee cooldowns even more, while its user swings at normal speed."] },
  { version: "4.8.8", notes: ["Dead Zone: player deaths now immediately commit an authoritative host save, including from the simulation worker. A full squad wipe saves a finished-run tombstone, preventing refresh from loading the previous alive checkpoint."] },
  { version: "4.8.7", notes: ["Dead Zone: solo cyberpsychosis immediately ends the run with a special game-over message; Sandevistan no longer draws a rainbow ring around the player while keeping rainbow motion afterimages."] },
  { version: "4.8.6", notes: ["Dead Zone: holding E rapidly picks up nearby loot every 0.12 seconds without interrupting revive or other interactions. Sandevistan lasts 9 seconds, keeps the 25-second post-effect cooldown, and slows all player bullets to 12% while time dilation is active."] },
  { version: "4.8.5", notes: ["Dead Zone: Sandevistan now lasts eight seconds with a 25-second cooldown after the effect ends. Mantis Blades become a locked integrated melee weapon with twin blade art, and players can uninstall any augment at the wave-20 Blacksite warehouse."] },
  { version: "4.8.4", notes: ["Dead Zone: Sandevistan green cinematic world tint now appears for every player in the session, including slowed teammates, while preserving rainbow afterimages."] },
  { version: "4.8.3", notes: ["Dead Zone: Sandevistan now bathes the entire gameplay world in a green cinematic tint, with an emerald vignette and subtle glitch scanlines, while retaining rainbow afterimages."] },
  { version: "4.8.2", notes: ["Dead Zone: the center bell now sends visible expanding shockwave rings all the way to the corners of the map, with sound reaching the entire playable area."] },
  { version: "4.8.2", notes: ["Dead Zone: anime-style Sandevistan now grants major speed and agility, slows the world to 12%, lasts six seconds, has rainbow spectral afterimages, and features a more dramatic activation."] },
  { version: "4.8.1", notes: ["Dead Zone: casino roulette now spins a red/green wheel and stops on green for a successful jackpot or red for a failed roll, matching the authoritative result."] },
  { version: "4.8.0", notes: ["Dead Zone: unanimous ready votes skip 10-second wave breaks; casino roulette spins with animated wheel; shop bulk-sells selected weapon rarities while keeping a last weapon; concrete barriers repair with one concrete material; larger hammer shockwave AOE; Inferno Flamethrower replaces the Sunbreaker sword in the Legendary tier and burns groups of infected; invite Discard friends directly from the lobby or pause menu."] },
  { version: "4.7.1", notes: ["Dead Zone: 10-second between-wave breaks, zombies spawn only outdoors, previously trapped zombies are moved out of locked venues, and both wave-locked locations have opaque black roofs labeled only by their unlock wave."] },
  { version: "4.7.0", notes: ["Dead Zone: fixed rotated casino roof and warehouse door states, cyberware is now in a dark wave-20 locked Blacksite warehouse with much higher prices, the Sandevistan activates with Q for five seconds of shared time dilation (40-second recharge), and new Creative mode provides all weapons, unlimited ammunition and credits, and selectable waves 1–100."] },
  { version: "4.6.0", notes: ["Dead Zone 7.0: three separate squad save slots; randomly placed, four-way rotated enterable buildings; a large cyberware clinic with Gorilla Arms and other upgrades; cyberpsychosis turns overmodified survivors hostile and removes implants when they are killed; level-five weapons upgrade directly to the next rarity; radar shows only building outlines plus cars and roads; optimizations to radar and building collision checks."] },
  { version: "4.5.0", notes: ["Dead Zone multiplayer: host saves squad world and each player’s loot, disconnected players can rejoin an active match, active join code appears in the pause menu, lobby registration stays alive during play, and late-wave network data and worker checkpoint frequency are reduced. Saves are stored on the host device."] },
  { version: "4.4.1", notes: ["Dead Zone: 15-second intervals between completed waves; railgun projectiles pass through walls and obstacles, including when Verity uses a railgun."] },
  { version: "4.4.0", notes: ["Dead Zone late-wave optimization: nearby-only zombie collision checks, staggered line-of-sight tests, shared target lists, and longer path cache reuse without reducing horde sizes."] },
  { version: "4.3.9", notes: ["Dead Zone: Verity now spawns beside the central bell, with collision-safe fallback spots so the bell stays accessible."] },
  { version: "4.3.8", notes: ["Dead Zone: reduced the preparation break between completed waves from 45 seconds to 20 seconds."] },
  { version: "4.3.7", notes: ["Dead Zone: visibly rendered parked cars, gunshots attract running zombies, and a nearby bell interaction prompt with expanding on-screen ringing waves."] },
  { version: "4.3.6", notes: ["Fixed the Dead Zone startup JavaScript syntax error introduced by Verity’s infinite-ammo display."] },
  { version: "4.3.5", notes: ["Dead Zone: Verity now has unlimited ammunition for ranged weapons without consuming player ammo."] },
  { version: "4.3.4", notes: ["Dead Zone: blood stains render underneath scenery, zombies roam until they see or hear survivors, gunshots attract infected, and a central bell can lure a horde."] },
  { version: "4.3.3", notes: ["Dead Zone: slightly reduced weapon loot odds and increased medkit, Care Mints, and bandage chances so more healing supplies appear."] },
  { version: "4.3.2", notes: ["Dead Zone: increased the downtime between completed zombie waves from 9 to 45 seconds so players can heal, loot, upgrade and prepare."] },
  { version: "4.3.1", notes: ["Dead Zone: improved zombie and Verity pathfinding around houses, doors, vehicles and barriers.", "More recognizable melee weapons, including a broad chopping machete.", "Hold V to preview concrete barrier placement, then left-click to confirm.", "Includes distinct gun models, recoil and green healing feedback from Dead Zone 6.5.4."] },
  { version: "4.3.0", notes: ["Improved version visibility and refreshed the Discard loader to detect out-of-date cached scripts."] },
  { version: "4.2.9", notes: ["Dead Zone updates: Verity chats and jokes with teammates, more frequent weapon drops, Mythic rarity, stronger bosses, roulette table, and improved weapon effects."] },
  { version: "4.2.8", notes: ["Fixed zombie melee attacks after the body-collision update: zombies can damage survivors from just outside their separation radius without clipping through them."] },
  { version: "4.2.7", notes: ["Dead Zone: stronger rarity progression with higher-tier weapons outperforming max-level lower-tier weapons, six new legendary weapons, and collision separation preventing zombies from standing inside survivors or Verity."] },
  { version: "4.2.6", notes: ["Verity: hold E to revive, follow on-screen help and radar marker when down, press G to share weapons and armor through companion inventory, press V or use companion inventory to heal with Care Mints. Improved AI house avoidance, pathfinding and stuck recovery."] },
  { version: "4.2.5", notes: ["Dead Zone: improved zombie blood sprays and ground stains, synced blood particles for teammates, and added a pulsing red warning vignette below 35 HP."] },
  { version: "4.2.4", notes: ["Dead Zone inventory now preserves backpack and supplies scroll positions when dropping, merging, upgrading, or equipping items."] },
  { version: "4.2.3", notes: ["Dead Zone automatically merges matching weapons into the strongest available copy.", "Moved the bottom-left house upward and opened space for bottom-edge house entrances and zombie navigation.", "Dead Zone team chat announces when players die."] },
  { version: "4.2.2", notes: ["Dead Zone: drop weapons, armor, ammo, medkits, Care Mints, boards and energy drinks from the inventory; dropped supplies and equipment can be picked up by teammates.", "Host-authoritative drops are synchronized in multiplayer and retain exact stack amounts and weapon levels."] },
  { version: "4.2.1", notes: ["Dead Zone multiplayer performance release: smoother non-host movement and reduced network stutter."] },
  { version: "4.2.0", notes: ["Rebuilt Dead Zone multiplayer with acknowledged input prediction, buffered remote movement, and a separate real-time connection. The match now runs in a worker so guests can keep playing while the host switches tabs. Saves remain compatible."] },
  { version: "4.1.3", notes: ["Dead Zone multiplayer: faster guest movement response, smoother remote movement, smaller state updates, and fewer interface redraws. Existing saves remain compatible."] },
  { version: "4.1.2", notes: ["Improved Games menu navigation for Dead Zone and Event Horizon; removed Oakhaven demo labels."] },
  { version: "4.1.1", notes: ["Redesigned Dead Zone lobby and added public join-code backend groundwork."] },
  { version: "4.1.0", notes: ["Version 4.1.0 release."] },
  { version: "4.0.11", notes: ["Version 4.0.11 release."] },
  { version: "4.0.10", notes: ["Fixed Dead Zone menu exit behavior."] },
  { version: "4.0.9", notes: ["Dead Zone now has a left-aligned game view with a right sidebar minimap and team chat."] },
  { version: "4.0.8", notes: ["Dead Zone startup fix and improved in-tab launch."] },
  { version: "4.0.7", notes: ["Connection status now uses active network checks to detect disconnections."] },
  { version: "4.0.6", notes: ["Improved online connection status indicators."] },
  { version: "4.0.5", notes: ["Version 4.0.5 release."] },
  { version: "4.0.4", notes: ["Dead Zone: chainsaw, five weapon levels, and zombies guarding downed survivors."] },
  { version: "4.0.3", notes: ["Dead Zone: version 4.0.3 release."] },
  { version: "4.0.2", notes: ["Dead Zone: knockback, ground loot, teammate revives, spectating, persistent saves, refined combat, and multiplayer improvements."] },
  { version: "4.0.1", notes: ["Dead Zone: fixed stretched gameplay by preserving the canvas aspect ratio in fullscreen."] },
  { version: "4.0.1", notes: ["Dead Zone: more fluid melee swing animation, faster zombies and four selectable difficulties—Easy, Normal, Hard, Nightmare."] },
  { version: "3.9.9", notes: ["Dead Zone fills the viewport without footer controls and zombies use persistent waypoint stages to enter houses."] },
  { version: "3.9.8", notes: ["Dead Zone now supports board-consuming door repairs, animated melee weapon swings, a redesigned start screen, and an Escape menu that resumes or exits."] },
  { version: "3.9.7", notes: ["Dead Zone: primary and secondary weapon slots, full-screen inventory, separate bat/axe/gun visuals, and staged zombie doorway navigation."] },
  { version: "3.9.6", notes: ["Dead Zone zombies now route around house exteriors to doorways and continue inside after breaking or opening doors."] },
  { version: "3.9.5", notes: ["Dead Zone now requires looted wooden boards for barricades and features a redesigned survival HUD, gear grid, inventory, and supply counts."] },
  { version: "3.9.4", notes: ["Dead Zone: fixed door traversal and house wall collisions, full door health bars, stronger barricades with changing colors."] },
  { version: "3.9.3", notes: ["Dead Zone adds grass and roads, improved house wall collision, interactive doors, barricades, and zombies attacking closed doors to break in."] },
  { version: "3.9.2", notes: ["Dead Zone visual overhaul: five house variants and furnished interiors, zombie health bars, mouse-facing survivors, Care Mints healing, and chest interaction prompts."] },
  { version: "3.9.1", notes: ["Dead Zone game-over screen fixes: Play Again and Leave remain clickable and guest synchronization no longer hides the menu."] },
  { version: "3.9.0", notes: ["Dead Zone: a large scrolling world with enterable houses, lootable chests, smoother movement, starter spiked bat, weapons, inventory, ammo, and protective armor."] },
  { version: "3.8.9", notes: ["New Games-tab title: Dead Zone, a top-down multiplayer zombie survival shooter with wave combat, co-op invitations, and shared scores."] },
  { version: "3.8.8", notes: ["Friend requests show pending or confirmed delivery, retry automatically on reconnection, offer manual retry and clarify offline connection failures."] },
  { version: "3.8.7", notes: ["Sketch & Guess has much larger word pools and avoids repeating drawing prompts across rounds and recent games."] },
  { version: "3.8.6", notes: ["Oakhaven online parties now support up to four heroes, with invitations, ready checks, synchronized combat, and party chat."] },
  { version: "3.8.5", notes: ["Oakhaven party chat stays visible when you click back into the game, letting you move and fight while reading messages; click the message input to type, Esc to unfocus, or × to hide chat."] },
  { version: "3.8.4", notes: ["Oakhaven inventory retains its scroll position when selecting and equipping items; enemies stagger less frequently with higher poise thresholds and recovery."] },
  { version: "3.8.3", notes: ["Increase combat challenge across Easy, Medium, Hard and Impossible: stronger enemy health and attacks, plus scaled player damage."] },
  { version: "3.8.2", notes: ["Oakhaven player movement accelerates and decelerates smoothly and turns more naturally, while dodge and dash remain responsive."] },
  { version: "3.8.1", notes: ["Oakhaven rescue and supply objectives remain visible through the mission and all three are required for completion; prevent skipping incomplete missions when returning to camp."] },
  { version: "3.8.0", notes: ["Oakhaven adds Easy, Medium, Hard and Impossible difficulty selection in world creation and camp, with enemy health, damage and speed scaling, and multiple enemies can now hit the player without normal-hit immunity blocking subsequent attacks."] },
  { version: "3.7.9", notes: ["Oakhaven quest pickups now disappear immediately after collection; enemies gain increasing health, damage and speed across the campaign."] },
  { version: "3.7.8", notes: ["Oakhaven now rebuilds scenery per mission instead of reusing cached forest meshes, and the Mire, Crags, Veil and Citadel have distinct environment palettes."] },
  { version: "3.7.7", notes: ["Oakhaven: more visually different mission terrain, improved axe proportions, weapon-weight stamina costs, and visible quest-specific pickups including gunpowder, scrolls, supplies and traps."] },
  { version: "3.7.6", notes: ["Oakhaven equipped weapons now render in distinct shapes, two-handed swords, spears, axes and maces hide shields, and guarding uses the held weapon with its own stamina cost."] },
  { version: "3.7.5", notes: ["Oakhaven now displays its loaded build version on the password screen, inventory, and HUD to diagnose stale installations; refreshed all script caches."] },
  { version: "3.7.4", notes: ["Oakhaven: fix equipment changes, double-click an inventory item to equip, show equip feedback, synchronize equipment changes online, and add unique weapon SVG icons."] },
  { version: "3.7.3", notes: ["Fix Oakhaven browser caching: bump all Oakhaven script tags; build 17 individual mission maps from fresh terrain instead of copying the Ashen Road; validate all 18 objective routes."] },
  { version: "3.7.2", notes: ["Oakhaven: all 18 missions have unique traversable terrain layouts, varied boss parties instead of repeated Huntsman fights, dynamically named finales, reduced scenery load, and fixed blocked objective paths."] },
  { version: "3.7.1", notes: ["Oakhaven regions now have distinct playable terrain layouts, obstacle formations, water crossings, routes and landmarks, rather than reusing the same original level geometry."] },
  { version: "3.7.0", notes: ["Oakhaven: expanded campaign from 12 to 18 missions, new objectives and exploration routes, secret caches, tougher later bosses, regional weapon rewards, and completion rewards. Real 8–10 hour playtime is not yet verified."] },
  { version: "3.6.9", notes: ["Event Horizon now shows as Playing Event Horizon to online friends and clears activity when closed."] },
  { version: "3.6.8", notes: ["Friends see when you are playing Oakhaven. Group chat members can be added directly through Add Friend buttons."] },
  { version: "3.6.7", notes: ["Oakhaven: press / to open in-game text chat, press Enter to send, and Escape to close. Online party chat uses the existing multiplayer connection."] },
  { version: "3.6.6", notes: ["Oakhaven: additional regional paths and terrain, mission landmarks, and recorded active playtime and mission completion times. No claim of 8–10 hours until human playtesting."] },
  { version: "3.6.5", notes: ["Oakhaven campaign development branch: persistent twelve-mission storyline, new mission encounters, and a five-scene ending after the final battle."] },
  { version: "3.6.4", notes: ["Oakhaven bosses: unique phase transitions, mire reinforcements, tougher Iron Warden, Spymaster poison and multi-shot volleys, and Citadel fire attacks."] },
  { version: "3.6.3", notes: ["Oakhaven: visually themed regional map variants with new landmarks, encounters and chapter-specific commanders."] },
  { version: "3.6.2", notes: ["Oakhaven: five chapter-specific quest objective sequences and boss labels, more distinct Garrow guidance, multiplayer enemy scaling and expanded weapon arsenal."] },
  { version: "3.6.1", notes: ["Updated Discard version to 3.6.1."] },
  { version: "3.5.10", notes: ["Unlock Account now closes old tabs when allowed or signs them out without reloading.", "Fixed unnecessary browser reload warnings when no Garlic Fone game is running."] },
  { version: "3.5.9", notes: ["Sign-in: Unlock Account button signs out other tabs after verifying your password.", "Improved account-lock cleanup and recovery on Chromebooks."] },
  { version: "3.5.8", notes: ["New update log (you're looking at it).", "Uno: hands are sorted, the draw pile and play direction are shown, and the host can start a rematch.", "Uno: new Speed rule lets you jump in with an identical card out of turn.", "Event Horizon: fixed the giant upgrade tree and moved it to a new Settings tab."] },
  { version: "3.5.7", notes: ["Added Hangman.", "Uno house rules: stacking, strict Wild +4, draw until playable, starting hand size.", "Event Horizon giant upgrade tree."] },
  { version: "3.5.5", notes: ["Added Uno to chat games."] },
  { version: "3.5.4", notes: ["Message notifications now show while a game is open."] }
];
document.querySelector("#authVersionText").textContent = `Version ${APP_VERSION}`;
document.documentElement.dataset.discardVersion = APP_VERSION;
document.querySelectorAll(".brand-mark").forEach(image => { image.src = BRAND_IMAGE; });
// Reuse the page's own icon link; a second one would be ignored by the browser, breaking the Minga disguise.
document.querySelectorAll('link[rel~="icon"]').forEach(link => link.remove());
let tabIcon = document.createElement("link");
tabIcon.rel = "icon";
tabIcon.href = BRAND_IMAGE;
document.head.append(tabIcon);

const disguiseKey = "discard-tab-disguise";
const coverKeyStorage = "discard-cover-keybind";
let tabDisguised = false;
let disguiseTarget = "minga";
const disguiseTargetKey = "discard-disguise-target";
// Self-contained icon works offline and in the single-file loader.
const smartPassIcon = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAH8ElEQVR4AWSWe4xVVxXG1z4DDMM8gMKMbQTKo4VqMZ2otYrU+EijjZMq0jZAkJj4V7VmYtP4TxVpiQ+IQkarRmo7QBvTP1RQq0Qk1mDR1lIeHWgK5RELkfIYCoF5X87q71vn3Hm0N3udvfZa3/q+tfc+985kNurz6f2dU1pf+vmWGQc6jjd3dfROe3WjX3dwA/ZTn7p/vU/dt96n7Fvnk/f+qLQf+uSXf+BNL631hhcfwx71hv+swb7v9f9e7fV7Vvukfz3i9bu/2zv1n48cn/+3NVtan984ZZSkDTdwx57Hlx2puXLkdH2+qq/G5+ae1xVAN3fHTaYnC0spsTa5EVNcoWRpOB4JHsrlKa/rz3zumxP7V530s0dv3/HYygDyiAYW7fnlymONQ78dTHmL5zlhDZXK8KMBM4nwtOEPcTUXcaDymQpc0Qs+joIUpZRsIPPmrrqerbfuWLOMkGWtHPvJ+oENLNhiIe6em5fkmlOCRLuJ5soTIa9wZCQgB2OY5wVGtTK6gL6IyXfP05sTejtan18zJav0XO4YSHkzQYMTowkRUoImz7IQT8WaZESLtBYy1UDgmNFF0oN4wopResqTQ7Pl6kClI+uurdwpQBSWlO5qAomYddf47N4prlrQleuRerOUyKgZKz9aw+vBVU144M6NG1ycDY7z6x0iysxDJLfwiYnCVQiBBZHFFHkza6qptZqIi5AAw1UHwKOO5uEsygmSL0bh887dkF3T2w7YKZQJrNnLmNY2nHPLIXTWG2Z93k59+GE70tpuixpmAvEwJGMUQm5WaBU5mlWtw03AcvO6TAIOoaqEle/5NSs+IgWmhTAy/Hm1U+3rLR/BM2sZ32C/X7DCFjfONvgjRlXMZjDSg0vQUCjrU+J9L/0skiw83txcMKwEE8djQInvmDq/dK3fBoebNKuvmWC/u2W5fbJhFliTLLCyhh2mpEaiE9MneBRjEb8DqnK6dAS8PGIYbFpNnf11/ko71fpt+/GMzw3/al0Y6rGH/rcDCKSQaKiJP3xgpS1uujHiKSEqcdqBVhDDNWkBYFKDuTide/VIOE2QIe9h32j5qC1qnGmNvGwPXP8x+/WceywJCvGWc/us/eRzgaM4xiROomhiNnFOM5TFhS8Eta5YNKdAMq6AKITOFZg+ArDmlmwgrygybPdPX2ib5t5DESFwnef3W/uJ9zax7YNftTub5mgv5pyonBCGV75R6+VmswAQqCZyfKcZZ378zIt2qPcsaiPj/ukfsifmfZmjo0XInzq71751/M9waiMFTiex7dZVtnjybDN2myyZPuI0fM7EUiJGyah3gDCiMFm1mSv5gLW9/vR7mriPJn5z0xKDgj25bT6nJv5IKYxUa6iJ7Qu/Zp9onEVcV1DmQgMFZhQ5TY5COyYEUCCMZF7Gu4d6re21LdbVM/Yk1MSq5lbKoAHfefYVe/DY9pJDLZipiY03f4kFpwUGJxqOzSMDmJMk6qUYbMRESMcqiC26dVd6bVv3YZBjx9yJ04YDznX0885QPRyTMyHVMKEmPhmrHKy0cGmAhZNwmkCdOBSxpqjMPfC+O2z1rM8KP2yXKn3W+dbLlIAHt7zlNnti/lLLUnmrIAdp6OE3/hQYlsUMd0ramSKmK0BIPgntQkYXRCDm+c0bPm7r59yNNzIk3nZos53o6wbqtrylFfF7x4jrG7Ts8NO26+2jgVF16EoOLbphuNEuEe1eCG4IdCQc0F2T59m62V+ITPVxkXfi7leftH1XT0doRYiP3Xn/tSFb2tVpf7nwGnTwgxSfjl7bki8jWZyAFk4TaIY4j3jD75pyE6UjQ+JthzrtYM//gbitaL7NNr3r2CV+36EttusiO6fUZSKOzcWCx8jIPJL0EnMeGcVkOyHRrKC+DV/setIOXC3EdeybFow9donfy9Xs7H495JxN8f6L3IqrFZOW0ZYcrgBhxxI5jx+gsgn+2Ozk/j514Ff24Bvb7fZXOkKcqvg/4Bf8Dox+4SS+tGuz/Z2moQImEeNnXn9N3VJCAR0rWmPiMlhzAgAQc7olFAnaNScp23vllD311n/tzMDl4NU9NvKbX1czPtZ6VMV3XTxS1BNULSR4ZkjjupGkIVTgZhEjIxNOtcD5SkkkgnSruNOc1l4Wnu6/bD87tVshuzDYY0t44eJtJyKMBx5B8PKdWeKadSWjG8r469anhFMkg6PsmKtQIebVqwFjmHDfOfacNe/+ns3a86j9g2NXTCYhcbjqMCvYKBvZuXLCSTurzf2MFmy2mEJA3bPEN30gYsizKGYBnV3mF7ISmAIvgPIygAxHHmSJH5s3m1BJZ7LpQ7UvOMeOHAXsGpRDWhjR0scjL7ICw0IhoeNetQgeiZUWMfmcYIFXvUeN+JsrtS9kDbU17RPydC6KSQVQs6wUpwwuCiEzTTyK90QLjLUrpxr8gkNxlWl+l4FF8/x1U5vaswOfWXPpxv6J7dSi4xZ/BSXMqTiz+KovTc63BUpzcnqZHCL5xhwG2NltxIlpLuLBbspZEfdbKk0PSZufYrPDbWufXdg3adX4PJ0XIAwyyhhuUVhdQ0DQquQxk9M8gmPHgWOOHF91ZjU/Ls/OzR9sXHFwybpnxBMNyNnXtvaZm8c1zJ8xULt1YiWdTO59IhSxCnPtHtLqWrNMuZg5LVoNGbpjsMrdlMs89U2sZCdmDkza+v6GlgVHv/KTZ6UpewcAAP//R0wXzQAAAAZJREFUAwAqpyB794njxwAAAABJRU5ErkJggg==";
let coverOn = false;
// Browsers prohibit replacing the origin with app.minga.io; use a visible URL fragment instead.
const mingaAddressFragment = "#app.minga.io/home";
let addressBeforeMinga = location.hash === mingaAddressFragment ? "" : location.hash;
function updateMingaAddress() {
  const enabled = (tabDisguised || coverOn) && disguiseTarget === "minga";
  const desired = enabled ? mingaAddressFragment : addressBeforeMinga;
  if (location.hash === desired) return;
  try { history.replaceState(history.state, "", location.pathname + location.search + desired); }
  catch { location.hash = desired; }
}

// The disguise is remembered outside the account so the profile chooser is covered too.
let unreadTotal = 0;
let badgedIconFor = "";
function setTabIcon(source) {
  // Replace the element when the source changes so browsers reliably refresh the favicon.
  if (tabIcon.getAttribute("href") === source && tabIcon.isConnected) return;
  const next = document.createElement("link");
  next.rel = "icon";
  next.type = source.startsWith("data:image/svg") ? "image/svg+xml" : "image/png";
  next.href = source;
  document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"]').forEach(link => link.remove());
  document.head.append(next);
  tabIcon = next;
}
function drawBadgedIcon(source) {
  const image = new Image();
  image.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, 64, 64);
      context.beginPath();
      context.arc(48, 48, 14, 0, Math.PI * 2);
      context.fillStyle = "#e5283b";
      context.fill();
      context.lineWidth = 4;
      context.strokeStyle = "#fff";
      context.stroke();
      if (badgedIconFor === source && !tabDisguised && !coverOn) setTabIcon(canvas.toDataURL("image/png"));
    } catch {
      // A tainted canvas (local file icon) can't be exported, so fall back to a plain red dot.
      const dot = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='30' fill='#888'/><circle cx='48' cy='48' r='14' fill='#e5283b' stroke='#fff' stroke-width='4'/></svg>");
      if (badgedIconFor === source && !tabDisguised && !coverOn) setTabIcon(dot);
    }
  };
  image.src = source;
}
function updateUnreadBadge(total) {
  if (total === unreadTotal) return;
  unreadTotal = total;
  window.dispatchEvent(new CustomEvent("discard:unread-change", { detail: { count: total } }));
  renderDisguise();
}
function renderDisguise() {
  const on = tabDisguised || coverOn;
  const smartPass = (tabDisguised || coverOn) && disguiseTarget === "smartpass";
  const base = on ? (smartPass ? smartPassIcon : "minga-icon.png") : BRAND_IMAGE;
  const title = on ? (smartPass ? "SmartPass x Flex | Digital Hall Pass" : "Home · Home – Minga") : "Discard";

  document.title = unreadTotal && !on ? `(${unreadTotal}) ${title}` : title;
  if (unreadTotal && !on) {
    badgedIconFor = base;
    drawBadgedIcon(base);
  } else {
    badgedIconFor = "";
    setTabIcon(base);
  }
  document.querySelector("#mingaCover")?.classList.toggle("on", coverOn && disguiseTarget === "minga");
  const smartCover = document.querySelector("#smartPassCover");
  if (smartCover) { smartCover.hidden = !(coverOn && disguiseTarget === "smartpass"); smartCover.setAttribute("aria-hidden", String(smartCover.hidden)); }
  const coverDescription = document.querySelector("#coverDescription");
  if (coverDescription) coverDescription.textContent = `Toggles a full ${disguiseTarget === "smartpass" ? "SmartPass" : "Minga"} cover over the page`;
  if (smartCover && !smartCover.hidden) updateSmartPassDate();
  updateMingaAddress();
}
function applyTabDisguise(on, remember = true, target = disguiseTarget) {
  disguiseTarget = target === "smartpass" ? "smartpass" : "minga";
  tabDisguised = on;
  renderDisguise();
  if (remember) {
    try { localStorage.setItem(disguiseKey, on ? "1" : ""); localStorage.setItem(disguiseTargetKey, disguiseTarget); } catch {}
  }
}
try {
  disguiseTarget = localStorage.getItem(disguiseTargetKey) === "smartpass" ? "smartpass" : "minga";
  if (localStorage.getItem(disguiseKey)) applyTabDisguise(true, false);
} catch {}

function comboFromEvent(event) {
  if (["Control", "Shift", "Alt", "Meta"].includes(event.key)) return "";
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  return [event.ctrlKey && "Ctrl", event.altKey && "Alt", event.shiftKey && "Shift", event.metaKey && "Meta", key].filter(Boolean).join("+");
}
function storedKeybind() {
  try { return localStorage.getItem(coverKeyStorage) || ""; } catch { return ""; }
}
function setupDisguiseKeybind() {
  const button = document.querySelector("#disguiseKeybind");
  let recording = false;
  const label = () => { button.textContent = recording ? "Press keys…" : storedKeybind() || "Not set"; };
  label();
  button.addEventListener("click", () => { recording = !recording; label(); });
  document.addEventListener("keydown", event => {
    if (recording) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") { recording = false; label(); return; }
      if (event.key === "Backspace" || event.key === "Delete") {
        try { localStorage.removeItem(coverKeyStorage); } catch {}
        recording = false; label(); return;
      }
      const combo = comboFromEvent(event);
      if (!combo) return;
      try { localStorage.setItem(coverKeyStorage, combo); } catch {}
      recording = false; label();
      return;
    }
    const saved = storedKeybind();
    if (!saved || event.repeat || comboFromEvent(event) !== saved) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
    if (typing && !/^(Ctrl|Alt|Meta)\+/.test(saved)) return;
    event.preventDefault();
    coverOn = !coverOn;
    renderDisguise();
  }, true);
}
setupDisguiseKeybind();

const personalFontKey = "discard-personal-font";
const personalFonts = {
  "system": "Arial, Helvetica, sans-serif",
  "inter": "\"Inter\", sans-serif",
  "roboto": "\"Roboto\", sans-serif",
  "open-sans": "\"Open Sans\", sans-serif",
  "lato": "\"Lato\", sans-serif",
  "nunito": "\"Nunito\", sans-serif",
  "poppins": "\"Poppins\", sans-serif",
  "montserrat": "\"Montserrat\", sans-serif",
  "raleway": "\"Raleway\", sans-serif",
  "ubuntu": "\"Ubuntu\", sans-serif",
  "verdana": "Verdana, Geneva, sans-serif",
  "tahoma": "Tahoma, Verdana, sans-serif",
  "rounded": "\"Trebuchet MS\", Arial, sans-serif",
  "serif": "Georgia, \"Times New Roman\", serif",
  "times": "\"Times New Roman\", Times, serif",
  "merriweather": "\"Merriweather\", serif",
  "lora": "\"Lora\", serif",
  "playfair": "\"Playfair Display\", serif",
  "libre-baskerville": "\"Libre Baskerville\", serif",
  "bitter": "\"Bitter\", serif",
  "crimson": "\"Crimson Text\", serif",
  "mono": "\"Courier New\", Courier, monospace",
  "consolas": "Consolas, \"Courier New\", monospace",
  "fira-code": "\"Fira Code\", monospace",
  "jetbrains": "\"JetBrains Mono\", monospace",
  "source-code": "\"Source Code Pro\", monospace",
  "space-mono": "\"Space Mono\", monospace",
  "ibm-plex-mono": "\"IBM Plex Mono\", monospace",
  "oswald": "\"Oswald\", sans-serif",
  "bebas": "\"Bebas Neue\", sans-serif",
  "anton": "\"Anton\", sans-serif",
  "righteous": "\"Righteous\", sans-serif",
  "orbitron": "\"Orbitron\", sans-serif",
  "audiowide": "\"Audiowide\", sans-serif",
  "bangers": "\"Bangers\", sans-serif",
  "press-start": "\"Press Start 2P\", sans-serif",
  "pixelify": "\"Pixelify Sans\", sans-serif",
  "playful": "\"Comic Sans MS\", \"Comic Sans\", cursive",
  "comic-neue": "\"Comic Neue\", cursive",
  "caveat": "\"Caveat\", cursive",
  "dancing": "\"Dancing Script\", cursive",
  "pacifico": "\"Pacifico\", cursive",
  "patrick": "\"Patrick Hand\", cursive",
  "indie": "\"Indie Flower\", cursive",
  "permanent": "\"Permanent Marker\", cursive",
  "satisfy": "\"Satisfy\", cursive",
  "lobster": "\"Lobster\", cursive",
  "amatic": "\"Amatic SC\", cursive"
};
function applyPersonalFont(value) {
  const selected = Object.prototype.hasOwnProperty.call(personalFonts, value) ? value : "default";
  if (selected === "default") {
    delete document.documentElement.dataset.personalFont;
    document.documentElement.style.removeProperty("--personal-font");
  } else {
    document.documentElement.dataset.personalFont = selected;
    document.documentElement.style.setProperty("--personal-font", personalFonts[selected]);
  }
  const control = document.querySelector("#personalFont");
  if (control) control.value = selected;
  const summary = document.querySelector("#fontPickerSummary");
  if (summary && control) {
    summary.textContent = control.selectedOptions[0]?.textContent || "Discard default";
    summary.style.setProperty("--font-preview", personalFonts[selected] || '"DM Sans", sans-serif');
  }
  document.querySelectorAll("[data-font-choice]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.fontChoice === selected));
  });
  return selected;
}
function setupPersonalFont() {
  const select = document.querySelector("#personalFont");
  const list = document.querySelector("#fontPickerOptions");
  const picker = document.querySelector("#fontPicker");
  if (select && list && picker) {
    for (const child of select.children) {
      const options = child.tagName === "OPTGROUP" ? Array.from(child.children) : [child];
      if (child.tagName === "OPTGROUP") {
        const heading = document.createElement("div");
        heading.className = "font-picker-group";
        heading.textContent = child.label;
        list.append(heading);
      }
      for (const option of options) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "font-picker-option";
        button.dataset.fontChoice = option.value;
        button.textContent = option.textContent;
        button.style.setProperty("--font-preview", personalFonts[option.value] || '"DM Sans", sans-serif');
        button.addEventListener("click", () => {
          select.value = option.value;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          picker.open = false;
          document.querySelector("#fontPickerSummary").focus();
        });
        list.append(button);
      }
    }
    picker.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        picker.open = false;
        document.querySelector("#fontPickerSummary").focus();
      }
    });
  }
  let saved = "default";
  try { saved = localStorage.getItem(personalFontKey) || "default"; } catch {}
  applyPersonalFont(saved);
  document.querySelector("#personalFont")?.addEventListener("change", event => {
    const selected = applyPersonalFont(event.target.value);
    try { localStorage.setItem(personalFontKey, selected); } catch {}
  });
}
setupPersonalFont();


function updateSmartPassDate() {
  const date = document.querySelector("#smartPassDate");
  if (date) {
    const now = new Date();
    const day = now.getDate();
    const ordinal = day % 100 >= 11 && day % 100 <= 13 ? "TH" : ({ 1: "ST", 2: "ND", 3: "RD" }[day % 10] || "TH");
    date.textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long" }).toUpperCase() + " " + day + ordinal + "·" + now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
}
updateSmartPassDate();
window.setInterval(updateSmartPassDate, 1000);
window.addEventListener("focus", renderDisguise);
document.addEventListener("visibilitychange", () => { if (!document.hidden) renderDisguise(); });
document.querySelector("#smartPassPreview")?.addEventListener("click", () => { coverOn = true; disguiseTarget = "smartpass"; renderDisguise(); });


const idPattern = /^dsc-[a-z0-9]{6,16}$/;
const safeIdPattern = /^[\w-]{1,64}$/;
const pinIdPattern = /^[\w:-]{1,140}$/;
const avatarPattern = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const imageUrlPattern = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
const tenorUrlPattern = /^https:\/\/(?:media\d*\.tenor\.com|media\d*\.giphy\.com)\/[\w\-/.%~]+$/;
// Public GIPHY browser key shared by everyone using this app.
const GIPHY_API_KEY = "8tdFAXlnlUWwcCjTd8Njko0kNQozvdc";
const maxWireImageChars = 4.5 * 1024 * 1024;
const maxFileBytes = 30 * 1024 * 1024;
const maxWireFileChars = Math.ceil(maxFileBytes / 3) * 4 + 64;
const fileDataPattern = /^data:application\/octet-stream;base64,[A-Za-z0-9+/=]*$/;

const idb = {
  handle: null,
  name: "discard-p2p-none",
  use(name) {
    this.name = name;
    this.handle = null;
  },
  open() {
    if (!this.handle) {
      this.handle = new Promise((resolve, reject) => {
        const request = indexedDB.open(this.name, 1);
        request.onupgradeneeded = () => request.result.createObjectStore("kv");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    return this.handle;
  },
  async run(mode, work) {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("kv", mode);
      let result;
      work(transaction.objectStore("kv"), value => { result = value; });
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  },
  readAll() {
    return this.run("readonly", (store, done) => {
      const entries = {};
      const request = store.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          entries[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          done(entries);
        }
      };
    });
  },
  write(puts, deletes) {
    return this.run("readwrite", store => {
      Object.entries(puts).forEach(([key, value]) => store.put(value, key));
      deletes.forEach(key => store.delete(key));
    });
  },
  clear() {
    return this.run("readwrite", store => { store.clear(); });
  }
};

let state = null;
const dirty = new Set();
const removedKeys = new Set();
let saveTimer = null;
let saving = false;
// Messages are only trimmed when the browser actually refuses a write, never by a guessed quota.
let storageLimit = Infinity;
let storageNotice = "";

function randomId(length) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return [...crypto.getRandomValues(new Uint8Array(length))].map(byte => chars[byte % chars.length]).join("");
}

function markDirty(key) {
  if (!state) return;
  removedKeys.delete(key);
  dirty.add(key);
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushSave, 100);
}

function touchMeta() { markDirty("meta"); }

function touchChat(chat) {
  chat.rev = (chat.rev || 0) + 1;
  markDirty(`chat:${chat.id}`);
}

function messageBytes(message) {
  return 200 + (message.text?.length || 0) + (message.image?.url?.length || 0) + (message.file?.data?.length || 0);
}

function totalMessageBytes() {
  let total = 0;
  state.chats.forEach(chat => chat.messages.forEach(message => { total += messageBytes(message); }));
  return total;
}

// Deletes the oldest messages across all chats until the saved messages fit in targetBytes.
function trimTo(targetBytes) {
  const all = [];
  state.chats.forEach(chat => chat.messages.forEach(message => all.push({ chat, message, size: messageBytes(message) })));
  let total = all.reduce((sum, item) => sum + item.size, 0);
  if (!all.length || total <= targetBytes) return 0;
  all.sort((first, second) => first.message.createdAt - second.message.createdAt);
  const doomed = new Set();
  for (const item of all) {
    if (total <= targetBytes) break;
    doomed.add(item.message);
    total -= item.size;
  }
  state.chats.forEach(chat => {
    const kept = chat.messages.filter(message => !doomed.has(message));
    if (kept.length !== chat.messages.length) {
      chat.messages = kept;
      touchChat(chat);
    }
  });
  storageNotice = `Storage was running low, so ${doomed.size} of the oldest messages were removed.`;
  return doomed.size;
}

function enforceStorageLimit() {
  if (!state) return;
  if (totalMessageBytes() > storageLimit) trimTo(storageLimit * 0.8);
}

async function refreshStorageLimit() {
  try {
    await navigator.storage.persist?.();
  } catch {}
  enforceStorageLimit();
}

async function flushSave() {
  if (!state || !ownsAccountSession()) return;
  if (saving) {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSave, 100);
    return;
  }
  saving = true;
  let ok = false;
  try {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const keys = [...dirty];
      const deletes = [...removedKeys];
      dirty.clear();
      removedKeys.clear();
      const puts = {};
      keys.forEach(key => {
        if (key === "meta") {
          const { chats, ...meta } = state;
          puts.meta = meta;
        } else {
          const chat = state.chats.find(item => `chat:${item.id}` === key);
          if (chat) puts[key] = chat;
          else deletes.push(key);
        }
      });
      try {
        await idb.write(puts, deletes);
        ok = true;
        break;
      } catch (error) {
        keys.forEach(key => dirty.add(key));
        deletes.forEach(key => removedKeys.add(key));
        const total = totalMessageBytes();
        if (!total || !trimTo(total * 0.75)) {
          storageNotice = "Could not save: this computer is out of storage space.";
          break;
        }
      }
    }
  } finally {
    saving = false;
  }
  if (ok && (dirty.size || removedKeys.size)) {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSave, 100);
  }
}

window.addEventListener("focus", () => { if (currentUser) refreshSnapshot(); });
window.addEventListener("pagehide", () => { if (dirty.size) flushSave(); });
window.addEventListener("pagehide", () => {
  if (serverMode && currentUser) {
    void window.discardSupabaseMigration.liveAction(currentUser.id, "presence.set", { presence: "offline" }).catch(reportServerError);
  }
});
document.addEventListener("visibilitychange", () => {
  if (serverMode) updateServerPresence().catch(reportServerError);
});

function defaultState(me) {
  return { me, friends: {}, people: {}, requests: [], gifs: [], favoriteGifs: [], tenorKey: "", pendingFriendRemovals: [], pendingGroupDeletes: [], pendingGroupLeaves: [], nicknames: {}, chats: [] };
}

async function loadState() {
  const entries = await idb.readAll();
  if (!entries.meta?.me) return null;
  const loaded = { ...defaultState(entries.meta.me), ...entries.meta, chats: [] };
  loaded.me.preferences = { ...defaultPreferences, ...(loaded.me.preferences || {}) };
  if (!loaded.readInit) {
    loaded.readInit = Date.now();
    loaded.reads = {};
    window.setTimeout(touchMeta, 0);
  }
  Object.entries(entries).forEach(([key, value]) => {
    if (key.startsWith("chat:")) loaded.chats.push({ rev: 0, invites: [], ...value });
  });
  loaded.chats.forEach(chat => chat.messages.sort((first, second) => first.createdAt - second.createdAt));
  return loaded;
}

const officialProfile = { id: OFFICIAL_ID, username: OFFICIAL_USERNAME, displayName: "Discard Official ✓", avatar: BRAND_IMAGE };
const officialReply = "Message received! Thanks for contacting Discard.";
const officialReplyAt = new Map();
let officialKey = null;
let officialPublic = null;

const looksOfficial = value => String(value).toLowerCase().replace(/[^a-z0-9]/g, "").includes("discardofficial");
const isOfficialSelf = () => Boolean(state?.me.official);
const officialTrusted = id => id !== OFFICIAL_ID || isOfficialSelf() || conns.get(id)?.verified === true;
const fromBase64 = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));

async function unlockOfficial(passcode) {
  const { salt, iv, data, iterations } = OFFICIAL_LOCKED_KEY;
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passcode.trim()), "PBKDF2", false, ["deriveKey"]);
  const aes = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: fromBase64(salt), iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const pkcs8 = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, aes, fromBase64(data));
  officialKey = await crypto.subtle.importKey("pkcs8", pkcs8, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

async function signOfficial(text) {
  return toBase64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, officialKey, new TextEncoder().encode(text)));
}

async function verifyOfficial(text, signature) {
  try {
    officialPublic ||= await crypto.subtle.importKey("jwk", OFFICIAL_PUBLIC_KEY, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, officialPublic, fromBase64(signature), new TextEncoder().encode(text));
  } catch {
    return false;
  }
}

function sanitizeProfile(input, id) {
  if (id === OFFICIAL_ID) return officialProfile;
  if (!input || typeof input !== "object" || typeof input.username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(input.username)) return null;
  const displayName = typeof input.displayName === "string" ? input.displayName.trim().slice(0, 32) : "";
  const avatar = typeof input.avatar === "string" && input.avatar.length <= 300000 && avatarPattern.test(input.avatar) ? input.avatar : null;
  if (looksOfficial(input.username) || looksOfficial(displayName)) return null;
  return { id, username: input.username, displayName: displayName || input.username, avatar, playtime: cleanAccountPlaytime(input.playtime) };
}

function sanitizeImage(image) {
  if (!image || typeof image.url !== "string") return null;
  if (tenorUrlPattern.test(image.url)) return { id: image.url, url: image.url, type: "image/gif" };
  if (image.url.length > maxWireImageChars || !imageUrlPattern.test(image.url)) return null;
  const id = typeof image.id === "string" && safeIdPattern.test(image.id) ? image.id : randomId(16);
  return { id, url: image.url, type: image.url.slice(5, image.url.indexOf(";")) };
}

function sanitizeFile(file) {
  if (!file || typeof file.data !== "string" || file.data.length > maxWireFileChars || !fileDataPattern.test(file.data)) return null;
  const name = (typeof file.name === "string" ? file.name : "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 100) || "file";
  const type = typeof file.type === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(file.type) && file.type.length <= 100 ? file.type : "application/octet-stream";
  const size = Number.isFinite(file.size) ? Math.max(0, Math.min(Math.floor(file.size), maxFileBytes)) : 0;
  return { id: typeof file.id === "string" && safeIdPattern.test(file.id) ? file.id : randomId(16), name, type, size, data: file.data };
}

function sanitizeAvatar(value) {
  return typeof value === "string" && value.length <= 300000 && avatarPattern.test(value) ? value : null;
}

function sanitizeNickname(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 32) : "";
}


function cleanAccountPlaytime(raw) {
  const result={}; if(!raw||typeof raw!=="object")return result;
  for(const [name,seconds] of Object.entries(raw).slice(0,80)) if(/^[a-zA-Z0-9 &:_-]{1,48}$/.test(name)&&Number.isFinite(seconds)&&seconds>=0)result[name]=Math.min(315360000,Math.floor(seconds));
  return result;
}
function accountPlaytime(){
  if(!state?.me?.id)return {};
  const id=state.me.id;let old={},extra={};
  try{old=JSON.parse(localStorage.getItem("discard-game-time-v1-"+id)||"{}");extra=JSON.parse(localStorage.getItem("discard-account-playtime-v1-"+id)||"{}");}catch{}
  const names={horizon:"Event Horizon",oakhaven:"Oakhaven",blockblast:"Block Blast",tetris:"Tetris"};
  const totals=cleanAccountPlaytime(extra);
  for(const [key,name] of Object.entries(names))totals[name]=Math.max(totals[name]||0,Math.floor((Number(old[key])||0)/1000));
  try{totals["Dead Zone"]=Math.max(totals["Dead Zone"]||0,Number(localStorage.getItem("deadzone-total-playtime-v1-"+id))||0);}catch{}
  return cleanAccountPlaytime(totals);
}
function accountProgressCard(raw){
  const times=cleanAccountPlaytime(raw),ranked=Object.entries(times).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]),seconds=ranked.reduce((n,[,v])=>n+v,0),xp=Math.floor(seconds/60)*10,level=1+Math.floor(xp/500);
  const box=document.createElement("section");box.style.cssText="width:100%;box-sizing:border-box;padding:16px;border:1px solid var(--line);border-radius:14px;text-align:left;background:var(--white);color:inherit";
  const title=document.createElement("h3");title.textContent="Level "+level+" · "+xp.toLocaleString()+" XP";box.append(title);
  const bar=document.createElement("progress");bar.max=500;bar.value=xp%500;bar.style.width="100%";bar.setAttribute("aria-label","Progress to next level");box.append(bar);
  const sub=document.createElement("p");sub.textContent=(500-xp%500)+" XP to next level · "+Math.floor(seconds/3600)+"h "+Math.floor(seconds/60)%60+"m played";box.append(sub);
  const heading=document.createElement("strong");heading.textContent="Most played games";box.append(heading);
  for(const [name,time] of ranked.slice(0,5)){const row=document.createElement("p");row.style.margin="8px 0";row.textContent=name+" · "+Math.floor(time/3600)+"h "+Math.floor(time/60)%60+"m";box.append(row);}
  if(!ranked.length){const p=document.createElement("p");p.textContent="No recorded playtime yet.";box.append(p);}
  const achievements=[["🎮","First Steps",seconds>=60,"Play for 1 minute"],["⏱","Getting Started",seconds>=3600,"Play for 1 hour"],["🔥","Dedicated",seconds>=36000,"Play for 10 hours"],["🏆","Veteran",seconds>=180000,"Play for 50 hours"],["🌟","Level 10",level>=10,"Reach level 10"],["👑","Level 25",level>=25,"Reach level 25"],["🧭","Explorer",ranked.length>=3,"Play 3 different games"],["🕹","Arcade Master",ranked.length>=10,"Play 10 different games"],["💎","Specialist",ranked.some(([,v])=>v>=18000),"Play one game for 5 hours"]];
  const ah=document.createElement("h3");ah.textContent="Achievements · "+achievements.filter(a=>a[2]).length+"/"+achievements.length;box.append(ah);
  const grid=document.createElement("div");grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px";
  for(const [icon,name,earned,description] of achievements){const tile=document.createElement("div");tile.style.cssText="padding:10px;border:1px solid var(--line);border-radius:10px;opacity:"+(earned?1:.55);const title=document.createElement("strong");title.textContent=(earned?icon:"🔒")+" "+name;const desc=document.createElement("small");desc.style.display="block";desc.textContent=description;tile.append(title,desc);grid.append(tile);}box.append(grid);return box;
}
let accountPlayClock=Date.now(),accountPlayOwner=null;
setInterval(()=>{
  const now=Date.now(),elapsed=Math.min(2,Math.max(0,(now-accountPlayClock)/1000));accountPlayClock=now;
  const id=state?.me?.id;if(accountPlayOwner!==id){accountPlayOwner=id;return;}
  if(!id||document.hidden||!document.hasFocus()||!myGameActivity)return;
  const game=myGameActivity;if(!/^[a-zA-Z0-9 &:_-]{1,48}$/.test(game)||/^(Event Horizon|Oakhaven|Block Blast|Tetris|Dead Zone)$/i.test(game))return;
  try{const key="discard-account-playtime-v1-"+id;const data=JSON.parse(localStorage.getItem(key)||"{}");data[game]=(Number(data[game])||0)+elapsed;localStorage.setItem(key,JSON.stringify(data));}catch{}
},1000);
setInterval(()=>{if(!state||!ownsAccountSession())return;for(const id of Object.keys(state.friends))sendTo(id,{t:"hello",profile:myProfile(),serverAccount:serverMode});},60000);

function myProfile() {
  const { id, username, displayName, avatar } = state.me;
  return { id, username, displayName, avatar, playtime: accountPlaytime() };
}

function personOf(id) {
  if (id === OFFICIAL_ID && !isOfficialSelf()) return officialProfile;
  if (id === state.me.id) return myProfile();
  return state.people[id] || { id, username: "unknown", displayName: "Former member", avatar: null };
}

// Local-only view of a person: a nickname you set replaces their display name.
function viewPerson(id) {
  const person = personOf(id);
  const nickname = id === state.me.id ? "" : state.nicknames?.[id];
  return nickname ? { ...person, displayName: nickname, realName: person.displayName } : person;
}

function directChatId(otherId) {
  return `dm:${[state.me.id, otherId].sort().join(":")}`;
}

function ensureDirectChat(friendId) {
  const id = directChatId(friendId);
  let chat = state.chats.find(item => item.id === id);
  if (!chat) {
    chat = { id, name: "", isGroup: false, members: [state.me.id, friendId], messages: [], invites: [], createdAt: Date.now(), rev: 0 };
    state.chats.push(chat);
    touchChat(chat);
  }
  return chat;
}

function lastReadAt(chat) {
  return state.reads?.[chat.id] ?? state.readInit ?? 0;
}

function unreadCount(chat) {
  const since = lastReadAt(chat);
  return new Set(chat.messages.filter(message => message.sender !== state.me.id && message.createdAt > since && !message.readBy?.includes(state.me.id)).map(message => message.id)).size;
}

function markChatRead(chat) {
  const latest = chat.messages.reduce((max, message) => Math.max(max, message.createdAt), 0);
  if (latest <= lastReadAt(chat)) return;
  state.reads = { ...(state.reads || {}), [chat.id]: latest };
  touchMeta();
}

function chatToView(chat) {
  const otherId = chat.isGroup ? null : chat.members.find(id => id !== state.me.id);
  const other = otherId ? viewPerson(otherId) : null;
  return {
    id: chat.id,
    name: chat.isGroup ? chat.name : (other?.displayName || "Unknown contact"),
    avatar: chat.isGroup ? (chat.avatar || null) : (other?.avatar || null),
    username: other?.username || null,
    isGroup: chat.isGroup,
    ownerId: chat.isGroup ? (chat.ownerId || chat.members[0]) : null,
    online: otherId ? isOnline(otherId) : null,
    members: chat.members.map(viewPerson),
    messages: chat.messages,
    unread: unreadCount(chat),
    pinned: Boolean(state.me.preferences?.pinnedIds?.includes(chat.id)),
    rev: chat.rev || 0
  };
}

function snapshotLocal() {
  Object.keys(state.friends).forEach(ensureDirectChat);
  return {
    user: accountUser(),
    friends: Object.values(state.friends).map(friend => ({ ...viewPerson(friend.id), online: isOnline(friend.id), game: friendGame(friend.id) })),
    requests: state.requests.map(request => ({ id: request.id, direction: request.direction, user: request.user, delivered: !!request.delivered })),
    chats: state.chats.filter(chat => chat.isGroup || state.friends[chat.members.find(id => id !== state.me.id)]).map(chatToView)
  };
}

function accountUser() {
  const { id, username, displayName, avatar, preferences } = state.me;
  return { id, username, displayName, avatar, preferences: { ...preferences } };
}

// ---------- peer-to-peer connections ----------
const conns = new Map();
const serverPresence = new Map();
const seenServerGameInvites = new Set();
const serverGameInviteReplies = new Map();
const sentServerGameInvites = new Map();
const lastAttempt = new Map();
const requestLastSend = new Map();
const REQUEST_RETRY_MS = 3000;
function requestStatus(request) { return request.delivered ? "Delivered · waiting for acceptance" : "Pending delivery · waiting for a connection"; }
function deliverFriendRequest(id, force = false) {
  const request = state?.requests.find(item => item.id === id && item.direction === "outgoing");
  if (!request || request.delivered) return false;
  const now = Date.now();
  if (!force && now - (requestLastSend.get(id) || 0) < REQUEST_RETRY_MS) return false;
  requestLastSend.set(id, now);
  connectTo(id);
  return sendTo(id, { t: "friend-request", profile: myProfile() });
}
let peer = null;
let peerBlocked = false;
let peerLastError = null;
let peerLastErrorAt = 0;
const onlineWindow = 35000;

let networkProbeOk = false;
let networkProbeRunning = false;
let networkProbeTime = 0;
let networkProbeLastError = null;
let networkStatusText = "Disconnected — checking connection";
let networkStatusGood = false;
let peerStatusText = "Disconnected — connecting...";
let peerSignalingReady = false;

function renderNetworkStatus() {
  const online = navigator.onLine !== false;
  const signaling = multiplayerTransportMode === "p2p" ? peerSignalingReady && peer?.open && !peer.disconnected && !peer.destroyed : alternateTransportReady;
  networkStatusGood = Boolean(online && signaling);
  if (!online) networkStatusText = "Disconnected — device offline";
  else if (networkStatusGood) networkStatusText = multiplayerTransportMode === "p2p" ? peerStatusText : "Connected · " + multiplayerTransportNames[multiplayerTransportMode];
  else if (multiplayerTransportMode !== "p2p") networkStatusText = alternateTransportStatusText || ("Disconnected · " + multiplayerTransportNames[multiplayerTransportMode]);
  else if (peerSignalingReady) networkStatusText = "Disconnected — reconnecting...";
  else networkStatusText = peerStatusText;
  const label = document.querySelector("#netText");
  const dot = document.querySelector("#netDot");
  if (label) label.textContent = networkStatusText;
  const statusButton = document.querySelector("#netStatusButton");
  if (statusButton) { statusButton.setAttribute("aria-label", networkStatusText + ". Open connection details and error log"); statusButton.title = "Open connection details and error log"; }
  renderConnectionInspector();
  if (dot) dot.classList.toggle("online", networkStatusGood);
}

const transportEventLog = [];
const transportMetrics = {
  startedAt: 0, lastConnectedAt: 0, lastReceivedAt: 0, lastSentAt: 0,
  lastPollAt: 0, lastPollSuccessAt: 0, packetsSent: 0, packetsReceived: 0,
  sendFailures: 0, pollFailures: 0, reconnectAttempts: 0, lastError: null, lastErrorAt: 0
};
let alternateTransportStatusText = "Not selected";
let connectionInspector = null;
function recordTransportEvent(level, message, details = {}) {
  const entry = { at: Date.now(), level, message: String(message || "Transport event").slice(0, 240), details };
  transportEventLog.push(entry);
  if (transportEventLog.length > 250) transportEventLog.splice(0, transportEventLog.length - 250);
  if (level === "error") { transportMetrics.lastError = entry.message; transportMetrics.lastErrorAt = entry.at; }
  renderConnectionInspector();
}
function connectionDiagnostics() {
  const now = Date.now(), peers = [...conns.entries()].map(([id, entry]) => ({
    id: id === OFFICIAL_ID ? "official" : String(id).slice(0, 8) + "…",
    open: Boolean(entry.conn?.open), alternate: Boolean(entry.alternate),
    ageMs: Math.max(0, now - (entry.lastSeen || 0)),
    pingMs: Number.isFinite(entry.pingMs) ? entry.pingMs : null
  }));
  let relayHost = null;
  try { relayHost = alternateTransportConfig.url ? new URL(alternateTransportConfig.url).host : null; } catch {}
  return {
    capturedAt: new Date(now).toISOString(),
    selectedTransport: multiplayerTransportNames[multiplayerTransportMode] || multiplayerTransportMode,
    transportMode: multiplayerTransportMode, transportStatus: alternateTransportStatusText,
    transportReady: alternateTransportReady, transportStarting: alternateTransportStarting,
    reconnectScheduled: Boolean(alternateTransportReconnectTimer), transportGeneration: alternateTransportGeneration,
    socketState: alternateTransportSocket ? ["CONNECTING","OPEN","CLOSING","CLOSED"][alternateTransportSocket.readyState] || "unknown" : "none",
    relayHost, relayTokenConfigured: Boolean(alternateTransportConfig.token),
    queuedPackets: alternateTransportQueue.length, queueLimit: 300,
    packetsSent: transportMetrics.packetsSent, packetsReceived: transportMetrics.packetsReceived,
    sendFailures: transportMetrics.sendFailures, pollFailures: transportMetrics.pollFailures,
    reconnectAttempts: transportMetrics.reconnectAttempts,
    lastSentAt: transportMetrics.lastSentAt ? new Date(transportMetrics.lastSentAt).toISOString() : null,
    lastReceivedAt: transportMetrics.lastReceivedAt ? new Date(transportMetrics.lastReceivedAt).toISOString() : null,
    lastPollAt: transportMetrics.lastPollAt ? new Date(transportMetrics.lastPollAt).toISOString() : null,
    lastPollSuccessAt: transportMetrics.lastPollSuccessAt ? new Date(transportMetrics.lastPollSuccessAt).toISOString() : null,
    lastConnectedAt: transportMetrics.lastConnectedAt ? new Date(transportMetrics.lastConnectedAt).toISOString() : null,
    lastError: transportMetrics.lastError,
    lastErrorAt: transportMetrics.lastErrorAt ? new Date(transportMetrics.lastErrorAt).toISOString() : null,
    deviceOnline: navigator.onLine !== false,
    internetProbe: { reachable: networkProbeOk, lastSuccessAt: networkProbeTime ? new Date(networkProbeTime).toISOString() : null, lastError: networkProbeLastError },
    peerSignaling: { id: peer?.id || null, open: Boolean(peer?.open), disconnected: Boolean(peer?.disconnected), destroyed: Boolean(peer?.destroyed), lastError: peerLastError || null },
    openPeerConnections: peers.filter(p => p.open && !p.alternate).length,
    alternatePeers: peers.filter(p => p.alternate).length, peers
  };
}
function renderConnectionInspector() {
  if (!connectionInspector?.open) return;
  const summary = connectionInspector.querySelector("[data-connection-summary]");
  const log = connectionInspector.querySelector("[data-connection-log]");
  summary.textContent = JSON.stringify(connectionDiagnostics(), null, 2);
  log.replaceChildren();
  for (const event of transportEventLog.slice(-100).reverse()) {
    const row = document.createElement("li"); row.dataset.level = event.level;
    const time = document.createElement("time"); time.dateTime = new Date(event.at).toISOString(); time.textContent = new Date(event.at).toLocaleTimeString();
    const message = document.createElement("strong"); message.textContent = event.message;
    const detail = document.createElement("small"); detail.textContent = Object.keys(event.details || {}).length ? JSON.stringify(event.details) : "";
    row.append(time, message, detail); log.append(row);
  }
}
function openConnectionInspector() {
  if (!connectionInspector) {
    const dialog = document.createElement("dialog"); dialog.id = "connectionInspector";
    dialog.style.cssText = "width:min(900px,calc(100vw - 24px));max-width:900px;max-height:88vh;padding:0;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--text);box-shadow:0 24px 80px #0009;";
    dialog.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px;border-bottom:1px solid var(--line)"><div><h2 style="margin:0;font-size:20px">Connection details</h2><p style="margin:4px 0 0;color:var(--muted);font-size:13px">Live transport state and recent connection events. Tokens and packet contents are never shown.</p></div><button type="button" data-close>Close</button></div><div style="padding:14px;display:grid;gap:12px;max-height:calc(88vh - 75px);overflow:auto"><div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" data-retry>Retry connection</button><button type="button" data-refresh>Refresh</button><button type="button" data-copy>Copy diagnostics</button><button type="button" data-clear>Clear event log</button></div><h3 style="margin:4px 0 0">Current connection</h3><pre data-connection-summary style="white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface,var(--panel));border:1px solid var(--line);border-radius:10px;padding:12px;font:12px/1.5 ui-monospace,monospace"></pre><h3 style="margin:4px 0 0">Recent event log</h3><ol data-connection-log style="list-style:none;margin:0;padding:0;display:grid;gap:7px"></ol></div>';
    dialog.querySelector("[data-close]").onclick = () => dialog.close();
    dialog.querySelector("[data-refresh]").onclick = renderConnectionInspector;
    dialog.querySelector("[data-retry]").onclick = () => {
      recordTransportEvent("info", "Manual connection retry requested");
      if (multiplayerTransportMode === "p2p") {
        if (peer?.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch (error) { recordTransportEvent("error", "PeerJS retry failed", { error: error?.message || String(error) }); } }
        else if (!peer || peer.destroyed) startPeer();
        connectAll();
      } else { stopAlternateTransport(); setAlternateTransportStatus("Retrying · " + multiplayerTransportNames[multiplayerTransportMode], false); void startAlternateTransport(); }
    };
    dialog.querySelector("[data-clear]").onclick = () => { transportEventLog.length = 0; renderConnectionInspector(); };
    dialog.querySelector("[data-copy]").onclick = async () => {
      try { await navigator.clipboard.writeText(JSON.stringify({ diagnostics: connectionDiagnostics(), events: transportEventLog }, null, 2)); dialog.querySelector("[data-copy]").textContent = "Copied"; }
      catch (error) { recordTransportEvent("error", "Could not copy diagnostics", { error: error?.message || "Clipboard unavailable" }); }
    };
    const style = document.createElement("style");
    style.textContent = '#connectionInspector::backdrop{background:#050914bb}#connectionInspector [data-connection-log] li{display:grid;grid-template-columns:82px minmax(0,1fr);gap:4px 10px;padding:9px 10px;border:1px solid var(--line);border-radius:8px;font-size:12px}#connectionInspector [data-connection-log] time{color:var(--muted);font-variant-numeric:tabular-nums}#connectionInspector [data-connection-log] strong{overflow-wrap:anywhere}#connectionInspector [data-connection-log] small{grid-column:2;color:var(--muted);overflow-wrap:anywhere}#connectionInspector [data-level="error"]{border-color:#d45a5a66;background:#d45a5a0d}#connectionInspector [data-level="warn"]{border-color:#d8a34b66}';
    document.head.append(style); document.body.append(dialog); connectionInspector = dialog;
  }
  renderConnectionInspector(); if (!connectionInspector.open) connectionInspector.showModal();
}
function setNet(text, signalingReady) {
  const previous = peerStatusText; peerStatusText = text; peerSignalingReady = signalingReady;
  if (previous !== text) recordTransportEvent(signalingReady ? "info" : "warn", "Peer signaling: " + text);
  renderNetworkStatus();
}
async function checkNetworkConnection() {
  if (networkProbeRunning) return;
  if (navigator.onLine === false) {
    networkProbeOk = false;
    return;
  }
  networkProbeRunning = true;
  const aborter = new AbortController();
  const timeout = window.setTimeout(() => aborter.abort(), 4000);
  try {
    const response = await fetch("https://raw.githubusercontent.com/helpmeid/Discard/main/README.md?health=" + Date.now(), {
      method: "GET", cache: "no-store", signal: aborter.signal
    });
    if (!response.ok) throw new Error("Network check failed");
    networkProbeOk = true;
    networkProbeTime = Date.now();
    networkProbeLastError = null;
    if ((!peer || peer.destroyed) && currentUser) startPeer();
    else if (peer?.disconnected && !peer.destroyed) try { peer.reconnect(); } catch {}
  } catch (error) {
    networkProbeOk = false;
    networkProbeLastError = error?.message || "Network probe failed.";
    recordTransportEvent("error", "Internet reachability check failed", { error: networkProbeLastError });
  } finally {
    window.clearTimeout(timeout);
    networkProbeRunning = false;
  }
}
window.addEventListener("offline", () => {
  networkProbeOk = false; recordTransportEvent("error", "Device network went offline");
  renderNetworkStatus();
});
window.addEventListener("online", () => {
  networkProbeOk = false; recordTransportEvent("info", "Device network is online again");
  renderNetworkStatus();
  checkNetworkConnection();
});
window.setInterval(() => {
  if (!currentUser) return;
  checkNetworkConnection();
}, 6000);

let notifyTimer = null;
function notify() {
  window.clearTimeout(notifyTimer);
  notifyTimer = window.setTimeout(() => { if (currentUser) refreshSnapshot(); }, 30);
}

function isOnline(id) {
  if (serverMode && serverPresence.get(id) === true) return true;
  const entry = conns.get(id);
  return Boolean(entry?.conn.open && officialTrusted(id) && Date.now() - entry.lastSeen < onlineWindow);
}

function debugMaskIdentifier(value) {
  if (typeof value !== "string" || !value) return null;
  return value.length <= 8 ? `…${value.slice(-3)}` : `${value.slice(0, 3)}…${value.slice(-4)}`;
}

function isDebugPanelPasscode(candidate) {
  return typeof candidate === "string" && candidate === "1221";
}

function summarizeNetworkResources(entries) {
  const origins = new Map();
  let unparsed = 0;
  for (const entry of entries.slice(-500)) {
    try {
      const url = new URL(entry.name, location.href);
      if (!["http:", "https:", "ws:", "wss:"].includes(url.protocol)) continue;
      const origin = `${url.protocol}//${url.host}`;
      const item = origins.get(origin) || { origin, requests: 0, transferredBytes: 0, initiators: {} };
      item.requests++;
      item.transferredBytes += Number(entry.transferSize) || 0;
      item.initiators[entry.initiatorType || "other"] = (item.initiators[entry.initiatorType || "other"] || 0) + 1;
      origins.set(origin, item);
    } catch {
      unparsed++;
    }
  }
  return { sampledEntries: Math.min(entries.length, 500), unparsedEntries: unparsed, origins: [...origins.values()].sort((a, b) => b.requests - a.requests) };
}

function friendHostingDiagnostics(sessions, now = Date.now()) {
  return [...sessions.values()].filter(session => session.expiresAt > now).map(session => ({
    hostId: debugMaskIdentifier(session.hostId),
    gameId: session.gameId,
    gameName: session.gameName,
    sessionId: debugMaskIdentifier(session.sessionId),
    status: session.status,
    ageMs: Math.max(0, now - session.timestamp),
    expiresInMs: Math.max(0, session.expiresAt - now),
    joinCode: "[redacted]"
  }));
}

function collectDebugSnapshot() {
  const now = Date.now();
  const network = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
  const dataConnections = [...conns.entries()].map(([id, entry]) => {
    const connection = entry.conn;
    const pc = connection?.peerConnection;
    return {
      peerId: debugMaskIdentifier(id),
      friend: Boolean(state?.friends?.[id]),
      open: Boolean(connection?.open),
      type: connection?.type || "data",
      reliable: connection?.reliable ?? null,
      serialization: connection?.serialization || null,
      dataChannel: connection?.dataChannel ? {
        readyState: connection.dataChannel.readyState,
        bufferedAmount: connection.dataChannel.bufferedAmount
      } : null,
      lastSeenAgeMs: Number.isFinite(entry.lastSeen) ? Math.max(0, now - entry.lastSeen) : null,
      pingMs: Number.isFinite(entry.pingMs) ? entry.pingMs : null,
      verified: Boolean(entry.verified),
      rtc: pc ? {
        connectionState: pc.connectionState || "unknown",
        iceConnectionState: pc.iceConnectionState || "unknown",
        iceGatheringState: pc.iceGatheringState || "unknown",
        signalingState: pc.signalingState || "unknown"
      } : null
    };
  });
  const signalingConnections = Object.entries(peer?.connections || {}).map(([id, values]) => {
    const list = Array.isArray(values) ? values : [values];
    return {
      peerId: debugMaskIdentifier(id),
      connectionCount: list.length,
      connections: list.map(connection => ({
        type: connection?.type || "unknown",
        open: Boolean(connection?.open),
        metadataPresent: Boolean(connection?.metadata)
      }))
    };
  });
  const attempts = [...lastAttempt.entries()].map(([id, attemptedAt]) => ({
    peerId: debugMaskIdentifier(id),
    ageMs: Math.max(0, now - attemptedAt),
    nextAttemptAllowedInMs: Math.max(0, 9000 - (now - attemptedAt))
  })).sort((a, b) => a.ageMs - b.ageMs);
  const friends = Object.keys(state?.friends || {}).map(id => {
    const entry = conns.get(id);
    return {
      peerId: debugMaskIdentifier(id),
      online: isOnline(id),
      p2pOpen: Boolean(entry?.conn?.open),
      serverPresence: serverPresence.has(id) ? serverPresence.get(id) : "unknown",
      lastSeenAgeMs: Number.isFinite(entry?.lastSeen) ? Math.max(0, now - entry.lastSeen) : null,
      pingMs: Number.isFinite(entry?.pingMs) ? entry.pingMs : null
    };
  });
  const call = discardCalls.diagnostics();
  const calls = {
    active: call.active,
    host: call.host || null,
    joined: call.joined || false,
    memberIds: (call.memberIds || []).map(debugMaskIdentifier),
    pendingIds: (call.pendingIds || []).map(debugMaskIdentifier),
    media: call.media || { voice: false, camera: false, screen: false },
    links: (call.links || []).map(link => ({
      peerId: debugMaskIdentifier(link.peerId),
      kind: link.kind,
      direction: link.direction,
      open: link.open,
      createdAt: Number.isFinite(link.createdAt) ? new Date(link.createdAt).toISOString() : null,
      rtc: link.peerConnection ? {
        connectionState: link.peerConnection.connectionState || "unknown",
        iceConnectionState: link.peerConnection.iceConnectionState || "unknown",
        iceGatheringState: link.peerConnection.iceGatheringState || "unknown",
        signalingState: link.peerConnection.signalingState || "unknown"
      } : null
    }))
  };
  const resources = summarizeNetworkResources(performance.getEntriesByType("resource"));
  const supabaseConfig = (() => {
    try {
      const config = JSON.parse(localStorage.getItem("discard-supabase-config") || "null");
      return {
        configured: Boolean(config?.url),
        projectOrigin: config?.url ? new URL(config.url).origin : null,
        publishableKeyConfigured: Boolean(config?.anonKey)
      };
    } catch (error) {
      return { configured: false, error: error?.message || "Could not read server configuration." };
    }
  })();
  return {
    generatedAt: new Date(now).toISOString(),
    application: {
      version: APP_VERSION,
      page: document.querySelector("#chatView")?.dataset.discardPage || "unknown",
      accountId: debugMaskIdentifier(currentUser?.id),
      accountMode: serverMode ? "server sync + peer-to-peer" : "peer-to-peer",
      friendsLoadStatus,
      peerBlocked,
      counts: {
        friends: Object.keys(state?.friends || {}).length,
        chats: state?.chats?.length || 0,
        requests: state?.requests?.length || 0,
        messages: (state?.chats || []).reduce((total, chat) => total + (chat.messages?.length || 0), 0)
      }
    },
    device: {
      online: navigator.onLine !== false,
      userAgent: navigator.userAgent,
      platform: navigator.platform || "unknown",
      language: navigator.language || "unknown",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
      viewport: `${innerWidth}×${innerHeight}`,
      pixelRatio: devicePixelRatio,
      hardwareConcurrency: navigator.hardwareConcurrency || null,
      deviceMemoryGiB: navigator.deviceMemory || null,
      screen: globalThis.screen ? {
        width: screen.width,
        height: screen.height,
        colorDepth: screen.colorDepth,
        touchPoints: navigator.maxTouchPoints || 0
      } : null,
      browserApis: {
        peerJsLoaded: typeof Peer === "function",
        webRtcSupported: typeof RTCPeerConnection === "function",
        mediaCapture: Boolean(navigator.mediaDevices?.getUserMedia),
        screenCapture: Boolean(navigator.mediaDevices?.getDisplayMedia),
        storageEstimate: Boolean(navigator.storage?.estimate),
        indexedDb: Boolean(globalThis.indexedDB),
        clipboard: Boolean(navigator.clipboard)
      },
      javascriptHeap: performance.memory ? {
        usedBytes: performance.memory.usedJSHeapSize,
        totalBytes: performance.memory.totalJSHeapSize,
        limitBytes: performance.memory.jsHeapSizeLimit
      } : "Memory metrics unavailable",
      visibility: document.visibilityState,
      hasFocus: document.hasFocus()
    },
    internet: {
      onlineEventState: navigator.onLine !== false,
      healthProbe: {
        targetOrigin: "https://raw.githubusercontent.com",
        running: networkProbeRunning,
        reachable: networkProbeOk,
        lastSuccessAt: networkProbeTime ? new Date(networkProbeTime).toISOString() : null,
        lastSuccessAgeMs: networkProbeTime ? Math.max(0, now - networkProbeTime) : null,
        lastError: networkProbeLastError,
        displayedStatus: networkStatusText,
        displayedAsHealthy: networkStatusGood
      },
      browserConnection: network ? {
        type: network.type || "unknown",
        effectiveType: network.effectiveType || "unknown",
        downlinkMbps: Number.isFinite(network.downlink) ? network.downlink : null,
        rttMs: Number.isFinite(network.rtt) ? network.rtt : null,
        saveData: Boolean(network.saveData)
      } : "Network Information API unavailable",
      serverEndpoint: supabaseConfig,
      recentResourceOrigins: resources
    },
    peerSignaling: {
      present: Boolean(peer),
      id: debugMaskIdentifier(peer?.id),
      open: Boolean(peer?.open),
      disconnected: Boolean(peer?.disconnected),
      destroyed: Boolean(peer?.destroyed),
      blocked: peerBlocked,
      lastError: peerLastError,
      lastErrorAt: peerLastErrorAt ? new Date(peerLastErrorAt).toISOString() : null,
      peerJsSocket: (() => {
        const socket = peer?.socket;
        const webSocket = socket?._socket || socket?._ws || socket?.socket;
        let origin = null;
        try { if (webSocket?.url) origin = new URL(webSocket.url).origin; } catch {}
        return { available: Boolean(socket), state: webSocket?.readyState ?? null, origin };
      })(),
      peerJsConnections: signalingConnections,
      peerJsConnectionCount: signalingConnections.reduce((total, item) => total + item.connectionCount, 0)
    },
    p2p: {
      establishedConnections: dataConnections.length,
      openConnections: dataConnections.filter(connection => connection.open).length,
      connections: dataConnections,
      connectionAttempts: attempts
    },
    friends,
    serverSync: {
      enabled: serverMode,
      realtimeSubscriptionActive: Boolean(serverRealtimeUnsubscribe),
      friendsLoadStatus,
      knownPresenceEntries: serverPresence.size,
      onlinePresenceEntries: [...serverPresence.values()].filter(Boolean).length
    },
    activeCall: calls,
    friendHosting: {
      outbound: friendHostingDiagnostics(myHostingSessions, now),
      acceptedFriends: friendHostingDiagnostics(friendHostingSessions, now),
      joinCodes: "Redacted"
    }
  };
}

async function collectBrowserStorageDiagnostics() {
  function describeStorage(storage) {
    try {
      return { available: true, keyCount: storage.length };
    } catch (error) {
      return { available: false, error: error?.message || "Storage could not be inspected." };
    }
  }
  function inspectStorage(name) {
    try { return describeStorage(globalThis[name]); }
    catch (error) { return { available: false, error: error?.message || `${name} could not be inspected.` }; }
  }
  const result = {
    localStorage: inspectStorage("localStorage"),
    sessionStorage: inspectStorage("sessionStorage")
  };
  if (navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      result.quota = { usageBytes: estimate.usage ?? null, quotaBytes: estimate.quota ?? null };
    } catch (error) {
      result.quota = { error: error?.message || "Storage estimate unavailable." };
    }
  } else result.quota = "Storage estimate API unavailable";
  if (navigator.storage?.persisted) {
    try { result.persistent = await navigator.storage.persisted(); }
    catch (error) { result.persistent = { error: error?.message || "Persistence state unavailable." }; }
  } else result.persistent = "Persistence API unavailable";
  if (globalThis.indexedDB?.databases) {
    try { result.indexedDB = (await globalThis.indexedDB.databases()).map(database => ({ name: database.name, version: database.version })); }
    catch (error) { result.indexedDB = { error: error?.message || "IndexedDB list unavailable." }; }
  } else result.indexedDB = "Database listing API unavailable";
  if (globalThis.caches?.keys) {
    try { result.cacheStorage = await caches.keys(); }
    catch (error) { result.cacheStorage = { error: error?.message || "Cache list unavailable." }; }
  } else result.cacheStorage = "Cache Storage API unavailable";
  return result;
}

async function collectRtcDiagnostics(connections) {
  return Promise.all(connections.map(async ({ peerId, kind, pc }) => {
    const result = {
      peerId: debugMaskIdentifier(peerId),
      kind,
      available: Boolean(pc)
    };
    if (!pc?.getStats) return { ...result, stats: "RTCPeerConnection stats unavailable" };
    try {
      const stats = await pc.getStats();
      const records = [];
      stats.forEach(record => records.push(record));
      const pairs = records.filter(record => record.type === "candidate-pair" && record.state === "succeeded");
      const pair = pairs.find(record => record.selected || record.nominated) || pairs[0];
      const local = pair && records.find(record => record.id === pair.localCandidateId);
      const remote = pair && records.find(record => record.id === pair.remoteCandidateId);
      return {
        ...result,
        stats: pair ? {
          candidatePairState: pair.state,
          nominated: Boolean(pair.nominated),
          protocol: local?.protocol || null,
          localCandidateType: local?.candidateType || null,
          remoteCandidateType: remote?.candidateType || null,
          roundTripTimeMs: Number.isFinite(pair.currentRoundTripTime) ? Math.round(pair.currentRoundTripTime * 1000) : null,
          availableOutgoingBitrate: Number.isFinite(pair.availableOutgoingBitrate) ? Math.round(pair.availableOutgoingBitrate) : null,
          bytesSent: pair.bytesSent ?? null,
          bytesReceived: pair.bytesReceived ?? null
        } : { candidatePair: "No succeeded candidate pair reported", reportCount: records.length }
      };
    } catch (error) {
      return { ...result, statsError: error?.message || "WebRTC statistics could not be read." };
    }
  }));
}

const publicDeadZonePeers=new Set();
const deadZoneRealtime=new window.DeadZoneNet.RealtimeTransport({
  getConnection:id=>conns.get(id)?.conn,
  allowed:id=>ownsAccountSession()&&officialTrusted(id)&&!!conns.get(id)?.conn.open&&!!(state?.friends?.[id]||publicDeadZonePeers.has(id)),
  receive:(id,data)=>handleData(id,data)
});
window.deadZoneSendRealtime=(id,data)=>multiplayerTransportMode !== "p2p" ? sendTo(id,data) : deadZoneRealtime.send(id,data);
window.deadZoneConnectPublic=id=>{if(!id||typeof id!=='string'||id.length>120)return;publicDeadZonePeers.add(id);connectTo(id);};
window.deadZoneAuthorizePublicPeer=id=>{if(typeof id==='string'&&id.length<=120)publicDeadZonePeers.add(id);};
window.deadZoneRevokePublicPeer=id=>{publicDeadZonePeers.delete(id);deadZoneRealtime.close(id);};
function serverGameInvite(payload) {
  const gameByType = {
    "game-invite": "garlic-fone",
    "party-invite": "party-games",
    "uno-invite": "uno",
    "hang-invite": "hangman",
    "mtd-offer": "meme-tower-defense",
    "oak-invite": "oakhaven",
    "dz-invite": "dead-zone"
  };
  const game = gameByType[payload?.t];
  if (!game) return null;
  const metadata = { t: payload.t };
  for (const key of ["gameId", "chatId", "kind", "code", "id", "version", "v", "z"]) {
    if (typeof payload[key] === "string" && payload[key].length <= 120) metadata[key] = payload[key];
    else if (Number.isSafeInteger(payload[key])) metadata[key] = payload[key];
  }
  return { game, metadata };
}

function receiveServerGameInvites(invites) {
  if (!serverMode || !Array.isArray(invites)) return;
  invites.forEach(invite => {
    if (!invite || typeof invite.id !== "string" || seenServerGameInvites.has(invite.id)) return;
    seenServerGameInvites.add(invite.id);
    if (seenServerGameInvites.size > 500) seenServerGameInvites.delete(seenServerGameInvites.values().next().value);
    const senderId = invite.senderId || invite.sender_id;
    const data = invite.metadata || invite.payload || {};
    if (!idPattern.test(senderId || "") || typeof data !== "object") return;
    const game = invite.game || invite.gameKey || invite.game_key;
    const typeByGame = {
      "garlic-fone": "game-invite",
      uno: "uno-invite",
      hangman: "hang-invite",
      "meme-tower-defense": "mtd-offer",
      oakhaven: "oak-invite",
      "dead-zone": "dz-invite"
    };
    const type = data.t || (game?.startsWith("party-") ? "party-invite" : typeByGame[game]);
    if (!type) return;
    const gameSessionId = data.gameId || data.game_id || data.id || data.code;
    if (gameSessionId) {
      serverGameInviteReplies.set(`${senderId}:${gameSessionId}`, invite.id);
      if (serverGameInviteReplies.size > 500) serverGameInviteReplies.delete(serverGameInviteReplies.keys().next().value);
    }
    connectTo(senderId);
    handleData(senderId, { ...data, t: type });
  });
}

function sendTo(id, payload) {
  if (!ownsAccountSession()) return false;
  if (serverMode) {
    const invite = serverGameInvite(payload);
    if (invite) {
      const dedupeKey = `${id}:${invite.game}:${invite.metadata.gameId || invite.metadata.code || ""}`;
      const now = Date.now();
      for (const [key, sentAt] of sentServerGameInvites) if (now - sentAt >= 10 * 60 * 1000) sentServerGameInvites.delete(key);
      if (now - (sentServerGameInvites.get(dedupeKey) || 0) < 8 * 60 * 1000) return true;
      sentServerGameInvites.set(dedupeKey, now);
      void window.discardSupabaseMigration.liveAction(state.me.id, "game.invite", {
        recipientId: id,
        game: invite.game,
        metadata: invite.metadata
      }).catch(error => {
        sentServerGameInvites.delete(dedupeKey);
        reportServerError(error);
      });
      return true;
    }
    if (["game-join", "party-join", "uno-join", "hang-join", "oak-join", "dz-join", "mtd-join"].includes(payload?.t)) {
      const gameSessionId = payload.gameId || payload.id || payload.code;
      const inviteId = serverGameInviteReplies.get(`${id}:${gameSessionId}`);
      if (inviteId) {
        void window.discardSupabaseMigration.liveAction(state.me.id, "game.invite.respond", {
          inviteId,
          accept: true
        }).catch(reportServerError);
        serverGameInviteReplies.delete(`${id}:${payload.gameId}`);
      }
    }
  }
  if (multiplayerTransportMode !== "p2p") {
    if (!officialTrusted(id)) return false;
    return sendAlternatePacket(id, payload);
  }
  const entry = conns.get(id);
  if (!entry?.conn.open || !officialTrusted(id)) return false;
  if (payload?.t?.startsWith('dz-') && !state?.friends?.[id] && !publicDeadZonePeers.has(id)) return false;
  // Stale snapshots only add latency on a congested reliable data channel.
  // Keep control/input messages flowing; the next snapshot supersedes this one.
  if ((payload?.t === 'dz-state'||payload?.t === 'dz-input') && entry.conn.dataChannel?.bufferedAmount > 8192) return false;
  try {
    entry.conn.send(payload);
    return true;
  } catch {
    return false;
  }
}

function discardPeerConfig() {
  return {
    iceCandidatePoolSize: 4,
    iceServers: [
      { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:global.stun.twilio.com:3478"] },
      { urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turns:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject" }
    ]
  };
}

function startPeer() {
  if (!state || peerBlocked) return;
  if (peer && !peer.destroyed) {
    if (peer.open && !peer.disconnected) return;
    if (peer.disconnected) {
      try { peer.reconnect(); return; } catch {}
    }
    try { peer.destroy(); } catch {}
    if (peer && !peer.destroyed) return;
    peer = null;
  }
  if (typeof Peer === "undefined") {
    setNet("Disconnected — connection library unavailable", false);
    return;
  }
  setNet("Disconnected — connecting...", false);
  const current = new Peer(state.me.id, {config: discardPeerConfig()});
  peer = current;
  const restart = delay => {
    if (peer === current) peer = null;
    try { current.destroy(); } catch {}
    window.setTimeout(startPeer, delay);
  };
  current.on("open", () => {
    if (peer !== current) return;
    peerLastError = null;
    peerLastErrorAt = 0;
    setNet("Connected", true);
    checkNetworkConnection();
    connectAll();
  });
  current.on("connection", attach);
  current.on("call", call => discardCalls.incoming(call));
  current.on("close", () => {
    if (peer === current) setNet("Disconnected — reconnecting...", false);
  });
  current.on("disconnected", () => {
    if (peer !== current) return;
    setNet("Disconnected — reconnecting...", false);
    window.setTimeout(() => { if (peer === current && !current.destroyed) try { current.reconnect(); } catch {} }, 3000);
  });
  current.on("error", error => {
    if (peer !== current) return;
    if (error.type !== "peer-unavailable") {
      peerLastError = error.type || error.message || "Peer signaling error";
      peerLastErrorAt = Date.now();
      recordTransportEvent("error", "PeerJS signaling error", { type: error.type || "unknown", message: error.message || "" });
    }
    if (error.type === "peer-unavailable") { setNet(peer?.open ? "Connected · Friend unavailable" : "Disconnected — reconnecting...", !!peer?.open); return; }
    if (error.type === "unavailable-id") {
      setNet("Disconnected — profile open elsewhere. Retrying...", false);
      restart(15000);
    } else {
      setNet("Disconnected — retrying...", false);
      restart(6000);
    }
  });
}

function connectTo(id) {
  if (!peer || !peer.open || peer.disconnected || peer.destroyed || conns.get(id)?.conn.open) return;
  if (Date.now() - (lastAttempt.get(id) || 0) < 9000) return;
  lastAttempt.set(id, Date.now());
  try { attach(peer.connect(id, { reliable: true })); } catch {}
}

function wantedPeers() {
  const ids = new Set(Object.keys(state.friends));
  state.requests.forEach(request => ids.add(request.id));
  (state.pendingFriendRemovals || []).forEach(removal => ids.add(removal.id));
  state.chats.forEach(chat => {
    chat.members.forEach(id => ids.add(id));
    (chat.pendingGroupUpdateIds || []).forEach(id => ids.add(id));
  });
  (state.pendingGroupDeletes || []).forEach(deletion => deletion.pending.forEach(id => ids.add(id)));
  (state.pendingGroupLeaves || []).forEach(leave => ids.add(leave.ownerId));
  ids.delete(state.me.id);
  return ids;
}

function connectAll() {
  if (state) wantedPeers().forEach(connectTo);
}

function greet(id) {
  sendTo(id, { t: "hello", profile: myProfile(), serverAccount: serverMode });
  if(state.friends[id]) {
    sendTo(id,{t:"activity",game:myGameActivity});
    sendTo(id,{t:"friend-accept",profile:myProfile()});
    for (const session of myHostingSessions.values()) {
      if (session.expiresAt > Date.now()) sendTo(id, { t: "friend-hosting", ...session });
    }
  }
  if (state.requests.some(request => request.id === id && request.direction === "outgoing")) {
    deliverFriendRequest(id, true);
  }
  flushOutbox(id);
  notify();
}

function attach(conn) {
  const id = conn.peer;
  conn.on("open", () => {
    const entry = { conn, lastSeen: Date.now(), verified: false, nonce: null };
    conns.set(id, entry);
    if (id === OFFICIAL_ID && !isOfficialSelf()) {
      entry.nonce = randomId(32);
      try { conn.send({ t: "challenge", nonce: entry.nonce }); } catch {}
      return;
    }
    if (!publicDeadZonePeers.has(id)) greet(id);
    else window.deadZonePublicReady?.(id);
  });
  conn.on("data", data => {
    try {
      handleData(id, data);
    } catch {}
  });
  const gone = () => {
    if (conns.get(id)?.conn === conn){deadZoneRealtime.close(id);conns.delete(id);gameActivity.delete(id);clearFriendHostingFor(id);}
    notify();
  };
  conn.on("close", gone);
  conn.on("error", gone);
}

function groupPayload(chat) {
  return { id: chat.id, name: chat.name, avatar: chat.avatar || null, ownerId: chat.ownerId || chat.members[0], members: chat.members.map(personOf) };
}

function groupUpdatePayload(chat) {
  return { ...groupPayload(chat), updateId: chat.pendingGroupUpdateId };
}

function removeChatLocal(chat) {
  state.chats = state.chats.filter(item => item !== chat);
  dirty.delete(`chat:${chat.id}`);
  removedKeys.add(`chat:${chat.id}`);
  touchMeta();
}

function broadcastGroupUpdate(chat, previousMembers) {
  const recipients = new Set([...previousMembers, ...chat.members, ...(chat.invites || [])]);
  recipients.delete(state.me.id);
  chat.pendingGroupUpdateId = randomId(20);
  chat.pendingGroupUpdateIds = [...new Set([...(chat.pendingGroupUpdateIds || []), ...recipients])];
  touchChat(chat);
  recipients.forEach(id => {
    connectTo(id);
    sendTo(id, { t: "group-update", chat: groupUpdatePayload(chat) });
  });
}

function flushOutbox(id) {
  (state.pendingFriendRemovals || []).filter(removal => removal.id === id).forEach(removal => {
    sendTo(id, { t: "friend-remove", removalId: removal.removalId });
  });
  (state.pendingGroupLeaves || []).filter(leave => leave.ownerId === id).forEach(leave => {
    sendTo(id, { t: "group-leave", chatId: leave.chatId });
  });
  (state.pendingGroupDeletes || []).filter(deletion => deletion.pending.includes(id)).forEach(deletion => {
    sendTo(id, { t: "group-delete", chatId: deletion.id });
  });
  state.chats.filter(chat => chat.members.includes(id) || chat.pendingGroupUpdateIds?.includes(id)).forEach(chat => {
    if (chat.isGroup && chat.invites?.includes(id)) sendTo(id, { t: "group", chat: groupPayload(chat) });
    if (chat.isGroup && chat.pendingGroupUpdateIds?.includes(id)) sendTo(id, { t: "group-update", chat: groupUpdatePayload(chat) });
    chat.messages.filter(message => message.sender === state.me.id && message.pending?.includes(id)
      && !chat.deletedMessageIds?.includes(message.id)).forEach(message => {
      sendTo(id, { t: "msg", chatId: chat.id, msg: { id: message.id, text: message.text, image: message.image, file: message.file, replyTo: message.replyTo, createdAt: message.createdAt } });
    });
  });
}

const reactionPattern = /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\u200d\ufe0f\u{1F3FB}-\u{1F3FF}]{0,10}$/u;
function sanitizeReactions(input) {
  const clean = {};
  if (!input || typeof input !== "object") return clean;
  Object.entries(input).slice(0, 24).forEach(([emoji, ids]) => {
    if (!reactionPattern.test(emoji) || !Array.isArray(ids)) return;
    const list = [...new Set(ids.filter(id => typeof id === "string" && idPattern.test(id)))].slice(0, 200);
    if (list.length) clean[emoji] = list;
  });
  return clean;
}
// Adds or removes one person's reaction; returns false when nothing changed.
function setReaction(message, emoji, userId, on) {
  if (!reactionPattern.test(emoji)) return false;
  const reactions = message.reactions || (message.reactions = {});
  const list = reactions[emoji] || [];
  const has = list.includes(userId);
  if (on === has) return false;
  if (on && !has && Object.keys(reactions).length >= 24 && !reactions[emoji]) return false;
  reactions[emoji] = on ? [...list, userId] : list.filter(id => id !== userId);
  if (!reactions[emoji].length) delete reactions[emoji];
  if (!Object.keys(reactions).length) delete message.reactions;
  return true;
}

function rememberDeletedMessage(chat, messageId) {
  chat.deletedMessageIds ||= [];
  if (!chat.deletedMessageIds.includes(messageId)) {
    chat.deletedMessageIds.push(messageId);
    if (chat.deletedMessageIds.length > 2000) chat.deletedMessageIds.shift();
  }
}

function chatForSender(from, chatId) {
  if (typeof chatId !== "string") return null;
  if (chatId.startsWith("dm:")) return state.friends[from] && chatId === directChatId(from) ? ensureDirectChat(from) : null;
  const chat = state.chats.find(item => item.id === chatId && item.isGroup);
  return chat?.members.includes(from) ? chat : null;
}

function addFriend(id, profile) {
  state.pendingFriendRemovals = (state.pendingFriendRemovals || []).filter(removal => removal.id !== id);
  state.friends[id] = profile;
  state.people[id] = profile;
  state.requests = state.requests.filter(request => request.id !== id);
  ensureDirectChat(id);
  touchMeta();
}

// Live typing presence: ephemeral booleans, never draft text.
const typingPeers = new Map();
let typingLocal = null;
const TYPING_IDLE = 3000, TYPING_EXPIRY = 5500, TYPING_HEARTBEAT = 1400;
function typingChat(id) {
  return state?.chats.find(c => c.id === id && c.members.includes(state.me.id) && (c.isGroup || c.members.some(m => m !== state.me.id && state.friends[m]))) || null;
}
function typingNames(chatId) {
  const chat = typingChat(chatId), entries = typingPeers.get(chatId);
  if (!chat || !entries) return [];
  const now = Date.now();
  return [...entries].filter(([id, until]) => until > now && chat.members.includes(id) && (serverMode ? serverPresence.get(id) === true : conns.get(id)?.conn.open)).map(([id]) => viewPerson(id).displayName || "Someone");
}
function typingText(chatId) {
  const names = typingNames(chatId);
  if (!names.length) return "";
  if (names.length === 1) return names[0] + " is typing";
  if (names.length === 2) return names.join(" and ") + " are typing";
  return names[0] + ", " + names[1] + " and " + (names.length - 2) + " more are typing";
}
function paintTyping() {
  const indicator = document.getElementById("chatTyping");
  const label = activeChatId ? typingText(activeChatId) : "";
  if (indicator) {
    indicator.hidden = !label;
    const text = indicator.querySelector(".typing-label");
    if (text && text.textContent !== label) text.textContent = label;
  }
  for (const item of chatList.querySelectorAll("[data-typing-chat]")) {
    const value = typingText(item.dataset.typingChat), normal = item.querySelector(".chat-preview"), live = item.querySelector(".chat-typing-preview");
    if (!normal || !live) continue;
    normal.hidden = !!value; live.hidden = !value;
    if (live.textContent !== (value ? value + "…" : "")) live.textContent = value ? value + "…" : "";
  }
}
function receiveTyping(from, data) {
  if (typeof data.chatId !== "string" || typeof data.on !== "boolean") return;
  const chat = typingChat(data.chatId);
  if (!chat || from === state.me.id || !chat.members.includes(from)) return;
  let entries = typingPeers.get(chat.id);
  if (data.on) {
    if (!entries) typingPeers.set(chat.id, entries = new Map());
    entries.set(from, Date.now() + TYPING_EXPIRY);
  } else if (entries) {
    entries.delete(from); if (!entries.size) typingPeers.delete(chat.id);
  }
  paintTyping();
}
function clearPeerTyping(from, chatId) {
  for (const [id, entries] of typingPeers) {
    if (chatId && chatId !== id) continue;
    entries.delete(from); if (!entries.size) typingPeers.delete(id);
  }
  paintTyping();
}
function canTypeNow() {
  return !!(currentUser && state && activeChatId && !document.hidden && !chatView.classList.contains("hidden") && !messageInput.closest(".composer-wrap")?.classList.contains("hidden") && (!window.discardBrowserTabs?.activeTab || window.discardBrowserTabs.activeTab() === "discard") && document.activeElement === messageInput && messageInput.value.trim());
}
function sendTypingPresence(chatId, on) {
  const chat = typingChat(chatId);
  if (!chat) return;
  if (serverMode) {
    const live = window.discardSupabaseMigration;
    void live.liveAction(state.me.id, "typing.set", { conversationId: chat.serverId || chat.id, typing: on })
      .catch(error => { settingsStatus.textContent = error.message; });
    return;
  }
  for (const id of chat.members) if (id !== state.me.id) sendTo(id, { t: "typing", chatId, on });
}
function stopTyping() {
  if (!typingLocal) return;
  const chatId = typingLocal.chatId; typingLocal = null;
  sendTypingPresence(chatId, false);
}
function noteTyping() {
  if (!canTypeNow()) { stopTyping(); return; }
  const now = Date.now();
  if (typingLocal && typingLocal.chatId !== activeChatId) stopTyping();
  if (!typingLocal) typingLocal = { chatId: activeChatId, lastInput: now, sentAt: 0 };
  typingLocal.lastInput = now;
  if (now - typingLocal.sentAt >= TYPING_HEARTBEAT) {
    sendTypingPresence(typingLocal.chatId, true); typingLocal.sentAt = now;
  }
}
function typingTick() {
  const now = Date.now();
  if (typingLocal && (!canTypeNow() || typingLocal.chatId !== activeChatId || now - typingLocal.lastInput >= TYPING_IDLE)) stopTyping();
  let changed = false;
  for (const [chatId, entries] of typingPeers) {
    const chat = typingChat(chatId);
    for (const [id, until] of entries) if (!chat || !chat.members.includes(id) || (!serverMode && !conns.get(id)?.conn.open) || until <= now) { entries.delete(id); changed = true; }
    if (!entries.size) typingPeers.delete(chatId);
  }
  if (changed) paintTyping();
}
messageInput.addEventListener("input", noteTyping);
messageInput.addEventListener("blur", stopTyping);
window.addEventListener("blur", stopTyping);
window.addEventListener("pagehide", stopTyping);
document.addEventListener("visibilitychange", () => { if (document.hidden) stopTyping(); });
messageForm.addEventListener("submit", stopTyping);
setInterval(typingTick, 400);
function handleData(from, data) {
  if (!ownsAccountSession()) return;
  const entry = conns.get(from);
  if (entry) entry.lastSeen = Date.now();
  if (!data || typeof data !== "object" || typeof data.t !== "string") return;
  if (!officialTrusted(from) && data.t !== "proof") return;
  if (data.t === "transport-presence") { notify(); return; }
  if (data.t === "apex-invite" && state?.friends?.[from] && /^[0-9]{5}$/.test(data.code)) {
    showToast("Slipstream", (viewPerson(from)?.displayName || from) + " invited you. Join with code " + data.code, "apex-"+from);
    return;
  }
  if (data.t === "friend-hosting" || data.t === "friend-hosting-stop") {
    receiveFriendHosting(from, data);
    return;
  }
  if (data.t.startsWith("call-")) { discardCalls.receive(from,data); return; }
  if (data.t === "typing") { if (!serverMode) receiveTyping(from, data); return; }
  if (data.t.startsWith("dz-")) { if(state?.friends?.[from]||publicDeadZonePeers.has(from)||data.t==='dz-join')window.deadZoneHandle?.(from,data); return; }
  if (data.t.startsWith("oak-")) {
    window.oakhavenHandle?.(from, data);
    return;
  }
  if (data.t.startsWith("game-")) {
    garlicHandle(from, data);
    return;
  }
  if (data.t.startsWith("hang-")) {
    hangHandle(from, data);
    return;
  }
  if (data.t.startsWith("uno-")) {
    unoHandle(from, data);
    return;
  }
  if (data.t.startsWith("mtd-")) { window.mtdHandle?.(from,data); return; }
  if (data.t.startsWith("bb-")) { window.bbHandle?.(from,data); return; }
  if (data.t.startsWith("party-")) {
    partyGamesHandle(from, data);
    return;
  }
  if (data.t === "hello" && entry) entry.serverAccount = data.serverAccount === true;
  if (data.t === "ping") { sendTo(from, { t: "pong", sentAt: data.sentAt }); return; }
  if (data.t === "pong") {
    if (entry && Number.isFinite(data.sentAt) && data.sentAt === entry.pingSentAt) entry.pingMs = Math.max(0, Date.now() - data.sentAt);
    return;
  }
  if (serverMode && !["hello","msg","ack","read","activity","friend-hosting","friend-hosting-stop"].includes(data.t)) return;
  if(serverMode && entry?.serverAccount===true && ["msg","ack"].includes(data.t))return;
  const profile = data.profile ? sanitizeProfile(data.profile, from) : null;
  switch (data.t) {
    case "challenge":
      if (isOfficialSelf() && officialKey && typeof data.nonce === "string" && data.nonce.length <= 64) {
        signOfficial(`${data.nonce}:${from}`).then(sig => sendTo(from, { t: "proof", sig })).catch(() => {});
      }
      return;
    case "proof":
      if (from === OFFICIAL_ID && !isOfficialSelf() && entry?.nonce && !entry.verified && typeof data.sig === "string") {
        verifyOfficial(`${entry.nonce}:${state.me.id}`, data.sig).then(ok => {
          if (ok && conns.get(from) === entry) {
            entry.verified = true;
            greet(from);
          }
        });
      }
      return;
    case "activity":
      if(!state.friends[from]||typeof data.game!=='string'||data.game.length>48)return;
      gameActivity.set(from,{game:data.game,at:Date.now()});
      renderedKeys.friends='';refreshSnapshot();return;
    case "hello":
      if (!profile) return;
      state.people[from] = profile;
      if (state.friends[from]) state.friends[from] = profile;
      state.requests.forEach(request => { if (request.id === from) request.user = profile; });
      touchMeta();
      break;
    case "friend-request":
      if (!profile) return;
      // Acknowledge receipt even if this request is already in the inbox.
      if (state.friends[from] || state.requests.some(r => r.id === from) || state.requests.length < 50) sendTo(from, { t: "friend-request-received" });
      if (isOfficialSelf() && !state.friends[from] && Object.keys(state.friends).length < 5000) {
        addFriend(from, profile);
        sendTo(from, { t: "friend-accept", profile: myProfile() });
        break;
      }
      if (state.friends[from]) {
        sendTo(from, { t: "friend-accept", profile: myProfile() });
      } else if (state.requests.some(request => request.id === from && request.direction === "outgoing")) {
        addFriend(from, profile);
        sendTo(from, { t: "friend-accept", profile: myProfile() });
      } else if (!state.requests.some(request => request.id === from) && state.requests.length < 50) {
        state.requests.push({ id: from, direction: "incoming", user: profile });
        state.people[from] = profile;
        touchMeta();
        notify();
      }
      break;
    case "friend-request-received": {
      const outgoing = state.requests.find(r => r.id === from && r.direction === "outgoing");
      if (outgoing && !outgoing.delivered) { outgoing.delivered = true; touchMeta(); notify(); }
      break;
    }
    case "friend-accept":
      if (profile && state.requests.some(request => request.id === from && request.direction === "outgoing")) addFriend(from, profile);
      break;
    case "friend-decline":
      state.requests = state.requests.filter(request => !(request.id === from && request.direction === "outgoing"));
      touchMeta();
      break;
    case "friend-cancel":
      state.requests = state.requests.filter(request => !(request.id === from && request.direction === "incoming"));
      touchMeta();
      break;
    case "friend-remove": {
      if (!safeIdPattern.test(data.removalId || "")) return;
      delete state.friends[from];
      state.requests = state.requests.filter(request => request.id !== from);
      state.chats.filter(chat => !chat.isGroup && chat.members.includes(from)).forEach(removeChatLocal);
      touchMeta();
      sendTo(from, { t: "friend-remove-ack", removalId: data.removalId });
      notify();
      return;
    }
    case "friend-remove-ack": {
      if (!safeIdPattern.test(data.removalId || "")) return;
      const removal = state.pendingFriendRemovals?.find(item => item.id === from && item.removalId === data.removalId);
      if (!removal) return;
      state.pendingFriendRemovals = state.pendingFriendRemovals.filter(item => item !== removal);
      touchMeta();
      return;
    }
    case "group": {
      const info = data.chat;
      if (!state.friends[from] || !info || typeof info.id !== "string" || !safeIdPattern.test(info.id) || !info.id.startsWith("g-")) return;
      const existing = state.chats.find(item => item.id === info.id);
      if (!existing) {
        const name = typeof info.name === "string" ? info.name.trim().slice(0, 40) : "";
        const members = Array.isArray(info.members) ? info.members.slice(0, 50) : [];
        const profiles = members.map(member => idPattern.test(member?.id) ? sanitizeProfile(member, member.id) : null);
        if (!name || profiles.some(item => !item) || !profiles.some(item => item.id === state.me.id) || !profiles.some(item => item.id === from)) return;
        const ownerId = idPattern.test(info.ownerId) ? info.ownerId : profiles[0]?.id;
        if (!profiles.some(item => item.id === ownerId)) return;
        profiles.forEach(item => { if (item.id !== state.me.id && !state.people[item.id]) state.people[item.id] = item; });
        const chat = { id: info.id, name, isGroup: true, ownerId, members: profiles.map(item => item.id), messages: [], invites: [], createdAt: Date.now(), rev: 0 };
        const groupAvatar = sanitizeAvatar(info.avatar);
        if (groupAvatar) chat.avatar = groupAvatar;
        state.chats.push(chat);
        touchChat(chat);
        touchMeta();
      }
      sendTo(from, { t: "ack", chatId: info.id });
      break;
    }
    case "group-update": {
      const info = data.chat;
      const chat = state.chats.find(item => item.id === info?.id && item.isGroup);
      if (!safeIdPattern.test(info?.updateId || "") || !Array.isArray(info.members)) return;
      if (!chat) {
        if (!info.members.some(member => member?.id === state.me.id)) {
          sendTo(from, { t: "group-update-ack", chatId: info.id, updateId: info.updateId });
        }
        return;
      }
      if (chat.lastGroupUpdateId === info.updateId && chat.lastGroupUpdateSender === from) {
        sendTo(from, { t: "group-update-ack", chatId: chat.id, updateId: info.updateId });
        break;
      }
      if ((chat.ownerId || chat.members[0]) !== from) return;
      const members = info.members.slice(0, 50);
      const profiles = members.map(member => idPattern.test(member?.id) ? sanitizeProfile(member, member.id) : null);
      const ownerId = typeof info.ownerId === "string" ? info.ownerId : from;
      const name = typeof info.name === "string" ? info.name.trim().slice(0, 40) : "";
      if (!name || profiles.length < 1 || profiles.some(item => !item) || new Set(profiles.map(item => item.id)).size !== profiles.length
        || !profiles.some(item => item.id === ownerId) || !profiles.some(item => item.id === from)) return;
      profiles.forEach(item => { if (item.id !== state.me.id) state.people[item.id] = item; });
      chat.name = name;
      const groupAvatar = sanitizeAvatar(info.avatar);
      if (groupAvatar) chat.avatar = groupAvatar;
      else delete chat.avatar;
      chat.ownerId = ownerId;
      chat.members = profiles.map(item => item.id);
      chat.invites = (chat.invites || []).filter(id => chat.members.includes(id));
      chat.lastGroupUpdateId = info.updateId;
      chat.lastGroupUpdateSender = from;
      if (ownerId !== state.me.id && chat.pendingGroupUpdateIds?.length) {
        chat.pendingGroupUpdateIds = chat.pendingGroupUpdateIds.filter(id => !chat.members.includes(id));
        if (!chat.pendingGroupUpdateIds.length) chat.pendingGroupUpdateId = null;
      }
      touchChat(chat);
      sendTo(from, { t: "group-update-ack", chatId: chat.id, updateId: info.updateId });
      if (!chat.members.includes(state.me.id)) removeChatLocal(chat);
      notify();
      break;
    }
    case "group-delete": {
      const chat = state.chats.find(item => item.id === data.chatId && item.isGroup);
      if (chat && (chat.ownerId || chat.members[0]) !== from) return;
      if (chat) removeChatLocal(chat);
      sendTo(from, { t: "group-delete-ack", chatId: data.chatId });
      notify();
      break;
    }
    case "group-update-ack": {
      const chat = state.chats.find(item => item.id === data.chatId && item.isGroup);
      if (!chat || !chat.pendingGroupUpdateIds?.includes(from) || data.updateId !== chat.pendingGroupUpdateId) return;
      chat.pendingGroupUpdateIds = chat.pendingGroupUpdateIds.filter(id => id !== from);
      if (!chat.pendingGroupUpdateIds.length) chat.pendingGroupUpdateId = null;
      touchChat(chat);
      break;
    }
    case "group-delete-ack": {
      const deletion = state.pendingGroupDeletes?.find(item => item.id === data.chatId && item.pending.includes(from));
      if (!deletion) return;
      deletion.pending = deletion.pending.filter(id => id !== from);
      state.pendingGroupDeletes = state.pendingGroupDeletes.filter(item => item.pending.length);
      touchMeta();
      break;
    }
    case "group-leave": {
      const chat = state.chats.find(item => item.id === data.chatId && item.isGroup);
      if (!chat) {
        sendTo(from, { t: "group-leave-ack", chatId: data.chatId });
      } else if ((chat.ownerId || chat.members[0]) === state.me.id) {
        if (chat.members.includes(from) && from !== state.me.id) {
          const previousMembers = [...chat.members];
          chat.members = chat.members.filter(id => id !== from);
          chat.invites = (chat.invites || []).filter(id => id !== from);
          broadcastGroupUpdate(chat, previousMembers);
        }
        sendTo(from, { t: "group-leave-ack", chatId: data.chatId });
      } else {
        const ownerId = chat.ownerId || chat.members[0];
        connectTo(ownerId);
        sendTo(from, { t: "group-owner", chatId: data.chatId, ownerId });
      }
      notify();
      break;
    }
    case "group-owner": {
      const ownerId = typeof data.ownerId === "string" ? data.ownerId : "";
      const leave = state.pendingGroupLeaves?.find(item => item.chatId === data.chatId && item.ownerId === from);
      if (!leave || !idPattern.test(ownerId) || ownerId === state.me.id) return;
      leave.ownerId = ownerId;
      touchMeta();
      connectTo(ownerId);
      sendTo(ownerId, { t: "group-leave", chatId: data.chatId });
      break;
    }
    case "group-leave-ack": {
      const leave = state.pendingGroupLeaves?.find(item => item.chatId === data.chatId && item.ownerId === from);
      if (!leave) return;
      state.pendingGroupLeaves = state.pendingGroupLeaves.filter(item => item !== leave);
      touchMeta();
      break;
    }
    case "msg": {
      const chat = chatForSender(from, data.chatId);
      const msg = data.msg;
      if (!chat || !msg || typeof msg.id !== "string" || !safeIdPattern.test(msg.id)) return;
      if (chat.deletedMessageIds?.includes(msg.id)) {
        sendTo(from, { t: "ack", chatId: chat.id, msgId: msg.id });
        break;
      }
      const text = typeof msg.text === "string" ? msg.text.slice(0, 4000) : "";
      const image = msg.image ? sanitizeImage(msg.image) : null;
      const file = msg.file ? sanitizeFile(msg.file) : null;
      const replyTo = typeof msg.replyTo === "string" && safeIdPattern.test(msg.replyTo) ? msg.replyTo : null;
      if (!text.trim() && !image && !file) return;
      clearPeerTyping(from, chat.id);
      if (!chat.messages.some(message => message.id === msg.id)) {
        const createdAt = Number.isFinite(msg.createdAt) ? Math.min(Math.max(msg.createdAt, 0), Date.now()) : Date.now();
        chat.messages.push({ id: msg.id, sender: from, text, ...(image ? { image } : {}), ...(file ? { file } : {}), ...(replyTo ? { replyTo } : {}), createdAt, pending: [], peerBridge: true });
        if (chat.messages.length > 1 && chat.messages.at(-2).createdAt > createdAt) chat.messages.sort((first, second) => first.createdAt - second.createdAt);
        touchChat(chat);
        enforceStorageLimit();
        paintLiveChat(chat);
        showMessageNotification(chat, from, text, image, file);
        if (isOfficialSelf() && Date.now() - (officialReplyAt.get(from) || 0) > 20000) {
          officialReplyAt.set(from, Date.now());
          sendMessageLocal(chat, officialReply);
        }
      }
      sendTo(from, { t: "ack", chatId: chat.id, msgId: msg.id });
      break;
    }
    case "msg-delete": {
      const chat = chatForSender(from, data.chatId);
      if (!chat || typeof data.msgId !== "string" || !safeIdPattern.test(data.msgId)) return;
      const index = chat.messages.findIndex(message => message.id === data.msgId && message.sender === from);
      if (index >= 0) chat.messages.splice(index, 1);
      rememberDeletedMessage(chat, data.msgId);
      touchChat(chat);
      break;
    }
    case "react": {
      const chat = chatForSender(from, data.chatId);
      if (!chat || typeof data.msgId !== "string" || typeof data.emoji !== "string" || typeof data.on !== "boolean") return;
      const message = chat.messages.find(item => item.id === data.msgId);
      if (message && setReaction(message, data.emoji, from, data.on)) touchChat(chat);
      break;
    }
    case "read": {
      const chat = chatForSender(from, data.chatId);
      if (!chat || !Number.isFinite(data.upTo)) return;
      let changed = false;
      chat.messages.forEach(message => {
        if (message.sender !== state.me.id || message.createdAt > data.upTo || message.pending?.includes(from)) return;
        if (!message.readBy) message.readBy = [];
        if (!message.readBy.includes(from)) { message.readBy.push(from); changed = true; }
      });
      if (changed) touchChat(chat);
      break;
    }
    case "ack": {
      const chat = chatForSender(from, data.chatId);
      if (!chat) return;
      if (typeof data.msgId === "string") {
        const message = chat.messages.find(item => item.id === data.msgId && item.sender === state.me.id);
        if (message?.pending?.includes(from)) {
          message.pending = message.pending.filter(id => id !== from);
          touchChat(chat);
          paintLiveChat(chat);
        }
      } else if (chat.invites?.includes(from)) {
        chat.invites = chat.invites.filter(id => id !== from);
        touchChat(chat);
      }
      break;
    }
    default:
      return;
  }
  notify();
}

document.addEventListener("click", () => {
  if (state?.me.preferences?.notifications && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
}, { once: true });

function isMuted(id) {
  return Boolean(state?.me.preferences?.mutedIds?.includes(id));
}

const readSent = new Map();
// Tells the other members which of their messages we've seen; only sent while the chat is actually on screen.
function sendReadReceipts(chat) {
  if (!chat || document.hidden || !document.hasFocus() || !state) return;
  const incoming = chat.messages.filter(message => message.sender !== state.me.id);
  if (!incoming.length) return;
  chat.members.filter(id => id !== state.me.id).forEach(id => {
    const upTo = Math.max(...incoming.filter(message => message.sender === id).map(message => message.createdAt), 0);
    if (!upTo || (readSent.get(`${chat.id}:${id}`) || 0) >= upTo) return;
    if (sendTo(id, { t: "read", chatId: chat.id, upTo })) readSent.set(`${chat.id}:${id}`, upTo);
  });
}
window.addEventListener("focus", () => sendReadReceipts(state?.chats.find(item => item.id === activeChatId)));
document.addEventListener("visibilitychange", () => sendReadReceipts(state?.chats.find(item => item.id === activeChatId)));

function showMessageNotification(chat, from, text, image, file) {
  if (from === state.me.id || !state.me.preferences?.notifications) return;
  if (isMuted(chat.id) || isMuted(from)) return;
  const gameOpen = ["#gamesHub", "#gameModal", "#partyGameModal", "#unoModal", "#hangModal", "#vfRoot", "#oakRoot", "#deadZoneRoot", "#bbRoot", "#tetRoot"].some(selector => {
    const panel = document.querySelector(selector);
    return panel && !panel.classList.contains("hidden");
  });
  const viewing = !document.hidden && document.hasFocus() && chat.id === activeChatId && !gameOpen && (!window.discardBrowserTabs?.activeTab || window.discardBrowserTabs.activeTab() === "discard");
  if (viewing) return;
  const sender = viewPerson(from).displayName;
  const body = text.trim() ? text.slice(0, 140) : image ? "Sent a photo" : `Sent ${file?.name || "a file"}`;
  const title = chat.isGroup ? `${sender} in ${chat.name}` : sender;
  const person = viewPerson(from);
  showToast(title, body, chat.id, person.displayName, person.avatar);
  showDesktopNotification(title, body, chat.id);
}

function showDesktopNotification(title, body, tag) {
  if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const popup = new Notification(title, { body, tag, icon: BRAND_IMAGE });
    popup.onclick = () => { window.focus(); window.discardBrowserTabs?.activate?.("discard"); popup.close(); };
  } catch {}
}

let previousFriendPresence = null;
function notifyFriendsComingOnline(friends) {
  const previous = previousFriendPresence;
  previousFriendPresence = new Map(friends.map(friend => [friend.id, friend.online === true]));
  if (!previous || !state.me.preferences?.notifications) return;
  for (const friend of friends) {
    if (friend.online !== true || previous.get(friend.id) !== false || isMuted(friend.id)) continue;
    const title = friend.displayName || friend.username;
    const body = "Is now online";
    const tag = `friend-online:${friend.id}`;
    showToast(title, body, tag, title, friend.avatar);
    showDesktopNotification(title, body, tag);
  }
}

function showToast(title, body, chatId, name, avatarUrl) {
  let stack = document.querySelector("#toastStack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toastStack";
    stack.setAttribute("aria-live", "polite");
    document.body.append(stack);
  }
  stack.querySelectorAll(`[data-chat="${CSS.escape(chatId)}"]`).forEach(item => item.remove());
  while (stack.children.length >= 4) stack.firstElementChild.remove();
  const toast = document.createElement("button");
  toast.type = "button";
  toast.className = "toast";
  toast.dataset.chat = chatId;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  setAvatar(avatar, name || title, avatarUrl);
  const text = document.createElement("div");
  text.className = "toast-text";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const message = document.createElement("span");
  message.textContent = body;
  text.append(heading, message);
  toast.append(avatar, text);
  const dismiss = () => toast.remove();
  toast.addEventListener("click", async () => {
    window.discardBrowserTabs?.activate?.("discard");
    dismiss();
    if (!state?.chats.some(chat => chat.id === chatId)) return;
    activeChatId = chatId;
    renderedKeys = {};
    await refreshSnapshot();
  });
  stack.append(toast);
  window.setTimeout(dismiss, 6000);
}

async function setPinned(id, pinned) {
  const result = await api("/api/pin", { method: "POST", body: { id, pinned } });
  currentUser.preferences = result.preferences;
  renderedKeys = {};
  await refreshSnapshot();
}

async function setMuted(id, muted) {
  const result = await api("/api/mute", { method: "POST", body: { id, muted } });
  currentUser.preferences = result.preferences;
}

window.setInterval(() => {
  if (!state) return;
  conns.forEach((entry, id) => {
    if (entry.conn.open && Date.now() - entry.lastSeen >= onlineWindow) { entry.conn.close(); notify(); return; }
    entry.pingSentAt = Date.now();
    sendTo(id, { t: "ping", sentAt: entry.pingSentAt });
    if (entry.conn.open && ownsAccountSession()) flushOutbox(id);
  });
  connectAll();
  notify();

  enforceStorageLimit();
}, 10000);

window.setInterval(() => {
  if (!state || !ownsAccountSession()) return;
  state.requests.filter(r => r.direction === "outgoing" && !r.delivered).forEach(r => deliverFriendRequest(r.id));
}, 1500);

// ---------- local stand-in for the old server API ----------
function fail(message) {
  throw new Error(message);
}

const sendTimes = [];
let sendNoticeTimer = null;
// Allows 5 sends per 5 seconds; otherwise shows a "wait" notice and refuses.
function allowSend() {
  const now = Date.now();
  while (sendTimes.length && now - sendTimes[0] > 5000) sendTimes.shift();
  if (sendTimes.length >= 5) {
    let notice = document.querySelector("#sendNotice");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "sendNotice";
      notice.setAttribute("role", "alert");
      notice.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);padding:9px 14px;border-radius:10px;background:#a34535;color:#fff;font-size:13px;box-shadow:0 8px 24px #0004;z-index:9999";
      document.body.append(notice);
    }
    const wait = Math.max(1, Math.ceil((5000 - (now - sendTimes[0])) / 1000));
    notice.textContent = `You're sending too fast. Wait ${wait}s before sending again.`;
    notice.hidden = false;
    window.clearTimeout(sendNoticeTimer);
    sendNoticeTimer = window.setTimeout(() => { notice.hidden = true; }, 2500);
    return false;
  }
  sendTimes.push(now);
  return true;
}

function paintLiveChat(chat) {
  if(!currentUser || !snapshot?.chats) return;
  const view=chatToView(chat), i=snapshot.chats.findIndex(c=>c.id===chat.id);
  if(i>=0)snapshot.chats[i]=view;else snapshot.chats.push(view);
  renderedKeys={};
  renderChatList();
  if(activeChatId===chat.id)renderConversation();
}
function sendMessageLocal(chat, text, image, file, replyTo) {
  if (typingLocal?.chatId === chat.id) stopTyping();
  const recipients = chat.members.filter(id => id !== state.me.id);
  const message = { id: randomId(20), sender: state.me.id, text, ...(image ? { image } : {}), ...(file ? { file } : {}), ...(replyTo ? { replyTo } : {}), createdAt: Date.now(), pending: [...recipients], peerBridge: true };
  chat.messages.push(message);
  touchChat(chat);
  paintLiveChat(chat);
  notify();
  recipients.forEach(id => {
    connectTo(id);
    sendTo(id, { t: "msg", chatId: chat.id, msg: { id: message.id, text, image, file, replyTo, createdAt: message.createdAt } });
  });
  enforceStorageLimit();
}

function applyServerSnapshot(remote) {
  if (!remote || typeof remote !== "object" || remote.user?.id !== state.me.id
    || !Array.isArray(remote.friends) || !Array.isArray(remote.requests) || !Array.isArray(remote.chats)) {
    fail("The server returned an invalid account snapshot. Your local data is unchanged.");
  }
  const me = sanitizeProfile(remote.user, state.me.id);
  if (!me) fail("The server returned an invalid account profile. Your local data is unchanged.");
  const previous = state;
  serverPresence.clear();
  typingPeers.clear();
  remote.friends.forEach(person => {
    if (typeof person?.id === "string") serverPresence.set(person.id, person.online === true);
  });
  remote.chats.forEach(chat => (chat.members || []).forEach(person => {
    if (person && typeof person === "object" && typeof person.id === "string" && !serverPresence.has(person.id)) {
      serverPresence.set(person.id, person.online === true);
    }
  }));
  remote.chats.forEach(chat => {
    const typers = Array.isArray(chat.typing) ? chat.typing : (chat.members || []).filter(member => member?.typing === true);
    typers.forEach(person => {
      if (!idPattern.test(person?.id || "")) return;
      let entries = typingPeers.get(chat.id);
      if (!entries) typingPeers.set(chat.id, entries = new Map());
      const expiresAt = Number.isFinite(Number(person.expiresAt)) ? Number(person.expiresAt) : Date.parse(person.expiresAt);
      entries.set(person.id, Number.isFinite(expiresAt) && expiresAt > Date.now() ? expiresAt : Date.now() + TYPING_EXPIRY);
    });
  });
  const next = { ...previous, me: { ...previous.me, ...me, preferences: previous.me.preferences }, friends: {}, people: { ...previous.people }, requests: [], chats: [] };
  remote.friends.forEach(person => {
    const profile = sanitizeProfile(person, person?.id);
    if (!profile || profile.id === next.me.id) return;
    next.friends[profile.id] = profile;
    next.people[profile.id] = profile;
  });
  remote.requests.forEach(request => {
    if (!request || !idPattern.test(request.id) || !["incoming", "outgoing"].includes(request.direction)) return;
    const profile = sanitizeProfile(request.user, request.id);
    if (!profile) return;
    next.people[profile.id] = profile;
    next.requests.push({
      id: profile.id,
      direction: request.direction,
      user: profile,
      delivered: Boolean(request.delivered),
      ...(typeof request.serverId === "string" ? { serverId: request.serverId } : {})
    });
  });
  remote.chats.forEach(item => {
    if (!item || typeof item.id !== "string" || !safeIdPattern.test(item.id.replace(/:/g, "-")) || !Array.isArray(item.members)) return;
    const members = item.members.map(member => typeof member === "string" ? next.people[member] : sanitizeProfile(member, member?.id)).filter(Boolean);
    if (!members.some(member => member.id === next.me.id)) return;
    members.forEach(member => { if (member.id !== next.me.id) next.people[member.id] = member; });
    const messages = (Array.isArray(item.messages) ? item.messages : []).filter(message => message && safeIdPattern.test(message.id || "") && idPattern.test(message.sender))
      .map(message => {
        const image = message.image ? sanitizeImage(message.image) : null;
        const file = message.file ? sanitizeFile(message.file) : null;
        return {
          id: message.id,
          ...(typeof message.serverId === "string" ? { serverId: message.serverId } : {}),
          sender: message.sender,
          text: typeof message.text === "string" ? message.text.slice(0, 4000) : "",
          ...(image ? { image } : {}),
          ...(file ? { file } : {}),
          ...(typeof message.replyTo === "string" && safeIdPattern.test(message.replyTo) ? { replyTo: message.replyTo } : {}),
          createdAt: Number(message.createdAt) || Date.now(),
          pending: [],
          ...(Array.isArray(message.readBy) ? { readBy: message.readBy.filter(id => idPattern.test(id)) } : {}),
          ...(Object.keys(sanitizeReactions(message.reactions)).length ? { reactions: sanitizeReactions(message.reactions) } : {})
        };
      });
    next.chats.push({
      id: item.id,
      ...(typeof item.serverId === "string" ? { serverId: item.serverId } : {}),
      name: typeof item.name === "string" ? item.name.slice(0, 40) : "",
      isGroup: Boolean(item.isGroup),
      members: members.map(member => member.id),
      ...(item.isGroup && sanitizeAvatar(item.avatar) ? { avatar: item.avatar } : {}),
      ...(item.isGroup && idPattern.test(item.ownerId || "") ? { ownerId: item.ownerId } : {}),
      invites: [],
      createdAt: Number(item.createdAt) || Date.now(),
      rev: Number(item.rev) || 0,
      messages,
      ...(Array.isArray(item.deletedMessageIds) ? { deletedMessageIds: item.deletedMessageIds.filter(id => safeIdPattern.test(id)).slice(-2000) } : {})
    });
  });
  // Retain locally established relationships that have not been imported.
  for (const [id, profile] of Object.entries(previous.friends)) {
    if (!next.friends[id] && !previous.pendingFriendRemovals?.some(r => r.id === id) &&
        (conns.get(id)?.serverAccount === false || !previous.chats.some(c => c.serverId && !c.isGroup && c.members.includes(id)))) {
      next.friends[id] = profile;
      next.people[id] = profile;
    }
  }
  for (const old of previous.chats) {
    if(old.isGroup) {
      if (!old.serverId && old.members.includes(previous.me.id) && !next.chats.some(c => c.id === old.id)) next.chats.push(old);
      continue;
    }
    const other=old.members.find(id=>id!==previous.me.id);
    if(!other)continue;
    const target=next.chats.find(c=>c.id===old.id);
    if(!target && previous.friends[other]){next.friends[other]=previous.friends[other];next.chats.push(old);}
    else if(target){
      const ids=new Set(target.messages.map(m=>m.id));
      const localPeer=conns.get(other)?.serverAccount===false || !old.serverId;
      for(const m of old.messages)if((m.peerBridge || localPeer)&&!ids.has(m.id)&&!target.deletedMessageIds?.includes(m.id)){target.messages.push({...m,peerBridge:true});ids.add(m.id);}
    }
  }
  next.chats.forEach(chat => chat.messages.sort((a, b) => a.createdAt - b.createdAt));
  state = next;
  for (const id of Object.keys(state.friends)) if (!state.chats.some(c => !c.isGroup && c.members.includes(id))) ensureDirectChat(id);
  touchMeta();
  state.chats.forEach(touchChat);
  void flushSave();
  paintTyping();
}

function isServerBackedRoute(route, method) {
  if (method === "GET" && ["/api/me", "/api/snapshot"].includes(route)) return true;
  if (method === "POST" && [
    "/api/broadcast", "/api/read", "/api/friends/request", "/api/friends/retry",
    "/api/friends/respond", "/api/friends/cancel", "/api/friends/remove", "/api/chats/direct", "/api/chats"
  ].includes(route)) return true;
  if (method === "PATCH" && route === "/api/profile") return true;
  return /^\/api\/chats\/[^/]+\/(?:group|messages(?:\/[^/]+(?:\/react)?)?)$/.test(route)
    && ["POST", "DELETE"].includes(method);
}

async function serverBackedApi(route, method, body) {
  const live = window.discardSupabaseMigration;
  if (!live || !await live.isLiveAccount(state.me.id)) return null;
  if (method === "GET" && route === "/api/me") {
    const accountId = state.me.id;
    const fullSnapshot = live.liveSnapshot(accountId).then(value=>({value}),error=>({error}));
    const friends = await live.liveFriends(accountId).catch(() => null);
    if (!serverMode || state.me.id !== accountId) throw new Error("Connection mode changed.");
    if (friends) {
      for (const person of friends) {
        const profile = sanitizeProfile(person, person.id);
        if (profile) { state.friends[profile.id] = profile; state.people[profile.id] = profile; }
      }
      touchMeta();
      if (route === "/api/snapshot" && currentUser?.id === accountId) { window.setTimeout(()=>{ if(currentUser?.id===accountId && serverMode){ const local=snapshotLocal(); if(local.friends.length){ renderFriendsFromLocal(local); hideFriendLoading(); } } },0); }
    }
    let snapshot;
    try { const result=await fullSnapshot; if(result.error) throw result.error; snapshot=result.value; }
    catch (error) {
      if (!friends) throw error;
      return route === "/api/me" ? {user:accountUser()} : snapshotLocal();
    }
    if (!serverMode || state.me.id !== accountId) throw new Error("Connection mode changed.");
    if (friends) snapshot = {...snapshot, friends:[...new Map([...friends,...snapshot.friends].map(p=>[p.id,p])).values()]};
    applyServerSnapshot(snapshot);
    return { user: { ...snapshot.user, preferences: state.me.preferences } };
  }
  if (method === "GET" && route === "/api/snapshot") {
    const accountId = state.me.id;
    const fullSnapshot = live.liveSnapshot(accountId).then(value=>({value}),error=>({error}));
    const friends = await live.liveFriends(accountId).catch(() => null);
    if (state.me.id !== accountId) throw new Error("Account changed.");
    if (friends) {
      for (const person of friends) {
        const profile = sanitizeProfile(person, person.id);
        if (profile) { state.friends[profile.id] = profile; state.people[profile.id] = profile; }
      }
      touchMeta();
      if (route === "/api/snapshot" && currentUser?.id === accountId) { window.setTimeout(()=>{ if(currentUser?.id===accountId && serverMode){ const local=snapshotLocal(); if(local.friends.length){ renderFriendsFromLocal(local); hideFriendLoading(); } } },0); }
    }
    let snapshot;
    try { const result=await fullSnapshot; if(result.error) throw result.error; snapshot=result.value; }
    catch (error) {
      if (!friends) throw error;
      return route === "/api/me" ? {user:accountUser()} : snapshotLocal();
    }
    if (!serverMode || state.me.id !== accountId) throw new Error("Connection mode changed.");
    if (friends) snapshot = {...snapshot, friends:[...new Map([...friends,...snapshot.friends].map(p=>[p.id,p])).values()]};
    applyServerSnapshot(snapshot);
    const named = person => { const nickname = state.nicknames?.[person?.id]; const visible = nickname && person.id !== state.me.id ? { ...person, realName: person.displayName, displayName: nickname } : person; return visible && typeof visible === "object" ? { ...visible, online: isOnline(visible.id) } : visible; };
    return { ...snapshot, user: { ...snapshot.user, preferences: state.me.preferences }, friends: Object.values(state.friends).map(named), chats: state.chats.map(chatToView).map(chat => { const members = chat.members.map(named); const other = members.find(person => person?.id !== state.me.id); return { ...chat, pinned: Boolean(state.me.preferences?.pinnedIds?.includes(chat.id)), members, online: !chat.isGroup && other ? isOnline(other.id) : chat.online, name: !chat.isGroup && other?.realName ? other.displayName : chat.name }; }) };
  }

  let action, payload = {};
  const chatId = value => {
    const chat = state.chats.find(item => item.id === value);
    if (!chat) fail("Chat not found.");
    return chat.serverId || chat.id;
  };
  const messageId = (localChatId, value) => {
    const chat = state.chats.find(item => item.id === localChatId);
    const message = chat?.messages.find(item => item.id === value);
    if (!message) fail("Message not found.");
    return message.serverId || message.id;
  };
  if (route === "/api/broadcast") {
    action = "message.broadcast";
    payload.text = body.text;
  } else if (route === "/api/read") {
    const chat = state.chats.find(item => item.id === body.chatId);
    if (!chat) return { ok: true };
    markChatRead(chat);
    const latest = [...chat.messages].reverse().find(m => !m.peerBridge);
    if (!chat.serverId || !latest) return { ok: true };
    action = "read.mark";
    payload = { conversationId: chat.serverId || chat.id, messageId: latest.serverId || latest.id };
  } else if (route === "/api/profile") {
    action = "profile.update";
    payload = body;
  } else if (route === "/api/friends/request") {
    action = "friend.request";
    payload.recipientId = body.username;
  } else if (route === "/api/friends/retry") {
    action = "friend.retry";
    payload.friendId = body.requestId;
  } else if (route === "/api/friends/respond") {
    const request = state.requests.find(item => item.id === body.requestId && item.direction === "incoming");
    if (!request?.serverId) fail("Friend request not found on the server.");
    action = "friend.respond";
    payload = { requestId: request.serverId, accept: body.accept === true };
  } else if (route === "/api/friends/cancel") {
    action = "friend.cancel";
    payload.friendId = body.requestId;
  } else if (route === "/api/friends/remove") {
    action = "friend.remove";
    payload.friendId = body.friendId;
  } else if (route === "/api/chats/direct") {
    action = "chat.create";
    payload = { memberIds: [state.me.id, body.friendId], isGroup: false };
  } else if (route === "/api/chats") {
    action = "group.create";
    payload = {
      memberIds: [state.me.id, ...(Array.isArray(body.memberIds) ? body.memberIds : [])],
      title: body.name || "",
      ...(body.avatar ? { avatar: body.avatar } : {})
    };
  } else {
    const group = route.match(/^\/api\/chats\/([^/]+)\/group$/);
    const message = route.match(/^\/api\/chats\/([^/]+)\/messages$/);
    const reaction = route.match(/^\/api\/chats\/([^/]+)\/messages\/([^/]+)\/react$/);
    const deletion = route.match(/^\/api\/chats\/([^/]+)\/messages\/([^/]+)$/);
    if (group) {
      const localChatId = decodeURIComponent(group[1]);
      payload.conversationId = chatId(localChatId);
      if (body.action === "add") {
        action = "group.add_member";
        payload.memberIds = body.memberIds;
      } else if (body.action === "remove") {
        action = "group.remove_member";
        payload.memberId = body.memberId;
      } else if (body.action === "transfer") {
        action = "group.transfer_owner";
        payload.memberId = body.memberId;
      } else if (body.action === "avatar") {
        action = "group.avatar";
        payload.avatar = body.avatar;
      } else if (body.action === "leave") action = "group.leave";
      else if (body.action === "delete") action = "group.delete";
    } else if (message) {
      const localChatId = decodeURIComponent(message[1]);
      const chat = state.chats.find(item => item.id === localChatId);
      if (!chat) fail("Chat not found.");
      const other = !chat.isGroup && chat.members.find(id=>id!==state.me.id);
      if(other && (conns.get(other)?.serverAccount === false || !chat.serverId)) return null;
      action = "message.send";
      payload = {
        conversationId: chat.serverId || chat.id,
        text: body.text || "",
        ...(body.replyTo ? { replyTo: body.replyTo } : {}),
        ...(body.image ? { image: body.image } : {}),
        ...(body.file ? { file: body.file } : {}),
        ...(body.gifUrl ? { gifUrl: body.gifUrl } : {}),
        ...(body.gifId ? { gif: libraryGifs().find(item => item.id === body.gifId) || null } : {})
      };
    } else if (reaction) {
      const localChatId = decodeURIComponent(reaction[1]);
      action = "message.react";
      payload = {
        conversationId: chatId(localChatId),
        messageId: messageId(localChatId, decodeURIComponent(reaction[2])),
        emoji: body.emoji
      };
    } else if (deletion) {
      const localChatId = decodeURIComponent(deletion[1]);
      action = "message.delete";
      payload = {
        conversationId: chatId(localChatId),
        messageId: messageId(localChatId, decodeURIComponent(deletion[2]))
      };
    }
  }
  if (!action) fail("That server action is not available.");
  const result = await live.liveAction(state.me.id, action, payload);
  if (action === "read.mark") return result ?? { ok: true };
  if (action === "message.send") { renderedKeys.conversation = ""; renderedKeys.list = ""; notify(); return result ?? { ok: true }; }
  const snapshot = await live.liveSnapshot(state.me.id);
  applyServerSnapshot(snapshot);
  if (route === "/api/chats" || route === "/api/chats/direct") {
    const conversationId = result?.conversationId;
    return { chat: snapshot.chats.find(chat => chat.serverId === conversationId) || null };
  }
  if (route === "/api/profile") return { user: snapshot.user };
  return result ?? { ok: true };
}

function reportServerError(error) {
  settingsStatus.textContent = error?.message || "The server operation failed.";
}

function stopServerRealtime(markOffline = true) {
  serverRealtimeUnsubscribe?.();
  serverRealtimeUnsubscribe = null;
  window.clearInterval(serverPresenceTimer);
  serverPresenceTimer = null;
  if (markOffline && serverMode && currentUser) {
    void window.discardSupabaseMigration.liveAction(currentUser.id, "presence.set", { presence: "offline" })
      .catch(reportServerError);
  }
}

async function updateServerPresence() {
  if (!serverMode || !currentUser) return;
  await window.discardSupabaseMigration.liveAction(currentUser.id, "presence.set", {
    presence: document.hidden ? "away" : "online"
  });
}

async function startServerRealtime() {
  stopServerRealtime(false);
  if (!serverMode || !currentUser) return;
  const legacyId = currentUser.id;
  try {
    await updateServerPresence();
    serverRealtimeUnsubscribe = await window.discardSupabaseMigration.subscribeLive(
      legacyId,
      () => {
        if (serverMode && currentUser?.id === legacyId) void refreshSnapshot();
      },
      reportServerError
    );
    serverPresenceTimer = window.setInterval(() => {
      updateServerPresence().catch(reportServerError);
    }, 45000);
  } catch (error) {
    reportServerError(error);
  }
}

function libraryGifs() {
  const seen = new Set();
  const list = [];
  const add = image => {
    if (!image?.id || !["image/gif", "image/png", "image/jpeg", "image/webp"].includes(image.type) || seen.has(image.id)) return;
    seen.add(image.id);
    list.push(image);
  };
  [...state.gifs].reverse().forEach(add);
  state.chats.flatMap(chat => chat.messages).reverse().forEach(message => add(message.image));
  builtinGifs.forEach(add);
  return list;
}

function gifItem(image) {
  return {
    key: image.id,
    src: image.url,
    send: tenorUrlPattern.test(image.url) ? { gifUrl: image.url } : { gifId: image.id },
    favorite: state.favoriteGifs.includes(image.id)
  };
}

async function giphyGifs(query) {
  const params = new URLSearchParams({ api_key: GIPHY_API_KEY, limit: "30", rating: "g" });
  if (query) params.set("q", query);
  const response = await fetch(`https://api.giphy.com/v1/gifs/${query ? "search" : "trending"}?${params}`).catch(() => null);
  if (!response?.ok) fail("Could not reach GIPHY. Check the API key and your internet connection.");
  const result = await response.json().catch(() => ({}));
  const gifs = (result.data || []).map(item => {
    const full = item.images?.fixed_height?.url || item.images?.original?.url;
    const preview = item.images?.fixed_height_downsampled?.url || full;
    return tenorUrlPattern.test(full || "") && tenorUrlPattern.test(preview || "")
      ? { key: full, src: preview, send: { gifUrl: full }, favorite: state.favoriteGifs.includes(full) }
      : null;
  }).filter(Boolean);
  return { configured: true, gifs };
}

function applyPreferencesLocal(input) {
  const themes = ["meadow", "dark", "midnight", "rose", "ocean", "contrast", "custom"];
  const current = { ...defaultPreferences, ...state.me.preferences };
  if (themes.includes(input.theme)) current.theme = input.theme;
  if (typeof input.accent === "string" && /^#[0-9a-f]{6}$/i.test(input.accent)) current.accent = input.accent;
  if (typeof input.cursorEnabled === "boolean") current.cursorEnabled = input.cursorEnabled;
  if (typeof input.particlesEnabled === "boolean") current.particlesEnabled = input.particlesEnabled;
  if (["small", "regular", "large"].includes(input.fontSize)) current.fontSize = input.fontSize;
  if (["soft", "square"].includes(input.bubbleShape)) current.bubbleShape = input.bubbleShape;
  if (typeof input.compact === "boolean") current.compact = input.compact;
  if (typeof input.tabDisguise === "boolean") current.tabDisguise = input.tabDisguise;
  if (["minga", "smartpass"].includes(input.disguiseTarget)) current.disguiseTarget = input.disguiseTarget;
  if (typeof input.notifications === "boolean") current.notifications = input.notifications;
  if (Array.isArray(input.mutedIds)) current.mutedIds = [...new Set(input.mutedIds.filter(id => typeof id === "string" && safeIdPattern.test(id)))].slice(0, 500);
  if (Array.isArray(input.pinnedIds)) current.pinnedIds = [...new Set(input.pinnedIds.filter(id => typeof id === "string" && pinIdPattern.test(id)))].slice(0, 500);
  Object.assign(current, sanitizeBackgroundPreferences(input, current), sanitizeEffectPreferences(input, current));
  state.me.preferences = current;
  touchMeta();
  return current;
}

async function api(path, options = {}) {
  const url = new URL(path, "http://local");
  const route = url.pathname;
  const method = options.method || "GET";
  const body = options.body || {};
  if (route === "/api/version") return { version: APP_VERSION };
  if (!state) fail("Please sign in again.");

  if (serverMode && isServerBackedRoute(route, method)) {
    const result = await serverBackedApi(route, method, body);
    if (result !== null) return result;
  }

  if (method === "GET" && route === "/api/me") return { user: accountUser() };
  if (method === "GET" && route === "/api/snapshot") return snapshotLocal();

  if (method === "POST" && route === "/api/broadcast") {
    if (!isOfficialSelf()) fail("Only the Discard Official account can do that.");
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 2000) : "";
    if (!text) fail("Type a message first.");
    const friendIds = Object.keys(state.friends);
    friendIds.forEach(id => sendMessageLocal(ensureDirectChat(id), text));
    return { sent: friendIds.length };
  }

  if (method === "POST" && route === "/api/mute") {
    if (typeof body.id !== "string" || !safeIdPattern.test(body.id)) fail("Invalid mute target.");
    const muted = new Set(state.me.preferences?.mutedIds || []);
    if (body.muted) muted.add(body.id); else muted.delete(body.id);
    return { preferences: applyPreferencesLocal({ mutedIds: [...muted] }) };
  }

  if (method === "POST" && route === "/api/pin") {
    if (typeof body.id !== "string" || !pinIdPattern.test(body.id)) fail("Invalid pin target.");
    const pinned = new Set(state.me.preferences?.pinnedIds || []);
    if (body.pinned) pinned.add(body.id); else pinned.delete(body.id);
    return { preferences: applyPreferencesLocal({ pinnedIds: [...pinned] }) };
  }

  if (method === "POST" && route === "/api/read") {
    const chat = state.chats.find(item => item.id === body.chatId);
    if (chat) markChatRead(chat);
    return { ok: true };
  }

  if (method === "PATCH" && route === "/api/preferences") {
    return { preferences: applyPreferencesLocal(body.preferences && typeof body.preferences === "object" ? body.preferences : {}) };
  }

  if (method === "PATCH" && route === "/api/profile") {
    if (body.displayName !== undefined) {
      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (displayName.length > 32) fail("Display name can be at most 32 characters.");
      state.me.displayName = displayName || state.me.username;
    }
    if (body.avatar !== undefined) {
      if (body.avatar === null) state.me.avatar = null;
      else if (typeof body.avatar === "string" && body.avatar.length <= 300000 && avatarPattern.test(body.avatar)) state.me.avatar = body.avatar;
      else fail("Profile picture must be a small PNG, JPEG, or WebP image.");
    }
    touchMeta();
    conns.forEach((entry, id) => sendTo(id, { t: "hello", profile: myProfile() }));
    return { user: accountUser() };
  }

  if (method === "POST" && route === "/api/friends/request") {
    let code = typeof body.username === "string" ? body.username.trim().toLowerCase().replace(/\s+/g, "") : "";
    if (/^[a-z0-9]{6,16}$/.test(code)) code = `dsc-${code}`;
    if (!idPattern.test(code)) fail("That is not a valid friend code. Ask your friend to copy theirs from the Friends panel.");
    if (code === state.me.id) fail("That is your own friend code.");
    if (state.friends[code]) fail("You are already friends.");
    if (state.requests.some(request => request.id === code && request.direction === "outgoing")) fail("You already sent that person a request.");
    const incoming = state.requests.find(request => request.id === code && request.direction === "incoming");
    if (incoming) {
      addFriend(code, incoming.user);
      sendTo(code, { t: "friend-accept", profile: myProfile() });
      connectTo(code);
      return { ok: true };
    }
    state.requests.push({ id: code, direction: "outgoing", delivered: false, user: code === OFFICIAL_ID ? officialProfile : { id: code, username: "pending", displayName: "Waiting for friend to come online", avatar: null } });
    touchMeta();
    deliverFriendRequest(code, true);
    return { ok: true, status: "pending" };
  }

  if (method === "POST" && route === "/api/friends/retry") {
    const code = typeof body.requestId === "string" ? body.requestId : "";
    const request = state.requests.find(r => r.id === code && r.direction === "outgoing");
    if (!request) fail("This request is no longer pending.");
    requestLastSend.delete(code);
    const sent = deliverFriendRequest(code, true);
    return { ok: true, connected: sent, message: sent ? "Request resent. Waiting for delivery confirmation." : "Request queued. Your friend must be online and reachable for delivery." };
  }

  if (method === "POST" && route === "/api/friends/respond") {
    const request = state.requests.find(item => item.id === body.requestId && item.direction === "incoming");
    if (!request) fail("Friend request not found.");
    if (body.accept === true) {
      addFriend(request.id, request.user);
      sendTo(request.id, { t: "friend-accept", profile: myProfile() });
      connectTo(request.id);
    } else {
      state.requests = state.requests.filter(item => item !== request);
      sendTo(request.id, { t: "friend-decline" });
      touchMeta();
    }
    return { ok: true };
  }

  if (method === "POST" && route === "/api/friends/cancel") {
    const requestId = typeof body.requestId === "string" ? body.requestId : "";
    const request = state.requests.find(item => item.id === requestId && item.direction === "outgoing");
    if (!request) fail("Outgoing friend request not found.");
    state.requests = state.requests.filter(item => item !== request);
    touchMeta();
    if (conns.get(request.id)?.conn.open) sendTo(request.id, { t: "friend-cancel" });
    return { ok: true };
  }

  if (method === "POST" && route === "/api/friends/remove") {
    const friendId = typeof body.friendId === "string" ? body.friendId : "";
    if (!state.friends[friendId]) fail("Friend not found.");
    state.pendingFriendRemovals = (state.pendingFriendRemovals || []).filter(removal => removal.id !== friendId);
    const removal = { id: friendId, removalId: randomId(20) };
    state.pendingFriendRemovals.push(removal);
    delete state.friends[friendId];
    state.chats.filter(chat => !chat.isGroup && chat.members.includes(friendId)).forEach(removeChatLocal);
    state.requests = state.requests.filter(request => request.id !== friendId);
    touchMeta();
    connectTo(friendId);
    sendTo(friendId, { t: "friend-remove", removalId: removal.removalId });
    return { ok: true };
  }

  if (method === "POST" && route === "/api/nickname") {
    const personId = typeof body.personId === "string" ? body.personId : "";
    if (!idPattern.test(personId) || personId === state.me.id) fail("Choose someone other than yourself.");
    if (!state.friends[personId] && !state.people[personId]) fail("Person not found.");
    const nickname = sanitizeNickname(body.nickname);
    state.nicknames ||= {};
    if (nickname) state.nicknames[personId] = nickname;
    else delete state.nicknames[personId];
    touchMeta();
    return { ok: true };
  }

  if (method === "POST" && route === "/api/chats/direct") {
    if (!state.friends[body.friendId]) fail("Friend not found.");
    return { chat: chatToView(ensureDirectChat(body.friendId)) };
  }

  if (method === "POST" && route === "/api/chats") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const memberIds = Array.isArray(body.memberIds) ? [...new Set(body.memberIds)] : [];
    if (name.length < 1 || name.length > 40) fail("Group name must be 1 to 40 characters.");
    if (memberIds.length < 1 || memberIds.length > 49) fail("Choose at least one friend for the group.");
    if (memberIds.some(id => !state.friends[id])) fail("Group chats can include your friends only.");
    const chat = { id: `g-${randomId(20)}`, name, isGroup: true, ownerId: state.me.id, members: [state.me.id, ...memberIds], messages: [], invites: [...memberIds], createdAt: Date.now(), rev: 0 };
    if (body.avatar) {
      const groupAvatar = sanitizeAvatar(body.avatar);
      if (!groupAvatar) fail("Group picture must be a small PNG, JPEG, or WebP image.");
      chat.avatar = groupAvatar;
    }
    state.chats.push(chat);
    touchChat(chat);
    memberIds.forEach(id => {
      connectTo(id);
      sendTo(id, { t: "group", chat: groupPayload(chat) });
    });
    return { chat: chatToView(chat) };
  }

  const groupRoute = route.match(/^\/api\/chats\/([^/]+)\/group$/);
  if (method === "POST" && groupRoute) {
    const chat = state.chats.find(item => item.id === decodeURIComponent(groupRoute[1]) && item.isGroup);
    if (!chat) fail("Group not found.");
    const ownerId = chat.ownerId || chat.members[0];
    const action = body.action;
    if (action === "leave") {
      if (ownerId === state.me.id) fail("Transfer ownership before leaving the group.");
      if (!state.pendingGroupLeaves.some(leave => leave.chatId === chat.id && leave.ownerId === ownerId)) {
        state.pendingGroupLeaves.push({ chatId: chat.id, ownerId });
        touchMeta();
      }
      connectTo(ownerId);
      sendTo(ownerId, { t: "group-leave", chatId: chat.id });
      removeChatLocal(chat);
      return { ok: true };
    }
    if (ownerId !== state.me.id) fail("Only the group owner can do that.");
    const previousMembers = [...chat.members];
    if (action === "delete") {
      const pending = previousMembers.filter(id => id !== state.me.id);
      if (pending.length) {
        state.pendingGroupDeletes.push({ id: chat.id, pending });
        touchMeta();
      }
      pending.forEach(id => {
        connectTo(id);
        sendTo(id, { t: "group-delete", chatId: chat.id });
      });
      removeChatLocal(chat);
      return { ok: true };
    }
    if (action === "add") {
      const requestedIds = Array.isArray(body.memberIds) ? body.memberIds : [];
      if (!requestedIds.length || requestedIds.some(id => typeof id !== "string" || !state.friends[id])) {
        fail("Choose at least one of your friends to add.");
      }
      const additions = [...new Set(requestedIds)].filter(id => !chat.members.includes(id));
      if (!additions.length) fail("Those friends are already in the group.");
      if (chat.members.length + additions.length > 50) fail("A group can have at most 50 people.");
      chat.members.push(...additions);
      chat.invites = [...new Set([...(chat.invites || []), ...additions])];
      additions.forEach(id => {
        connectTo(id);
        sendTo(id, { t: "group", chat: groupPayload(chat) });
      });
      broadcastGroupUpdate(chat, previousMembers);
      return { ok: true };
    }
    if (action === "avatar") {
      if (body.avatar === null) {
        delete chat.avatar;
      } else {
        const groupAvatar = sanitizeAvatar(body.avatar);
        if (!groupAvatar) fail("Group picture must be a small PNG, JPEG, or WebP image.");
        chat.avatar = groupAvatar;
      }
      broadcastGroupUpdate(chat, previousMembers);
      return { ok: true };
    }
    const memberId = typeof body.memberId === "string" ? body.memberId : "";
    if (!chat.members.includes(memberId) || memberId === state.me.id) fail("Choose another group member.");
    if (action === "transfer") {
      chat.ownerId = memberId;
    } else if (action === "remove") {
      chat.members = chat.members.filter(id => id !== memberId);
      chat.invites = (chat.invites || []).filter(id => id !== memberId);
    } else {
      fail("That group action is not available.");
    }
    broadcastGroupUpdate(chat, previousMembers);
    return { ok: true };
  }

  const messageRoute = route.match(/^\/api\/chats\/([^/]+)\/messages$/);
  if (method === "POST" && messageRoute) {
    const chat = state.chats.find(item => item.id === decodeURIComponent(messageRoute[1]));
    if (!chat) fail("Chat not found.");
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (text.length > 4000) fail("Messages can be at most 4,000 characters.");
    let image = null;
    if (body.gifUrl !== undefined) {
      image = typeof body.gifUrl === "string" && tenorUrlPattern.test(body.gifUrl) ? sanitizeImage({ url: body.gifUrl }) : fail("That GIF link is not allowed.");
    } else if (body.gifId !== undefined) {
      image = libraryGifs().find(item => item.id === body.gifId) || fail("GIF not found.");
    } else if (body.image !== undefined) {
      image = sanitizeImage({ url: body.image }) || fail("Images must be PNG, JPEG, GIF, or WebP and under 3 MB.");
    }
    let file = null;
    if (body.file !== undefined) {
      if (image) fail("Send a file on its own, without an image.");
      file = sanitizeFile(body.file) || fail("Files must be 30 MB or smaller.");
    }
    let replyTo = null;
    if (body.replyTo !== undefined && body.replyTo !== null) {
      if (typeof body.replyTo !== "string" || !chat.messages.some(item => item.id === body.replyTo)) fail("The message you are replying to no longer exists.");
      replyTo = body.replyTo;
    }
    if (!text && !image && !file) fail("Messages must be 1 to 4,000 characters.");
    sendMessageLocal(chat, text, image ? { id: image.id, url: image.url, type: image.type } : undefined, file || undefined, replyTo || undefined);
    return { ok: true };
  }

  const reactRoute = route.match(/^\/api\/chats\/([^/]+)\/messages\/([^/]+)\/react$/);
  if (method === "POST" && reactRoute) {
    const chat = state.chats.find(item => item.id === decodeURIComponent(reactRoute[1]));
    if (!chat) fail("Chat not found.");
    const message = chat.messages.find(item => item.id === decodeURIComponent(reactRoute[2]));
    if (!message) fail("Message not found.");
    const emoji = typeof body.emoji === "string" ? body.emoji : "";
    if (!reactionPattern.test(emoji)) fail("Pick an emoji to react with.");
    const on = !message.reactions?.[emoji]?.includes(state.me.id);
    if (!setReaction(message, emoji, state.me.id, on)) fail("You can't add more reaction types to this message.");
    touchChat(chat);
    chat.members.filter(id => id !== state.me.id).forEach(id => { connectTo(id); sendTo(id, { t: "react", chatId: chat.id, msgId: message.id, emoji, on }); });
    return { ok: true };
  }

  const deleteMessageRoute = route.match(/^\/api\/chats\/([^/]+)\/messages\/([^/]+)$/);
  if (method === "DELETE" && deleteMessageRoute) {
    const chat = state.chats.find(item => item.id === decodeURIComponent(deleteMessageRoute[1]));
    if (!chat) fail("Chat not found.");
    const message = chat.messages.find(item => item.id === decodeURIComponent(deleteMessageRoute[2]));
    if (!message || message.sender !== state.me.id) fail("You can only delete your own messages.");
    chat.messages = chat.messages.filter(item => item !== message);
    rememberDeletedMessage(chat, message.id);
    touchChat(chat);
    chat.members.filter(id => id !== state.me.id).forEach(id => sendTo(id, { t: "msg-delete", chatId: chat.id, msgId: message.id }));
    return { ok: true };
  }

  if (method === "GET" && route === "/api/gifs") {
    const tab = url.searchParams.get("tab");
    if (tab === "favorites") {
      const library = new Map(libraryGifs().map(image => [image.id, image]));
      return {
        configured: true,
        gifs: state.favoriteGifs.map(key => tenorUrlPattern.test(key)
          ? { key, src: key, send: { gifUrl: key }, favorite: true }
          : (library.has(key) ? gifItem(library.get(key)) : null)).filter(Boolean)
      };
    }
    if (tab === "library") return { configured: true, gifs: libraryGifs().map(gifItem) };
    return giphyGifs((url.searchParams.get("q") || "").trim().slice(0, 60));
  }

  if (method === "POST" && route === "/api/gifs") {
    if (state.gifs.length >= 100) fail("Your GIF library is full.");
    const image = sanitizeImage({ url: body.image });
    if (!image || !["image/gif", "image/png", "image/jpeg", "image/webp"].includes(image.type) || tenorUrlPattern.test(image.url)) fail("Choose a GIF, PNG, JPG, or WebP image.");
    state.gifs.push(image);
    touchMeta();
    return { ok: true };
  }

  if (method === "POST" && route === "/api/gifs/favorite") {
    const key = typeof body.id === "string" ? body.id : "";
    if (!tenorUrlPattern.test(key) && !libraryGifs().some(image => image.id === key)) fail("GIF not found.");
    state.favoriteGifs = state.favoriteGifs.filter(item => item !== key);
    if (body.favorite === true) state.favoriteGifs.push(key);
    touchMeta();
    return { ok: true };
  }

  fail("That action is not available.");
}

// ---------- profile lifecycle, backup, storage info ----------
const accountsKey = "discard-accounts";
let legacyCredentialWarning = "";

function readAccounts() {
  let list;
  try {
    list = JSON.parse(localStorage.getItem(accountsKey) || "[]");
  } catch {
    legacyCredentialWarning = "Could not access saved profiles or remove legacy password data.";
    return [];
  }
  if (!Array.isArray(list)) return [];
  const profiles = list.filter(item => item && typeof item === "object"
    && typeof item.username === "string" && /^[a-zA-Z0-9_]{3,24}$/.test(item.username)
    && typeof item.db === "string" && item.db.startsWith("discard-p2p-"))
    .map(item => ({
      key: item.username.toLowerCase(),
      username: item.username,
      db: item.db,
      ...(typeof item.displayName === "string" && item.displayName.trim() ? { displayName: item.displayName.trim().slice(0, 32) } : {})
    }));
  try {
    const stored = JSON.stringify(list);
    const migrated = JSON.stringify(profiles);
    if (stored !== migrated) localStorage.setItem(accountsKey, migrated);
  } catch {
    legacyCredentialWarning = "Could not remove old password hashes. Clear this site's browser data to remove them.";
  }
  return profiles;
}

function writeAccounts(list) {
  localStorage.setItem(accountsKey, JSON.stringify(list.map(item => ({
    key: item.username.toLowerCase(),
    username: item.username,
    db: item.db,
    ...(typeof item.displayName === "string" && item.displayName.trim() ? { displayName: item.displayName.trim().slice(0, 32) } : {})
  }))));
}

// Only one tab may use a local account at a time. Tabs coordinate a safe handoff
// through BroadcastChannel, with Web Locks takeover for an unresponsive old tab.
const accountControl = typeof BroadcastChannel === "function" ? new BroadcastChannel("discard-account-control") : null;
let lockedAccountDb = null;
let releaseHeldAccountLock = null;
let activeSessionToken = null;
let leavingAccount = false;
const accountSessionKey = db => `discard-active-session-${db}`;
const accountDelay = ms => new Promise(resolve => setTimeout(resolve, ms));

function ownsAccountSession() {
  if (!lockedAccountDb || !activeSessionToken) return true;
  try { return localStorage.getItem(accountSessionKey(lockedAccountDb)) === activeSessionToken; }
  catch { return true; }
}

function releaseLocalAccountLock() {
  const release = releaseHeldAccountLock;
  releaseHeldAccountLock = null;
  if (lockedAccountDb && ownsAccountSession()) {
    try { localStorage.removeItem(accountSessionKey(lockedAccountDb)); } catch {}
  }
  activeSessionToken = null;
  lockedAccountDb = null;
  if (release) release();
}

async function signOutForTakeover() {
  if (!lockedAccountDb || leavingAccount) return;
  leavingAccount = true;
  // Save before releasing the lock, so the new tab loads the latest messages.
  if (ownsAccountSession()) {
    window.clearTimeout(saveTimer);
    for (let i = 0; i < 40 && saving; i += 1) await accountDelay(50);
    await flushSave().catch(() => {});
  } else {
    dirty.clear(); // Never let an old tab overwrite the new tab's account data.
  }
  // Close running game panels before switching to the signed-out screen.
  // The black-hole game should not save old progress over a newer session.
  window.closeVoidForgeForTakeover?.(ownsAccountSession());
  window.closeOakhaven?.();
  window.closeDeadZone?.();
  window.closeBlockMystery?.(false);
  if (typeof endGameLocal === "function") endGameLocal();
  if (typeof partyEndLocal === "function") partyEndLocal();
  if (typeof unoEndLocal === "function") unoEndLocal();
  if (typeof hangEndLocal === "function") hangEndLocal();
  document.querySelector("#gamesHub")?.classList.add("hidden");
  document.querySelector("#updateLogModal")?.classList.add("hidden");
  peerBlocked = true;
  stopAlternateTransport();
  alternateTransportQueue = [];
  discardCalls.end();
  const retiringPeer = peer;
  peer = null;
  try { retiringPeer?.destroy(); } catch {}
  releaseLocalAccountLock();
  state = null;
  currentUser = null;
  window.discardAccountTakeoverClosing = true;
  // Chrome only permits closing tabs opened by script. Never reload as a fallback:
  // reloading can show an unwanted "Reload site?" confirmation.
  try { window.close(); } catch {}
  showAuth();
  authMessage.textContent = "This profile was switched to another tab. You can close this tab.";
}

function checkAccountTakenOver() {
  if (!lockedAccountDb || leavingAccount || ownsAccountSession()) return;
  void signOutForTakeover();
}

accountControl?.addEventListener("message", event => {
  if (event.data?.type === "release-account" && event.data.db === lockedAccountDb) {
    void signOutForTakeover();
  }
});
window.addEventListener("storage", event => {
  if (lockedAccountDb && event.key === accountSessionKey(lockedAccountDb)) checkAccountTakenOver();
});
// Suspended tabs may miss events; check again when they resume.
window.addEventListener("focus", checkAccountTakenOver);
window.setInterval(checkAccountTakenOver, 1500);

function lockAccount(db, { force = false } = {}) {
  if (lockedAccountDb === db && releaseHeldAccountLock && ownsAccountSession()) return Promise.resolve(true);
  if (!navigator.locks) return Promise.resolve(!force);
  return new Promise(resolve => {
    const options = force ? { steal: true } : { ifAvailable: true };
    navigator.locks.request(`discard-${db}`, options, lock => {
      if (!lock) { resolve(false); return; }
      lockedAccountDb = db;
      activeSessionToken = randomId(24);
      try { localStorage.setItem(accountSessionKey(db), activeSessionToken); } catch {}
      resolve(true);
      return new Promise(release => { releaseHeldAccountLock = release; });
    }).catch(() => resolve(false));
  });
}


async function enterApp() {
  leavingAccount = false;
  peerBlocked = false;
  window.discardAccountTakeoverClosing = false;
  currentUser = accountUser();
  loadMultiplayerTransportSettings();
  serverMode = Boolean(localStorage.getItem(`discard-server-account:${currentUser.id}`)) && localStorage.getItem(`discard-p2p-only:${currentUser.id}`) !== "1";
  updateServerAccountLabel();
  updateMultiplayerTransportUI();
  refreshStorageLimit();
  startPeer();
  if (multiplayerTransportMode !== "p2p") void startAlternateTransport();
  applyPreferences({ ...defaultPreferences, ...currentUser.preferences });
  await openChatView();
  if (serverMode) void startServerRealtime();
  try { localStorage.setItem("discard-recent-profile", currentUser.username.toLowerCase()); } catch {}
  if (!serverMode && !state.me.official && !localStorage.getItem(`discard-server-account:${currentUser.id}`)) {
    const migrationPanel = document.querySelector(".server-migration");
    if (migrationPanel) {
      migrationPanel.open = false;
      document.querySelector("#supabaseMigrationStatus").textContent = "Server update: sign in or create your server login to automatically migrate this profile. Your local data is preserved.";

    }
  } else {
    showUpdateLogIfNew();
  }
}

function showUpdateLogIfNew() {
  const key = `discard-seen-version-${currentUser.username.toLowerCase()}`;
  try {
    if (localStorage.getItem(key) === APP_VERSION) return;
    localStorage.setItem(key, APP_VERSION);
  } catch {}
  document.querySelector("#updateLogModal").classList.remove("hidden");
}

async function openLocalProfile(account) {
  showFriendLoading();
  const db = account.db;
  if (!await lockAccount(db)) {
    const error = new Error("This profile is already open in another tab.");
    hideFriendLoading();
    error.code = "ACCOUNT_LOCKED";
    throw error;
  }
  try {
    idb.use(db);
    state = await loadState();
    if (!state) throw new Error("This profile's saved data was not found on this device.");
    await enterApp();
  } catch (error) {
    hideFriendLoading();
    releaseLocalAccountLock();
    throw error;
  }
}

async function createProfile(username, displayName, backupFile) {
  const imported = backupFile ? cleanImported(JSON.parse(await backupFile.text())) : null;
  if (imported) username = imported.me.username;
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) throw new Error("Use 3 to 24 letters, numbers, or underscores for your username.");
  if (looksOfficial(username) || looksOfficial(displayName)) throw new Error("That name is reserved.");
  const key = username.toLowerCase();
  if (readAccounts().some(item => item.key === key)) throw new Error("That username is already taken on this computer.");
  const db = `discard-p2p-${randomId(12)}`;
  try {
    idb.use(db);
    if (!await lockAccount(db)) throw new Error("Could not create this profile. Please try again.");
    if (imported) {
      const { chats, ...meta } = imported;
      const puts = { meta };
      chats.forEach(chat => { puts[`chat:${chat.id}`] = chat; });
      await idb.write(puts, []);
      state = await loadState();
    } else {
      state = defaultState({ id: `dsc-${randomId(6)}`, username, displayName: displayName || username, avatar: null, preferences: { ...defaultPreferences }, createdAt: Date.now() });
      touchMeta();
      await flushSave();
    }
    writeAccounts([...readAccounts(), { key, username, displayName: state.me.displayName, db }]);
    await enterApp();
  } catch (error) {
    releaseLocalAccountLock();
    throw error;
  }
}

function formatBytes(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function storageSummary() {
  const used = totalMessageBytes();
  return `Saved on this computer: ${formatBytes(used)} of messages (limit ${formatBytes(storageLimit)}). Oldest messages are removed automatically if space runs low.${storageNotice ? ` ${storageNotice}` : ""}`;
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(createBackupPayload())], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `discard-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function createBackupPayload() {
  const { chats, ...meta } = state;
  return { format: "discard-backup", version: 1, meta, chats };
}

function cleanImported(raw, official = false) {
  const meta = raw?.meta;
  const me = official ? { ...officialProfile, official: true } : sanitizeProfile(meta?.me, meta?.me?.id);
  const isOfficialBackup = meta?.me?.id === OFFICIAL_ID;
  if (raw?.format !== "discard-backup" || !me || isOfficialBackup !== official || !idPattern.test(me.id)) throw new Error(official ? "That is not a Discard Official backup file." : "That is not a valid Discard backup file.");
  const profiles = source => Object.fromEntries(Object.entries(source || {}).filter(([id]) => idPattern.test(id))
    .map(([id, value]) => [id, sanitizeProfile(value, id)]).filter(([, value]) => value));
  const friends = profiles(meta.friends);
  const people = { ...profiles(meta.people), ...friends };
  const imported = defaultState({ ...me, preferences: { ...defaultPreferences, ...(meta.me.preferences && typeof meta.me.preferences === "object" ? meta.me.preferences : {}) }, createdAt: Date.now() });
  imported.friends = friends;
  imported.people = people;
  imported.nicknames = Object.fromEntries(Object.entries(meta.nicknames && typeof meta.nicknames === "object" ? meta.nicknames : {})
    .filter(([id, value]) => idPattern.test(id) && id !== me.id && sanitizeNickname(value)).map(([id, value]) => [id, sanitizeNickname(value)]));
  imported.requests = (Array.isArray(meta.requests) ? meta.requests : []).filter(item => idPattern.test(item?.id) && ["incoming", "outgoing"].includes(item.direction))
    .map(item => ({ id: item.id, direction: item.direction, user: sanitizeProfile(item.user, item.id) || { id: item.id, username: "pending", displayName: "Friend", avatar: null } }));
  imported.gifs = (Array.isArray(meta.gifs) ? meta.gifs : []).map(sanitizeImage).filter(image => image && ["image/gif", "image/png", "image/jpeg", "image/webp"].includes(image.type) && !tenorUrlPattern.test(image.url));
  imported.favoriteGifs = (Array.isArray(meta.favoriteGifs) ? meta.favoriteGifs : []).filter(key => typeof key === "string" && key.length < 300);
  imported.tenorKey = typeof meta.tenorKey === "string" && /^[\w-]{10,80}$/.test(meta.tenorKey) ? meta.tenorKey : "";
  imported.pendingGroupDeletes = (Array.isArray(meta.pendingGroupDeletes) ? meta.pendingGroupDeletes : [])
    .filter(item => typeof item?.id === "string" && safeIdPattern.test(item.id) && Array.isArray(item.pending))
    .map(item => ({ id: item.id, pending: [...new Set(item.pending.filter(id => idPattern.test(id) && id !== me.id))].slice(0, 50) }))
    .filter(item => item.pending.length);
  imported.pendingFriendRemovals = (Array.isArray(meta.pendingFriendRemovals) ? meta.pendingFriendRemovals : [])
    .filter(item => idPattern.test(item?.id) && item.id !== me.id && safeIdPattern.test(item.removalId || ""))
    .map(item => ({ id: item.id, removalId: item.removalId }));
  imported.pendingGroupLeaves = (Array.isArray(meta.pendingGroupLeaves) ? meta.pendingGroupLeaves : [])
    .filter(item => typeof item?.chatId === "string" && safeIdPattern.test(item.chatId) && idPattern.test(item.ownerId) && item.ownerId !== me.id)
    .map(item => ({ chatId: item.chatId, ownerId: item.ownerId }));
  imported.chats = (Array.isArray(raw.chats) ? raw.chats : []).filter(chat => typeof chat?.id === "string" && safeIdPattern.test(chat.id.replace(/:/g, "-")) && Array.isArray(chat.members))
    .map(chat => ({
      id: chat.id,
      name: typeof chat.name === "string" ? chat.name.slice(0, 40) : "",
      isGroup: Boolean(chat.isGroup),
      members: chat.members.filter(id => idPattern.test(id)),
      ...(chat.isGroup && sanitizeAvatar(chat.avatar) ? { avatar: chat.avatar } : {}),
      ...(chat.isGroup && idPattern.test(chat.ownerId) && chat.members.includes(chat.ownerId)
        ? { ownerId: chat.ownerId }
        : {}),
      ...(Array.isArray(chat.pendingGroupUpdateIds)
        ? { pendingGroupUpdateIds: [...new Set(chat.pendingGroupUpdateIds.filter(id => idPattern.test(id) && id !== me.id))].slice(0, 50) }
        : {}),
      ...(safeIdPattern.test(chat.pendingGroupUpdateId || "") ? { pendingGroupUpdateId: chat.pendingGroupUpdateId } : {}),
      ...(safeIdPattern.test(chat.lastGroupUpdateId || "") ? { lastGroupUpdateId: chat.lastGroupUpdateId } : {}),
      ...(idPattern.test(chat.lastGroupUpdateSender || "") ? { lastGroupUpdateSender: chat.lastGroupUpdateSender } : {}),
      invites: [],
      createdAt: Number(chat.createdAt) || Date.now(),
      rev: 0,
      deletedMessageIds: Array.isArray(chat.deletedMessageIds)
        ? chat.deletedMessageIds.filter(id => typeof id === "string" && safeIdPattern.test(id)).slice(-2000)
        : [],
      messages: (Array.isArray(chat.messages) ? chat.messages : []).filter(message => typeof message?.id === "string" && safeIdPattern.test(message.id) && idPattern.test(message.sender)).map(message => {
        const image = message.image ? sanitizeImage(message.image) : null;
        const file = message.file ? sanitizeFile(message.file) : null;
        return {
          id: message.id,
          sender: message.sender,
          text: typeof message.text === "string" ? message.text.slice(0, 4000) : "",
          ...(image ? { image } : {}),
          ...(file ? { file } : {}),
          ...(safeIdPattern.test(message.replyTo || "") ? { replyTo: message.replyTo } : {}),
          createdAt: Number(message.createdAt) || Date.now(),
          pending: Array.isArray(message.pending) ? message.pending.filter(id => idPattern.test(id)) : [],
          ...(message.peerBridge ? { peerBridge: true } : {}),
          ...(Array.isArray(message.readBy) ? { readBy: message.readBy.filter(id => idPattern.test(id)) } : {}),
          ...(Object.keys(sanitizeReactions(message.reactions)).length ? { reactions: sanitizeReactions(message.reactions) } : {})
        };
      })
    })).filter(chat => chat.members.includes(me.id));
  return imported;
}

function setAvatar(element, name, url) {
  element.querySelectorAll(":scope > :not(.status-dot)").forEach(child => child.remove());
  element.classList.toggle("has-img", Boolean(url));
  element.style.backgroundImage = url ? `url("${url}")` : "";
  element.style.backgroundSize = url ? "cover" : "";
  element.style.backgroundPosition = url ? "center" : "";
  element.style.backgroundRepeat = url ? "no-repeat" : "";
  element.firstChild?.nodeType === Node.TEXT_NODE && element.firstChild.remove();
  element.prepend(document.createTextNode(url ? "" : name.charAt(0).toUpperCase()));
}

function handleSpan(username) {
  const handle = document.createElement("span");
  handle.className = "handle";
  handle.textContent = `@${username}`;
  return handle;
}

function renderProfile() {
  document.querySelector("#broadcastForm").classList.toggle("hidden", !state?.me.official);
  document.querySelector("#userHandle").textContent = `@${currentUser.username}`;
  document.querySelector("#myCode").value = currentUser.id.replace(/^dsc-/, "");
  const name = currentUser.displayName || currentUser.username;
  document.querySelector("#userName").textContent = name;
  setAvatar(document.querySelector("#userAvatar"), name, currentUser.avatar);
  setAvatar(document.querySelector("#profileAvatar"), name, currentUser.avatar);
}

const legacyPasswordKey = "discard-last-password";
let pendingProfile = null;

function clearLegacyPasswordData() {
  try {
    localStorage.removeItem(legacyPasswordKey);
    localStorage.removeItem("discard-last-username");
    localStorage.removeItem("discard-autofill-off");
  } catch {
    legacyCredentialWarning = "Could not remove a previously saved password. Clear this site's browser data to remove it.";
  }
}

function readChooserIdentity(dbName) {
  return new Promise(resolve => {
    const request = indexedDB.open(dbName);
    request.onupgradeneeded = () => { request.transaction.abort(); };
    request.onerror = () => resolve(null);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("kv", "readonly");
        const read = tx.objectStore("kv").get("meta");
        read.onsuccess = () => resolve(read.result?.me || null);
        read.onerror = () => resolve(null);
        tx.oncomplete = tx.onabort = () => db.close();
      } catch { db.close(); resolve(null); }
    };
  });
}

async function updateChooserStatus(profile, status) {
  let active = false;
  try {
    if (navigator.locks?.query) {
      const locks = await navigator.locks.query();
      active = locks.held.some(lock => lock.name === "discard-" + profile.db);
    }
  } catch {}
  status.textContent = active ? "Active in another tab" : "Offline";
  status.classList.toggle("is-online", active);
}

function renderProfileChooser() {
  let recent = null;
  try { recent = localStorage.getItem("discard-recent-profile"); } catch {}
  const profiles = readAccounts().sort((a, b) => Number(b.key === recent) - Number(a.key === recent) || (a.displayName || a.username).localeCompare(b.displayName || b.username));
  const addTile = document.querySelector("#addProfileButton");
  profileList.replaceChildren();
  profileEmpty.classList.toggle("hidden", profiles.length > 0);
  for (const profile of profiles) {
    const name = profile.displayName || profile.username;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "profile-choice";
    button.setAttribute("role", "listitem");
    button.setAttribute("aria-label", `Choose profile ${name}`);
    const avatar = document.createElement("span");
    avatar.className = "profile-choice-avatar";
    avatar.textContent = name.charAt(0).toUpperCase();
    const copy = document.createElement("span");
    copy.className = "profile-choice-copy";
    const label = document.createElement("span");
    label.className = "profile-choice-name";
    label.textContent = name;
    const handle = document.createElement("span");
    handle.className = "profile-choice-handle";
    handle.textContent = "@" + profile.username;
    const status = document.createElement("span");
    status.className = "profile-choice-status";
    status.textContent = "Offline";
    button.append(avatar, label, handle, status);
    if (profile.key === recent) {
      button.classList.add("recent-profile");
      const hint = document.createElement("span");
      hint.className = "profile-choice-recent";
      hint.textContent = "ENTER · LAST USED";
      button.append(hint);
    }
    void readChooserIdentity(profile.db).then(me => {
      if (!me || !button.isConnected) return;
      const displayName = me.displayName || name;
      label.textContent = displayName;
      button.setAttribute("aria-label", "Choose profile " + displayName);
      setAvatar(avatar, displayName, sanitizeAvatar(me.avatar));
    }).catch(() => {});
    void updateChooserStatus(profile, status);
    button.dataset.profileDb = profile.db;
    button.addEventListener("click", () => selectProfile(profile));
    profileList.append(button);
  }
  profileList.prepend(profileEmpty);
  if (addTile) profileList.append(addTile);
  if (legacyCredentialWarning) authMessage.textContent = legacyCredentialWarning;
}

let selectingLocalProfile = false;
document.addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key) || authView.classList.contains("hidden") || !authForm.classList.contains("hidden") || selectingLocalProfile || pendingProfile) return;
  if (event.target?.closest?.("input, textarea, select, [contenteditable=true]")) return;
  const tiles = [...profileList.querySelectorAll(".profile-choice:not(:disabled), #addProfileButton:not(:disabled)")];
  if (!tiles.length) return;
  event.preventDefault();
  const current = tiles.indexOf(document.activeElement);
  const next = current < 0 ? 0 : (current + (event.key === "ArrowRight" ? 1 : -1) + tiles.length) % tiles.length;
  tiles[next].focus({preventScroll:true});
  tiles[next].scrollIntoView({block:"nearest",inline:"nearest"});
});
document.addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.repeat || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  if (authView.classList.contains("hidden") || !authForm.classList.contains("hidden") || selectingLocalProfile || pendingProfile) return;
  if (event.target?.closest?.("input, textarea, select, button, a, [contenteditable=true]")) return;
  let recent;
  try { recent = localStorage.getItem("discard-recent-profile"); } catch {}
  const profiles = readAccounts();
  const profile = profiles.find(item => item.key === recent) || (profiles.length === 1 ? profiles[0] : null);
  if (!profile) return;
  event.preventDefault();
  void selectProfile(profile);
});

async function selectProfile(profile, takeOver = false) {
  if (selectingLocalProfile) return;
  selectingLocalProfile = true;
  authMessage.textContent = takeOver ? "Switching profiles…" : `Opening ${profile.displayName || profile.username}…`;
  unlockAccountButton.classList.add("hidden");
  pendingProfile = null;
  profileList.setAttribute("aria-busy", "true");
  for (const button of profileList.querySelectorAll("button")) button.disabled = true;
  try {
    if (takeOver) {
      accountControl?.postMessage({ type: "release-account", db: profile.db });
      let acquired = false;
      for (let attempt = 0; attempt < 10 && !acquired; attempt += 1) {
        acquired = await lockAccount(profile.db);
        if (!acquired) await accountDelay(300);
      }
      if (!acquired) acquired = await lockAccount(profile.db, { force: true });
      if (!acquired) throw new Error("Could not switch profiles. Close the other Discard tab and try again.");
    }
    await openLocalProfile(profile);
  } catch (error) {
    authMessage.textContent = error.message || "Could not open this profile.";
    if (error.code === "ACCOUNT_LOCKED") {
      pendingProfile = profile;
      unlockAccountButton.classList.remove("hidden");
    }
    for (const button of profileList.querySelectorAll("button")) button.disabled = false;
  } finally {
    selectingLocalProfile = false;
    profileList.removeAttribute("aria-busy");
  }
}

document.querySelector("#addProfileButton").addEventListener("click", () => {
  authMessage.textContent = "";
  authForm.classList.remove("hidden");
  usernameInput.focus();
});

document.querySelector("#cancelProfileButton").addEventListener("click", () => {
  authForm.reset();
  authForm.classList.add("hidden");
  authMessage.textContent = "";
});

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  authMessage.textContent = "";
  unlockAccountButton.classList.add("hidden");
  const username = usernameInput.value.trim();
  const backupFile = importFileInput.files[0] || null;
  if (!backupFile && !/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
    authMessage.textContent = "Use 3 to 24 letters, numbers, or underscores for your username.";
    return;
  }
  authSubmit.disabled = true;
  authMessage.textContent = "Creating profile...";
  try {
    await createProfile(username, profileDisplayNameInput.value.trim().slice(0, 32), backupFile);
    authForm.reset();
  } catch (error) {
    state = null;
    authMessage.textContent = error.message || "Could not create this profile on this device.";
  } finally {
    authSubmit.disabled = false;
  }
});

unlockAccountButton.addEventListener("click", async () => {
  if (!pendingProfile) return;
  const profile = pendingProfile;
  unlockAccountButton.disabled = true;
  await selectProfile(profile, true);
  if (pendingProfile) {
    unlockAccountButton.disabled = false;
  }
});

clearLegacyPasswordData();
renderProfileChooser();
window.setInterval(() => {
  if (authView.classList.contains("hidden")) return;
  for (const tile of profileList.querySelectorAll("[data-profile-db]")) {
    const status = tile.querySelector(".profile-choice-status");
    if (status) void updateChooserStatus({ db: tile.dataset.profileDb }, status);
  }
}, 3000);

function renderFriendsFromLocal(local) { snapshot={...snapshot, friends:local.friends, requests:local.requests, chats:local.chats, user:local.user}; friendsLoadStatus="ready"; renderFriends(); renderChatList(); }
function showFriendLoading() {
  const el = document.getElementById("friendLoadingScreen");
  if (!el) return;
  document.getElementById("friendLoadingText").textContent = "Opening your account…";
  el.hidden = false;
  setTimeout(() => { if (!el.hidden) { document.getElementById("friendLoadingText").textContent = "Still connecting to your account…"; } }, 3000);
}
function hideFriendLoading() { const el=document.getElementById("friendLoadingScreen"); if(el) el.hidden=true; }
document.getElementById("connectionModeToggle").addEventListener("click", async () => {
  if (!currentUser) return;
  const id=currentUser.id;
  if (!localStorage.getItem(`discard-server-account:${id}`)) return;
  if(serverMode) { stopServerRealtime(false); serverMode=false; localStorage.setItem(`discard-p2p-only:${id}`,"1"); serverPresence.clear(); hideFriendLoading(); }
  else { localStorage.removeItem(`discard-p2p-only:${id}`); serverMode=true; showFriendLoading(); void startServerRealtime(); }
  updateServerAccountLabel();
  for(const peerId of conns.keys()) greet(peerId);
  renderedKeys={}; await refreshSnapshot();
});
document.getElementById("friendLoadingContinue").addEventListener("click",hideFriendLoading);
async function openChatView() {
  previousFriendPresence = null;
  authView.classList.add("hidden");
  document.querySelector("#authVersion").classList.add("hidden");
  chatView.classList.remove("hidden");
  loadVersion();
  renderProfile();
  displayNameInput.value = currentUser.displayName || currentUser.username;
  applyPreferences(currentUser.preferences);
  showFriendLoading();
  snapshot = snapshotLocal();
  renderChatList();
  renderFriends();
  renderConversation();
  if (!serverMode || snapshot.friends.length) hideFriendLoading();
  void refreshSnapshot();
  setTimeout(()=>{ if(currentUser) hideFriendLoading(); },8000);
}

async function refreshSnapshot() {
  if (!currentUser) return;
  if (refreshing) { refreshQueued = true; return; }
  refreshing = true;
  try {
    const previousSnapshot = snapshot;
    if (serverMode && !snapshot.friends.length) { friendsLoadStatus = "loading"; renderFriends(); }
    const accountId = currentUser.id;
    const nextSnapshot = await api("/api/snapshot");
    if (currentUser?.id !== accountId) return;
    snapshot = nextSnapshot;
    notifyFriendsComingOnline(snapshot.friends);
    friendsLoadStatus = "ready";
    hideFriendLoading();
    receiveServerGameInvites(snapshot.gameInvites);
    if (serverMode && previousSnapshot.user) {
      const previousMessages = new Set(previousSnapshot.chats.flatMap(chat => chat.messages.map(message => message.id)));
      for (const chat of snapshot.chats) {
        for (const message of chat.messages) {
          if (message.sender !== state.me.id && !previousMessages.has(message.id) && !message.readBy?.includes(state.me.id) && message.createdAt > lastReadAt(chat)) {
            showMessageNotification(chat, message.sender, message.text, message.image, message.file);
          }
        }
      }
    }
    const profileChanged = currentUser.displayName !== snapshot.user.displayName || currentUser.avatar !== snapshot.user.avatar;
    currentUser.displayName = snapshot.user.displayName;
    currentUser.avatar = snapshot.user.avatar;
    if (profileChanged) renderProfile();
    if (!snapshot.chats.some(chat => chat.id === activeChatId)) activeChatId = null;
    const activeChat = snapshot.chats.find(chat => chat.id === activeChatId);
    const next = {
      list: JSON.stringify(snapshot.chats.map(chat => [chat.id, chat.name, chat.avatar, chat.online, chat.rev, chat.messages.length, chat.unread, chat.pinned])),
      conversation: JSON.stringify([activeChatId, activeChat && [activeChat.rev, activeChat.messages.map(m => [m.id,m.text,m.pending,m.readBy,m.reactions,Boolean(m.image),Boolean(m.file)]), activeChat.name, activeChat.avatar, activeChat.online, activeChat.ownerId, activeChat.members.map(member => [member.id, member.displayName, member.username, member.avatar?.length || 0])]]),
      friends: JSON.stringify([snapshot.friends, snapshot.requests, snapshot.user.id, friendsLoadStatus])
    };
    const viewing = activeChat && !document.hidden && document.hasFocus() && (!window.discardBrowserTabs?.activeTab || window.discardBrowserTabs.activeTab() === "discard");
    if (viewing && activeChat.unread) {
      void api("/api/read", { method: "POST", body: { chatId: activeChat.id } }).catch(error => { if(serverMode) reportServerError(error); });
      activeChat.unread = 0;
      next.list = JSON.stringify(snapshot.chats.map(chat => [chat.id, chat.name, chat.avatar, chat.online, chat.rev, chat.messages.length, chat.unread, chat.pinned]));
    }
    updateUnreadBadge(snapshot.chats.reduce((sum, chat) => sum + (chat.unread || 0), 0));
    if (next.list !== renderedKeys.list) renderChatList();
    if (next.conversation !== renderedKeys.conversation) renderConversation();
    if (next.friends !== renderedKeys.friends) {
      renderFriends();
      const activeGroup = snapshot.chats.find(chat => chat.id === activeChatId && chat.isGroup);
      if (activeGroup && !groupManagement.classList.contains("hidden")) renderGroupManagement(activeGroup);
    }
    renderedKeys = next;
  } catch (error) {
    if (error.message === "Please sign in again.") showAuth();
    else if (serverMode) reportServerError(error);
  } finally {
    hideFriendLoading();
    refreshing = false;
    if (refreshQueued) { refreshQueued = false; void refreshSnapshot(); }
  }
}

function showAuth() {
  previousFriendPresence = null;
  stopAllFriendHosting();
  stopTyping(); typingPeers.clear(); paintTyping();
  stopServerRealtime();
  currentUser = null;
  friendsLoadStatus = "loading";
  serverMode = false;
  updateServerAccountLabel();
  serverPresence.clear();
  activeChatId = null;
  pendingProfile = null;
  authForm.reset();
  authForm.classList.add("hidden");
  unlockAccountButton.classList.add("hidden");
  authMessage.textContent = "";
  chatView.classList.add("hidden");
  authView.classList.remove("hidden");
  document.querySelector("#authVersion").classList.remove("hidden");
  renderProfileChooser();
}

function chatLastMessage(chat) {
  return chat.messages[chat.messages.length - 1];
}

function messagePreview(message) {
  return message.text || (message.file ? `📎 ${message.file.name}` : "") || (message.image ? "📷 Image" : "");
}

let replyingTo = null;
const replyBar = document.querySelector("#replyBar");

function replyBody() {
  return replyingTo && replyingTo.chatId === activeChatId ? { replyTo: replyingTo.id } : {};
}

function clearReply() {
  replyingTo = null;
  replyBar.classList.add("hidden");
}

function startReply(chat, message) {
  replyingTo = { id: message.id, chatId: chat.id };
  const sender = message.sender === currentUser.id ? "yourself" : (chat.members.find(member => member.id === message.sender)?.displayName || "Former member");
  replyBar.querySelector(".reply-bar-text").textContent = `Replying to ${sender}: ${messagePreview(message).slice(0, 80)}`;
  replyBar.classList.remove("hidden");
  messageInput.focus();
}

document.querySelector("#replyCancel").addEventListener("click", clearReply);

async function downloadFile(file) {
  try {
    const blob = await (await fetch(file.data)).blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([blob], { type: "application/octet-stream" }));
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  } catch {
    alert("Could not download that file.");
  }
}

const profileModal = document.querySelector("#profileModal");
profileModal.addEventListener("click", event => {
  if (event.target === profileModal) profileModal.classList.add("hidden");
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") profileModal.classList.add("hidden");
});

function openProfile(person) {
  if (!person || !person.id) return;
  const card = document.querySelector("#profileCard");
  const friend = snapshot.friends.find(item => item.id === person.id);
  const info = friend || person;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  setAvatar(avatar, info.displayName, info.avatar);
  const name = document.createElement("h3");
  name.textContent = info.displayName + (person.id === currentUser.id ? " (you)" : "");
  const handle = document.createElement("div");
  handle.className = "profile-sub";
  handle.textContent = info.username && info.username !== "unknown" ? `@${info.username}` : "";
  const status = document.createElement("div");
  status.className = "profile-sub";
  status.textContent = person.id === currentUser.id ? (myGameActivity?"Playing "+myGameActivity:"This is you") : friend ? (friend.game?"Friend · Playing "+friend.game:friend.online?"Friend · Online":"Friend · Offline") : "Not in your friends list";
  const real = document.createElement("div");
  real.className = "profile-sub";
  real.textContent = info.realName ? `Display name: ${info.realName}` : "";
  const nicknameBox = document.createElement("div");
  nicknameBox.className = "nickname-edit";
  if (person.id !== currentUser.id) {
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 32;
    input.placeholder = "Nickname (only you see it)";
    input.value = info.realName ? info.displayName : "";
    input.setAttribute("aria-label", "Nickname");
    const save = document.createElement("button");
    save.type = "button";
    save.className = "profile-btn";
    save.textContent = "Save nickname";
    save.addEventListener("click", async () => {
      try {
        await api("/api/nickname", { method: "POST", body: { personId: person.id, nickname: input.value } });
        profileModal.classList.add("hidden");
        renderedKeys = {};
        await refreshSnapshot();
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    nicknameBox.append(input, save);
  }
  const actions = document.createElement("div");
  actions.className = "profile-actions";
  if (!friend && person.id !== currentUser.id) {
    const add=document.createElement("button");
    add.type="button";add.className="profile-btn primary";add.textContent="Add Friend";
    add.addEventListener("click",async()=>{try{await api("/api/friends/request",{method:"POST",body:{username:person.id}});add.textContent="Request Sent";add.disabled=true;await refreshSnapshot();}catch(error){add.textContent=error.message;}});
    actions.append(add);
  }
  if (friend) {
    const message = document.createElement("button");
    message.type = "button";
    message.className = "profile-btn primary";
    message.textContent = "Message";
    message.addEventListener("click", async () => {
      try {
        const result = await api("/api/chats/direct", { method: "POST", body: { friendId: friend.id } });
        activeChatId = result.chat.id;
        profileModal.classList.add("hidden");
        window.discardNavigate?.("messages");
        document.querySelector("#chatView").dataset.mobileChat = "open";
        await refreshSnapshot();
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "profile-btn";
    remove.textContent = "Unadd";
    remove.addEventListener("click", async () => {
      if (!confirm(`Remove ${friend.displayName} from both friends lists? This deletes your direct chat history here and on their device when both of you are online again.`)) return;
      try {
        await api("/api/friends/remove", { method: "POST", body: { friendId: friend.id } });
        profileModal.classList.add("hidden");
        await refreshSnapshot();
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    actions.append(message, remove);
  }
  if (person.id !== currentUser.id) {
    const mute = document.createElement("button");
    mute.type = "button";
    mute.className = "profile-btn";
    const muted = () => Boolean(currentUser.preferences?.mutedIds?.includes(person.id));
    mute.textContent = muted() ? "Unmute notifications" : "Mute notifications";
    mute.addEventListener("click", async () => {
      try {
        await setMuted(person.id, !muted());
        mute.textContent = muted() ? "Unmute notifications" : "Mute notifications";
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    actions.append(mute);
    if (state.friends[person.id]) {
      const chatId = directChatId(person.id);
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "profile-btn";
      const pinned = () => Boolean(currentUser.preferences?.pinnedIds?.includes(chatId));
      const label = () => { pin.textContent = pinned() ? "📌 Unpin" : "Pin"; pin.classList.toggle("pinned", pinned()); };
      label();
      pin.addEventListener("click", async () => {
        try {
          await setPinned(chatId, !pinned());
          label();
        } catch (error) {
          friendMessage.textContent = error.message;
        }
      });
      actions.append(pin);
    }
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "profile-btn";
  close.textContent = "Close";
  close.addEventListener("click", () => profileModal.classList.add("hidden"));
  actions.append(close);
  card.replaceChildren(avatar, name, handle, real, status, accountProgressCard(person.id===currentUser.id?accountPlaytime():personOf(person.id).playtime), nicknameBox, actions);
  profileModal.classList.remove("hidden");
}

function directPerson(chat) {
  return chat && !chat.isGroup ? chat.members.find(member => member.id !== currentUser.id) : null;
}

function chatFriendOnline(chat) {
  if(chat.isGroup)return false;
  const id=Object.keys(state?.friends||{}).find(id=>directChatId(id)===chat.id);
  return id?isOnline(id):false;
}
let chatPresenceSignature="";
function renderChatList() {
  chatPresenceSignature=JSON.stringify(snapshot.chats.map(c=>[c.id,chatFriendOnline(c)]));
  const filter = document.querySelector("#chatSearch").value.trim().toLowerCase();
  const chats = snapshot.chats
    .filter(chat => chat.name.toLowerCase().includes(filter))
    .sort((first, second) => Number(!!second.pinned) - Number(!!first.pinned) || (!first.pinned&&!second.pinned ? Number(chatFriendOnline(second))-Number(chatFriendOnline(first)):0) || (chatLastMessage(second)?.createdAt || 0) - (chatLastMessage(first)?.createdAt || 0));
  chatList.replaceChildren();
  const pending = snapshot.requests.filter(request => request.direction === "outgoing"
    && (request.user.displayName || request.user.username || "").toLowerCase().includes(filter));
  const pendingItems=[];
  pending.forEach(request => {
    const item = document.createElement("div");
    item.className = "chat-item";
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    const name = request.id === OFFICIAL_ID ? officialProfile.displayName : (request.user.displayName || "Friend request");
    setAvatar(avatar, name, request.user.avatar);
    const summary = document.createElement("span");
    summary.className = "chat-summary";
    const title = document.createElement("span");
    title.className = "chat-title";
    title.textContent = name;
    const preview = document.createElement("span");
    preview.className = "chat-preview";
    preview.textContent = requestStatus(request);
    summary.append(title, preview);
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "pending-request-cancel";
    cancel.textContent = "Delete";
    cancel.setAttribute("aria-label", `Delete friend request to ${name}`);
    cancel.addEventListener("click", () => cancelFriendRequest(request.id));
    item.append(avatar, summary, cancel);
    chatList.append(item);
  });
  if (!chats.length && !pending.length) {
    const empty = document.createElement("div");
    empty.className = "empty-list";
    empty.textContent = filter ? "No chats match your search." : "Add a friend or start a group chat.";
    chatList.append(empty);
    return;
  }

  chats.forEach(chat => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `chat-item${chat.id === activeChatId ? " active" : ""}${chat.pinned ? " pinned" : ""}`;
    button.setAttribute("aria-label", `Open chat ${chat.name}`);
    button.dataset.typingChat = chat.id;
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    setAvatar(avatar, chat.name, chat.avatar);
    if (!chat.isGroup) {
      const dot = document.createElement("span");
      const friendId = Object.keys(state?.friends || {}).find(id => directChatId(id) === chat.id);
      dot.className = `status-dot${(friendId ? isOnline(friendId) : chat.online) ? " online" : ""}`;
      if(friendId) dot.dataset.presenceFriend = friendId;
      avatar.append(dot);
    }
    const summary = document.createElement("span");
    summary.className = "chat-summary";
    const titleRow = document.createElement("span");
    titleRow.className = "chat-title-row";
    const title = document.createElement("span");
    title.className = "chat-title";
    title.textContent = (chat.pinned ? "📌 " : "") + chat.name;
    const time = document.createElement("span");
    time.className = "chat-time";
    time.textContent = chatLastMessage(chat) ? formatTime(chatLastMessage(chat).createdAt) : "";
    const preview = document.createElement("span");
    preview.className = "chat-preview";
    preview.textContent = (chatLastMessage(chat) && messagePreview(chatLastMessage(chat))) || (chat.isGroup ? "Group chat" : "Start a conversation");
    titleRow.append(title, time);
    const typingPreview = document.createElement("span");
    typingPreview.className = "chat-typing-preview"; typingPreview.hidden = true;
    summary.append(titleRow, preview, typingPreview);
    button.append(avatar, summary);
    if (chat.unread && chat.id !== activeChatId) {
      preview.classList.add("unread-text");
      const badge = document.createElement("span");
      badge.className = "unread-badge";
      badge.textContent = chat.unread > 99 ? "99+" : String(chat.unread);
      button.append(badge);
    }
    if (!chat.isGroup) {
      avatar.classList.add("clickable");
      avatar.title = "View profile";
      avatar.addEventListener("click", event => {
        event.stopPropagation();
        openProfile(directPerson(chat));
      });
    }
    button.addEventListener("click", () => {
      if (activeChatId !== chat.id) { stopTyping(); clearReply(); setPlusMenu(false); }
      activeChatId = chat.id;
      renderChatList();
      renderConversation();
      refreshSnapshot();
    });
  pendingItems.forEach(item=>chatList.append(item));
    chatList.append(button);
  });
  paintTyping();
}

function renderConversation() {
  if (typingLocal && typingLocal.chatId !== activeChatId) stopTyping();
  paintTyping();
  const chat = snapshot.chats.find(item => item.id === activeChatId);
  const header = document.querySelector("#conversationHeader");
  const composer = document.querySelector("#composerWrap");
  const welcome = document.querySelector("#welcomeEmpty");
  messageArea.classList.toggle("no-anim", chat?.id === renderedChatId);
  renderedChatId = chat?.id || null;
  if (replyingTo && replyingTo.chatId !== renderedChatId) clearReply();
  if (!chat) {
    groupManagement.classList.add("hidden");
    header.classList.add("hidden");
    messageArea.classList.add("hidden");
    composer.classList.add("hidden");
    welcome.classList.remove("hidden");
    return;
  }

  welcome.classList.add("hidden");
  header.classList.remove("hidden");
  messageArea.classList.remove("hidden");
  composer.classList.remove("hidden");
  document.querySelector("#conversationTitle").textContent = chat.name;
  setAvatar(document.querySelector("#conversationAvatar"), chat.name, chat.avatar);
  const headerTargets = [document.querySelector("#conversationAvatar"), document.querySelector("#conversationTitle")];
  headerTargets.forEach(element => {
    element.classList.toggle("clickable", !chat.isGroup);
    element.onclick = chat.isGroup ? null : () => openProfile(directPerson(chat));
  });
  document.querySelector("#conversationStatus").textContent = chat.isGroup ? `${chat.members.length} members` : `@${chat.username} · ${chat.online ? "Online" : "Offline"}`;
  conversationActions.replaceChildren();
  if (chat.members.length > 1) {
    const callButton = document.createElement("button"); callButton.type="button"; callButton.textContent=chat.isGroup?"Group call":"Call"; callButton.onclick=()=>discardCalls.start(chat.id); conversationActions.append(callButton);
  }
  if (chat.isGroup) {
    const manage = document.createElement("button");
    manage.type = "button";
    manage.textContent = `Members (${chat.members.length})`;
    manage.setAttribute("aria-expanded", String(!groupManagement.classList.contains("hidden")));
    manage.addEventListener("click", () => {
      groupManagement.classList.toggle("hidden");
      manage.setAttribute("aria-expanded", String(!groupManagement.classList.contains("hidden")));
      renderGroupManagement(chat);
    });
    const muteGroup = document.createElement("button");
    muteGroup.type = "button";
    const groupMuted = () => Boolean(currentUser.preferences?.mutedIds?.includes(chat.id));
    muteGroup.textContent = groupMuted() ? "Unmute" : "Mute";
    muteGroup.title = "Mute notifications for this group";
    muteGroup.addEventListener("click", async () => {
      try {
        await setMuted(chat.id, !groupMuted());
        muteGroup.textContent = groupMuted() ? "Unmute" : "Mute";
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    conversationActions.append(muteGroup, manage);
    renderGroupManagement(chat);
  } else {
    groupManagement.classList.add("hidden");
  }
  const pinChat = document.createElement("button");
  pinChat.type = "button";
  pinChat.textContent = chat.pinned ? "Unpin" : "Pin";
  pinChat.title = "Keep this chat at the top of your list";
  pinChat.addEventListener("click", async () => {
    try { await setPinned(chat.id, !chat.pinned); } catch (error) { friendMessage.textContent = error.message; }
  });
  conversationActions.append(pinChat);
  const closeChat = document.createElement("button");
  closeChat.type = "button";
  closeChat.className = "close-chat";
  closeChat.textContent = "×";
  closeChat.title = "Close chat";
  closeChat.setAttribute("aria-label", "Close chat");
  closeChat.addEventListener("click", () => {
    stopTyping(); clearReply();
    activeChatId = null;
    renderChatList();
    renderConversation();
  });
  conversationActions.append(closeChat);
  messageArea.replaceChildren();
  const divider = document.createElement("div");
  divider.className = "date-divider";
  divider.textContent = chat.isGroup ? `GROUP CHAT · ${chat.members.length} PEOPLE` : "DIRECT MESSAGE";
  messageArea.append(divider);

  const byId = new Map(chat.messages.map(item => [item.id, item]));
  let previousMessage = null;
  const visible = chat.messages.slice(-400);
  visible.forEach((message, visibleIndex) => {
    const grouped = Boolean(previousMessage) && previousMessage.sender === message.sender && !message.replyTo
      && Math.abs(new Date(message.createdAt) - new Date(previousMessage.createdAt)) < 5 * 60 * 1000;
    const following = visible[visibleIndex + 1];
    const lastInRun = !following || following.sender !== message.sender || Boolean(following.replyTo)
      || Math.abs(new Date(following.createdAt) - new Date(message.createdAt)) >= 5 * 60 * 1000;
    previousMessage = message;
    const mine = message.sender === currentUser.id;
    const senderInfo = chat.members.find(member => member.id === message.sender);
    const row = document.createElement("div");
    row.className = `message${mine ? " mine" : ""}${grouped ? " grouped" : ""}`;
    const senderName = mine ? "You" : (senderInfo?.displayName || "Former member");
    const avatar = document.createElement("span");
    avatar.className = "avatar message-avatar";
    setAvatar(avatar, mine ? (currentUser.displayName || currentUser.username) : senderName, mine ? currentUser.avatar : senderInfo?.avatar);
    if (mine || senderInfo) {
      avatar.classList.add("clickable");
      avatar.title = "View profile";
      avatar.addEventListener("click", () => openProfile(mine ? { id: currentUser.id, ...currentUser } : senderInfo));
    }
    const body = document.createElement("div");
    body.className = "message-body";
    const head = document.createElement("div");
    head.className = "message-head";
    const nameLabel = document.createElement("span");
    nameLabel.className = "message-sender";
    nameLabel.textContent = senderName;
    head.append(nameLabel);
    const handleName = mine ? currentUser.username : senderInfo?.username;
    if (handleName && handleName !== "unknown") head.append(handleSpan(handleName));
    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    if (message.replyTo) {
      const original = byId.get(message.replyTo);
      const quote = document.createElement("div");
      quote.className = "reply-quote";
      const quoteName = document.createElement("strong");
      const quoteText = document.createElement("span");
      if (original) {
        quoteName.textContent = original.sender === currentUser.id ? "You" : (chat.members.find(member => member.id === original.sender)?.displayName || "Former member");
        quoteText.textContent = messagePreview(original);
      } else {
        quoteName.textContent = "Reply";
        quoteText.textContent = "Original message is no longer available";
      }
      quote.append(quoteName, quoteText);
      bubble.append(quote);
    }
    if (message.image) {
      bubble.classList.add("has-image");
      const picture = document.createElement("img");
      picture.className = "message-image";
      picture.alt = "Shared image";
      picture.loading = "lazy";
      picture.decoding = "async";
      picture.src = message.image.url;
      picture.addEventListener("click", () => openLightbox(message.image.url));
      bubble.append(picture);
    }
    if (message.file) {
      bubble.classList.add("has-image");
      const card = document.createElement("button");
      card.type = "button";
      card.className = "file-card";
      card.title = "Download file";
      const icon = document.createElement("span");
      icon.className = "file-icon";
      icon.textContent = "📎";
      const fileInfo = document.createElement("span");
      const fileName = document.createElement("strong");
      fileName.textContent = message.file.name;
      const fileSize = document.createElement("small");
      fileSize.textContent = formatBytes(message.file.size);
      fileInfo.append(fileName, fileSize);
      card.append(icon, fileInfo);
      card.addEventListener("click", () => downloadFile(message.file));
      bubble.append(card);
    }
    if (message.text) {
      const text = document.createElement("span");
      text.textContent = message.text;
      bubble.append(text);
    }
    const meta = document.createElement("div");
    meta.className = "message-meta";
    const recipientIds = chat.members.filter(member => member.id !== currentUser.id).map(member => member.id);
    const recipientCount = recipientIds.length;
    const pendingIds = new Set(message.pending || []);
    const pendingCount = recipientIds.filter(id => pendingIds.has(id)).length;
    const deliveryStatus = !mine || !recipientCount
      ? ""
      : pendingCount
        ? ` · ${recipientCount - pendingCount}/${recipientCount} delivered · waiting for ${pendingCount}`
        : " · sent to everyone";
    const readCount = recipientIds.filter(id => message.readBy?.includes(id)).length;
    const readStatus = mine && recipientCount && !pendingCount && readCount
      ? (readCount === recipientCount ? " · Read ✓✓" : ` · Read by ${readCount}/${recipientCount}`)
      : "";
    if (lastInRun) meta.textContent = `${formatTime(message.createdAt)}${deliveryStatus}${readStatus}`;
    else meta.classList.add("meta-hover");
    const replyButton = document.createElement("button");
    replyButton.type = "button";
    replyButton.textContent = "Reply";
    replyButton.setAttribute("aria-label", "Reply to this message");
    replyButton.addEventListener("click", () => startReply(chat, message));
    meta.append(replyButton);
    const reactButton = document.createElement("button");
    reactButton.type = "button";
    reactButton.textContent = "React";
    reactButton.setAttribute("aria-label", "React to this message");
    reactButton.addEventListener("click", event => { event.stopPropagation(); openReactionPicker(reactButton, chat, message); });
    meta.append(reactButton);
    if (mine) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.setAttribute("aria-label", "Delete your message");
      deleteButton.addEventListener("click", async () => {
        try {
          await api(`/api/chats/${encodeURIComponent(chat.id)}/messages/${encodeURIComponent(message.id)}`, { method: "DELETE" });
          if (replyingTo?.id === message.id) clearReply();
          await refreshSnapshot();
        } catch (error) {
          friendMessage.textContent = error.message;
        }
      });
      meta.append(deleteButton);
    }
    const reactionRow = renderReactions(chat, message);
    const parts = grouped ? [bubble] : [head, bubble];
    if (reactionRow) parts.push(reactionRow);
    body.append(...parts, meta);
    row.append(avatar, body);
    messageArea.append(row);
  });
  messageArea.scrollTop = messageArea.scrollHeight;
  sendReadReceipts(state?.chats.find(item => item.id === chat.id));
}

async function toggleReaction(chat, message, emoji) {
  try {
    await api(`/api/chats/${encodeURIComponent(chat.id)}/messages/${encodeURIComponent(message.id)}/react`, { method: "POST", body: { emoji } });
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
}

function renderReactions(chat, message) {
  const entries = Object.entries(message.reactions || {}).filter(([, ids]) => ids.length);
  if (!entries.length) return null;
  const row = document.createElement("div");
  row.className = "reaction-row";
  entries.forEach(([emoji, ids]) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `reaction-chip${ids.includes(currentUser.id) ? " mine" : ""}`;
    chip.textContent = `${emoji} ${ids.length}`;
    const names = ids.map(id => id === currentUser.id ? "You" : (chat.members.find(member => member.id === id)?.displayName || "Former member"));
    chip.title = names.join(", ");
    chip.setAttribute("aria-label", `${emoji} reaction from ${names.join(", ")}`);
    chip.addEventListener("click", () => toggleReaction(chat, message, emoji));
    row.append(chip);
  });
  return row;
}

let reactionPopover = null;
function closeReactionPicker() {
  reactionPopover?.remove();
  reactionPopover = null;
}
document.addEventListener("click", event => { if (reactionPopover && !reactionPopover.contains(event.target)) closeReactionPicker(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeReactionPicker(); });

function openReactionPicker(anchor, chat, message) {
  const reopen = reactionPopover?.dataset.id === message.id;
  closeReactionPicker();
  if (reopen) return;
  const pop = document.createElement("div");
  pop.className = "reaction-picker";
  pop.dataset.id = message.id;
  const pick = emoji => { closeReactionPicker(); toggleReaction(chat, message, emoji); };
  const quick = document.createElement("div");
  quick.className = "reaction-quick";
  ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "🎉"].forEach(emoji => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = emoji;
    button.addEventListener("click", () => pick(emoji));
    quick.append(button);
  });
  const more = document.createElement("button");
  more.type = "button";
  more.className = "reaction-more";
  more.textContent = "＋";
  more.title = "More emoji";
  quick.append(more);
  const full = document.createElement("div");
  full.className = "reaction-full hidden";
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Search emoji";
  const grid = document.createElement("div");
  grid.className = "reaction-grid";
  const fill = () => {
    grid.replaceChildren(...window.discardEmoji.search(search.value).filter(item => reactionPattern.test(item.char)).slice(0, 120).map(item => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.char;
      button.title = `:${item.name}:`;
      button.addEventListener("click", () => pick(item.char));
      return button;
    }));
  };
  search.addEventListener("input", fill);
  more.addEventListener("click", () => { full.classList.toggle("hidden"); fill(); place(); if (!full.classList.contains("hidden")) search.focus(); });
  full.append(search, grid);
  pop.append(quick, full);
  document.body.append(pop);
  function place() {
    const rect = anchor.getBoundingClientRect();
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, rect.left - 20))}px`;
    const below = rect.bottom + 6 + pop.offsetHeight < window.innerHeight;
    pop.style.top = `${below ? rect.bottom + 6 : Math.max(8, rect.top - pop.offsetHeight - 6)}px`;
  }
  place();
  reactionPopover = pop;
}

function renderGroupManagement(chat) {
  groupMemberList.replaceChildren();
  const ownerId = chat.ownerId || chat.members[0]?.id;
  const isOwner = ownerId === currentUser.id;
  chat.members.forEach(member => {
    const row = document.createElement("div");
    row.className = "group-member";
    const label = document.createElement("span");
    label.className = "group-member-name clickable";
    label.title = "View profile";
    label.addEventListener("click", () => openProfile(member));
    label.textContent = `${member.displayName}${member.id === currentUser.id ? " (you)" : ""}${member.id === ownerId ? " · Owner" : ""}`;
    row.append(label);
    if(member.id!==currentUser.id&&!snapshot.friends.some(f=>f.id===member.id)){
      const add=document.createElement("button");
      add.type="button";add.textContent="Add Friend";add.className="profile-btn";
      add.addEventListener("click",async()=>{try{await api("/api/friends/request",{method:"POST",body:{username:member.id}});add.textContent="Request Sent";add.disabled=true;await refreshSnapshot();}catch(error){add.title=error.message;add.textContent=error.message;}});
      row.append(add);
    }
    if (isOwner && member.id !== currentUser.id) {
      const actions = document.createElement("span");
      actions.className = "group-member-actions";
      const transfer = document.createElement("button");
      transfer.type = "button";
      transfer.textContent = "Make owner";
      transfer.addEventListener("click", async () => {
        if (!confirm(`Transfer group ownership to ${member.displayName}?`)) return;
        try {
          await api(`/api/chats/${encodeURIComponent(chat.id)}/group`, { method: "POST", body: { action: "transfer", memberId: member.id } });
          await refreshSnapshot();
        } catch (error) {
          friendMessage.textContent = error.message;
        }
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "danger";
      remove.textContent = "Remove";
      remove.addEventListener("click", async () => {
        if (!confirm(`Remove ${member.displayName} from ${chat.name}?`)) return;
        try {
          await api(`/api/chats/${encodeURIComponent(chat.id)}/group`, { method: "POST", body: { action: "remove", memberId: member.id } });
          await refreshSnapshot();
        } catch (error) {
          friendMessage.textContent = error.message;
        }
      });
      actions.append(transfer, remove);
      row.append(actions);
    }
    groupMemberList.append(row);
  });
  const canAdd = chat.members.length < 50;
  const addableFriends = snapshot.friends.filter(friend => !chat.members.some(member => member.id === friend.id));
  groupAddMembers.classList.toggle("hidden", !isOwner);
  groupAddMemberChoices.replaceChildren();
  groupAddNote.textContent = "";
  groupAddButton.disabled = true;
  if (!canAdd) {
    groupAddNote.textContent = "Groups can have up to 50 people.";
  } else if (!addableFriends.length) {
    groupAddNote.textContent = snapshot.friends.length
      ? "All your friends are already in this group."
      : "Add friends first, then you can invite them here.";
  } else {
    addableFriends.forEach(friend => {
      const choice = document.createElement("label");
      choice.className = "member-choice";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = friend.id;
      checkbox.addEventListener("change", () => {
        groupAddButton.disabled = !groupAddMemberChoices.querySelector("input:checked");
      });
      const label = document.createElement("span");
      label.textContent = `${friend.displayName} (@${friend.username})`;
      choice.append(checkbox, label);
      groupAddMemberChoices.append(choice);
    });
  }
  groupAddMemberChoices.hidden = !canAdd || !addableFriends.length;
  groupAddNote.hidden = !groupAddNote.textContent;
  groupAddButton.hidden = !canAdd || !addableFriends.length;
  document.querySelector("#groupAvatarRow").classList.toggle("hidden", !isOwner);
  document.querySelector("#groupDeleteButton").classList.toggle("hidden", !isOwner);
  document.querySelector("#groupLeaveButton").classList.toggle("hidden", isOwner);
}

function openLightbox(url) {
  const box = document.querySelector("#lightbox");
  box.querySelector("img").src = url;
  box.classList.remove("hidden");
}

document.querySelector("#lightbox").addEventListener("click", event => {
  event.currentTarget.classList.add("hidden");
  event.currentTarget.querySelector("img").removeAttribute("src");
});

function addSectionTitle(container, text) {
  const heading = document.createElement("div");
  heading.className = "request-title";
  heading.textContent = text;
  container.append(heading);
}

async function cancelFriendRequest(requestId) {
  friendMessage.textContent = "";
  try {
    await api("/api/friends/cancel", { method: "POST", body: { requestId } });
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
}

function friendConnectionDetails(friend, now = Date.now()) {
  const entry = conns.get(friend.id);
  const lastSeenAgeMs = Number.isFinite(entry?.lastSeen) ? Math.max(0, now - entry.lastSeen) : null;
  const p2pConnected = Boolean(entry?.conn?.open && lastSeenAgeMs !== null && lastSeenAgeMs < onlineWindow);
  const online = isOnline(friend.id);
  return {
    online,
    p2pConnected,
    pingMs: p2pConnected && Number.isFinite(entry?.pingMs) ? Math.round(entry.pingMs) : null,
    serverPresence: !serverMode ? "P2P only" : serverPresence.has(friend.id)
      ? serverPresence.get(friend.id) ? "Online" : "Offline"
      : "Unknown",
    activity: online ? friendGame(friend.id) || friend.game || "Available" : "—",
    lastSeenAgeMs
  };
}

function formatFriendActivityAge(ageMs) {
  if (!Number.isFinite(ageMs)) return "No P2P history";
  if (ageMs < 5000) return "Just now";
  const seconds = Math.floor(ageMs / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

function renderFriends() {
  requestList.replaceChildren();
  const incoming = snapshot.requests.filter(request => request.direction === "incoming");
  const outgoing = snapshot.requests.filter(request => request.direction === "outgoing");
  if (incoming.length || outgoing.length) {
    addSectionTitle(requestList, "Friend requests");
    incoming.forEach(request => {
      const row = document.createElement("div");
      row.className = "social-item";
      const name = document.createElement("span");
      name.className = "social-name";
      name.textContent = request.user.displayName;
      name.append(handleSpan(request.user.username));
      const actions = document.createElement("span");
      actions.className = "request-actions";
      for (const [label, accept] of [["Accept", true], ["Decline", false]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", async () => {
          try {
            await api("/api/friends/respond", { method: "POST", body: { requestId: request.id, accept } });
            await refreshSnapshot();
          } catch (error) {
            friendMessage.textContent = error.message;
          }
        });
        actions.append(button);
      }
      row.append(name, actions);
      requestList.append(row);
    });
    outgoing.forEach(request => {
      const row = document.createElement("div");
      row.className = "social-item social-name";
      row.textContent = `${request.user.displayName} · ${requestStatus(request)} `;
      row.append(handleSpan(request.user.username));
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Cancel";
      cancel.setAttribute("aria-label", `Cancel friend request to ${request.user.displayName}`);
      cancel.addEventListener("click", () => cancelFriendRequest(request.id));
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Retry";
      retry.disabled = !!request.delivered;
      retry.addEventListener("click", async () => { try { const result = await api("/api/friends/retry", { method: "POST", body: { requestId: request.id } }); friendMessage.textContent = result.message; await refreshSnapshot(); } catch (error) { friendMessage.textContent = error.message; } });
      row.append(retry, cancel);
      requestList.append(row);
    });
  }

  friendsList.replaceChildren();
  if (!snapshot.friends.length) {
    const empty = document.createElement("div");
    empty.className = "empty-list";
    empty.textContent = serverMode && friendsLoadStatus !== "ready" ? (friendsLoadStatus === "error" ? "Friends could not load. Tap Retry to reconnect." : "Loading friends from server…") : "No friends yet. Add someone with their friend code.";
    if (serverMode && friendsLoadStatus !== "ready") {
      empty.setAttribute("role","status");
      const retry = document.createElement("button");
      retry.type = "button"; retry.textContent = "Retry";
      retry.addEventListener("click", () => { void refreshSnapshot(); });
      empty.append(document.createElement("br"),retry);
    }
    friendsList.append(empty);
    window.discardFriendsPageRefresh?.();
    return;
  }
  addSectionTitle(friendsList, "Your friends");
  snapshot.friends.forEach(friend => {
    const row = document.createElement("article");
    row.className = "social-item friend-card";
    row.dataset.friendId = friend.id;
    const top = document.createElement("div");
    top.className = "friend-card-top";
    const profile = document.createElement("button");
    profile.type = "button";
    profile.className = "friend-profile-button";
    profile.setAttribute("aria-label", `View ${friend.displayName}'s profile`);
    profile.addEventListener("click", () => openProfile(friend));
    const avatar = document.createElement("span");
    avatar.className = "avatar friend-avatar";
    setAvatar(avatar, friend.displayName || friend.username, friend.avatar);
    const dot = document.createElement("span");
    dot.className = "status-dot friend-avatar-status";
    avatar.append(dot);
    const copy = document.createElement("span");
    copy.className = "friend-card-copy";
    const name = document.createElement("strong");
    name.className = "friend-card-name";
    name.textContent = friend.displayName || friend.username;
    const handle = document.createElement("small");
    handle.className = "friend-card-handle";
    handle.textContent = `@${friend.username}`;
    copy.append(name, handle);
    profile.append(avatar, copy);
    const actions = document.createElement("div");
    actions.className = "friend-card-actions";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "friend-message-button";
    button.textContent = "Message";
    button.addEventListener("click", async () => {
      try {
        const result = await api("/api/chats/direct", { method: "POST", body: { friendId: friend.id } });
        activeChatId = result.chat.id;
        window.discardNavigate?.("messages");
        document.querySelector("#chatView").dataset.mobileChat = "open";
        await refreshSnapshot();
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "friend-remove-button";
    remove.textContent = "Unadd";
    remove.addEventListener("click", async () => {
      if (!confirm(`Remove ${friend.displayName} from both friends lists? This deletes your direct chat history here and on their device when both of you are online again.`)) return;
      try {
        await api("/api/friends/remove", { method: "POST", body: { friendId: friend.id } });
        await refreshSnapshot();
      } catch (error) {
        friendMessage.textContent = error.message;
      }
    });
    actions.append(button, remove);
    const metrics = document.createElement("div");
    metrics.className = "friend-card-metrics";
    for (const [key, label] of [
      ["presence", "Presence"], ["p2p", "Peer connection"], ["ping", "Ping"],
      ["activity", "Activity"], ["server", "Server presence"], ["lastSeen", "Last P2P activity"]
    ]) {
      const metric = document.createElement("div");
      metric.className = "friend-card-metric";
      const caption = document.createElement("span");
      caption.className = "friend-card-metric-label";
      caption.textContent = label;
      const value = document.createElement("strong");
      value.className = "friend-card-metric-value";
      value.dataset.friendMetric = key;
      value.textContent = "—";
      metric.append(caption, value);
      metrics.append(metric);
    }
    top.append(profile, actions);
    row.append(top, metrics);
    friendsList.append(row);
  });
  window.discardFriendsPageRefresh?.();
}

function renderMemberChoices() {
  memberChoices.replaceChildren();
  if (!snapshot.friends.length) {
    const empty = document.createElement("div");
    empty.className = "empty-list";
    empty.textContent = "Add friends before making a group.";
    memberChoices.append(empty);
    return;
  }
  snapshot.friends.forEach(friend => {
    const label = document.createElement("label");
    label.className = "member-choice";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "memberId";
    checkbox.value = friend.id;
    const name = document.createElement("span");
    name.textContent = friend.displayName;
    name.append(handleSpan(friend.username));
    label.append(checkbox, name);
    memberChoices.append(label);
  });
}

function formatTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}

const themeAccents = { meadow: "#245c48", dark: "#4f9d7f", midnight: "#83c9a3", rose: "#9c506f", ocean: "#277985", contrast: "#111111" };
function cursorSvg(style, color, size, finish = "clean") {
  const rgb = color.match(/[0-9a-f]{2}/gi)?.slice(0,3).map(x => parseInt(x,16)) || [135,185,240];
  const tone = (f) => "#" + rgb.map(x => Math.min(255, Math.max(0, Math.round(x*f))).toString(16).padStart(2,"0")).join("");
  const bright = "#" + rgb.map(x => Math.round(x + (255-x)*.4).toString(16).padStart(2,"0")).join("");
  const dark = tone(.56), rim = "#11182a", back = backgroundLuminance(color) > .7 ? "#152035" : "#f6faff";
  const ink = finish === "neon" ? color : finish === "glossy" ? "url(#shine)" : color;
  const fill = finish === "neon" ? "#10182b" : finish === "glossy" ? "url(#shine)" : color;
  const border = finish === "neon" ? bright : (backgroundLuminance(color) > .66 ? rim : back);
  const sw = finish === "neon" ? 2.6 : 1.7;
  const defs = "<defs><linearGradient id='shine' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='" + bright + "'/><stop offset='.47' stop-color='" + color + "'/><stop offset='1' stop-color='" + dark + "'/></linearGradient></defs>";
  const path = (d, attrs="") => "<path d='" + d + "' fill='" + fill + "' stroke='" + border + "' stroke-width='" + sw + "' stroke-linejoin='round' stroke-linecap='round' " + attrs + "/>";
  const shine = finish === "glossy" ? "<path d='M6 6L8.2 22' stroke='#ffffff9d' stroke-width='1.4' stroke-linecap='round'/>" : "";
  const classic = "M3 2.5V27l6.4-6.5 4.8 9.4 4.6-2.2-4.7-9.3 10.4-1.2Z";
  const shapes = {
    system: path(classic),
    classic: path(classic) + shine,
    arrow: path("M4 3.5 27.5 15 17 18.2l4.2 9.8-5 2.1-4.4-10L5 26Z"),
    pixel: "<path d='M3 2h5v5h4v4h5v5h6v5h-9v9H9v-9H5v-5H3Z' fill='" + fill + "' stroke='" + border + "' stroke-width='1.5' stroke-linejoin='miter'/>",
    crosshair: "<circle cx='16' cy='16' r='9' fill='none' stroke='" + border + "' stroke-width='4.6'/><circle cx='16' cy='16' r='9' fill='none' stroke='" + color + "' stroke-width='2.4'/><path d='M16 1v8m0 14v8M1 16h8m14 0h8' fill='none' stroke='" + border + "' stroke-width='4.6'/><path d='M16 1v8m0 14v8M1 16h8m14 0h8' fill='none' stroke='" + color + "' stroke-width='2.4'/><circle cx='16' cy='16' r='2.1' fill='" + bright + "'/>",
    ring: "<circle cx='16' cy='16' r='11' fill='none' stroke='" + border + "' stroke-width='5'/><circle cx='16' cy='16' r='11' fill='none' stroke='" + color + "' stroke-width='3'/><circle cx='16' cy='16' r='2.3' fill='" + bright + "'/>",
    dot: "<circle cx='16' cy='16' r='7.6' fill='" + fill + "' stroke='" + border + "' stroke-width='2'/><circle cx='13.7' cy='13' r='2' fill='#ffffffab'/>",
    sparkle: path("M16 1.5 19.7 12.2 30.5 16 19.7 19.7 16 30.5 12.3 19.7 1.5 16 12.3 12.2Z") + "<path d='M25.8 3v6M22.8 6h6' stroke='" + bright + "' stroke-width='1.7'/>",
    star: path("M16 1.8 20.3 11.3 30.7 12.6 23 19.7 25.4 30.3 16 24.8 6.6 30.3 9 19.7 1.3 12.6 11.7 11.3Z"),
    heart: path("M16 29S2.6 21 2.6 10.6C2.6 2.1 12 1.5 16 8c4-6.5 13.4-5.9 13.4 2.6C29.4 21 16 29 16 29Z"),
    diamond: path("M16 1.7 30.2 16 16 30.3 1.8 16Z") + (finish==="glossy" ? "<path d='M16 4 27 16H5Z' fill='#ffffff49'/>" : ""),
    paw: "<g fill='" + fill + "' stroke='" + border + "' stroke-width='1.5'><ellipse cx='16' cy='22' rx='8' ry='6'/><ellipse cx='6.1' cy='14' rx='3' ry='3.8'/><ellipse cx='12' cy='7.2' rx='3' ry='4'/><ellipse cx='20' cy='7.2' rx='3' ry='4'/><ellipse cx='25.9' cy='14' rx='3' ry='3.8'/></g>",
    bolt: path("M19.4 1.5 6.6 18.3h9.3L13 30.6l13.1-18.8h-9.3Z"),
    moon: path("M21.9 2.5A13.6 13.6 0 1 0 29.1 25 13 13 0 0 1 21.9 2.5Z"),
    hand: "<path d='M10 29.7 3.6 18.9Q1.5 15 4.9 13.8q2-.7 4.2 2.8V6q0-3 2.8-3t2.8 3v8-4q0-2.5 2.5-2.5t2.5 2.5v4-2q0-2.5 2.5-2.5t2.5 2.5v4q0-2.3 2.3-2.3t2.3 2.3v8l-4.6 7.7Z' fill='" + fill + "' stroke='" + border + "' stroke-width='" + sw + "' stroke-linejoin='round'/>"
  };
  // Every style uses a consistent 32-unit artboard so size changes preserve its proportions.
  return "<svg xmlns='http://www.w3.org/2000/svg' width='" + size + "' height='" + size + "' viewBox='0 0 32 32'>" + defs + (shapes[style] || shapes.classic) + "</svg>";
}
function cursorCssUrl(style, color, size, finish = "clean") {
  if (style === "system") return "auto";
  const icon = cursorSvg(style, color, size, finish);
  const url = "data:image/svg+xml;base64," + btoa(icon);
  const isArrow = ["classic","arrow","pixel"].includes(style);
  const hotspot = isArrow ? Math.max(0,Math.round(size * 2.7/32)) : style==="hand" ? Math.round(size*12/32) : Math.round(size/2);
  return 'url("' + url + '") ' + hotspot + " " + (style==="hand" ? Math.round(size*3/32) : hotspot) + ", " + (style==="hand" ? "pointer" : "auto");
}
const cursorGalleryStyles = [
  ["classic","Classic"],["arrow","Sleek"],["pixel","Pixel"],["crosshair","Crosshair"],
  ["ring","Ring"],["dot","Minimal"],["sparkle","Sparkle"],["star","Star"],
  ["heart","Heart"],["diamond","Gem"],["paw","Paw"],["bolt","Bolt"],["moon","Moon"],["system","System"]
];
function updateCursorGallery(preferences, color) {
  const grid = document.querySelector("#cursorStyleGallery");
  if (!grid) return;
  if (!grid.children.length) for (const [style,name] of cursorGalleryStyles) {
    const button=document.createElement("button");
    button.type="button";button.className="cursor-style-card";button.dataset.cursorChoice=style;
    const art=document.createElement("span");art.className="cursor-style-art";
    const title=document.createElement("span");title.className="cursor-style-name";title.textContent=name;
    button.append(art,title);button.setAttribute("aria-label","Choose "+name+" cursor");grid.append(button);
  }
  for (const button of grid.children) {
    const style=button.dataset.cursorChoice;
    button.querySelector(".cursor-style-art").innerHTML=cursorSvg(style,color,45,preferences.cursorFinish);
    button.classList.toggle("selected",preferences.cursorStyle===style);
    button.setAttribute("aria-pressed",String(preferences.cursorStyle===style));
  }
}
const particleGlyphs = {
  sparkle: ["✦", "✧", "✳"], heart: ["♥", "♡"], bubble: ["○", "◦", "●"], leaf: ["❧", "✿"],
  star: ["★", "☆", "✯"], confetti: ["■", "▰", "●", "▲"], snow: ["❄", "❅", "❆"], music: ["♪", "♫", "♬"], flame: ["✹", "✺", "•"]
};
const particlePhysics = { leaf: { fall: 40, spin: 220 }, snow: { fall: 50, spin: 120 }, confetti: { fall: 45, spin: 300 }, flame: { fall: -30, spin: 40 }, bubble: { fall: -35, spin: 0 }, music: { fall: -25, spin: 30 } };

function applyPreferences(input) {
  const themes = ["meadow", "dark", "midnight", "rose", "ocean", "contrast", "custom"];
  const preferences = {
    ...defaultPreferences,
    ...input,
    theme: themes.includes(input.theme) ? input.theme : defaultPreferences.theme,
    accent: typeof input.accent === "string" && /^#[0-9a-f]{6}$/i.test(input.accent) ? input.accent : defaultPreferences.accent,
    ...sanitizeBackgroundPreferences(input, defaultPreferences),
    ...sanitizeEffectPreferences({ ...defaultPreferences, ...input }, defaultPreferences)
  };
  const rootElement = document.documentElement;
  rootElement.dataset.theme = preferences.theme;
  const customBackground = preferences.theme === "custom";
  const pageBackground = buildBackground(preferences);
  const speeds = { slow: "46s", medium: "24s", fast: "10s" };
  const animated = customBackground && preferences.backgroundAnimated && preferences.backgroundStyle !== "solid";
  rootElement.style.setProperty("--paper", customBackground ? preferences.backgroundColor : "");
  rootElement.style.setProperty("--page-background", customBackground ? pageBackground : "");
  rootElement.style.setProperty("--preview-bg", pageBackground);
  rootElement.style.setProperty("--bg-speed", speeds[preferences.backgroundSpeed]);
  rootElement.style.setProperty("--panel-alpha", `${preferences.panelOpacity}%`);
  rootElement.style.setProperty("--panel-alpha-n", String(preferences.panelOpacity));
  rootElement.style.setProperty("--panel-blur", `${preferences.panelBlur}px`);
  rootElement.dataset.bgAnim = animated ? "on" : "off";
  // Clear the override first so the theme's own --line is read, then blend it toward the text color.
  rootElement.style.removeProperty("--line");
  const themeLine = getComputedStyle(rootElement).getPropertyValue("--line").trim();
  if (preferences.borderStrength > 0 && themeLine) {
    rootElement.style.setProperty("--line", `color-mix(in srgb, ${themeLine}, var(--ink) ${preferences.borderStrength}%)`);
  }
  document.querySelector("#borderStrengthOut").textContent = `${preferences.borderStrength}%`;
  const usedColors = [preferences.backgroundColor];
  if (preferences.backgroundStyle !== "solid") usedColors.push(preferences.backgroundEndColor);
  if (preferences.backgroundStyle === "mesh" || (preferences.backgroundMidEnabled && preferences.backgroundStyle !== "solid")) usedColors.push(preferences.backgroundMidColor);
  const tone = usedColors.reduce((sum, color) => sum + backgroundLuminance(color), 0) / usedColors.length;
  rootElement.dataset.customTone = preferences.backgroundTone === "auto" ? (tone < 0.32 ? "dark" : "light") : (preferences.backgroundTone === "dark" ? "dark" : "light");
  rootElement.dataset.cursor = preferences.cursorEnabled ? "on" : "off";
  rootElement.dataset.compact = preferences.compact ? "on" : "off";
  rootElement.dataset.fontSize = preferences.fontSize;
  rootElement.dataset.bubbles = preferences.bubbleShape;
  rootElement.style.setProperty("--accent", preferences.accent);
  rootElement.style.setProperty("--accent-ink", backgroundLuminance(preferences.accent) > 0.35 ? "#111513" : "#ffffff");
  const cursorColor = preferences.cursorColorMode === "custom" ? preferences.cursorColor : preferences.accent;
  const cursorValue = cursorCssUrl(preferences.cursorStyle,cursorColor,preferences.cursorSize,preferences.cursorFinish);
  rootElement.style.setProperty("--custom-cursor",cursorValue);
  rootElement.style.setProperty("--custom-cursor-link",preferences.cursorStyle === "system" ? "pointer" : cursorCssUrl(["classic","arrow","pixel"].includes(preferences.cursorStyle) ? "hand" : preferences.cursorStyle,cursorColor,preferences.cursorSize,preferences.cursorFinish));
  const preview = document.querySelector("#cursorLivePreview");
  if(preview){preview.style.cursor=preferences.cursorEnabled?cursorValue:"auto";preview.setAttribute("aria-label","Preview "+preferences.cursorStyle+" cursor at "+preferences.cursorSize+" pixels");}
  const previewIcon=document.querySelector("#cursorPreviewIcon");
  if(previewIcon)previewIcon.innerHTML=cursorSvg(preferences.cursorStyle,cursorColor,56,preferences.cursorFinish);
  updateCursorGallery(preferences,cursorColor);
  document.querySelectorAll("[data-cursor-preset]").forEach(button=>button.classList.toggle("selected",preferences.cursorColorMode==="custom"&&button.dataset.cursorPreset.toLowerCase()===cursorColor.toLowerCase()));
  document.querySelectorAll("[data-cursor-size]").forEach(button=>button.classList.toggle("selected",Number(button.dataset.cursorSize)===preferences.cursorSize));
  document.querySelectorAll("[data-cursor-row]").forEach(row => { row.hidden = !preferences.cursorEnabled; });
  document.querySelectorAll("[data-particle-row]").forEach(row => { row.hidden = !preferences.particlesEnabled; });
  document.querySelectorAll("[data-cursor-color-row]").forEach(row => { row.hidden = preferences.cursorColorMode !== "custom"; });
  document.querySelectorAll("[data-particle-color-row]").forEach(row => { row.hidden = preferences.particleColorMode !== "custom"; });
  document.querySelector("#cursorSizeOut").textContent = `${preferences.cursorSize}px`;
  document.querySelector("#particleCountOut").textContent = String(preferences.particleCount);
  document.querySelector("#particleSizeOut").textContent = `${preferences.particleSize}px`;
  for (const [key, control] of Object.entries(settingControls)) control.value = typeof preferences[key] === "boolean" ? "on" : preferences[key];
  settingControls.cursorEnabled.checked = preferences.cursorEnabled;
  settingControls.particlesEnabled.checked = preferences.particlesEnabled;
  settingControls.particleTrail.checked = preferences.particleTrail;
  settingControls.compact.checked = preferences.compact;
  settingControls.tabDisguise.checked = preferences.tabDisguise;
  settingControls.disguiseTarget.value = preferences.disguiseTarget;
  settingControls.notifications.checked = preferences.notifications;
  document.querySelector("#customThemeControls").classList.toggle("hidden", !customBackground);
  const gradient = preferences.backgroundStyle !== "solid";
  document.querySelectorAll("#customThemeControls [data-gradient-row]").forEach(row => { row.hidden = !gradient; });
  document.querySelectorAll("#customThemeControls [data-angle-row]").forEach(row => { row.hidden = !["linear", "conic"].includes(preferences.backgroundStyle); });
  document.querySelector("#backgroundAngleOut").textContent = `${preferences.backgroundAngle}°`;
  document.querySelector("#panelOpacityOut").textContent = `${preferences.panelOpacity}%`;
  document.querySelector("#panelBlurOut").textContent = `${preferences.panelBlur}px`;
  settingControls.backgroundMidEnabled.checked = preferences.backgroundMidEnabled;
  settingControls.backgroundAnimated.checked = preferences.backgroundAnimated;
  document.querySelectorAll("#themePresets .theme-preset").forEach(button => {
    const preset = themePresets[Number(button.dataset.index)];
    button.classList.toggle("active", presetPreferences(preset).backgroundColor === preferences.backgroundColor && presetPreferences(preset).backgroundEndColor === preferences.backgroundEndColor && presetPreferences(preset).backgroundStyle === preferences.backgroundStyle);
  });
  applyTabDisguise(preferences.tabDisguise, true, preferences.disguiseTarget);
}

function currentPreferences() {
  return {
    theme: settingControls.theme.value,
    accent: settingControls.accent.value,
    cursorEnabled: settingControls.cursorEnabled.checked,
    cursorStyle: settingControls.cursorStyle.value,
    cursorFinish: settingControls.cursorFinish.value,
    particlesEnabled: settingControls.particlesEnabled.checked,
    particleStyle: settingControls.particleStyle.value,
    cursorColorMode: settingControls.cursorColorMode.value,
    cursorColor: settingControls.cursorColor.value,
    cursorSize: Number(settingControls.cursorSize.value),
    particleColorMode: settingControls.particleColorMode.value,
    particleColor: settingControls.particleColor.value,
    particleCount: Number(settingControls.particleCount.value),
    particleSize: Number(settingControls.particleSize.value),
    particleTrail: settingControls.particleTrail.checked,
    fontSize: settingControls.fontSize.value,
    bubbleShape: settingControls.bubbleShape.value,
    compact: settingControls.compact.checked,
    tabDisguise: settingControls.tabDisguise.checked,
    disguiseTarget: settingControls.disguiseTarget.value,
    notifications: settingControls.notifications.checked,
    backgroundStyle: settingControls.backgroundStyle.value,
    backgroundColor: settingControls.backgroundColor.value,
    backgroundEndColor: settingControls.backgroundEndColor.value,
    backgroundMidColor: settingControls.backgroundMidColor.value,
    backgroundMidEnabled: settingControls.backgroundMidEnabled.checked,
    backgroundAngle: Number(settingControls.backgroundAngle.value),
    backgroundAnimated: settingControls.backgroundAnimated.checked,
    backgroundSpeed: settingControls.backgroundSpeed.value,
    backgroundTone: settingControls.backgroundTone.value,
    panelOpacity: Number(settingControls.panelOpacity.value),
    panelBlur: Number(settingControls.panelBlur.value),
    borderStrength: Number(settingControls.borderStrength.value)
  };
}

function savePreferences() {
  const preferences = currentPreferences();
  currentUser.preferences = preferences;
  applyPreferences(preferences);
  settingsStatus.textContent = "Saving...";
  window.clearTimeout(preferenceSaveTimer);
  preferenceSaveTimer = window.setTimeout(async () => {
    try {
      const result = await api("/api/preferences", { method: "PATCH", body: { preferences } });
      currentUser.preferences = result.preferences;
      settingsStatus.textContent = "Saved to your account";
    } catch (error) {
      settingsStatus.textContent = error.message;
    }
  }, 250);
}

function presetPreferences(preset) {
  return {
    backgroundStyle: preset.style,
    backgroundColor: preset.c1,
    backgroundEndColor: preset.c2 || preset.c1,
    backgroundMidColor: preset.mid || defaultPreferences.backgroundMidColor,
    backgroundMidEnabled: Boolean(preset.midOn),
    backgroundAngle: preset.angle ?? 135,
    backgroundAnimated: Boolean(preset.animated)
  };
}

function pushThemeChange(changes, note) {
  const next = { ...currentPreferences(), theme: "custom", ...changes };
  const clean = { ...next, ...sanitizeBackgroundPreferences(next, defaultPreferences) };
  if (typeof changes.accent === "string") clean.accent = changes.accent;
  for (const [key, control] of Object.entries(settingControls)) {
    if (key in clean && control.type !== "checkbox") control.value = clean[key];
    else if (key in clean) control.checked = Boolean(clean[key]);
  }
  savePreferences();
  if (note) document.querySelector("#themeNote").textContent = note;
}

function buildThemePresets() {
  const container = document.querySelector("#themePresets");
  themePresets.forEach((preset, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-preset";
    button.dataset.index = String(index);
    button.title = `${preset.name} theme`;
    button.setAttribute("role", "listitem");
    button.style.background = buildBackground({ ...defaultPreferences, ...presetPreferences(preset) });
    button.innerHTML = `<span>${preset.name}</span>`;
    button.addEventListener("click", () => pushThemeChange({ ...presetPreferences(preset), accent: preset.accent }, `${preset.name} applied.`));
    container.append(button);
  });
}
buildThemePresets();

const themeCodePrefix = "dsc-theme:";
const themeCodeKeys = ["accent", "backgroundStyle", "backgroundColor", "backgroundEndColor", "backgroundMidColor", "backgroundMidEnabled", "backgroundAngle", "backgroundAnimated", "backgroundSpeed", "backgroundTone", "panelOpacity", "panelBlur", "borderStrength"];
const shortThemeKey = "dsc-short-themes";
const builtInThemes = {
  "586500": { accent: "#5865f2", backgroundStyle: "linear", backgroundColor: "#0b0d2e", backgroundEndColor: "#2b2f8f", backgroundAngle: 160, backgroundTone: "dark", panelOpacity: 70, panelBlur: 14, borderStrength: 40 }
};

function shortThemes() {
  try { return JSON.parse(localStorage.getItem(shortThemeKey) || "{}"); } catch { return {}; }
}

function makeShortCode(data) {
  const saved = shortThemes();
  const json = JSON.stringify(data);
  const existing = Object.keys(saved).find(key => JSON.stringify(saved[key]) === json);
  if (existing) return existing;
  let code;
  do code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)); while (saved[code] || builtInThemes[code]);
  saved[code] = data;
  try { localStorage.setItem(shortThemeKey, JSON.stringify(saved)); } catch {}
  return code;
}

function randomPalette() {
  const hue = Math.floor(Math.random() * 360);
  const toHex = (h, s, l) => {
    const a = s * Math.min(l, 1 - l);
    const channel = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  };
  const dark = Math.random() < 0.5;
  const l = dark ? 0.16 : 0.88;
  const spread = 30 + Math.random() * 60;
  return {
    backgroundColor: toHex(hue, 0.55, l),
    backgroundEndColor: toHex((hue + spread) % 360, 0.6, dark ? 0.26 : 0.8),
    backgroundMidColor: toHex((hue + spread * 2) % 360, 0.65, dark ? 0.34 : 0.84),
    accent: toHex((hue + 180) % 360, 0.6, dark ? 0.72 : 0.34)
  };
}

document.querySelector("#themeShuffle").addEventListener("click", () => {
  const style = backgroundStyles[1 + Math.floor(Math.random() * (backgroundStyles.length - 1))];
  pushThemeChange({ ...randomPalette(), backgroundStyle: style, backgroundAngle: Math.floor(Math.random() * 72) * 5, backgroundMidEnabled: Math.random() < 0.5 }, "Shuffled. Press again for another.");
});
document.querySelector("#themeSwap").addEventListener("click", () => {
  const now = currentPreferences();
  pushThemeChange({ backgroundColor: now.backgroundEndColor, backgroundEndColor: now.backgroundColor }, "Colors swapped.");
});
document.querySelector("#themeReset").addEventListener("click", () => {
  pushThemeChange({ ...Object.fromEntries(Object.entries(defaultPreferences).filter(([key]) => key.startsWith("background") || key.startsWith("panel"))), accent: themeAccents.meadow }, "Custom theme reset.");
});
document.querySelector("#themeCopy").addEventListener("click", async () => {
  const now = currentPreferences();
  const data = Object.fromEntries(themeCodeKeys.map(key => [key, now[key]]));
  const code = makeShortCode(data);
  try {
    await navigator.clipboard.writeText(code);
    document.querySelector("#themeNote").textContent = `Theme code ${code} copied. Short codes work in this browser; long codes (dsc-theme:...) still paste anywhere.`;
  } catch {
    window.prompt("Copy your theme code:", code);
  }
});
document.querySelector("#themePaste").addEventListener("click", () => {
  const code = window.prompt("Paste a theme code:");
  if (!code) return;
  try {
    const trimmed = code.trim();
    let data;
    if (/^\d{6}$/.test(trimmed)) {
      data = builtInThemes[trimmed] || shortThemes()[trimmed];
      if (!data) throw new Error("unknown code");
    } else {
      if (!trimmed.startsWith(themeCodePrefix)) throw new Error("bad prefix");
      data = JSON.parse(atob(trimmed.slice(themeCodePrefix.length)));
    }
    const changes = { ...sanitizeBackgroundPreferences(data, defaultPreferences) };
    if (typeof data.accent === "string" && /^#[0-9a-f]{6}$/i.test(data.accent)) changes.accent = data.accent;
    pushThemeChange(changes, "Theme code applied.");
  } catch {
    document.querySelector("#themeNote").textContent = "That doesn't look like a valid theme code.";
  }
});

document.querySelector("#cursorStyleGallery")?.addEventListener("click", event => {
  const button=event.target.closest("[data-cursor-choice]");
  if(!button)return;
  settingControls.cursorStyle.value=button.dataset.cursorChoice;
  settingControls.cursorEnabled.checked=button.dataset.cursorChoice!=="system";
  savePreferences();
});
document.querySelectorAll("[data-cursor-preset]").forEach(button => button.addEventListener("click", () => {
  settingControls.cursorEnabled.checked = true;
  settingControls.cursorColorMode.value = "custom";
  settingControls.cursorColor.value = button.dataset.cursorPreset;
  if (settingControls.cursorStyle.value === "system") settingControls.cursorStyle.value = "classic";
  savePreferences();
}));
document.querySelectorAll("[data-cursor-size]").forEach(button => button.addEventListener("click", () => {
  settingControls.cursorEnabled.checked = true;
  settingControls.cursorSize.value = button.dataset.cursorSize;
  savePreferences();
}));
["backgroundColor", "backgroundEndColor", "backgroundMidColor", "backgroundAngle", "panelOpacity", "panelBlur", "borderStrength", "cursorColor", "cursorSize", "particleColor", "particleCount", "particleSize"].forEach(key => {
  settingControls[key].addEventListener("input", () => savePreferences());
});

settingControls.notifications.addEventListener("change", () => {
  if (settingControls.notifications.checked && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
});
Object.values(settingControls).forEach(control => control.addEventListener("change", event => {
  if (event.currentTarget === settingControls.theme) {
    settingControls.accent.value = themeAccents[settingControls.theme.value] || themeAccents.meadow;
  }
  savePreferences();
}));

document.querySelector("#settingsToggle").addEventListener("click", () => {
  newChatForm.classList.add("hidden");
  settingsPanel.classList.toggle("hidden");
  if (!settingsPanel.classList.contains("hidden") && currentUser?.preferences) applyPreferences(currentUser.preferences);
});

const updateLogModal = document.querySelector("#updateLogModal");
document.querySelector("#updateLogList").replaceChildren(...UPDATE_LOG.map(entry => {
  const section = document.createElement("div");
  const title = document.createElement("h4");
  title.textContent = `Version ${entry.version}`;
  const list = document.createElement("ul");
  entry.notes.forEach(note => { const item = document.createElement("li"); item.textContent = note; list.append(item); });
  section.className = "release-entry"; if (entry.version === APP_VERSION) { section.classList.add("release-current"); title.textContent += " · Latest"; } section.append(title, list);
  return section;
}));
document.querySelector("#updateLogOpen").addEventListener("click", () => updateLogModal.classList.remove("hidden"));
document.querySelector("#versionNote").addEventListener("click", () => updateLogModal.classList.remove("hidden"));
document.querySelector("#authUpdateLog").addEventListener("click", () => updateLogModal.classList.remove("hidden"));
document.querySelector("#updateLogClose").addEventListener("click", () => updateLogModal.classList.add("hidden"));
updateLogModal.addEventListener("click", event => { if (event.target === updateLogModal) updateLogModal.classList.add("hidden"); });
document.querySelector("#settingsClose").addEventListener("click", () => settingsPanel.classList.add("hidden"));

function particleColor(prefs, index) {
  if (prefs.particleColorMode === "rainbow") return `hsl(${(index * 67 + Math.random() * 40) % 360} 85% 60%)`;
  return prefs.particleColorMode === "custom" ? prefs.particleColor : "var(--accent)";
}

function spawnParticles(x, y, count, spread = 1) {
  const prefs = { ...defaultPreferences, ...currentUser.preferences };
  const glyphs = particleGlyphs[prefs.particleStyle] || particleGlyphs.sparkle;
  const physics = particlePhysics[prefs.particleStyle] || { fall: 0, spin: 100 };
  const layer = document.createElement("div");
  layer.className = "click-particle-layer";
  for (let index = 0; index < count; index += 1) {
    const particle = document.createElement("span");
    const angle = (Math.PI * 2 * index) / count + Math.random() * 0.6;
    const distance = (22 + Math.random() * 34) * spread;
    particle.className = "click-particle";
    particle.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
    particle.style.setProperty("--x", `${x}px`);
    particle.style.setProperty("--y", `${y}px`);
    particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    particle.style.setProperty("--fall", `${physics.fall * (0.6 + Math.random() * 0.8)}px`);
    particle.style.setProperty("--rot", `${(Math.random() < 0.5 ? -1 : 1) * physics.spin * (0.5 + Math.random())}deg`);
    particle.style.setProperty("--dur", `${0.55 + Math.random() * 0.45}s`);
    particle.style.fontSize = `${Math.round(prefs.particleSize * (0.7 + Math.random() * 0.6))}px`;
    particle.style.color = particleColor(prefs, index);
    layer.append(particle);
  }
  document.body.append(layer);
  window.setTimeout(() => layer.remove(), 1200);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
document.addEventListener("click", event => {
  if (!currentUser?.preferences?.particlesEnabled || reducedMotion.matches) return;
  if (event.target.closest("input, textarea, select, .click-particle-layer")) return;
  spawnParticles(event.clientX, event.clientY, currentUser.preferences.particleCount ?? defaultPreferences.particleCount);
}, { passive: true });

let lastTrail = 0;
document.addEventListener("pointermove", event => {
  const prefs = currentUser?.preferences;
  if (!prefs?.particlesEnabled || !prefs.particleTrail || reducedMotion.matches || event.pointerType === "touch") return;
  const now = performance.now();
  if (now - lastTrail < 55) return;
  lastTrail = now;
  spawnParticles(event.clientX, event.clientY, 1, 0.45);
}, { passive: true });

document.querySelector("#newChatButton").addEventListener("click", () => {
  window.discardNavigate?.("messages");
  const opening = newChatForm.classList.contains("hidden");
  newChatForm.classList.toggle("hidden");
  if (opening) {
    renderMemberChoices();
    newChatName.focus();
  }
});

document.querySelector("#groupManagementClose").addEventListener("click", () => {
  groupManagement.classList.add("hidden");
  conversationActions.querySelector("button")?.setAttribute("aria-expanded", "false");
});
async function setGroupAvatar(avatar) {
  const chat = snapshot.chats.find(item => item.id === activeChatId && item.isGroup);
  if (!chat) return;
  try {
    await api(`/api/chats/${encodeURIComponent(chat.id)}/group`, { method: "POST", body: { action: "avatar", avatar } });
    await refreshSnapshot();
  } catch (error) {
    alert(error.message);
  }
}
document.querySelector("#groupAvatarFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    await setGroupAvatar(await resizeImage(file));
  } catch (error) {
    alert(error.message);
  }
});
document.querySelector("#groupAvatarRemove").addEventListener("click", () => setGroupAvatar(null));
document.querySelector("#groupDeleteButton").addEventListener("click", async () => {
  const chat = snapshot.chats.find(item => item.id === activeChatId && item.isGroup);
  if (!chat || !confirm(`Delete ${chat.name} for you and notify members who are online?`)) return;
  try {
    await api(`/api/chats/${encodeURIComponent(chat.id)}/group`, { method: "POST", body: { action: "delete" } });
    groupManagement.classList.add("hidden");
    activeChatId = null;
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});
document.querySelector("#groupLeaveButton").addEventListener("click", async () => {
  const chat = snapshot.chats.find(item => item.id === activeChatId && item.isGroup);
  if (!chat || !confirm(`Leave ${chat.name}?`)) return;
  try {
    await api(`/api/chats/${encodeURIComponent(chat.id)}/group`, { method: "POST", body: { action: "leave" } });
    groupManagement.classList.add("hidden");
    activeChatId = null;
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});
groupAddButton.addEventListener("click", async () => {
  const chat = snapshot.chats.find(item => item.id === activeChatId && item.isGroup);
  const memberIds = [...groupAddMemberChoices.querySelectorAll("input:checked")].map(input => input.value);
  if (!chat || !memberIds.length) return;
  friendMessage.textContent = "";
  try {
    await api(`/api/chats/${encodeURIComponent(chat.id)}/group`, { method: "POST", body: { action: "add", memberIds } });
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});

friendForm.addEventListener("submit", async event => {
  event.preventDefault();
  friendMessage.textContent = "";
  try {
    await api("/api/friends/request", { method: "POST", body: { username: friendUsername.value.trim() } });
    friendUsername.value = "";
    friendMessage.textContent = "Friend request saved. Pending delivery until your friend connects. Discard will retry automatically.";
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});

let newGroupAvatar = null;
const newGroupAvatarLabel = document.querySelector("#newGroupAvatarLabel");
document.querySelector("#newGroupAvatarFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    newGroupAvatar = await resizeImage(file);
    newGroupAvatarLabel.textContent = `Picture: ${file.name.slice(0, 30)}`;
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});

newChatForm.addEventListener("submit", async event => {
  event.preventDefault();
  const name = newChatName.value.trim();
  const memberIds = [...memberChoices.querySelectorAll("input[name=memberId]:checked")].map(input => input.value);
  try {
    const result = await api("/api/chats", { method: "POST", body: { name, memberIds, ...(newGroupAvatar ? { avatar: newGroupAvatar } : {}) } });
    activeChatId = result.chat.id;
    newChatName.value = "";
    newGroupAvatar = null;
    newGroupAvatarLabel.textContent = "Group picture (optional)";
    newChatForm.classList.add("hidden");
    await refreshSnapshot();
    document.querySelector("#chatView").dataset.mobileChat = "open";
    messageInput.focus();
  } catch (error) {
    friendMessage.textContent = error.message;
    newChatForm.classList.add("hidden");
    window.discardNavigate?.("friends");
  }
});

messageForm.addEventListener("submit", async event => {
  event.preventDefault();
  const text = window.discardEmoji.replaceShortcodes(messageInput.value.trim());
  if (!text || !activeChatId || !allowSend()) return;
  try {
    await api(`/api/chats/${encodeURIComponent(activeChatId)}/messages`, { method: "POST", body: { text, ...replyBody() } });
    messageInput.value = "";
    clearReply();
    await refreshSnapshot();
    messageInput.focus();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});

document.querySelector("#chatSearch").addEventListener("input", renderChatList);
document.querySelector("#signOutButton").addEventListener("click", async () => {
  window.clearTimeout(saveTimer);
  await flushSave();
  releaseLocalAccountLock();
  location.reload();
});

document.querySelector("#deleteAccount").addEventListener("click", async () => {
  if (!confirm("Delete this account, its friends and all its messages from this computer? This cannot be undone. Export a backup first if you want to keep them.")) return;
  window.clearTimeout(saveTimer);
  dirty.clear();
  const db = idb.name;
  state = null;
  await idb.clear();
  writeAccounts(readAccounts().filter(account => account.db !== db));
  location.reload();
});

document.querySelector("#copyCode").addEventListener("click", async () => {
  const input = document.querySelector("#myCode");
  try {
    await navigator.clipboard.writeText(input.value);
  } catch {
    input.select();
    document.execCommand("copy");
  }
  friendMessage.textContent = "Friend code copied. Send it to your friend.";
});

document.querySelector("#exportButton").addEventListener("click", exportBackup);
const supabaseMigrationStatus = document.querySelector("#supabaseMigrationStatus");
function showMigrationProgress(percent, stage) {
  let bar = document.querySelector("#migrationProgress");
  if (!bar) { bar = document.createElement("progress"); bar.id = "migrationProgress"; bar.max = 100; bar.style.width = "100%"; bar.setAttribute("aria-label", "Account migration progress"); supabaseMigrationStatus.before(bar); }
  bar.value = percent;
  supabaseMigrationStatus.textContent = `${percent}% — ${stage}`;
}
function supabaseMigrationInputs() {
  const url = document.querySelector("#supabaseUrl").value.trim();
  const anonKey = document.querySelector("#supabaseAnonKey").value.trim();
  if (!url || !anonKey) throw new Error("Enter your Supabase project URL and publishable anon key.");
  localStorage.setItem("discard-supabase-config", JSON.stringify({ url, anonKey }));
  return {
    email: document.querySelector("#supabaseEmail").value.trim(),
    password: document.querySelector("#supabasePassword").value
  };
}
async function runSupabaseMigrationAction(action, successMessage) {
  supabaseMigrationStatus.textContent = "";
  try {
    const credentials = supabaseMigrationInputs();
    await action(credentials);
    document.querySelector("#supabasePassword").value = "";
    supabaseMigrationStatus.textContent = successMessage;
  } catch (error) {
    supabaseMigrationStatus.textContent = error.message || "The server migration action failed.";
  }
}
async function finishAutomaticServerMigration() {
  if (!state || !currentUser || serverMode) return;
  await flushSave();
  await window.discardSupabaseMigration.migrate(createBackupPayload(), showMigrationProgress);
  serverMode = true;
  updateServerAccountLabel();
  void startServerRealtime();
  await refreshSnapshot();
}
document.querySelector("#supabaseSignUp").addEventListener("click", () => runSupabaseMigrationAction(async ({ email, password }) => {
  if (!email || password.length < 8) throw new Error("Enter an email and a server password with at least 8 characters.");
  const result = await window.discardSupabaseMigration.signUp(email, password);
  if (!result.confirmed) throw new Error("Check your email to confirm the server login, then sign in here.");
  await finishAutomaticServerMigration();
}, "Server login created and profile migrated."));
document.querySelector("#supabaseSignIn").addEventListener("click", () => runSupabaseMigrationAction(async ({ email, password }) => {
  if (!email || !password) throw new Error("Enter your email and server password.");
  await window.discardSupabaseMigration.signIn(email, password);
  await finishAutomaticServerMigration();
}, "Signed in and profile migrated."));
document.querySelector("#supabaseMigrate").addEventListener("click", () => runSupabaseMigrationAction(async () => {
  if (!state) throw new Error("Open a local profile before migrating it.");
  await flushSave();
  await window.discardSupabaseMigration.migrate(createBackupPayload(), showMigrationProgress);
  serverMode = true;
  updateServerAccountLabel();
  void startServerRealtime();
  await refreshSnapshot();
}, "Social and chat data is now server-backed. Your local data remains unchanged."));
document.querySelector("#supabaseDownload").addEventListener("click", () => runSupabaseMigrationAction(async () => {
  const backup = await window.discardSupabaseMigration.downloadBackup();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(backup);
  link.download = `discard-server-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}, "Server backup downloaded. Import it from Add profile on the device you want to restore."));
document.querySelector("#supabaseSignOut").addEventListener("click", () => runSupabaseMigrationAction(async () => {
  if (serverMode && currentUser) {
    await window.discardSupabaseMigration.liveAction(currentUser.id, "presence.set", { presence: "offline" });
    serverRealtimeUnsubscribe?.();
    serverRealtimeUnsubscribe = null;
    window.clearInterval(serverPresenceTimer);
    serverPresenceTimer = null;
    await window.discardSupabaseMigration.signOut(currentUser.id);
    serverMode = false;
  updateServerAccountLabel();
    serverPresence.clear();
    typingPeers.clear();
    await refreshSnapshot();
  } else {
    await window.discardSupabaseMigration.signOut();
  }
}, "Signed out from the server account."));
try {
  const savedSupabaseConfig = JSON.parse(localStorage.getItem("discard-supabase-config") || "null");
  if (!savedSupabaseConfig) {
    document.querySelector("#supabaseUrl").value = "https://kqzwteibugwepfvbwfyk.supabase.co";
    document.querySelector("#supabaseAnonKey").value = "sb_publishable_z0zQWb2exHQIdvIm-J_hew_tWBzmwrr";
    localStorage.setItem("discard-supabase-config", JSON.stringify({url:document.querySelector("#supabaseUrl").value,anonKey:document.querySelector("#supabaseAnonKey").value}));
  }
  if (savedSupabaseConfig) {
    document.querySelector("#supabaseUrl").value = savedSupabaseConfig.url || "";
    document.querySelector("#supabaseAnonKey").value = savedSupabaseConfig.anonKey || "";
  }
} catch {
  supabaseMigrationStatus.textContent = "Saved Supabase settings could not be read; re-enter them.";
}
document.querySelector("#settingsToggle").addEventListener("click", () => {
  document.querySelector("#storageInfo").textContent = state ? storageSummary() : "";
});

document.querySelector("#broadcastForm").addEventListener("submit", async event => {
  event.preventDefault();
  const input = document.querySelector("#broadcastText");
  const count = Object.keys(state?.friends || {}).length;
  if (!input.value.trim() || !confirm(`Send this message to all ${count} friends?`)) return;
  try {
    const result = await api("/api/broadcast", { method: "POST", body: { text: input.value } });
    input.value = "";
    friendMessage.textContent = `Sent to ${result.sent} ${result.sent === 1 ? "person" : "people"}. Offline friends get it when they reconnect.`;
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});

document.querySelector("#addOfficial").addEventListener("click", async () => {
  try {
    await api("/api/friends/request", { method: "POST", body: { username: OFFICIAL_ID } });
    friendMessage.textContent = "Request sent. Discard Official accepts when it is online.";
    await refreshSnapshot();
  } catch (error) {
    friendMessage.textContent = error.message;
  }
});

window.setInterval(() => {
  if (!document.hidden && (!serverMode || document.querySelector("#discard-call-stage")?.style.display!=="flex")) refreshSnapshot();
}, 2500);


async function saveProfile(changes, doneMessage) {
  try {
    const result = await api("/api/profile", { method: "PATCH", body: changes });
    currentUser.displayName = result.user.displayName;
    currentUser.avatar = result.user.avatar;
    if (typeof changes.displayName === "string") {
      const profiles = readAccounts();
      writeAccounts(profiles.map(profile => profile.db === idb.name ? { ...profile, displayName: currentUser.displayName } : profile));
    }
    renderProfile();
    settingsStatus.textContent = doneMessage;
    await refreshSnapshot();
  } catch (error) {
    settingsStatus.textContent = error.message;
  }
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      const size = 128;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const side = Math.min(image.width, image.height);
      canvas.getContext("2d").drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("That file is not a readable image.")); };
    image.src = objectUrl;
  });
}


// Edit the square avatar before sending it through the existing profile API.
let avatarEditorOpen = false;
async function editProfileAvatar(file) {
  if (avatarEditorOpen) return null;
  avatarEditorOpen = true;
  const url = URL.createObjectURL(file);
  let dialog;
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("That file is not a readable image."));
      img.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("Invalid image.");
    dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", "Edit profile picture");
    dialog.style.cssText = "position:fixed;inset:0;margin:auto;box-sizing:border-box;width:min(380px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:18px;border:1px solid var(--line,#aaa);border-radius:16px;background:var(--white,#fff);color:var(--ink,#222);box-shadow:0 15px 65px #0008;font:14px system-ui;text-align:center;";
    dialog.innerHTML = '<h2 style="margin:0 0 6px;font-size:19px">Edit profile picture</h2><p style="margin:0 0 12px;font-size:13px">Drag to position. Scroll or pinch to zoom.</p><div style="position:relative;width:min(100%,280px);margin:auto;overflow:hidden;border-radius:10px;aspect-ratio:1;background:#222"><canvas width="320" height="320" tabindex="0" aria-label="Picture crop. Arrow keys move the picture; plus and minus zoom." style="display:block;width:100%;height:100%;touch-action:none;cursor:grab"></canvas><div style="position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 150px #0009,inset 0 0 0 2px #fff9;pointer-events:none"></div></div><label style="display:flex;align-items:center;gap:10px;margin:14px 0 10px">Zoom <input data-zoom type="range" min="1" max="5" step="0.01" value="1" style="flex:1;min-width:0"><span data-percent style="width:46px">100%</span></label><div style="display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-bottom:14px"><button class="profile-btn" data-left type="button" aria-label="Rotate left">↶ Rotate</button><button class="profile-btn" data-right type="button" aria-label="Rotate right">↷ Rotate</button><button class="profile-btn" data-reset type="button">Reset</button></div><div style="display:flex;justify-content:flex-end;gap:8px"><button class="profile-btn" data-cancel type="button">Cancel</button><button class="profile-btn primary" data-apply type="button">Apply picture</button></div>';
    document.body.append(dialog);
    const canvas = dialog.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const range = dialog.querySelector("[data-zoom]");
    const percent = dialog.querySelector("[data-percent]");
    const N = canvas.width, half = N / 2;
    let x = 0, y = 0, zoom = 1, turns = 0;
    const pointers = new Map();
    const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
    const scale = () => N / Math.min(image.naturalWidth, image.naturalHeight) * zoom;
    function draw() {
      const rotated = Math.abs(turns % 2) === 1;
      const w = (rotated ? image.naturalHeight : image.naturalWidth) * scale();
      const h = (rotated ? image.naturalWidth : image.naturalHeight) * scale();
      x = clamp(x, Math.max(0, (w - N) / 2));
      y = clamp(y, Math.max(0, (h - N) / 2));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, N, N);
      ctx.save();
      ctx.translate(half + x, half + y);
      ctx.rotate(turns * Math.PI / 2);
      ctx.scale(scale(), scale());
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
      ctx.restore();
      range.value = String(zoom);
      percent.textContent = Math.round(zoom * 100) + "%";
    }
    function setZoom(value, anchorX = half, anchorY = half) {
      const next = Math.max(1, Math.min(5, value));
      const ratio = next / zoom;
      x = anchorX - half - (anchorX - half - x) * ratio;
      y = anchorY - half - (anchorY - half - y) * ratio;
      zoom = next;
      draw();
    }
    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return {x:(event.clientX - rect.left) * N / rect.width, y:(event.clientY - rect.top) * N / rect.height};
    }
    canvas.addEventListener("pointerdown", event => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, point(event));
      canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("pointermove", event => {
      if (!pointers.has(event.pointerId)) return;
      const before = pointers.get(event.pointerId), after = point(event);
      if (pointers.size === 1) {
        x += after.x - before.x; y += after.y - before.y;
        pointers.set(event.pointerId, after); draw();
      } else {
        const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
        if (!other) return;
        const oldDistance = Math.hypot(before.x - other.x, before.y - other.y);
        const newDistance = Math.hypot(after.x - other.x, after.y - other.y);
        if (oldDistance > 1) {
          setZoom(zoom * newDistance / oldDistance, (before.x + other.x) / 2, (before.y + other.y) / 2);
          x += (after.x - before.x) / 2; y += (after.y - before.y) / 2;
          draw();
        }
        pointers.set(event.pointerId, after);
      }
    });
    const releasePointer = event => {
      pointers.delete(event.pointerId);
      if (!pointers.size) canvas.style.cursor = "grab";
    };
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => canvas.addEventListener(type, releasePointer));
    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      const p = point(event);
      setZoom(zoom * Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.035 : 0.002)), p.x, p.y);
    }, {passive:false});
    canvas.addEventListener("keydown", event => {
      const step = event.shiftKey ? 15 : 4;
      if (event.key === "ArrowLeft") x -= step;
      else if (event.key === "ArrowRight") x += step;
      else if (event.key === "ArrowUp") y -= step;
      else if (event.key === "ArrowDown") y += step;
      else if (event.key === "+" || event.key === "=") setZoom(zoom * 1.1);
      else if (event.key === "-") setZoom(zoom / 1.1);
      else return;
      event.preventDefault(); draw();
    });
    range.addEventListener("input", () => setZoom(Number(range.value)));
    function rotate(direction) {
      turns = (turns + direction + 4) % 4;
      const oldX = x;
      x = -direction * y; y = direction * oldX;
      draw();
    }
    dialog.querySelector("[data-left]").onclick = () => rotate(-1);
    dialog.querySelector("[data-right]").onclick = () => rotate(1);
    dialog.querySelector("[data-reset]").onclick = () => { x = y = turns = 0; zoom = 1; draw(); };
    draw();
    return await new Promise((resolve, reject) => {
      let result = null;
      dialog.addEventListener("close", () => resolve(result), {once:true});
      dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
      dialog.querySelector("[data-apply]").onclick = () => {
        try {
          const output = document.createElement("canvas");
          output.width = output.height = 256;
          const out = output.getContext("2d");
          out.imageSmoothingQuality = "high";
          out.drawImage(canvas, 0, 0, 256, 256);
          result = output.toDataURL("image/jpeg", 0.87);
          if (result.length > 300000) result = output.toDataURL("image/jpeg", 0.65);
          if (!result.startsWith("data:image/jpeg;base64,") || result.length > 300000) throw new Error("Could not prepare that profile picture.");
          dialog.close();
        } catch (error) { reject(error); }
      };
      dialog.showModal();
    });
  } finally {
    dialog?.remove();
    URL.revokeObjectURL(url);
    avatarEditorOpen = false;
  }
}

document.querySelector("#profileSave").addEventListener("click", () => saveProfile({ displayName: displayNameInput.value }, "Name saved"));
document.querySelector("#avatarRemove").addEventListener("click", () => saveProfile({ avatar: null }, "Picture removed"));
document.querySelector("#avatarFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const avatar = await editProfileAvatar(file);
    if (avatar !== null) await saveProfile({ avatar }, "Picture updated");
  } catch (error) {
    settingsStatus.textContent = error.message;
  }
});

const maxImageBytes = 3 * 1024 * 1024;

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(blob);
  });
}

async function prepareImage(file) {
  if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) throw new Error("Choose a PNG, JPEG, GIF, or WebP image.");
  if (file.type === "image/gif") {
    if (file.size > maxImageBytes) throw new Error("GIFs must be under 3 MB.");
    return readAsDataUrl(file);
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("That file is not a readable image."));
      element.src = objectUrl;
    });
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/webp", 0.72);
    return dataUrl.startsWith("data:image/webp") ? dataUrl : canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function sendImage(file) {
  if (!file || !activeChatId || !allowSend()) return;
  try {
    friendMessage.textContent = "";
    const image = await prepareImage(file);
    await api(`/api/chats/${encodeURIComponent(activeChatId)}/messages`, { method: "POST", body: { text: window.discardEmoji.replaceShortcodes(messageInput.value.trim()), image, ...replyBody() } });
    messageInput.value = "";
    clearReply();
    await refreshSnapshot();
  } catch (error) {
    alert(error.message);
  }
}

async function sendFile(file) {
  if (!file || !activeChatId || !allowSend()) return;
  try {
    friendMessage.textContent = "";
    if (file.size > maxFileBytes) throw new Error(`Files must be under ${formatBytes(maxFileBytes)}.`);
    const dataUrl = await readAsDataUrl(file);
    const data = `data:application/octet-stream;base64,${dataUrl.slice(dataUrl.indexOf(",") + 1)}`;
    const payload = { name: file.name, type: file.type, size: file.size, data };
    await api(`/api/chats/${encodeURIComponent(activeChatId)}/messages`, { method: "POST", body: { text: messageInput.value.trim(), file: payload, ...replyBody() } });
    messageInput.value = "";
    clearReply();
    await refreshSnapshot();
  } catch (error) {
    alert(error.message);
  }
}

const sendAttachment = file => (/^image\/(png|jpeg|gif|webp)$/.test(file?.type) ? sendImage(file) : sendFile(file));

const plusMenu = document.querySelector("#plusMenu");
const plusToggle = document.querySelector("#plusToggle");
function setPlusMenu(open) {
  plusMenu.classList.toggle("hidden", !open);
  plusToggle.setAttribute("aria-expanded", String(open));
}
plusToggle.addEventListener("click", event => {
  event.stopPropagation();
  setPlusMenu(plusMenu.classList.contains("hidden"));
});
document.addEventListener("click", event => { if (!event.target.closest("#plusMenu")) setPlusMenu(false); });
document.addEventListener("keydown", event => { if (event.key === "Escape") setPlusMenu(false); });
document.querySelector("#plusGame").addEventListener("click", () => {
  setPlusMenu(false);
  const chat = state?.chats.find(item => item.id === activeChatId);
  if (chat) startGameInvite(chat);
});
document.querySelector("#plusImpostor").addEventListener("click", () => {
  setPlusMenu(false);
  const chat = state?.chats.find(item => item.id === activeChatId);
  if (chat) startImpostorInvite(chat);
});
document.querySelector("#plusSketch").addEventListener("click", () => {
  setPlusMenu(false);
  const chat = state?.chats.find(item => item.id === activeChatId);
  if (chat) startSketchInvite(chat);
});
document.querySelector("#plusHangman").addEventListener("click", () => {
  setPlusMenu(false);
  const chat = state?.chats.find(item => item.id === activeChatId);
  if (chat) startHangmanInvite(chat);
});
document.querySelector("#plusUno").addEventListener("click", () => {
  setPlusMenu(false);
  window.launchUnoFromExperimental?.();
});

const gamesHub = document.querySelector("#gamesHub");
const hubStatus = document.querySelector("#hubStatus");
const updateDeadZoneHubPlaytime = () => {
  const el = document.querySelector("#hubDeadZonePlaytime");
  if (!el) return;
  let seconds = 0;
  try { seconds = Math.max(0, Number(localStorage.getItem("deadzone-total-playtime-v1-" + String(currentUser?.id || "guest"))) || 0); } catch {}
  const totalMinutes = Math.floor(seconds / 60);
  el.textContent = Math.floor(totalMinutes / 60) + "h " + (totalMinutes % 60) + "m played";
};
const setGamesHub = open => {
  const view=document.querySelector("#chatView");
  if(view && gamesHub.parentElement===view){view.dataset.discardPage=open?"games":(view.dataset.discardPage==="games"?"messages":view.dataset.discardPage||"messages");}
  document.querySelectorAll("#discardMainNav [data-page]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.page === (view?.dataset.discardPage || ""))));
  if (open) { updateDeadZoneHubPlaytime(); window.updateFreeDrawHubPlaytime?.(); window.updateMemeTDPlaytime?.(); }
  gamesHub.classList.toggle("hidden", !open);
  hubStatus.textContent = "";
};
window.apexAccount = {
  friends() {
    return Object.keys(state?.friends || {}).filter(id => isOnline(id) && officialTrusted(id))
      .map(id => ({id, name:viewPerson(id)?.displayName || id}));
  },
  invite(id,code) {
    if (!state?.friends?.[id] || !/^[0-9]{5}$/.test(code)) return false;
    return sendTo(id,{t:"apex-invite",code});
  },
  get id() { return currentUser?.id; },
  get name() { return state?.me?.displayName || state?.me?.username || "Player"; },
  peerConfig: discardPeerConfig
};
window.blockMysteryDiscard = {
  get id() { return currentUser?.id; },
  get name() { return state?.me?.displayName || state?.me?.username || "Player"; },
  createCode: () => window.DeadZoneNet.createJoinCode(),
  peerConfig: discardPeerConfig,
  showGames: () => {
    window.discardBrowserTabs?.close("blockmystery");
    window.discardBrowserTabs?.activate("discard");
    if (window.discardNavigate) window.discardNavigate("games");
    else setGamesHub(true);
    document.querySelector("#hubPlayBlockMystery")?.focus();
  },
};
document.querySelector("#hubPlayBlockMystery")?.addEventListener("click", () => {
  setGamesHub(false);
  try {
    if(typeof window.openBlockMystery !== "function") throw new Error("Block Mystery failed to load");
    window.openBlockMystery();
  } catch(error) {
    console.error(error);
    try { window.closeBlockMystery?.(false); } catch {}
    window.blockMysteryDiscard.showGames();
    hubStatus.textContent = "Block Mystery could not start. Refresh Discard and try again.";
  }
});
const hubReport = result => { hubStatus.textContent = result.ok ? result.message : result.error; };
document.querySelector("#hubClose").addEventListener("click", () => setGamesHub(false));
gamesHub.addEventListener("click", event => { if (event.target === gamesHub) setGamesHub(false); });
document.addEventListener("keydown", event => { if (event.key === "Escape") setGamesHub(false); });
window.bbNetwork={
  get id(){return state?.me?.id||null},
  get friends(){return Object.keys(state?.friends||{})},
  get friendList(){return Object.keys(state?.friends||{}).map(id=>({id,name:viewPerson(id).displayName||state.friends[id]?.username||'Friend'}))},
  send:(to,data)=>{connectTo(to);return sendTo(to,data)},
  sendInvite:(to,message)=>{
    if(!state?.me?.id||!state?.friends?.[to]||typeof message!=='string'||!ownsAccountSession())return false;
    sendMessageLocal(ensureDirectChat(to),message.slice(0,500));
    refreshSnapshot();
    return true;
  }
};
window.mtdNetwork={get id(){return state?.me?.id||null},get friends(){return Object.keys(state?.friends||{})},send:(to,data)=>{connectTo(to);return sendTo(to,data)}};
document.querySelector("#hubPlayBlockBlast").addEventListener("click",()=>{setGamesHub(false);window.openBlockBlast?.()});
document.querySelector("#hubPlayTetris").addEventListener("click",()=>{setGamesHub(false);window.openTetris?.()});
document.querySelector("#hubPlayMemeTD").addEventListener("click",()=>{setGamesHub(false);window.openMemeTowerDefense?.()});
document.querySelector("#hubPlayFreeDraw").addEventListener("click", () => { setGamesHub(false); window.openFreeDraw?.(); });
document.querySelector("#hubPlayDeadZone").addEventListener("click", () => { setGamesHub(false); window.openDeadZone?.(); });
document.querySelector("#hubPlayHorizon").addEventListener("click", () => {
  setGamesHub(false);
  window.openVoidForge(currentUser?.id);
});
document.querySelector("#hubExportHorizon").addEventListener("click", () => hubReport(window.voidForgeTransfer.export(currentUser?.id)));
document.querySelector("#hubImportHorizon").addEventListener("click", async () => hubReport(await window.voidForgeTransfer.import(currentUser?.id)));
document.querySelector("#plusFile").addEventListener("click", () => {
  setPlusMenu(false);
  document.querySelector("#imageFile").click();
});

document.querySelector("#imageFile").addEventListener("change", event => {
  const file = event.target.files[0];
  event.target.value = "";
  sendAttachment(file);
});
messageInput.addEventListener("paste", event => {
  const file = [...(event.clipboardData?.files || [])][0];
  if (file) {
    event.preventDefault();
    sendAttachment(file);
  }
});
document.querySelector("#composerWrap").addEventListener("dragover", event => event.preventDefault());
document.querySelector("#composerWrap").addEventListener("drop", event => {
  const file = event.dataTransfer.files[0];
  if (file) {
    event.preventDefault();
    sendAttachment(file);
  }
});

const gifPanel = document.querySelector("#gifPanel");
const gifGrid = document.querySelector("#gifGrid");
const gifStatus = document.querySelector("#gifStatus");
const gifSearch = document.querySelector("#gifSearch");
let gifTab = "trending";
let gifSearchTimer = null;
let gifRequest = 0;

function gifMessage(text) {
  gifGrid.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "gif-empty";
  empty.textContent = text;
  gifGrid.append(empty);
}

function renderGifs(items) {
  gifGrid.replaceChildren();
  items.forEach(gif => {
    const cell = document.createElement("div");
    cell.className = "gif-cell";
    const picture = document.createElement("img");
    picture.src = gif.src;
    picture.alt = "GIF";
    picture.loading = "lazy";
    picture.title = "Send this GIF";
    picture.addEventListener("click", async () => {
      if (!activeChatId || !allowSend()) return;
      try {
        await api(`/api/chats/${encodeURIComponent(activeChatId)}/messages`, { method: "POST", body: gif.send });
        gifPanel.classList.add("hidden");
        await refreshSnapshot();
      } catch (error) {
        gifStatus.textContent = error.message;
      }
    });
    const star = document.createElement("button");
    star.type = "button";
    star.className = `gif-star${gif.favorite ? " on" : ""}`;
    star.textContent = gif.favorite ? "★" : "☆";
    star.setAttribute("aria-label", gif.favorite ? "Remove from favorites" : "Add to favorites");
    star.addEventListener("click", async () => {
      try {
        await api("/api/gifs/favorite", { method: "POST", body: { id: gif.key, favorite: !gif.favorite } });
        gif.favorite = !gif.favorite;
        if (gifTab === "favorites" && !gif.favorite) cell.remove();
        star.className = `gif-star${gif.favorite ? " on" : ""}`;
        star.textContent = gif.favorite ? "★" : "☆";
        if (gifTab === "favorites" && !gifGrid.children.length) gifMessage("No favorites yet. Star a GIF to save it here.");
      } catch (error) {
        gifStatus.textContent = error.message;
      }
    });
    cell.append(picture, star);
    gifGrid.append(cell);
  });
}

async function loadGifs() {
  const request = ++gifRequest;
  const query = gifSearch.value.trim();
  gifStatus.textContent = "";
  gifMessage("Loading...");
  try {
    const url = gifTab === "trending" ? `/api/gifs?tab=trending&q=${encodeURIComponent(query)}` : `/api/gifs?tab=${gifTab}`;
    const result = await api(url);
    if (request !== gifRequest) return;
    if (!result.gifs.length) gifMessage(gifTab === "favorites" ? "No favorites yet. Star a GIF to save it here." : "No GIFs found.");
    else renderGifs(result.gifs);
  } catch (error) {
    if (request === gifRequest) gifMessage(error.message);
  }
}

function setGifTab(tab) {
  gifTab = tab;
  document.querySelectorAll("[data-gif-tab]").forEach(item => item.setAttribute("aria-pressed", String(item.dataset.gifTab === tab)));
  gifSearch.placeholder = tab === "trending" ? "Search GIPHY" : "Search is for the Trending tab";
  gifSearch.disabled = tab !== "trending";
  loadGifs();
}

document.querySelector("#gifToggle").addEventListener("click", () => {
  gifPanel.classList.toggle("hidden");
  if (!gifPanel.classList.contains("hidden")) setGifTab(gifTab);
});

document.querySelectorAll("[data-gif-tab]").forEach(button => button.addEventListener("click", () => setGifTab(button.dataset.gifTab)));

gifSearch.addEventListener("input", () => {
  window.clearTimeout(gifSearchTimer);
  gifSearchTimer = window.setTimeout(loadGifs, 350);
});

document.querySelector("#gifUpload").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (!["image/gif", "image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Choose a GIF, PNG, JPG, or WebP image.");
    if (file.size > maxImageBytes) throw new Error("Images must be under 3 MB.");
    await api("/api/gifs", { method: "POST", body: { image: await readAsDataUrl(file) } });
    setGifTab("library");
    gifStatus.textContent = "Saved to My GIFs. Still images will not animate.";
  } catch (error) {
    gifStatus.textContent = error.message;
  }
});

const emojiPanel = document.querySelector("#emojiPanel");
const emojiGrid = document.querySelector("#emojiGrid");
const emojiSearch = document.querySelector("#emojiSearch");
const emojiSuggest = document.querySelector("#emojiSuggest");
let suggestions = [];
let suggestIndex = 0;

function insertEmoji(char) {
  const start = messageInput.selectionStart ?? messageInput.value.length;
  const end = messageInput.selectionEnd ?? start;
  messageInput.setRangeText(char, start, end, "end");
  messageInput.focus();
}

function renderEmojiGrid() {
  const results = window.discardEmoji.search(emojiSearch.value);
  emojiGrid.replaceChildren();
  if (!results.length) {
    const empty = document.createElement("div");
    empty.className = "gif-empty";
    empty.textContent = "No emoji found.";
    emojiGrid.append(empty);
    return;
  }
  results.forEach(item => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.char;
    button.title = `:${item.name}:`;
    button.setAttribute("aria-label", item.name.replace(/_/g, " "));
    button.addEventListener("click", () => insertEmoji(item.char));
    emojiGrid.append(button);
  });
}

document.querySelector("#emojiToggle").addEventListener("click", () => {
  emojiPanel.classList.toggle("hidden");
  if (!emojiPanel.classList.contains("hidden")) {
    gifPanel.classList.add("hidden");
    emojiSearch.value = "";
    renderEmojiGrid();
    emojiSearch.focus();
  }
});
document.querySelector("#gifToggle").addEventListener("click", () => emojiPanel.classList.add("hidden"));
emojiSearch.addEventListener("input", renderEmojiGrid);

function hideSuggestions() {
  suggestions = [];
  emojiSuggest.classList.add("hidden");
}

function applySuggestion(item) {
  const caret = messageInput.selectionStart ?? messageInput.value.length;
  const before = messageInput.value.slice(0, caret).replace(/:[a-z0-9_+-]{2,}$/i, "");
  messageInput.value = before + item.char + messageInput.value.slice(caret);
  messageInput.setSelectionRange(before.length + item.char.length, before.length + item.char.length);
  hideSuggestions();
  messageInput.focus();
}

function updateSuggestions() {
  const caret = messageInput.selectionStart ?? messageInput.value.length;
  const match = /(?:^|\s):([a-z0-9_+-]{2,})$/i.exec(messageInput.value.slice(0, caret));
  suggestions = match ? window.discardEmoji.search(match[1]).slice(0, 8) : [];
  suggestIndex = 0;
  emojiSuggest.replaceChildren();
  emojiSuggest.classList.toggle("hidden", !suggestions.length);
  suggestions.forEach((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "option");
    button.className = index === 0 ? "active" : "";
    const char = document.createElement("span");
    char.className = "emoji-char";
    char.textContent = item.char;
    button.append(char, document.createTextNode(`:${item.name}:`));
    button.addEventListener("mousedown", event => { event.preventDefault(); applySuggestion(item); });
    emojiSuggest.append(button);
  });
}

messageInput.addEventListener("input", updateSuggestions);
messageInput.addEventListener("blur", () => window.setTimeout(hideSuggestions, 100));
messageInput.addEventListener("keydown", event => {
  if (!suggestions.length) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    suggestIndex = (suggestIndex + (event.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length;
    [...emojiSuggest.children].forEach((child, index) => child.classList.toggle("active", index === suggestIndex));
  } else if (event.key === "Enter" || event.key === "Tab") {
    applySuggestion(suggestions[suggestIndex]);
  } else if (event.key === "Escape") {
    hideSuggestions();
  } else return;
  event.preventDefault();
});

function loadVersion() {
  api("/api/version").then(result => {
    document.querySelector("#versionNote").textContent = `Discard v${APP_VERSION}`;
  }).catch(() => {});
}


(function installDiscardNavigation(){
  const sidebar=document.querySelector("#chatView .sidebar"), conversation=document.querySelector("#chatView .conversation");
  if(!sidebar||!conversation)return;
  const nav=document.createElement("nav");nav.id="discardMainNav";nav.setAttribute("aria-label","Main navigation");
  const home=document.createElement("section");home.id="discardHomeDashboard";home.hidden=true;home.setAttribute("aria-label","Home dashboard");
  const friendsPage=document.createElement("section");friendsPage.id="discardFriendsPage";friendsPage.hidden=true;friendsPage.setAttribute("aria-label","Friends and friend requests");
  const friendsPageHeader=document.createElement("header");friendsPageHeader.className="friends-page-header";
  const friendsPageIcon=document.createElement("span");friendsPageIcon.className="friends-page-icon";friendsPageIcon.setAttribute("aria-hidden","true");friendsPageIcon.textContent="👥";
  const friendsPageTitle=document.createElement("h2");friendsPageTitle.textContent="Friends";
  const friendsPageIntro=document.createElement("p");friendsPageIntro.textContent="Find your people, manage requests, and see who's around.";
  const friendsPageCopy=document.createElement("div");friendsPageCopy.append(friendsPageTitle,friendsPageIntro);friendsPageHeader.append(friendsPageIcon,friendsPageCopy);
  const friendsCard=document.createElement("section");friendsCard.className="friends-page-card";
  const friendsOverview=document.createElement("section");friendsOverview.className="friends-overview";friendsOverview.setAttribute("aria-label","Friend network overview");
  const friendsOverviewValues={};
  for(const [key,label] of [["total","Friends"],["online","Online now"],["p2p","P2P links"],["requests","Requests"]]){
    const metric=document.createElement("article");metric.className="friends-overview-card";
    const caption=document.createElement("span");caption.className="friends-overview-label";caption.textContent=label;
    const value=document.createElement("strong");value.className="friends-overview-value";value.textContent="0";
    metric.append(caption,value);friendsOverview.append(metric);friendsOverviewValues[key]=value;
  }
  const friendsPanelHeading=friendsPanel.querySelector("h3");if(friendsPanelHeading)friendsPanelHeading.textContent="Your friends and requests";
  friendsPanel.classList.remove("hidden");friendsCard.append(friendsOverview,friendsPanel);friendsPage.append(friendsPageHeader,friendsCard);
  const style=document.createElement("style");style.textContent=`
    #discardMainNav{display:flex;gap:5px;margin:8px 0}
    #discardMainNav button{flex:1;min-width:0;padding:9px 3px;border:1px solid var(--line);border-radius:9px;background:var(--white);color:inherit;font:inherit;font-size:12px;cursor:pointer}
    #discardMainNav button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink,#fff)}
    #discardHomeDashboard{min-width:0;overflow:auto;padding:24px;color:inherit}
    #discardHomeDashboard[hidden]{display:none!important}
    #chatView[data-discard-page=home]>.conversation{display:none!important}
    @media(max-width:700px){
      #discardMainNav{width:100%}
      #chatView[data-discard-page=home]{display:flex;flex-direction:column}
      #chatView[data-discard-page=home]>.sidebar{max-height:45%;flex:0 1 auto}
      #discardHomeDashboard{flex:1;min-height:0;padding:14px}
    }`;
  document.head.append(style);
  sidebar.querySelector(".sidebar-actions").before(nav);conversation.after(home,friendsPage);viewGamesDock();
  const friendsPageStyle=document.createElement("style");friendsPageStyle.textContent=`
    #discardMainNav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:12px 0}
    #discardMainNav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:58px;padding:7px 2px;border-radius:12px;font-size:11px;font-weight:650;transition:background .16s,border-color .16s,transform .16s}
    #discardMainNav button:hover{transform:translateY(-1px);border-color:var(--accent)}
    #discardMainNav button[aria-pressed=true]{background:linear-gradient(145deg,var(--accent),color-mix(in srgb,var(--accent) 78%,#182c23));color:var(--accent-ink,#fff);border-color:transparent;box-shadow:0 5px 13px color-mix(in srgb,var(--accent) 28%,transparent)}
    #discardMainNav .nav-icon{font-size:17px;line-height:1}
    #discardMainNav .nav-label{white-space:nowrap}
    #discardFriendsPage[hidden]{display:none!important}
    #chatView[data-discard-page=friends]>.conversation{display:none!important}
    #discardFriendsPage{min-width:0;min-height:0;overflow:auto;padding:clamp(18px,3vw,34px);color:inherit}
    #discardFriendsPage .friends-page-header{display:flex;align-items:center;gap:16px;max-width:900px;margin:0 auto 22px}
    #discardFriendsPage .friends-page-icon{display:grid;place-items:center;flex:none;width:56px;height:56px;border:1px solid color-mix(in srgb,var(--accent) 30%,var(--line));border-radius:18px;background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 18%,var(--white)),var(--white));font-size:26px;box-shadow:0 6px 20px #17203312}
    #discardFriendsPage .friends-page-header h2{margin:0;font-size:clamp(23px,3vw,32px);letter-spacing:-.035em}
    #discardFriendsPage .friends-page-header p{margin:5px 0 0;color:var(--muted);font-size:13px}
    #discardFriendsPage .friends-page-card{max-width:900px;margin:0 auto;padding:clamp(16px,2.4vw,26px);border:1px solid var(--line);border-radius:18px;background:var(--white);box-shadow:0 12px 35px #1720330b}
    #discardFriendsPage #friendsPanel{position:static;inset:auto;width:auto;max-width:none;max-height:none;overflow:visible;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}
    #discardFriendsPage #friendsPanel>h3{margin:0 0 16px;font-size:16px}
    #discardFriendsPage .code-row,#discardFriendsPage .inline-form{display:flex;gap:8px;max-width:600px}
    #discardFriendsPage .code-row input,#discardFriendsPage .inline-form input{height:42px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--field);color:var(--ink);font:inherit;font-size:13px}
    #discardFriendsPage .code-row input{flex:1;min-width:0}
    #discardFriendsPage .code-row button,#discardFriendsPage .inline-form button{min-width:54px;border:0;border-radius:10px;background:var(--accent);color:var(--accent-ink,#fff);font:inherit;font-size:13px;font-weight:700;cursor:pointer}
    #discardFriendsPage .inline-form{margin:14px 0 10px}
    #discardFriendsPage .inline-form input{flex:1;width:auto}
    #discardFriendsPage #addOfficial{padding:9px 12px;border-radius:9px;font-size:12px}
    #discardFriendsPage .panel-message{min-height:18px;font-size:12px}
    #discardFriendsPage #requestList,#discardFriendsPage #friendsList{max-width:760px;margin-top:18px}
    #discardFriendsPage .request-title{margin:14px 0 7px;font-size:11px}
    #discardFriendsPage .social-item{flex-wrap:wrap;gap:9px;padding:11px;border:1px solid var(--line);border-radius:11px;background:color-mix(in srgb,var(--white) 94%,var(--accent) 6%)}
    #discardFriendsPage .social-item button{padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--white);font-size:12px}
    #discardFriendsPage .social-item button:hover{border-color:var(--accent);background:var(--hover)}
    #discardFriendsPage .social-name{font-size:13px}
    #discardFriendsPage .empty-list{padding:16px;border:1px dashed var(--line);border-radius:12px;color:var(--muted)}
    #discardFriendsPage .friends-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:22px}
    #discardFriendsPage .friends-overview-card{padding:13px;border:1px solid var(--line);border-radius:13px;background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 8%,var(--white)),var(--white) 76%)}
    #discardFriendsPage .friends-overview-label{display:block;color:var(--muted);font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
    #discardFriendsPage .friends-overview-value{display:block;margin-top:7px;font-size:21px;letter-spacing:-.03em}
    #discardFriendsPage #friendsList{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:none}
    #discardFriendsPage #friendsList>.request-title{grid-column:1/-1}
    #discardFriendsPage #friendsList .friend-card{display:grid;grid-template-columns:minmax(0,1fr);align-items:stretch;gap:13px;padding:15px}
    #discardFriendsPage .friend-card-top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}
    #discardFriendsPage .friend-profile-button{display:flex;align-items:center;gap:10px;flex:1;min-width:0;padding:0!important;border:0!important;background:transparent!important;color:inherit!important;text-align:left;cursor:pointer}
    #discardFriendsPage .friend-avatar{position:relative;flex:none;width:44px;height:44px;overflow:visible;border-radius:14px}
    #discardFriendsPage .friend-avatar-status{position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;margin:0;border:2px solid var(--white);background:#8c9690}
    #discardFriendsPage .friend-avatar-status.online{background:#25aa67}
    #discardFriendsPage .friend-card-copy{display:grid;gap:3px;min-width:0}
    #discardFriendsPage .friend-card-name{overflow:hidden;font-size:14px;text-overflow:ellipsis;white-space:nowrap}
    #discardFriendsPage .friend-card-handle{overflow:hidden;color:var(--muted);font-size:11px;text-overflow:ellipsis}
    #discardFriendsPage .friend-card-actions{display:flex;flex:none;gap:5px}
    #discardFriendsPage .friend-card-actions button{padding:7px 9px}
    #discardFriendsPage .friend-card-actions .friend-message-button{border-color:var(--accent);background:var(--accent);color:var(--accent-ink,#fff)}
    #discardFriendsPage .friend-card-actions .friend-remove-button{color:#b84b45}
    #discardFriendsPage .friend-card-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
    #discardFriendsPage .friend-card-metric{min-width:0;padding:8px 9px;border:1px solid color-mix(in srgb,var(--line) 75%,transparent);border-radius:9px;background:color-mix(in srgb,var(--white) 70%,transparent)}
    #discardFriendsPage .friend-card-metric-label{display:block;margin-bottom:4px;color:var(--muted);font-size:9px;font-weight:700;letter-spacing:.045em;text-transform:uppercase}
    #discardFriendsPage .friend-card-metric-value{display:block;overflow:hidden;font-size:11px;text-overflow:ellipsis;white-space:nowrap}
    #discardFriendsPage .friend-card-metric-value[data-state="online"],#discardFriendsPage .friend-card-metric-value[data-state="connected"]{color:#16834f}
    #discardFriendsPage .friend-card-metric-value[data-state="offline"],#discardFriendsPage .friend-card-metric-value[data-state="disconnected"]{color:var(--muted)}
    @media(max-width:760px){
      #discardMainNav{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
      #discardMainNav button{min-height:42px}
      #discardMainNav .nav-label{display:none}
      #chatView[data-discard-page=home] #discardMainNav,#chatView[data-discard-page=games] #discardMainNav,#chatView[data-discard-page=friends] #discardMainNav{grid-template-columns:repeat(4,minmax(0,1fr))}
      #chatView[data-discard-page=home] #discardMainNav .nav-label,#chatView[data-discard-page=games] #discardMainNav .nav-label,#chatView[data-discard-page=friends] #discardMainNav .nav-label{display:block}
      #chatView[data-discard-page=friends]{display:flex;flex-direction:column}
      #chatView[data-discard-page=friends]>.sidebar{max-height:45%;flex:0 1 auto}
      #discardFriendsPage{flex:1;padding:14px;overscroll-behavior:contain}
      #discardFriendsPage .friends-page-header{gap:12px;margin-bottom:14px}
      #discardFriendsPage .friends-page-icon{width:44px;height:44px;border-radius:14px;font-size:21px}
      #discardFriendsPage .friends-page-header p{font-size:12px}
      #discardFriendsPage .friends-page-card{padding:14px;border-radius:14px}
      #discardFriendsPage #friendsPanel{position:static}
      #discardFriendsPage .social-item{align-items:flex-start}
      #discardFriendsPage .friends-overview{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:16px}
      #discardFriendsPage .friends-overview-card{padding:10px}
      #discardFriendsPage .friends-overview-value{font-size:18px}
      #discardFriendsPage #friendsList{grid-template-columns:minmax(0,1fr)}
      #discardFriendsPage .friend-card-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
      #discardFriendsPage .friend-card-top{flex-wrap:wrap}
      #discardFriendsPage .friend-card-actions{width:100%}
      #discardFriendsPage .friend-card-actions button{flex:1}
    }`;
  document.head.append(friendsPageStyle);
  function viewGamesDock(){document.querySelector("#chatView").append(gamesHub);style.textContent+=" #chatView[data-discard-page=games]>.conversation{display:none!important}#chatView>#gamesHub:not(.hidden){position:relative;inset:auto;z-index:1;min-width:0;min-height:0;overflow:auto;background:none;display:block;padding:0}#chatView>#gamesHub .games-hub{width:100%;max-width:100%;max-height:none;border-radius:0;box-shadow:none} @media(max-width:700px){#chatView[data-discard-page=games]{display:flex;flex-direction:column}#chatView[data-discard-page=games]>.sidebar{max-height:45%;flex:0 1 auto}#chatView>#gamesHub{flex:1}}";}
  
  const view=document.querySelector("#chatView");
  function select(page){
    if(page!=="home"&&debugDialog.open)debugDialog.close();
    view.dataset.discardPage=page;
    home.hidden=page!=="home";friendsPage.hidden=page!=="friends";
    if(page!=="messages")newChatForm.classList.add("hidden");
    for(const b of nav.children){const selected=b.dataset.page===page;b.setAttribute("aria-pressed",String(selected));if(selected)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
    if(page==="home"){view.dataset.mobileChat="closed";draw();}
    if(page==="games"||page==="friends")view.dataset.mobileChat="closed";
    if(page==="friends"){friendsPanel.classList.remove("hidden");updateFriendsPageDetails();}
    if(page==="games")setGamesHub(true);else setGamesHub(false);
  }
  function updateFriendsPageDetails(){
    const now=Date.now();
    const details=snapshot.friends.map(friend=>({friend,connection:friendConnectionDetails(friend,now)}));
    friendsOverviewValues.total.textContent=String(details.length);
    friendsOverviewValues.online.textContent=String(details.filter(item=>item.connection.online).length);
    friendsOverviewValues.p2p.textContent=String(details.filter(item=>item.connection.p2pConnected).length);
    friendsOverviewValues.requests.textContent=String(snapshot.requests.filter(request=>request.direction==="incoming").length);
    const friendsById=new Map(details.map(item=>[item.friend.id,item]));
    for(const card of friendsList.querySelectorAll(".friend-card")){
      const item=friendsById.get(card.dataset.friendId);
      if(!item)continue;
      const {connection}=item;
      const values=Object.fromEntries([...card.querySelectorAll("[data-friend-metric]")].map(value=>[value.dataset.friendMetric,value]));
      values.presence.textContent=connection.online?"Online":"Offline";
      values.presence.dataset.state=connection.online?"online":"offline";
      values.p2p.textContent=connection.p2pConnected?"Connected":"Not connected";
      values.p2p.dataset.state=connection.p2pConnected?"connected":"disconnected";
      values.ping.textContent=connection.pingMs===null?(connection.p2pConnected?"Measuring…":"—"):`${connection.pingMs} ms`;
      values.activity.textContent=connection.activity;
      values.server.textContent=connection.serverPresence;
      values.lastSeen.textContent=formatFriendActivityAge(connection.lastSeenAgeMs);
      card.querySelector(".friend-avatar-status").classList.toggle("online",connection.online);
    }
  }
  window.discardFriendsPageRefresh=updateFriendsPageDetails;
  window.discardNavigate=select;
  for(const [page,icon,label] of [["home","⌂","Home"],["messages","✉","Messages"],["games","🎮","Games"],["friends","👥","Friends"]]){
    const b=document.createElement("button");b.type="button";b.dataset.page=page;b.setAttribute("aria-label",label);b.title=label;b.setAttribute("aria-pressed",String(page==="home"));
    const glyph=document.createElement("span");glyph.className="nav-icon";glyph.setAttribute("aria-hidden","true");glyph.textContent=icon;
    const text=document.createElement("span");text.className="nav-label";text.textContent=label;b.append(glyph,text);b.onclick=()=>select(page);nav.append(b);
  }
  style.textContent += `#discardHomeDashboard .home-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:14px;align-items:start}#discardHomeDashboard .home-panel{min-width:0;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--white)}#discardHomeDashboard .home-panel h3{margin:0 0 12px}#discardHomeDashboard .network-row{display:flex;align-items:center;gap:7px;padding:8px 0;border-bottom:1px solid var(--line)}#discardHomeDashboard .network-row strong{margin-left:auto;text-align:right;font-size:12px}#discardHomeDashboard .home-action{width:100%;margin-top:12px;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--white);color:inherit;cursor:pointer}#discardHomeDashboard .home-panel p{overflow-wrap:anywhere}@media(max-width:1050px){#discardHomeDashboard .home-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}@media(max-width:700px){#discardHomeDashboard .home-grid{grid-template-columns:minmax(0,1fr)}}`;
  const presenceStyle=document.createElement("style");presenceStyle.textContent="#chatView .chat-item .avatar{position:relative;overflow:visible}#chatView .chat-item .avatar .status-dot{position:absolute;display:block;right:-2px;bottom:-2px;width:10px;height:10px;margin:0;border:2px solid var(--white);box-sizing:content-box;background:#80868b;z-index:2}#chatView .chat-item .avatar .status-dot.online{background:#22c55e}";document.head.append(presenceStyle);
  const debugStyle=document.createElement("style");debugStyle.textContent=`
    #discardHomeDashboard .home-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:12px}
    #discardHomeDashboard .home-head h2,#discardHomeDashboard .home-head p{margin:0 0 6px}
    #discardHomeDashboard .home-debug-button{display:inline-flex;align-items:center;gap:8px;flex:none;padding:9px 14px;border:1px solid color-mix(in srgb,var(--accent) 35%,var(--line));border-radius:999px;background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 12%,var(--white)),var(--white));color:inherit;font:inherit;font-size:13px;font-weight:600;line-height:1.2;cursor:pointer;box-shadow:0 3px 12px #17203312;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
    #discardHomeDashboard .home-debug-button:hover{transform:translateY(-1px);border-color:var(--accent);box-shadow:0 6px 18px #17203320}
    #discardHomeDashboard .home-debug-button:focus-visible,#discardDebugDialog button:focus-visible,#discardDebugDialog input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    #discardDebugDialog{width:min(1080px,calc(100vw - 24px));max-width:none;max-height:min(92dvh,940px);padding:0;overflow:hidden;border:1px solid color-mix(in srgb,var(--line) 75%,transparent);border-radius:22px;background:var(--white);color:inherit;box-shadow:0 28px 100px #0008}
    #discardDebugDialog::backdrop{background:#08101bd9;backdrop-filter:blur(6px)}
    #discardDebugDialog .debug-shell{display:flex;max-height:min(92dvh,940px);flex-direction:column}
    #discardDebugDialog .debug-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px;background:linear-gradient(120deg,color-mix(in srgb,var(--accent) 12%,var(--white)),var(--white) 64%);border-bottom:1px solid var(--line)}
    #discardDebugDialog .debug-brand{display:flex;align-items:center;gap:13px;min-width:0}
    #discardDebugDialog .debug-mark{display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:14px;background:color-mix(in srgb,var(--accent) 18%,var(--white));font-size:21px}
    #discardDebugDialog .debug-header h2{margin:0;font-size:19px;letter-spacing:-.02em}
    #discardDebugDialog .debug-subtitle{margin:4px 0 0;color:var(--muted);font-size:12px}
    #discardDebugDialog .debug-actions{display:flex;flex-wrap:wrap;gap:7px}
    #discardDebugDialog button{padding:8px 12px;border:1px solid var(--line);border-radius:9px;background:var(--white);color:inherit;font:inherit;font-size:12px;font-weight:600;line-height:1.2;cursor:pointer;transition:background .15s ease,border-color .15s ease,transform .15s ease}
    #discardDebugDialog button:hover{transform:translateY(-1px);border-color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,var(--white))}
    #discardDebugDialog .debug-primary{border-color:var(--accent);background:var(--accent);color:#fff}
    #discardDebugDialog .debug-primary:hover{background:color-mix(in srgb,var(--accent) 86%,#000)}
    #discardDebugDialog .debug-content{overflow:auto;padding:18px 22px 24px}
    #discardDebugDialog .debug-content[hidden],#discardDebugDialog .debug-actions[hidden],#discardDebugDialog .debug-gate[hidden]{display:none}
    #discardDebugDialog .debug-notice{margin:0 0 12px;color:var(--muted);font-size:12px}
    #discardDebugDialog .debug-status{min-height:1.4em;margin:8px 0;color:var(--muted);font-size:12px}
    #discardDebugDialog .debug-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0 18px}
    #discardDebugDialog .debug-metric{min-width:0;padding:14px;border:1px solid var(--line);border-radius:14px;background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 7%,var(--white)),var(--white) 72%);box-shadow:0 4px 14px #1720330b}
    #discardDebugDialog .debug-metric-label{display:block;color:var(--muted);font-size:11px;font-weight:650;letter-spacing:.06em;text-transform:uppercase}
    #discardDebugDialog .debug-metric-value{display:block;margin-top:8px;font-size:18px;font-weight:750;overflow-wrap:anywhere}
    #discardDebugDialog .debug-metric[data-state="good"] .debug-metric-value{color:#16834f}
    #discardDebugDialog .debug-metric[data-state="bad"] .debug-metric-value{color:#c2413b}
    #discardDebugDialog .debug-metric[data-state="neutral"] .debug-metric-value{color:inherit}
    #discardDebugDialog details{margin:9px 0;border:1px solid var(--line);border-radius:13px;background:color-mix(in srgb,var(--white) 97%,var(--accent) 3%);overflow:hidden}
    #discardDebugDialog details[open]{box-shadow:0 4px 14px #1720330b}
    #discardDebugDialog summary{display:flex;align-items:center;gap:10px;padding:13px 15px;font-size:13px;font-weight:700;cursor:pointer;list-style:none}
    #discardDebugDialog summary::-webkit-details-marker{display:none}
    #discardDebugDialog summary::after{content:"＋";margin-left:auto;color:var(--muted);font-size:16px}
    #discardDebugDialog details[open]>summary::after{content:"−"}
    #discardDebugDialog .debug-value-root{padding:0 15px 15px}
    #discardDebugDialog .debug-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:0}
    #discardDebugDialog .debug-field{min-width:0;padding:9px 10px;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);border-radius:9px;background:color-mix(in srgb,var(--white) 75%,transparent)}
    #discardDebugDialog .debug-key{display:block;margin-bottom:5px;color:var(--muted);font-size:10px;font-weight:700;letter-spacing:.045em;text-transform:uppercase}
    #discardDebugDialog .debug-value{font-size:12px;line-height:1.5;overflow-wrap:anywhere}
    #discardDebugDialog .debug-array{display:grid;gap:7px}
    #discardDebugDialog .debug-array-item{padding:9px;border:1px solid var(--line);border-radius:9px;background:color-mix(in srgb,var(--accent) 4%,var(--white))}
    #discardDebugDialog .debug-empty{color:var(--muted);font-style:italic}
    #discardDebugDialog .debug-gate{width:min(440px,calc(100% - 32px));margin:auto;padding:clamp(24px,6vw,42px) 20px;text-align:center}
    #discardDebugDialog .debug-lock-icon{display:grid;place-items:center;width:66px;height:66px;margin:0 auto 17px;border:1px solid color-mix(in srgb,var(--accent) 25%,var(--line));border-radius:22px;background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 20%,var(--white)),var(--white));font-size:29px;box-shadow:0 10px 28px #17203318}
    #discardDebugDialog .debug-gate h3{margin:0;font-size:22px;letter-spacing:-.025em}
    #discardDebugDialog .debug-gate p{margin:9px 0 20px;color:var(--muted);font-size:13px;line-height:1.5}
    #discardDebugDialog .debug-gate-form{display:grid;gap:10px;text-align:left}
    #discardDebugDialog .debug-gate-form label{font-size:12px;font-weight:700}
    #discardDebugDialog .debug-gate-form input{width:100%;box-sizing:border-box;padding:12px 13px;border:1px solid var(--line);border-radius:10px;background:var(--white);color:inherit;font:inherit;font-size:18px;font-weight:600;line-height:1.2;letter-spacing:.3em;text-align:center}
    #discardDebugDialog .debug-gate-error{min-height:1.4em;margin:0!important;color:#c2413b!important;font-size:12px!important}
    @media(max-width:700px){#discardHomeDashboard .home-head{align-items:center}#discardHomeDashboard .home-debug-button{padding:8px 11px;font-size:12px}#discardDebugDialog{width:calc(100vw - 14px);max-height:96dvh;border-radius:16px}#discardDebugDialog .debug-shell{max-height:96dvh}#discardDebugDialog .debug-header{align-items:flex-start;padding:14px;flex-wrap:wrap}#discardDebugDialog .debug-mark{width:36px;height:36px;border-radius:12px;font-size:18px}#discardDebugDialog .debug-header h2{font-size:16px}#discardDebugDialog .debug-content{padding:12px}#discardDebugDialog .debug-overview{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}#discardDebugDialog .debug-metric{padding:10px}#discardDebugDialog .debug-metric-value{font-size:15px}#discardDebugDialog .debug-fields{grid-template-columns:minmax(0,1fr)}}
  `;document.head.append(debugStyle);
  const debugDialog=document.createElement("dialog");debugDialog.id="discardDebugDialog";debugDialog.setAttribute("aria-label","Detailed app and connection diagnostics");
  const debugShell=document.createElement("div");debugShell.className="debug-shell";
  const debugHeader=document.createElement("header");debugHeader.className="debug-header";
  const debugBrand=document.createElement("div");debugBrand.className="debug-brand";
  const debugMark=document.createElement("span");debugMark.className="debug-mark";debugMark.setAttribute("aria-hidden","true");debugMark.textContent="⌁";
  const debugTitleCopy=document.createElement("div");const debugHeading=document.createElement("h2");debugHeading.textContent="Connection diagnostics";
  const debugSubtitle=document.createElement("p");debugSubtitle.className="debug-subtitle";debugSubtitle.textContent="Live status for your app, network, and peer connections.";
  debugTitleCopy.append(debugHeading,debugSubtitle);debugBrand.append(debugMark,debugTitleCopy);
  const debugActions=document.createElement("div");debugActions.className="debug-actions";
  const debugRefresh=document.createElement("button");debugRefresh.type="button";debugRefresh.textContent="Refresh";
  const debugCopy=document.createElement("button");debugCopy.type="button";debugCopy.textContent="Copy report";
  const debugClose=document.createElement("button");debugClose.type="button";debugClose.textContent="Close";
  debugRefresh.className="debug-primary";debugActions.append(debugRefresh,debugCopy,debugClose);debugActions.hidden=true;debugHeader.append(debugBrand,debugActions);
  const debugGate=document.createElement("section");debugGate.className="debug-gate";
  const debugLock=document.createElement("div");debugLock.className="debug-lock-icon";debugLock.setAttribute("aria-hidden","true");debugLock.textContent="🔒";
  const debugGateTitle=document.createElement("h3");debugGateTitle.textContent="Private diagnostics";
  const debugGateDescription=document.createElement("p");debugGateDescription.textContent="Enter the passcode to view live connection and device details.";
  const debugGateForm=document.createElement("form");debugGateForm.className="debug-gate-form";
  const debugPasscodeLabel=document.createElement("label");debugPasscodeLabel.htmlFor="discardDebugPasscode";debugPasscodeLabel.textContent="Passcode";
  const debugPasscode=document.createElement("input");debugPasscode.id="discardDebugPasscode";debugPasscode.name="passcode";debugPasscode.type="password";debugPasscode.inputMode="numeric";debugPasscode.autocomplete="off";debugPasscode.maxLength=4;debugPasscode.required=true;debugPasscode.placeholder="••••";debugPasscode.setAttribute("aria-describedby","discardDebugGateError");
  const debugGateSubmit=document.createElement("button");debugGateSubmit.type="submit";debugGateSubmit.className="debug-primary";debugGateSubmit.textContent="Unlock diagnostics";
  const debugGateError=document.createElement("p");debugGateError.id="discardDebugGateError";debugGateError.className="debug-gate-error";debugGateError.setAttribute("role","alert");
  debugGateForm.append(debugPasscodeLabel,debugPasscode,debugGateSubmit,debugGateError);debugGate.append(debugLock,debugGateTitle,debugGateDescription,debugGateForm);
  const debugContent=document.createElement("div");debugContent.className="debug-content";debugContent.hidden=true;
  const debugNotice=document.createElement("p");debugNotice.className="debug-notice";debugNotice.textContent="Live technical snapshot. Passwords, API keys, message contents, join codes, URL paths, and IP addresses are intentionally omitted.";
  const debugStatus=document.createElement("p");debugStatus.className="debug-status";debugStatus.setAttribute("role","status");
  debugContent.append(debugNotice,debugStatus);
  debugShell.append(debugHeader,debugGate,debugContent);debugDialog.append(debugShell);document.body.append(debugDialog);
  let debugRefreshTimer=0,debugRefreshRunning=false,debugUnlocked=false,latestDebugReport=null,debugOpener=null;
  function renderDebugValue(value,parent){
    if(value===null||value===undefined){const empty=document.createElement("span");empty.className="debug-empty";empty.textContent="Not available";parent.append(empty);return;}
    if(Array.isArray(value)){
      if(!value.length){const empty=document.createElement("span");empty.className="debug-empty";empty.textContent="None";parent.append(empty);return;}
      const list=document.createElement("div");list.className="debug-array";
      for(const item of value){const row=document.createElement("div");row.className="debug-array-item";renderDebugValue(item,row);list.append(row);}
      parent.append(list);return;
    }
    if(typeof value==="object"){
      const fields=document.createElement("dl");fields.className="debug-fields";
      for(const [key,item] of Object.entries(value)){
        const field=document.createElement("div");field.className="debug-field";
        const label=document.createElement("dt");label.className="debug-key";label.textContent=key.replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/[_-]/g," ").replace(/\b\w/g,char=>char.toUpperCase());
        const content=document.createElement("dd");content.className="debug-value";content.style.margin="0";
        renderDebugValue(item,content);field.append(label,content);fields.append(field);
      }
      parent.append(fields);return;
    }
    const text=document.createElement("span");text.className="debug-value";text.textContent=typeof value==="boolean"?(value?"Yes":"No"):String(value);
    parent.append(text);
  }
  function renderDebugReport(report){
    const sections=[
      ["Application",report.application],["Device",report.device],["Internet and network resources",report.internet],
      ["Peer signaling",report.peerSignaling],["P2P data connections",report.p2p],["Friends",report.friends],
      ["Server sync",report.serverSync],["Active voice/video call",report.activeCall],
      ["Friend hosting presence",report.friendHosting],["Browser storage",report.browserStorage],["WebRTC transport statistics",report.rtcStats||"Refresh to collect WebRTC statistics"]
    ];
    const overview=document.createElement("section");overview.className="debug-overview";overview.setAttribute("aria-label","Connection overview");
    const metrics=[
      ["Network",report.internet.healthProbe.reachable?"Reachable":"Unavailable",report.internet.onlineEventState&&report.internet.healthProbe.reachable?"good":"bad"],
      ["Peer signaling",report.peerSignaling.open?"Connected":"Disconnected",report.peerSignaling.open?"good":"bad"],
      ["P2P connections",`${report.p2p.openConnections} / ${report.p2p.establishedConnections}`,report.p2p.openConnections>0?"good":"neutral"],
      ["Voice / video",report.activeCall.active?"Active":"Inactive",report.activeCall.active?"good":"neutral"]
    ];
    for(const [label,value,status] of metrics){const card=document.createElement("article");card.className="debug-metric";card.dataset.state=status;const title=document.createElement("span");title.className="debug-metric-label";title.textContent=label;const result=document.createElement("strong");result.className="debug-metric-value";result.textContent=value;card.append(title,result);overview.append(card);}
    const nodes=sections.map(([label,value],index)=>{const details=document.createElement("details");details.open=index<2;const summary=document.createElement("summary");summary.textContent=label;const content=document.createElement("div");content.className="debug-value-root";renderDebugValue(value,content);details.append(summary,content);return details;});
    debugContent.replaceChildren(debugNotice,debugStatus,overview,...nodes);
  }
  async function refreshDebugPanel(includeRtcStats=true){
    if(!debugUnlocked||!debugDialog.open||debugRefreshRunning)return;debugRefreshRunning=true;debugStatus.textContent="Collecting diagnostics…";
    try{
      const report=collectDebugSnapshot();report.browserStorage=await collectBrowserStorageDiagnostics();
      if(includeRtcStats){
        const call=discardCalls.diagnostics();
        const transports=[
          ...[...conns.entries()].map(([peerId,entry])=>({peerId,kind:"data",pc:entry.conn?.peerConnection})),
          ...(call.links||[]).map(link=>({peerId:link.peerId,kind:link.kind,pc:link.peerConnection}))
        ];
        report.rtcStats={collectedAt:new Date().toISOString(),connections:await collectRtcDiagnostics(transports)};
      }else if(latestDebugReport?.rtcStats)report.rtcStats=latestDebugReport.rtcStats;
      if(!debugDialog.open)return;
      latestDebugReport=report;renderDebugReport(report);debugStatus.textContent=`Updated ${new Date().toLocaleTimeString()} · diagnostic data stays in this browser unless you copy it.`;
    }catch(error){debugStatus.textContent=`Could not refresh diagnostics: ${error?.message||"unknown error"}`;}
    finally{debugRefreshRunning=false;}
  }
  debugRefresh.addEventListener("click",()=>refreshDebugPanel(true));
  debugClose.addEventListener("click",()=>debugDialog.close());
  debugGateForm.addEventListener("submit",event=>{
    event.preventDefault();
    if(!isDebugPanelPasscode(debugPasscode.value)){debugGateError.textContent="That passcode doesn't match. Try again.";debugPasscode.value="";debugPasscode.focus();return;}
    debugUnlocked=true;debugGateError.textContent="";debugPasscode.value="";debugGate.hidden=true;debugContent.hidden=false;debugActions.hidden=false;
    void refreshDebugPanel(true);window.clearInterval(debugRefreshTimer);debugRefreshTimer=window.setInterval(()=>refreshDebugPanel(false),5000);
  });
  debugDialog.addEventListener("close",()=>{
    window.clearInterval(debugRefreshTimer);debugRefreshTimer=0;debugUnlocked=false;latestDebugReport=null;
    debugPasscode.value="";debugGateError.textContent="";debugGate.hidden=false;debugContent.hidden=true;debugActions.hidden=true;
    if(debugOpener?.isConnected)debugOpener.focus();
  });
  debugCopy.addEventListener("click",async()=>{
    if(!debugUnlocked)return;
    if(!latestDebugReport){await refreshDebugPanel(true);if(!latestDebugReport)return;}
    try{await navigator.clipboard.writeText(JSON.stringify(latestDebugReport,null,2));debugStatus.textContent="Redacted report copied to clipboard.";}
    catch(error){debugStatus.textContent=`Could not copy report: ${error?.message||"clipboard unavailable"}`;}
  });
  function openDebugPanel(button){
    debugOpener=button;debugUnlocked=false;latestDebugReport=null;debugGate.hidden=false;debugContent.hidden=true;debugActions.hidden=true;
    debugGateError.textContent="";debugPasscode.value="";debugDialog.showModal();debugPasscode.focus();
  }
  let lastHomeSignature="";
  function draw(){
    if(!state||!currentUser)return;
    const internet=navigator.onLine!==false,p2p=Boolean(peer?.open&&!peer.disconnected),now=Date.now();
    const livePeers=[...conns.values()].filter(e=>e.conn?.open&&now-e.lastSeen<onlineWindow);
    const pings=livePeers.map(e=>e.pingMs).filter(Number.isFinite);
    const rows=[["Device network",internet?"Online":"Offline",internet],["Selected multiplayer transport",multiplayerTransportMode==="p2p"?(p2p?"Connected":"Reconnecting"):alternateTransportStatusText,multiplayerTransportMode==="p2p"?p2p:alternateTransportReady],["Peer signaling (calls)",p2p?"Connected":internet?"Reconnecting":"Offline",p2p],["Server sync",serverMode?(friendsLoadStatus==="ready"?"Synced":friendsLoadStatus==="error"?"Sync error":"Syncing"):"P2P only",serverMode&&friendsLoadStatus==="ready"]];
    
    function networkRow(label,value,ok){const line=document.createElement("div");line.className="network-row";const dot=document.createElement("span");dot.textContent="●";dot.style.color=ok?"#22a866":"var(--muted)";const name=document.createElement("span");name.textContent=label;const status=document.createElement("strong");status.textContent=value;line.append(dot,name,status);return line;}
    
    const presenceSig=JSON.stringify(snapshot.chats.map(c=>[c.id,chatFriendOnline(c)]));
    if(presenceSig!==chatPresenceSignature)renderChatList();
    if(home.hidden)return;
    const play=accountPlaytime(),sig=JSON.stringify([currentUser.id,play,rows,livePeers.length,pings,multiplayerTransportMode,alternateTransportReady]);
    for(const dot of document.querySelectorAll("#chatView .status-dot[data-presence-friend]")) dot.classList.toggle("online",isOnline(dot.dataset.presenceFriend));
    if(sig===lastHomeSignature)return;lastHomeSignature=sig;
    const title=document.createElement("h2");title.textContent="Home";const intro=document.createElement("p");intro.textContent="Welcome, "+(state.me.displayName||state.me.username);const titleCopy=document.createElement("div");titleCopy.append(title,intro);const debugButton=document.createElement("button");debugButton.type="button";debugButton.className="home-debug-button";debugButton.textContent="⚙ Debug";debugButton.setAttribute("aria-label","Open detailed connection and app diagnostics");debugButton.onclick=()=>openDebugPanel(debugButton);const homeHeader=document.createElement("header");homeHeader.className="home-head";homeHeader.append(titleCopy,debugButton);
    const grid=document.createElement("div");grid.className="home-grid";
    const level=accountProgressCard(play);
    const center=document.createElement("section");center.className="home-panel";const nh=document.createElement("h3");nh.textContent="Connections";center.append(nh,...rows.map(r=>networkRow(...r)));
    const count=document.createElement("p");count.textContent=livePeers.length+(multiplayerTransportMode==="p2p"?" active peer connections":" active transport peers")+(pings.length?" · "+Math.round(pings.reduce((a,b)=>a+b,0)/pings.length)+" ms avg":"");center.append(count);
    const transportBox=document.createElement("div");transportBox.style.cssText="display:grid;gap:7px;padding:12px 0;border-top:1px solid var(--line);";
    const transportLabel=document.createElement("label");transportLabel.textContent="Multiplayer transport";transportLabel.style.cssText="font-weight:700;font-size:13px;";
    const transportSelect=document.createElement("select");transportSelect.id="multiplayerTransportSelect";transportSelect.setAttribute("aria-label","Multiplayer transport");
    transportSelect.style.cssText="display:block;width:100%;max-width:100%;padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--text);font:inherit;";
    for(const [value,label] of Object.entries(multiplayerTransportNames)){const option=document.createElement("option");option.value=value;option.textContent=label+(value==="p2p"?" (default)":"");transportSelect.append(option);}
    transportSelect.value=multiplayerTransportMode;transportSelect.addEventListener("change",event=>void setMultiplayerTransport(event.target.value));
    const transportStatus=document.createElement("small");transportStatus.id="multiplayerTransportStatus";transportStatus.style.cssText="color:var(--muted);";
    transportBox.append(transportLabel,transportSelect,transportStatus);
    const relayBox=document.createElement("div");relayBox.id="multiplayerRelaySettings";relayBox.style.cssText="display:grid;gap:7px;padding-top:6px;";
    const relayUrl=document.createElement("input");relayUrl.id="multiplayerRelayUrl";relayUrl.type="url";relayUrl.placeholder="wss://host/ws or https://host";relayUrl.autocomplete="url";relayUrl.setAttribute("aria-label","Relay URL");
    const relayToken=document.createElement("input");relayToken.id="multiplayerRelayToken";relayToken.type="password";relayToken.placeholder="Personal relay token";relayToken.autocomplete="off";relayToken.setAttribute("aria-label","Personal relay token");
    for(const input of [relayUrl,relayToken])input.style.cssText="width:100%;min-width:0;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--text);font:inherit;";
    const saveRelay=document.createElement("button");saveRelay.type="button";saveRelay.className="home-action";saveRelay.textContent="Save relay settings";saveRelay.addEventListener("click",saveMultiplayerRelaySettings);
    const relayHint=document.createElement("small");relayHint.textContent="Custom relay modes need a server and personal token. Everyone joining a session must choose the same transport. Voice/video calls, Shifting Worlds, Block Mystery, Apex and board-game lobbies still use their dedicated P2P connections.";relayHint.style.cssText="color:var(--muted);line-height:1.45;";
    relayBox.append(relayUrl,relayToken,saveRelay,relayHint);transportBox.append(relayBox);center.append(transportBox);
    const games=document.createElement("button");games.type="button";games.className="home-action";games.textContent="🎮 Quick play";games.onclick=()=>select("games");center.append(games);
    grid.append(level,center);home.replaceChildren(homeHeader,grid);updateMultiplayerTransportUI();
  }
  chatList.addEventListener("click",e=>{if(e.target.closest("button.chat-item"))select("messages");},true);
  document.querySelector("#hubClose").addEventListener("click",()=>select("messages"));
  select("home");
  setInterval(()=>{draw();if(view.dataset.discardPage==="friends")updateFriendsPageDetails();},1000);
  document.getElementById("netStatusButton")?.addEventListener("click", openConnectionInspector);
})();

window.discardMultiplayerTransport = {
  get mode() { return multiplayerTransportMode; },
  get connected() { return alternateTransportReady || (multiplayerTransportMode === "p2p" && Boolean(peer?.open)); },
  get diagnostics() { return connectionDiagnostics(); },
  get events() { return transportEventLog.slice(); }
};
