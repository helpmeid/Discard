(() => {
"use strict";
const root=document.createElement("section");root.id="rumbleRoot";root.className="hidden";root.setAttribute("aria-label","Rumble Rooftops");
root.innerHTML='<style>#rumbleRoot{position:fixed;inset:0;z-index:1100;display:flex;flex-direction:column;background:#12182a;color:#fff;font:15px system-ui;overflow:hidden}#rumbleRoot.hidden,#rumbleRoot.db-away{display:none!important}#rumbleRoot *{box-sizing:border-box}#rrBar{display:flex;align-items:center;gap:10px;padding:7px 12px;background:#171c32;z-index:2}#rrBar strong{font-size:14px;letter-spacing:.08em}#rrBar button:last-child{margin-left:auto}#rrStage{position:relative;flex:1;min-height:0;overflow:hidden;isolation:isolate}#rrStage canvas{display:block;width:100%;height:100%;touch-action:none}#rrMenu{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(135deg,#131b30e8,#351b43cc);overflow:auto;padding:14px;z-index:3}#rumbleRoot [hidden]{display:none!important}.rr-panel{width:min(660px,100%);background:#202942ed;border:1px solid #ffffff2b;border-radius:24px;padding:clamp(15px,3vw,28px);box-shadow:0 24px 60px #0007}.rr-panel h1{font-size:clamp(32px,6vw,58px);line-height:.93;letter-spacing:-.05em;margin:10px 0;color:#ffd67f;text-shadow:0 4px #8b466c}.rr-panel p{color:#c1cbe1;margin:9px 0;line-height:1.4}.rr-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}#rumbleRoot button,#rumbleRoot select,#rumbleRoot input{font:inherit;color:white;background:#34425e;border:1px solid #ffffff26;border-radius:10px;padding:9px 12px;min-height:39px}#rumbleRoot button{cursor:pointer;font-weight:650}#rumbleRoot button:disabled{opacity:.5;cursor:default}#rumbleRoot .rr-primary{background:#f8c66d;color:#242036;border-color:#ffe4a4}.rr-panel label{font-size:13px;color:#c5d2ed}.rr-panel select{margin-left:5px}.rr-code{font:800 30px ui-monospace,monospace;letter-spacing:.15em;color:#ffd67f}#rrJoinCode{width:110px;text-transform:uppercase;letter-spacing:.15em}#rrStatus{min-height:24px;color:#f4d391!important}#rrHud{position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;pointer-events:none;z-index:1;text-shadow:0 2px 4px #000}#rrRoster{display:flex;gap:6px;flex-wrap:wrap;max-width:75%}.rr-player{padding:6px 10px;background:#141a2bdc;border:1px solid #ffffff33;border-radius:9px;font-size:12px}.rr-life{height:4px;background:#ffffff24;border-radius:4px;overflow:hidden;margin-top:4px}.rr-life i{display:block;height:100%;background:#93f2bd}#rrBanner{position:absolute;top:38%;left:0;right:0;text-align:center;font-weight:900;font-size:clamp(30px,7vw,76px);color:#ffd67f;text-shadow:0 5px #6f3457,0 8px 24px #000b;pointer-events:none;z-index:1}#rrHelp{position:absolute;bottom:9px;left:10px;right:10px;text-align:center;font-size:11px;color:#d4dfef;pointer-events:none;text-shadow:0 1px 4px #000}#rrTouch{position:absolute;inset:auto 8px 8px;display:flex;justify-content:space-between;pointer-events:none;z-index:2}#rrTouch .rr-pad{display:grid;grid-template-columns:repeat(3,42px);gap:4px}#rrTouch button{pointer-events:auto;touch-action:none;min-height:42px;padding:2px;font-size:12px;background:#25324cbb}#rrTouch button.held{background:#f8c66d;color:#222}@media(pointer:fine){#rrTouch{display:none}}@media(pointer:coarse){#rrHelp{display:none}}#rrMenu{display:flex;align-items:center;justify-content:flex-start;padding:clamp(14px,5vw,60px);background:linear-gradient(90deg,#141a28f8 0%,#141a28df 30%,#141a2866 55%,transparent 80%);pointer-events:none}.rr-panel{pointer-events:auto;width:min(425px,100%);padding:12px 12px 12px 0;border:0;background:transparent;box-shadow:none;max-height:100%;overflow:auto}.rr-panel h1{font-style:italic;font-weight:1000;font-size:clamp(42px,7vw,86px);line-height:.82;color:#ffd458;text-shadow:0 5px #a95c24,0 8px 12px #0008;transform:rotate(-3deg);margin:14px 0 24px}.rr-nav{display:grid;gap:8px;width:min(320px,100%)}#rumbleRoot .rr-nav button{font-size:23px;text-align:left;text-transform:uppercase;letter-spacing:.04em;transform:skew(-3deg);background:#313c4d;box-shadow:0 3px #0007;border:0;border-radius:6px}#rumbleRoot .rr-nav button:hover,#rumbleRoot .rr-nav button:focus-visible{background:#ffce55;color:#26232c}.rr-subtitle{font-size:22px;color:#ffda75;font-weight:900}.rr-choice{display:flex;align-items:center;gap:12px;margin:14px 0}.rr-choice strong{flex:1;text-align:center;font-size:20px;color:#ffd477}.rr-guide{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;font-size:13px}.rr-guide b{color:#ffda75}@media(max-width:600px){#rrMenu{align-items:flex-end;padding:12px;background:linear-gradient(0deg,#141a28ff 0%,#141a28df 45%,transparent 100%)}.rr-panel{max-height:75%;width:100%}.rr-panel h1{font-size:44px;margin:7px 0 15px}.rr-nav{grid-template-columns:1fr 1fr;width:100%}#rumbleRoot .rr-nav button{font-size:16px}}</style><div id="rrBar"><strong>RUMBLE ROOFTOPS</strong><span id="rrNet">Offline</span><button id="rrLeave" type="button">Lobby</button><button id="rrReturn" type="button">Return to Discard</button></div><div id="rrStage"><div id="rrHud" hidden><div id="rrRoster"></div><span id="rrTime"></span></div><div id="rrBanner" hidden></div><div id="rrHelp" hidden>WASD · Space jump/run · Mouse tap punch / hold grab · Shift lift · Ctrl headbutt/crouch · M kick</div><div id="rrTouch" hidden><div class="rr-pad"><span></span><button data-key="KeyW">▲</button><span></span><button data-key="KeyA">◀</button><button data-key="KeyS">▼</button><button data-key="KeyD">▶</button><span></span><button data-key="Space">Jump</button></div><div class="rr-pad"><button data-key="HandL">Left hand</button><button data-key="ShiftLeft">Lift</button><button data-key="HandR">Right hand</button><button data-key="KeyM">Kick</button><button data-key="KeyF">Throw</button><button data-key="KeyR">Head</button></div></div><div id="rrMenu"><div class="rr-panel"><div style="font-size:11px;letter-spacing:.16em;color:#a8b9e0">DISCARD ORIGINAL · PHYSICS PARTY</div><h1>RUMBLE<br>ROOFTOPS</h1><div id="rrMain" class="rr-nav"><button data-page="local">Local</button><button data-page="online">Online</button><button data-page="costumes">Costumes</button><button data-page="controls">Controls</button></div><div id="rrSetup" hidden><div class="rr-subtitle" id="rrTitle">Match setup</div><div class="rr-row"><label>Arena <select id="rrMap"><option value="roof">Rooftop</option><option value="barge">Cargo Barge</option><option value="mill">Spinner Mill</option><option value="yard">Scrap Yard</option><option value="metro">Metro Platform</option><option value="factory">Factory Floor</option></select></label><label>Bots <select id="rrBots"><option>0</option><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option></select></label><label>Wins <select id="rrWins"><option>1</option><option selected>3</option><option>5</option></select></label></div><div class="rr-row" id="rrLocal"><button class="rr-primary" id="rrSolo">Start match</button></div><div class="rr-row" id="rrOnline"><button id="rrHost">Host friends</button><input id="rrJoinCode" maxlength="5" placeholder="ABCDE" autocomplete="off" aria-label="Room code"><button id="rrJoin">Join</button></div><div id="rrRoom" hidden><div class="rr-row"><span class="rr-code" id="rrCode"></span><button id="rrCopy">Copy code</button><button class="rr-primary" id="rrStart">Start match</button></div><p id="rrMembers"></p></div><button data-page="main">Back</button></div><div id="rrCostumes" hidden><div class="rr-subtitle">Choose your fighter</div><div class="rr-choice"><button id="rrPrev">◀</button><strong id="rrStyleName">Classic</strong><button id="rrNext">▶</button></div><p>Costume is saved and shown to your friends.</p><button data-page="main">Done</button></div><div id="rrControls" hidden><div class="rr-subtitle">How to play</div><div class="rr-guide"><b>WASD / left stick</b><span>Move</span><b>Space / A (×)</b><span>Jump, hold to run or climb</span><b>Mouse 1 / , / LB</b><span>Tap punch, hold left grab</span><b>Mouse 2 / . / RB</b><span>Tap punch, hold right grab</span><b>Shift / Y (△)</b><span>Lift / cheer</span><b>Ctrl / B (○)</b><span>Headbutt / hold crouch</span><b>M / X (□)</b><span>Kick / aerial dropkick</span><b>Release hands</b><span>Throw while lifting</span><b>F</b><span>Optional quick throw</span></div><button data-page="main">Back</button></div><p id="rrStatus" role="status">Loading 3D engine…</p></div></div></div>';
document.body.append(root);
const $=id=>root.querySelector("#"+id), stage=$("rrStage"),menu=$("rrMenu");
const colors=[0xff6b72,0x50b9ff,0xfbd067,0x7cdd9b,0xbb8af3,0xff9664], maps=["roof","barge","mill","yard","metro","factory"], parts=["body","head","leftArm","rightArm","leftLeg","rightLeg"];
const keys=["KeyW","KeyA","KeyS","KeyD","Space","KeyJ","KeyK","KeyQ","KeyE","ShiftLeft","KeyF","KeyR","KeyM"];
let T,C,renderer,scene,camera,world,enginePromise,renderID=0,prev=0,acc=0,netTick=0,uiTick=0,lastSnapshot=0,lastInput=0,paused=false,loadToken=0,roomToken=0;
let peer=null,hostLink=null,links=new Map(),members=[],mode="idle",localID="local",roomCode="",connecting=false,networkTimer=0,joinRetry=0;
let kickedPeers=new Set();
let fighters=[],meshes=new Map(),arenaMeshes=[],moving=[],score={},match=null,mapID="roof",remoteState=null,remoteSeq=-1,snapshotSeq=0,localKeys=new Set(),inputs=new Map(),effects=[];
const styles=["Classic","Bear","Builder","Dino","Astronaut","Business"];const validStyle=n=>Number.isInteger(n)&&n>=0&&n<styles.length?n:0;let costume=0;try{costume=validStyle(Number(localStorage.getItem("rr-costume")));}catch{}let previewStyle=-1;const hands=[new Set(),new Set()],handAt=[0,0],pulses=new Map(),padButtons=new Set();let padMask=0;const status=s=>$("rrStatus").textContent=s;
const visible=()=>!root.classList.contains("hidden")&&!root.classList.contains("db-away");
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const escapeText=s=>String(s).replace(/[<>&"' ]/g,x=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&#39;"," ":" "}[x]));
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[x%26]).join("");
const freshID=()=>Array.from(crypto.getRandomValues(new Uint32Array(2)),x=>x.toString(36)).join("");
const peerID=c=>"discard-rumble-v4-"+c;
const config={iceServers:[{urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302","stun:global.stun.twilio.com:3478"]},{urls:["turn:openrelay.metered.ca:80","turn:openrelay.metered.ca:443","turns:openrelay.metered.ca:443?transport=tcp"],username:"openrelayproject",credential:"openrelayproject"}]};
function showPage(p){$("rrMain").hidden=p!=="main";$("rrSetup").hidden=p!=="local"&&p!=="online";$("rrLocal").hidden=p!=="local";$("rrOnline").hidden=p!=="online";$("rrCostumes").hidden=p!=="costumes";$("rrControls").hidden=p!=="controls";$("rrTitle").textContent=p==="online"?"Online party":"Local match";$("rrStyleName").textContent=styles[costume];}
function changeCostume(d){costume=(costume+d+styles.length)%styles.length;try{localStorage.setItem("rr-costume",String(costume));}catch{}$("rrStyleName").textContent=styles[costume];if(mode==="host"){const m=members.find(m=>m.id===localID);if(m)m.costume=costume;roster();}if(mode==="guest")send(hostLink,{type:"costume",costume});}
for(const el of root.querySelectorAll("[data-page]"))el.onclick=()=>showPage(el.dataset.page);$("rrPrev").onclick=()=>changeCostume(-1);$("rrNext").onclick=()=>changeCostume(1);showPage("main");
function controlsReady(on){for(const id of ["rrSolo","rrHost","rrJoin"])$(id).disabled=!on;}
controlsReady(false);
async function engine(){
 if(renderer)return;
 if(enginePromise)return enginePromise;
 enginePromise=(async()=>{
   [T,C]=await Promise.all([import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js"),import("https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js")]);
   renderer=new T.WebGLRenderer({antialias:false,powerPreference:"high-performance",alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;renderer.setClearColor(0x8aa8c8);renderer.domElement.setAttribute("aria-label","3D brawling arena");stage.prepend(renderer.domElement);
   scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.1,180);camera.position.set(0,15,24);camera.lookAt(0,0,0);
   scene.add(new T.HemisphereLight(0xf0f6ff,0x626380,2.1));const sun=new T.DirectionalLight(0xffe3bc,2.0);sun.position.set(-10,18,8);scene.add(sun);
   resize();new ResizeObserver(resize).observe(stage);
   if(!renderID)renderID=requestAnimationFrame(frame);
 })().catch(e=>{if(renderer){renderer.dispose();renderer.domElement.remove();renderer=null;}throw e;}).finally(()=>enginePromise=null);
 return enginePromise;
}
function resize(){if(!renderer||!camera)return;const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function clearScene(){
 for(const f of meshes.values()){for(const m of f.parts){scene.remove(m);m.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}scene.remove(f.shadow);f.shadow.geometry.dispose();f.shadow.material.dispose();}
 meshes.clear();for(const m of arenaMeshes){scene.remove(m);m.geometry?.dispose();m.material?.dispose();}arenaMeshes=[];moving=[];
 for(const e of effects){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose();}effects=[];
 fighters=[];world=null;remoteState=null;
}
const V=(x=0,y=0,z=0)=>new C.Vec3(x,y,z);
const mat=(color,roughness=.75)=>new T.MeshStandardMaterial({color,roughness});
function boxMesh(w,h,d,x,y,z,color){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);scene.add(m);arenaMeshes.push(m);return m;}
function floorBody(w,h,d,x,y,z,opts={}){if(!world)return null;const b=new C.Body({mass:0,shape:new C.Box(V(w/2,h/2,d/2)),position:V(x,y,z),...opts});world.addBody(b);return b;}
function box(w,h,d,x,y,z,color,physical=true){const m=boxMesh(w,h,d,x,y,z,color);return {m,b:physical?floorBody(w,h,d,x,y,z):null};}
function arena(id,authoritative){
 clearScene();mapID=maps.includes(id)?id:"roof";scene.background=new T.Color(mapID==="roof"?0x9baed0:mapID==="barge"?0x75b2cb:mapID==="yard"?0xd9b18a:0xb6a7ce);scene.fog=new T.Fog(scene.background,45,100);
 if(authoritative){world=new C.World({gravity:V(0,-19,0)});world.broadphase=new C.SAPBroadphase(world);world.solver.iterations=12;world.defaultContactMaterial.friction=.5;world.defaultContactMaterial.restitution=.12;}
 if(mapID==="roof"){
  box(15,1,12,0,-.5,0,0x53647e);
  box(14.5,.08,.11,0,.045,-5.7,0xffc85e,false);box(14.5,.08,.11,0,.045,5.7,0xffc85e,false);
  for(const x of [-6.5,6.5])for(const z of [-5,5]){box(.5,1.2,.5,x,.6,z,0x35465d);box(.65,.16,.65,x,1.2,z,0xffb968,false);}
  for(const x of [-4,4]){box(1.6,.55,1.5,x,.275,-3.8,0x657287);box(1.45,.12,1.35,x,.61,-3.8,0x96a5b4,false);for(let j=0;j<4;j++)box(1.2,.035,.065,x,.69,-4.2+j*.23,0x313b50,false);}
  for(let i=0;i<18;i++){const x=(i%9-4)*7.5,z=i<9?-22:22,h=4+(i*13%15);box(5,h,5,x,-8+h/2,z,0x667894,false);for(let j=0;j<3;j++)box(3,.16,.04,x,-7+j*1.5,z+(z<0?2.51:-2.51),0xdde5e6,false);}
 } else if(mapID==="barge"){
  box(15,1,10,0,-.5,0,0xa27452);box(16,1,11,0,-1.35,0,0x3a5873,false);box(80,.2,80,0,-6,0,0x377f9f,false);
  for(const x of [-5,5]){box(2,1.5,2.2,x,.75,-3,0xc65f53);box(2,.13,2.2,x,1.55,-3,0xf4c474,false);}
  for(const x of [-6.7,6.7])for(const z of [-3.9,3.9]){box(.4,.8,.4,x,.4,z,0x394858);box(.55,.15,.55,x,.83,z,0xdcb66e,false);}
  for(let i=0;i<16;i++)box(1.4,.035,.10,-7+i*.93,.03,4.7,0xf7d48d,false);
 } else if(mapID==="yard"){
  box(15,1,14,0,-.5,0,0x77747a);
  for(const x of [-5.6,5.6])for(const z of [-4.4,4.4]){box(1.6,.75,1.6,x,.375,z,0x59636c);box(1.45,.12,1.45,x,.79,z,0xe8a34e,false);}
  for(let i=0;i<9;i++){const x=-20+i*5;box(4,5+(i%3)*2,6,x,-1,-16,0x6e6665,false);box(3.8,.24,6.1,x,1.7+(i%3),-16,0x423e46,false);}
  for(let i=0;i<12;i++)box(.6,.04,.34,-6.6+i*1.2,.03,6.55,i%2?0x292c35:0xf3b84e,false);
 } else if(mapID==="metro"){
  box(15,1,10,0,-.5,0,0x5d6877);box(16,.16,.30,0,.08,-4.8,0xf4c950,false);box(16,.16,.30,0,.08,4.8,0xf4c950,false);
  for(const x of [-4.8,0,4.8]){box(.52,2.5,.52,x,1.25,-3.5,0x4b5667);box(2.3,.28,.7,x,.55,3.3,0x627a99);box(2.3,.76,.18,x,.93,3.62,0x344d6c);}
  for(const z of [-7.4,7.4]){box(35,.3,2.4,0,-1.5,z,0x353b48,false);for(const o of [-.8,.8])box(35,.12,.14,0,-1.24,z+o,0x8b9bab,false);}
  const train=box(4.4,2.25,1.05,-12,1.125,4.15,0x327f9d,false),body=floorBody(4.4,2.25,1.05,-12,1.125,4.15,{type:C.Body.KINEMATIC});moving.push({m:train.m,b:body,kind:"train",offset:0});
 } else if(mapID==="factory"){
  box(14,1,14,0,-.5,0,0x66666e);box(2.2,.45,2.2,0,.225,0,0x454752);
  for(const x of [-5.8,5.8])for(const z of [-5.8,5.8]){box(.66,1.6,.66,x,.8,z,0x474e5e);box(.9,.15,.9,x,1.67,z,0xeda451,false);}
  for(let i=0;i<16;i++)for(const z of [-6.7,6.7])box(.72,.04,.44,-6.5+i*.86,.03,z,i%2?0x31363e:0xf3b74e,false);
  for(const z of [-2.7,2.7]){const arm=box(4.2,.7,.7,0,.8,z,0xdb7152,false),body=floorBody(4.2,.7,.7,0,.8,z,{type:C.Body.KINEMATIC});moving.push({m:arm.m,b:body,kind:"press",offset:z>0?Math.PI:0,z});}
 } else {
  box(14,1,14,0,-.5,0,0x60677f);box(2,1,2,0,.5,0,0x333e55);
  const beam=box(12,.55,.55,0,.75,0,0xe9a751,false);const body=floorBody(12,.55,.55,0,.75,0,{type:C.Body.KINEMATIC});moving.push({m:beam.m,b:body});
  for(let i=0;i<8;i++){const a=i*Math.PI/4;box(.6,.18,.6,Math.cos(a)*6.5,.09,Math.sin(a)*6.5,0xffd26e,false);}
 }
}
function makeVisual(id,index,name,style=0){
 if(meshes.has(id))return meshes.get(id);style=validStyle(style);
 const col=colors[index%colors.length],v={parts:[],shadow:null,name,index},skin=style===1?0xa87855:style===3?0x66b971:col,shirt=style===4?0xe9e9e4:style===5?0x354052:col,boot=style===4?0x8898ad:0x303543;
 function add(p,g,c,x=0,y=0,z=0,sx=1,sy=1,sz=1){const m=new T.Mesh(g,mat(c,.48));m.position.set(x,y,z);m.scale.set(sx,sy,sz);p.add(m);return m;}
 const ball=(p,c,x,y,z,sx,sy,sz)=>add(p,new T.SphereGeometry(1,16,12),c,x,y,z,sx,sy,sz),block=(p,c,x,y,z,w,h,d)=>add(p,new T.BoxGeometry(w,h,d),c,x,y,z),cap=(p,c,r,l,x,y,z,sx=1,sy=1,sz=1)=>add(p,new T.CapsuleGeometry(r,l,6,14),c,x,y,z,sx,sy,sz);
 function part(){const g=new T.Group();scene.add(g);v.parts.push(g);return g;}
 const body=part();cap(body,shirt,.49,.52,0,0,0,1.08,1,.88);ball(body,shirt,0,-.30,0,.49,.30,.40);
 if(style===1)ball(body,0xd6ad81,0,-.06,.35,.34,.42,.12);
 if(style===2){cap(body,0xf2a52b,.43,.31,0,.04,.035,1.07,1,.94);for(const x of [-.26,.26])block(body,0xf5ecaa,x,.08,.447,.10,.64,.035);block(body,0xf5ecaa,0,-.14,.455,.69,.095,.04);}
 if(style===3){ball(body,0xd9df8a,0,-.07,.35,.33,.44,.12);const tail=cap(body,skin,.16,.48,0,-.31,-.48);tail.rotation.x=-1.05;for(let j=0;j<3;j++){const spike=add(body,new T.ConeGeometry(.16,.28,4),0x397c50,0,.33-j*.25,-.43);spike.rotation.x=-Math.PI/2;}}
 if(style===4){block(body,0x7688a4,0,.11,-.45,.59,.68,.23);block(body,0x425b76,0,.05,.43,.53,.36,.075);for(const x of [-.15,0,.15])ball(body,0xffb94a,x,.09,.49,.045,.045,.025);}
 if(style===5){block(body,0xf0efec,0,.19,.42,.26,.42,.035);block(body,col,0,.12,.46,.085,.39,.04);for(const x of [-.19,.19]){let lap=block(body,0x596476,x,.25,.44,.11,.40,.04);lap.rotation.z=x>0?-.45:.45;}}
 const head=part();ball(head,skin,0,0,0,.45,.44,.42);ball(head,skin,0,-.10,.10,.39,.32,.34);for(const x of [-.155,.155]){ball(head,0xfff7e7,x,.07,.373,.106,.123,.074);ball(head,0x242333,x+.012,.065,.434,.047,.061,.023);}ball(head,skin,0,-.095,.425,.095,.072,.058);
 if(style===1){for(const x of [-.32,.32]){ball(head,skin,x,.31,0,.18,.20,.14);ball(head,0xe0b18c,x,.32,.105,.105,.12,.055);}ball(head,0xe2b88b,0,-.12,.36,.24,.15,.12);ball(head,0x40302c,0,-.04,.46,.09,.06,.045);}
 if(style===2){add(head,new T.CylinderGeometry(.48,.50,.075,20),0xffbd25,0,.24,0);ball(head,0xffbd25,0,.27,0,.43,.28,.40);block(head,0xffdf65,0,.46,.02,.11,.08,.35);}
 if(style===3){ball(head,0x4d9d55,0,-.14,.40,.27,.15,.18);for(let j=0;j<3;j++)add(head,new T.ConeGeometry(.13,.24,5),0x387749,0,.40-j*.045,-.09-j*.13);}
 if(style===4){ball(head,0xe8edf0,0,.03,0,.52,.51,.49);ball(head,0x293e60,0,.03,.36,.36,.30,.23).material.roughness=.23;ball(head,0x9cc7e6,-.11,.15,.54,.14,.06,.02);}
 if(style===5){ball(head,0x252733,0,.28,-.045,.43,.24,.39);for(const x of [-.16,.16])block(head,0x181a21,x,.06,.44,.25,.13,.04);block(head,0x181a21,0,.06,.47,.12,.04,.04);}
 for(let i=0;i<2;i++){const arm=part();cap(arm,shirt,.215,.32,0,.075,0);ball(arm,skin,0,-.24,.035,.245,.235,.23);ball(arm,skin,i===0?.16:-.16,-.18,.14,.095,.12,.12);if(style===2||style===4)cap(arm,style===2?0xe4e3c5:0x7287a3,.222,.025,0,-.065,0);}
 for(let i=0;i<2;i++){const leg=part();cap(leg,style===2?0x334657:shirt,.23,.32,0,.08,0);ball(leg,boot,0,-.22,.115,.25,.19,.34);ball(leg,0x171c27,0,-.33,.12,.244,.065,.33);}
 v.shadow=new T.Mesh(new T.CircleGeometry(.78,24),new T.MeshBasicMaterial({color:0x111b2b,transparent:true,opacity:.25,depthWrite:false}));v.shadow.rotation.x=-Math.PI/2;scene.add(v.shadow);meshes.set(id,v);return v;
}
function drawPreview(now){
 if(previewStyle!==costume||!meshes.has("preview")){arena("roof",false);previewStyle=costume;makeVisual("preview",0,"Preview",costume);}
 const v=meshes.get("preview"),angle=now*.00075,bodyY=1.7+Math.sin(now*.0023)*.055,positions=[[0,0,0],[0,.94,0],[-.68,.07,.02],[.68,.07,.02],[-.27,-.86,.06],[.27,-.86,.06]];
 for(let i=0;i<6;i++){const [x,y,z]=positions[i],m=v.parts[i];m.position.set(x*Math.cos(angle)+z*Math.sin(angle),bodyY+y,-x*Math.sin(angle)+z*Math.cos(angle));m.rotation.set(0,angle,i===2?.19:i===3?-.19:0);}
 v.shadow.position.set(0,.035,0);const narrow=stage.clientWidth<600;camera.position.set(narrow?0:-3.1,3.7,narrow?11:8.5);camera.lookAt(narrow?0:-2.05,narrow?.55:1.55,0);
}

function makeFighter(m,index){
 const a=index*2*Math.PI/Math.max(2,members.length),x=Math.sin(a)*3.6,z=Math.cos(a)*3.6,group=1<<(index+1);
 const f={id:m.id,name:m.name,index,bot:!!m.bot,costume:validStyle(m.costume),kickCool:0,kickHit:false,spaceHeld:0,headHeld:0,bodies:[],joints:[],grabs:[null,null],hp:100,ko:0,alive:true,angle:Math.atan2(-x,-z),cool:[0,0],headCool:0,jumpCool:0,throwCool:0,punch:[0,0],hit:[false,false],headHit:false,previous:0,botNext:0,botMask:0,botTarget:null};
 const offsets=[[0,0,0],[0,.94,0],[-.70,.05,0],[.70,.05,0],[-.26,-.87,0],[.26,-.87,0]];
 for(let i=0;i<6;i++){const p=offsets[i],mass=i===0?4.2:i===1?1.1:.72;const b=new C.Body({mass,position:V(x+p[0]*Math.cos(f.angle)+p[2]*Math.sin(f.angle),1.75+p[1],z-p[0]*Math.sin(f.angle)+p[2]*Math.cos(f.angle)),linearDamping:.19,angularDamping:.35,collisionFilterGroup:group,collisionFilterMask:~group});
  if(i===0)b.addShape(new C.Sphere(.46),V(0,.27,0)),b.addShape(new C.Sphere(.47),V(0,-.27,0));else if(i===1)b.addShape(new C.Sphere(.42));else b.addShape(new C.Sphere(.22),V(0,.18,0)),b.addShape(new C.Sphere(.24),V(0,-.18,0));
  b.allowSleep=false;b.quaternion.setFromAxisAngle(V(0,1,0),f.angle);world.addBody(b);f.bodies.push(b);
 }
 const pivots=[[0,.52,0,0,-.42,0],[-.43,.28,0,.18,.22,0],[.43,.28,0,-.18,.22,0],[-.25,-.53,0,0,.32,0],[.25,-.53,0,0,.32,0]];
 for(let i=1;i<6;i++){const p=pivots[i-1];const j=new C.PointToPointConstraint(f.bodies[0],V(...p.slice(0,3)),f.bodies[i],V(...p.slice(3)),95);j.collideConnected=false;world.addConstraint(j);f.joints.push(j);}
 makeVisual(f.id,index,f.name,f.costume);return f;
}
function releaseGrab(f,side,throwing=false){
 const g=f.grabs[side];if(!g)return;world?.removeConstraint(g.joint);f.grabs[side]=null;
 if(throwing&&g.target?.alive){const vel=f.bodies[0].velocity,d=V(Math.sin(f.angle)*20+vel.x*2,11,Math.cos(f.angle)*20+vel.z*2);g.target.bodies[0].applyImpulse(d);g.target.hp=Math.max(0,g.target.hp-12);if(g.target.hp<=0)knock(g.target);}
}
function knock(f){if(f.ko>0||!f.alive)return;f.ko=3.8;f.hp=0;releaseGrab(f,0);releaseGrab(f,1);f.bodies[0].applyImpulse(V(0,1.3,0),V(.4,.4,0));}
function kill(f){if(!f.alive)return;f.alive=false;releaseGrab(f,0);releaseGrab(f,1);for(const other of fighters)for(let i=0;i<2;i++)if(other.grabs[i]?.target===f)releaseGrab(other,i);for(const b of f.bodies)world.removeBody(b);for(const j of f.joints)world.removeConstraint(j);}
function inputMask(){const now=performance.now();let m=padMask;keys.forEach((k,i)=>{if(localKeys.has(k)||(pulses.get(k)||0)>now)m|=1<<i;});for(let i=0;i<2;i++){if(hands[i].size&&now-handAt[i]>=155)m|=1<<keys.indexOf(i?"KeyE":"KeyQ");}return m;}
const has=(m,k)=>!!(m&(1<<keys.indexOf(k)));
function botInput(f,dt){
 f.botNext-=dt;if(f.botNext>0)return f.botMask;f.botNext=.13+Math.random()*.13;
 const b=f.bodies[0],alive=fighters.filter(o=>o!==f&&o.alive);
 let target=alive.sort((a,c)=>b.position.distanceTo(a.bodies[0].position)-b.position.distanceTo(c.bodies[0].position))[0];
 if(!target)return 0;let dx=target.bodies[0].position.x-b.position.x,dz=target.bodies[0].position.z-b.position.z;
 const edge=Math.abs(b.position.x)>6||Math.abs(b.position.z)>((mapID==="barge"||mapID==="metro")?4:5);
 if(edge){dx=-b.position.x;dz=-b.position.z;}
 let m=0,dist=Math.hypot(dx,dz);const set=k=>m|=1<<keys.indexOf(k);
 if(dist>1.1||edge){if(dx>.35)set("KeyD");if(dx<-.35)set("KeyA");if(dz>.35)set("KeyS");if(dz<-.35)set("KeyW");}
 if(dist<1.7&&!edge){if(Math.random()<.68)set(Math.random()<.5?"KeyJ":"KeyK");if(Math.random()<.22||f.grabs[0])set("KeyQ");if(Math.random()<.22||f.grabs[1])set("KeyE");if(f.grabs.some(Boolean)){set("ShiftLeft");if(Math.random()<.22)set("KeyF");}if(Math.random()<.13)set("KeyR");if(Math.random()<.13)set("KeyM");}
 if(Math.random()<.06)set("Space");return f.botMask=m;
}
function supportForRecovery(p){return p.y>0&&Math.abs(p.x)<((mapID==="mill"||mapID==="factory")?7:7.5)&&Math.abs(p.z)<((mapID==="barge"||mapID==="metro")?5:mapID==="roof"?6:7);}
function steer(f,mask,dt){
 if(!f.alive)return;const b=f.bodies[0],pos=b.position;f.cool=f.cool.map(n=>Math.max(0,n-dt));f.punch=f.punch.map(n=>Math.max(0,n-dt));f.headCool=Math.max(0,f.headCool-dt);f.jumpCool=Math.max(0,f.jumpCool-dt);f.throwCool=Math.max(0,f.throwCool-dt);
 if(pos.y< -5.0||Math.abs(pos.x)>30||Math.abs(pos.z)>30){kill(f);return;}
 if(f.ko>0){const wake=mask&&!f.bot?0.30:0;f.ko=Math.max(0,f.ko-dt*(1+wake));if(f.ko===0){f.hp=60;if(supportForRecovery(pos))b.applyImpulse(V(0,7,0));}f.previous=mask;return;}
 f.hp=Math.min(100,f.hp+dt*2.2);
 const dx=Number(has(mask,"KeyD"))-Number(has(mask,"KeyA")),dz=Number(has(mask,"KeyS"))-Number(has(mask,"KeyW")),len=Math.hypot(dx,dz);
 if(len>.01){let desired=Math.atan2(dx,dz),d=Math.atan2(Math.sin(desired-f.angle),Math.cos(desired-f.angle));f.angle+=clamp(d,-dt*11,dt*11);}
 const forward=V(Math.sin(f.angle),0,Math.cos(f.angle)),right=V(Math.cos(f.angle),0,-Math.sin(f.angle));
 let support=Math.abs(pos.x)<((mapID==="mill"||mapID==="factory")?7:7.5)&&Math.abs(pos.z)<((mapID==="barge"||mapID==="metro")?5:mapID==="roof"?6:7);
 const ground=world.raycastClosest;let grounded=false,surfaceY=0;if(support&&b.velocity.y<2.5){const hit=new C.RaycastResult();ground.call(world,V(pos.x,pos.y+.1,pos.z),V(pos.x,pos.y-1.98,pos.z),{collisionFilterMask:1,skipBackfaces:true},hit);grounded=hit.hasHit&&pos.y-hit.hitPointWorld.y<1.94;if(grounded)surfaceY=hit.hitPointWorld.y;}const onGround=grounded;
 const oldSpace=f.spaceHeld;f.spaceHeld=has(mask,"Space")?f.spaceHeld+dt:0;f.headHeld=has(mask,"KeyR")?f.headHeld+dt:0;const crouch=f.headHeld>.27||(f.spaceHeld>.35&&len<.1),running=f.spaceHeld>.23&&len>.1&&!crouch;const speed=crouch?2.0:f.grabs.some(Boolean)?3.5:running?6.8:4.7;const vx=len?dx/len*speed:0,vz=len?dz/len*speed:0;
 const up=b.quaternion.vmult(V(0,1,0)),cross=up.cross(V(0,1,0));b.torque.vadd(V(cross.x*52-b.angularVelocity.x*7,0,cross.z*52-b.angularVelocity.z*7),b.torque);
 const facing=b.quaternion.vmult(V(0,0,1)),yaw=Math.atan2(facing.x,facing.z),dy=Math.atan2(Math.sin(f.angle-yaw),Math.cos(f.angle-yaw));b.torque.y+=dy*20-b.angularVelocity.y*4;
 const gain=onGround?28:5.5;b.force.x+=clamp((vx-b.velocity.x)*gain,-60,60);b.force.z+=clamp((vz-b.velocity.z)*gain,-60,60);
 if(onGround){b.force.y+=clamp(((crouch?1.22:1.72)+surfaceY-pos.y)*125-b.velocity.y*16+70,-25,150);}
 if(((f.bot&&has(mask,"Space")&&!has(f.previous,"Space"))||(!f.bot&&!has(mask,"Space")&&has(f.previous,"Space")&&oldSpace<.30))&&onGround&&f.jumpCool===0){b.applyImpulse(V(0,26,0));f.jumpCool=.48;}
 f.kickCool=Math.max(0,f.kickCool-dt);if(has(mask,"KeyM")&&!has(f.previous,"KeyM")&&f.kickCool===0){f.kickCool=.55;f.kickHit=false;if(!onGround)b.applyImpulse(V(forward.x*8,1.0,forward.z*8));}const t=match.elapsed*(running?15:11),walk=len&&onGround?Math.sin(t+f.index):0,lift=has(mask,"ShiftLeft");
 for(let i=1;i<6;i++){
  const limb=f.bodies[i];let x=0,y=0,z=0;
  if(i===1){y=.93;z=has(mask,"KeyR")&&f.headCool>.25?.20:0;}
  else if(i===2||i===3){const side=i-2;x=side===0?-.74:.74;y=lift?.60:f.grabs[side]?.target?.ko>0?.30:.02;z=f.punch[side]>0?(.55+.40*Math.sin(Math.PI*(1-f.punch[side]/.26))):has(mask,side===0?"KeyQ":"KeyE")?.55:.10; if(f.grabs[side]?.target){if(lift){const target=f.grabs[side].target.bodies[0];const desired=pos.y+1.05;target.applyForce(V(forward.x*12,clamp((desired-target.position.y)*52-target.velocity.y*8,0,75),forward.z*12));}if(!lift)continue;y=.70;z=.55;}else if(f.grabs[side])continue;}
  else{x=i===4?-.27:.27;y=crouch?-.65:-.90;z=(i===4?walk:-walk)*(running?.39:.23);if(f.kickCool>.22&&(i===5||!onGround)){z=.78;y=-.38;}}
  const target=V(pos.x+right.x*x+forward.x*z,pos.y+y,pos.z+right.z*x+forward.z*z),error=target.vsub(limb.position),relative=b.velocity.vsub(limb.velocity);
  const force=V(clamp(error.x*48+relative.x*6,-45,45),clamp(error.y*48+relative.y*6,-45,45),clamp(error.z*48+relative.z*6,-45,45));limb.applyForce(force);
 }
 for(let s=0;s<2;s++){
  const punch=s===0?"KeyJ":"KeyK",grab=s===0?"KeyQ":"KeyE",hand=f.bodies[s+2];
  if(has(mask,punch)&&(!has(f.previous,punch)||f.bot)&&f.cool[s]===0&&!f.grabs[s]){f.cool[s]=.39;f.punch[s]=.26;f.hit[s]=false;hand.applyImpulse(V(forward.x*3.6,.25,forward.z*3.6));}
  if(f.punch[s]>.035&&f.punch[s]<.22&&!f.hit[s]){
   const tip=hand.position.vadd(forward.scale(.20));
   let victim=null,hitPart=0,best=.83;
   for(const o of fighters){if(o===f||!o.alive)continue;for(let i=0;i<2;i++){const d=tip.distanceTo(o.bodies[i].position);if(d<best){best=d;victim=o;hitPart=i;}}}
   if(victim){f.hit[s]=true;const power=hitPart===1?26:18;victim.hp=Math.max(0,victim.hp-power);victim.bodies[hitPart].applyImpulse(V(forward.x*4.8,1.5,forward.z*4.8));victim.bodies[0].applyImpulse(V(forward.x*4.0,1.1,forward.z*4.0),V(0,.35,0));burst(victim.bodies[hitPart].position,0xffdd87);if(!victim.hp)knock(victim);}
  }
  if(!has(mask,grab)){const g=f.grabs[s],other=f.grabs[1-s];const throwing=!!g?.target&&lift&&(!other||other.target!==g.target||!has(mask,s===0?"KeyE":"KeyQ"));releaseGrab(f,s,throwing&&!(other?.target===g?.target&&!has(mask,s===0?"KeyE":"KeyQ")&&s===0));continue;}
  if(!f.grabs[s]&&f.throwCool===0){
   let near=null,nd=1.12,part=0;for(const o of fighters){if(o===f||!o.alive)continue;for(let j=0;j<o.bodies.length;j++){const d=hand.position.distanceTo(o.bodies[j].position);if(d<nd){nd=d;near=o;part=j;}}}
   if(near){const j=new C.PointToPointConstraint(hand,V(0,-.12,0),near.bodies[part],V(0,0,0),140);j.collideConnected=false;world.addConstraint(j);f.grabs[s]={joint:j,target:near};}
   else if(pos.y<1.2&&pos.y>-.9){const hx=(mapID==="mill"||mapID==="factory")?7:7.5,hz=(mapID==="barge"||mapID==="metro")?5:mapID==="roof"?6:7;let ex=clamp(pos.x,-hx,hx),ez=clamp(pos.z,-hz,hz);if(Math.abs(Math.abs(pos.x)-hx)<.85||Math.abs(Math.abs(pos.z)-hz)<.85){if(Math.abs(Math.abs(pos.x)-hx)<Math.abs(Math.abs(pos.z)-hz))ex=Math.sign(pos.x)*hx;else ez=Math.sign(pos.z)*hz;const anchor=V(ex,.12,ez);if(hand.position.distanceTo(anchor)<1.65){const ground=world.bodies[0],pivot=anchor.vsub(ground.position);const j=new C.PointToPointConstraint(hand,V(0,0,0),ground,pivot,180);world.addConstraint(j);f.grabs[s]={joint:j,target:null,edge:anchor};}}}
  }else if(f.grabs[s]?.edge&&(lift||has(mask,"Space"))){const e=f.grabs[s].edge;b.applyForce(V(-Math.sign(e.x)*24,95,-Math.sign(e.z)*24));if(pos.y>1.1)releaseGrab(f,s);}
 }
 if(has(mask,"KeyF")&&!has(f.previous,"KeyF")&&f.throwCool===0){f.throwCool=.55;const same=f.grabs[0]?.target&&f.grabs[0].target===f.grabs[1]?.target;releaseGrab(f,0,true);releaseGrab(f,1,!same);}
 if(has(mask,"KeyR")&&!has(f.previous,"KeyR")&&f.headCool===0){f.headCool=.50;f.headHit=false;f.bodies[1].applyImpulse(V(forward.x*3,.2,forward.z*3));}if(f.headCool>.22&&f.headCool<.44&&!f.headHit){for(const o of fighters){if(o===f||!o.alive)continue;const d=o.bodies[0].position.vsub(pos);if(d.dot(forward)>0&&Math.min(f.bodies[1].position.distanceTo(o.bodies[1].position),f.bodies[1].position.distanceTo(o.bodies[0].position))<.95){f.headHit=true;o.hp=Math.max(0,o.hp-26);o.bodies[0].applyImpulse(V(forward.x*5,1,forward.z*5));burst(o.bodies[0].position,0xfff0b5);if(!o.hp)knock(o);break;}}}
 if(f.kickCool>.20&&f.kickCool<.46&&!f.kickHit){for(const o of fighters){if(o===f||!o.alive)continue;const leg=f.bodies[5];if(Math.min(leg.position.distanceTo(o.bodies[0].position),leg.position.distanceTo(o.bodies[4].position),leg.position.distanceTo(o.bodies[5].position))<.85){f.kickHit=true;o.hp=Math.max(0,o.hp-(onGround?16:31));o.bodies[0].applyImpulse(V(forward.x*(onGround?6:11),2.4,forward.z*(onGround?6:11)));burst(o.bodies[0].position,0xffdb85);if(!o.hp)knock(o);break;}}}f.previous=mask;
}
function burst(pos,color){if(effects.length>18)return;for(let i=0;i<3;i++){const m=new T.Mesh(new T.SphereGeometry(.075,5,4),new T.MeshBasicMaterial({color}));m.position.set(pos.x,pos.y+.4,pos.z);scene.add(m);effects.push({m,t:.30,v:new T.Vector3((Math.random()-.5)*5,2+Math.random()*3,(Math.random()-.5)*5)});}}
function startMatch(){
 if(mode==="guest")return;const human=mode==="host"?members.filter(x=>!x.bot):[{id:localID,name:"You",costume}];const n=Math.min(6-human.length,Math.max(mode==="solo"?1:0,Number($("rrBots").value)));
 members=[...human,...Array.from({length:n},(_,i)=>({id:"bot-"+i,name:"Bot "+(i+1),bot:true,costume:(i+1)%styles.length}))];if(members.length<2){status("Add a bot or invite a friend first.");return;}
 score=Object.fromEntries(members.map(x=>[x.id,0]));match={phase:"countdown",clock:3,elapsed:0,round:1,target:Number($("rrWins").value),winner:"",map:$("rrMap").value};newRound();
 if(mode==="host")broadcast({type:"start",members,map:match.map,target:match.target});showGame();
}
function newRound(){arena(match.map,true);fighters=members.map(makeFighter);match.phase="countdown";match.clock=3;match.elapsed=0;match.winner="";inputs.clear();}
function showGame(){menu.hidden=true;$("rrHud").hidden=false;$("rrHelp").hidden=false;$("rrTouch").hidden=false;$("rrBanner").hidden=false;clearControls();resize();}
function updateObstacle(m,time,dt=0){
 if(m.kind==="train"||m.kind==="press"){
 const speed=m.kind==="train"?1.35:1.7,amp=m.kind==="train"?11:4.2,x=Math.sin(time*speed+(m.offset||0))*amp,vel=Math.cos(time*speed+(m.offset||0))*amp*speed;
 m.m.position.x=x;if(m.b){m.b.position.x=x;m.b.velocity.set(vel,0,0);m.b.aabbNeedsUpdate=true;}return;
 }
 const a=time*.85;m.m.rotation.y=a;if(m.b){m.b.angularVelocity.set(0,.85,0);m.b.quaternion.setFromAxisAngle(V(0,1,0),a);m.b.aabbNeedsUpdate=true;}
}
function sim(dt){
 if(!match||!world)return;
 if(match.phase==="countdown"){for(const f of fighters)steer(f,0,dt);match.clock-=dt;if(match.clock<=0){match.phase="fight";match.clock=95;}}
 if(match.phase==="fight"){match.elapsed+=dt;match.clock-=dt;
  for(const f of fighters){const entry=inputs.get(f.id),m=f.bot?botInput(f,dt):f.id===localID?inputMask():entry&&performance.now()-entry.at<650?entry.mask:0;steer(f,m,dt);}
  const alive=fighters.filter(f=>f.alive);
  if(alive.length<=1||match.clock<=0){let winner=alive.length===1?alive[0]:null;if(!winner&&match.clock<=0)winner=alive.slice().sort((a,b)=>b.hp-a.hp)[0];if(winner)score[winner.id]=(score[winner.id]||0)+1;match.winner=winner?.name||"Draw";match.phase=winner&&score[winner.id]>=match.target?"finished":"roundover";match.clock=3.5;}
 }
 if(match.phase==="roundover"){match.clock-=dt;if(match.clock<=0){match.round++;newRound();}}
 for(const m of moving){updateObstacle(m,match.elapsed,dt);}
 if(match.phase!=="finished")world.step(dt);
}
function state(increment=true){return {type:"snapshot",seq:increment?++snapshotSeq:snapshotSeq,match:{...match},score:{...score},fighters:fighters.map(f=>({id:f.id,name:f.name,index:f.index,costume:f.costume,hp:f.hp,ko:f.ko,alive:f.alive,grab:f.grabs.some(Boolean),p:f.bodies.map(b=>[b.position.x,b.position.y,b.position.z,b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w])}))};}
function drawState(s,dt,interpolate){
 if(!s||!scene)return;for(const f of s.fighters){const v=makeVisual(f.id,f.index,f.name,f.costume);const a=interpolate?1-Math.exp(-dt*18):1;for(let i=0;i<6;i++){const m=v.parts[i],p=f.p[i];m.visible=f.alive;if(!f.alive)continue;const target=new T.Vector3(p[0],p[1],p[2]),q=new T.Quaternion(p[3],p[4],p[5],p[6]);if(interpolate&&i===1&&v.lastHP!==undefined&&f.hp<v.lastHP-5)burst({x:p[0],y:p[1],z:p[2]},0xffdd87);if(!v.seen||m.position.distanceTo(target)>5){m.position.copy(target);m.quaternion.copy(q);}else{m.position.lerp(target,a);m.quaternion.slerp(q,a);}}v.seen=true;v.lastHP=f.hp;v.shadow.visible=f.alive&&f.p[0][1]>.1&&Math.abs(f.p[0][0])<7.5&&Math.abs(f.p[0][2])<7;v.shadow.position.set(f.p[0][0],.035,f.p[0][2]);}
 if(interpolate)for(const m of moving)updateObstacle(m,s.match.elapsed);
 const active=s.fighters.filter(f=>f.alive);let x=0,z=0;for(const f of active){x+=f.p[0][0];z+=f.p[0][2];}if(active.length){x/=active.length;z/=active.length;}const spread=active.reduce((max,f)=>Math.max(max,Math.hypot(f.p[0][0]-x,f.p[0][2]-z)),0),zoom=clamp(spread,2,8);camera.position.lerp(new T.Vector3(x*.75,8.8+zoom*.68,z*.75+10.5+zoom*.83),1-Math.exp(-dt*6));camera.lookAt(x*.65,.8,z*.65);
}
function hud(s){if(!s)return;const m=s.match;$("rrTime").textContent="ROUND "+m.round+" · "+Math.max(0,Math.ceil(m.clock))+"s";$("rrRoster").innerHTML=s.fighters.map(f=>'<div class="rr-player" style="border-color:#'+colors[f.index%colors.length].toString(16).padStart(6,"0")+'">'+escapeText(f.name)+(f.id===localID?" (you)":"")+' · '+(s.score[f.id]||0)+' '+(!f.alive?"OUT":f.ko>0?"KO":f.grab?"GRAB":"")+'<div class="rr-life"><i style="width:'+clamp(f.hp,0,100)+'%"></i></div></div>').join("");
 const banner=$("rrBanner");banner.hidden=m.phase==="fight";banner.textContent=m.phase==="countdown"?String(Math.max(1,Math.ceil(m.clock))):m.phase==="roundover"?(m.winner==="Draw"?"DRAW":m.winner+" WINS!"):m.phase==="finished"?m.winner+" WINS THE MATCH!":"";
}
function frame(now){renderID=requestAnimationFrame(frame);const dt=Math.min(.075,(now-(prev||now))/1000);prev=now;if(!renderer)return;const live=visible()&&!document.hidden;
 if(!live&&mode!=="host"&&mode!=="guest"){acc=0;return;}if(live)pollGamepad();
 if(match&&mode!=="guest"){acc=Math.min(acc+dt,.13);while(acc>=1/60){sim(1/60);acc-=1/60;}netTick+=dt;if(mode==="host"&&netTick>=.05){netTick=0;broadcast(state());}}
 if(mode==="guest"&&match&&hostLink?.open){if(now-lastInput>33){lastInput=now;try{hostLink.send({type:"input",mask:live?inputMask():0});}catch{}}if(now-lastSnapshot>9000&&match.phase!=="finished"){leave("Host stopped responding. Rejoin the room.");}}
 if(!live)return;const s=mode==="guest"?remoteState:match?state(false):null;
 if(!match&&!menu.hidden)drawPreview(now);if(s){drawState(s,dt,mode==="guest");uiTick+=dt;if(uiTick>.1){uiTick=0;hud(s);}}
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.t-=dt;e.m.position.addScaledVector(e.v,dt);if(e.t<=0){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose();effects.splice(i,1);}}
 renderer.render(scene,camera);
}
function send(c,m){if(c?.open)try{c.send(m);}catch{}}
function broadcast(m){for(const c of links.values())send(c,m);}
function lobby(){menu.hidden=false;showPage(mode==="host"||mode==="guest"?"online":"main");$("rrHud").hidden=true;$("rrHelp").hidden=true;$("rrTouch").hidden=true;$("rrBanner").hidden=true;clearControls();}
function roster(){const humans=members.filter(m=>!m.bot);$("rrRoom").hidden=!(mode==="host"||mode==="guest");$("rrCode").textContent=roomCode;$("rrStart").hidden=mode!=="host";$("rrCopy").hidden=!roomCode;const memberList=$("rrMembers");if(mode==="host"&&!match){memberList.replaceChildren(...humans.flatMap(m=>{const name=document.createElement("span");name.textContent=m.name;name.style.marginRight="8px";if(m.id===localID)return[name];const kick=document.createElement("button");kick.type="button";kick.textContent="Kick";kick.setAttribute("aria-label","Remove "+m.name+" from the lobby");kick.style.cssText="min-height:28px;padding:3px 8px;margin:0 10px 4px 0;font-size:12px";kick.addEventListener("click",()=>kickRumblePlayer(m.id));return[name,kick]}));const count=document.createElement("span");count.textContent=" ("+humans.length+"/6 players)";memberList.append(count)}else memberList.textContent=humans.map(m=>m.name).join(" · ")+" ("+humans.length+"/6 players)";$("rrNet").textContent=mode==="host"?"Host · "+roomCode:mode==="guest"?"Guest · "+roomCode:"Offline";$("rrMap").disabled=mode==="guest";$("rrBots").disabled=mode==="guest";$("rrWins").disabled=mode==="guest";if(mode==="host")broadcast({type:"lobby",members:humans,map:$("rrMap").value});}
function kickRumblePlayer(id){if(mode!=="host"||match||id===localID)return;const conn=links.get(id);if(!conn)return;kickedPeers.add(id);send(conn,{type:"kicked"});setTimeout(()=>{if(links.get(id)===conn)conn.close()},100);}
function shutdown(){if(mode==="host"&&roomCode)window.discardJoinFriend?.stop("rumble-rooftops",peerID(roomCode));roomToken++;clearTimeout(networkTimer);clearTimeout(joinRetry);connecting=false;const p=peer,c=hostLink,all=[...links.values()];peer=null;hostLink=null;links.clear();try{c?.close();}catch{}for(const l of all)try{l.close();}catch{}try{p?.destroy();}catch{}members=[];roomCode="";kickedPeers.clear();mode="idle";match=null;remoteSeq=-1;remoteState=null;inputs.clear();clearControls();if(scene)arena("roof",false);lobby();roster();controlsReady(!!renderer);}
function leave(message="Choose solo play or create a friend room."){shutdown();status(message);}
function host(){if(!renderer||typeof Peer!=="function"){status("Multiplayer library unavailable. Check internet and reload.");return;}shutdown();mode="host";showPage("online");localID="host-"+freshID();members=[{id:localID,name:"Host",costume}];roomCode=code();kickedPeers=new Set();const token=roomToken;connecting=true;controlsReady(false);status("Creating room…");
 const p=new Peer(peerID(roomCode),{config});peer=p;let signalRetries=0;const retrySignal=()=>{if(token!==roomToken||!connecting)return;clearTimeout(networkTimer);if(signalRetries++>=5){leave("Could not register the room after repeated attempts. Try again.");return}status("Room signaling interrupted · retrying…");try{p.reconnect()}catch{}networkTimer=setTimeout(retrySignal,10000)};networkTimer=setTimeout(retrySignal,10000);
 p.on("open",()=>{if(token!==roomToken)return;connecting=false;clearTimeout(networkTimer);controlsReady(true);roster();status("Share the code with friends, then start.");window.discardJoinFriend?.host("rumble-rooftops","Rumble Rooftops",peerID(roomCode),roomCode,"hosting");});
 p.on("connection",c=>{if(kickedPeers.has(c.peer)){c.on("open",()=>{send(c,{type:"reject",reason:"The host removed you from this lobby."});setTimeout(()=>c.close(),350);});return;}if(token!==roomToken||match||members.length>=6||c.metadata?.game!=="rumble-v4"){c.on("open",()=>{send(c,{type:"reject",reason:"Room full, already playing, or different game version."});setTimeout(()=>c.close(),350);});return;}
 let registered=false;const expiry=setTimeout(()=>{if(!registered)c.close();},15000);
 c.on("open",()=>{if(token!==roomToken)c.close();});
 c.on("data",m=>{if(token!==roomToken||!m||typeof m!=="object")return;if(!registered){if(m.type!=="hello"||members.length>=6||match)return;clearTimeout(expiry);registered=true;links.set(c.peer,c);members.push({id:c.peer,name:"Player "+(members.length+1),costume:validStyle(m.costume)});send(c,{type:"welcome",id:c.peer,code:roomCode});roster();return;}if(m.type==="costume"&&!match){const member=members.find(x=>x.id===c.peer);if(member){member.costume=validStyle(m.costume);roster();}}if(m.type==="input"&&Number.isInteger(m.mask))inputs.set(c.peer,{mask:m.mask&8191,at:performance.now()});});
 const closed=()=>{clearTimeout(expiry);if(token!==roomToken||!registered)return;registered=false;links.delete(c.peer);inputs.delete(c.peer);if(match){const f=fighters.find(f=>f.id===c.peer);if(f)kill(f);members=members.filter(m=>m.id!==c.peer);}else{members=members.filter(m=>m.id!==c.peer);roster();}};c.on("close",closed);c.on("error",closed);
 });p.on("disconnected",()=>{if(token!==roomToken)return;if(connecting)retrySignal();else try{p.reconnect();}catch{}});p.on("error",e=>{if(token===roomToken&&connecting){if(e.type==="unavailable-id")leave("That room code is already in use. Try hosting again.");else retrySignal()}});}
function join(){
 const c=$("rrJoinCode").value.trim().toUpperCase();if(!/^[A-Z]{5}$/.test(c)){status("Enter a five-letter room code.");return;}if(!renderer||typeof Peer!=="function"){status("Multiplayer library unavailable.");return;}
 shutdown();mode="guest";showPage("online");roomCode=c;const token=roomToken;connecting=true;controlsReady(false);status("Joining "+c+"…");
 let p=null,attempts=0,joined=false,current=null;
 const retry=message=>{if(token!==roomToken||joined)return;clearTimeout(networkTimer);clearTimeout(joinRetry);try{current?.close()}catch{}try{p?.destroy()}catch{}if(peer===p)peer=null;if(hostLink===current)hostLink=null;current=null;if(attempts>=6){leave(message);return}status("Connection interrupted · retrying "+c+"…");joinRetry=setTimeout(startPeer,Math.min(5000,500*2**(attempts-1)))};
 const connect=currentPeer=>{if(token!==roomToken||joined||currentPeer!==p)return;let l;try{l=currentPeer.connect(peerID(c),{reliable:true,metadata:{game:"rumble-v4"}})}catch{retry("Could not reach that room after repeated attempts.");return}current=l;hostLink=l;
  clearTimeout(joinRetry);joinRetry=setTimeout(()=>{if(token===roomToken&&current===l&&!joined)retry("The host did not respond after repeated attempts.")},10000);
  l.on("open",()=>{if(token!==roomToken||current!==l)return;clearTimeout(joinRetry);joinRetry=setTimeout(()=>{if(token===roomToken&&current===l&&!joined)retry("The host did not answer after repeated attempts.")},10000);send(l,{type:"hello",costume});});
  l.on("data",m=>{if(token!==roomToken||current!==l||!m||typeof m!=="object")return;
   if(m.type==="kicked"){leave("The host removed you from the room.");return;}
   if(m.type==="reject"){leave(m.reason||"Cannot join this room.");return;}
   if(m.type==="welcome"){joined=true;connecting=false;localID=m.id;clearTimeout(joinRetry);clearTimeout(networkTimer);controlsReady(true);roster();status("Connected. Waiting for host.");}
   else if(joined&&m.type==="lobby"&&Array.isArray(m.members)){members=m.members.slice(0,6);roster();if(maps.includes(m.map))$("rrMap").value=m.map;}
   else if(joined&&m.type==="start"&&Array.isArray(m.members)&&maps.includes(m.map)){members=m.members.slice(0,6);arena(m.map,false);match={phase:"countdown"};remoteSeq=-1;lastSnapshot=performance.now();showGame();}
   else if(joined&&match&&m.type==="snapshot"&&Number.isInteger(m.seq)&&m.seq>remoteSeq&&Array.isArray(m.fighters)&&m.fighters.length<=6&&m.match&&m.score){remoteSeq=m.seq;remoteState=m;match=m.match;lastSnapshot=performance.now();}
   else if(m.type==="lobby-return"){match=null;arena("roof",false);lobby();roster();status("Host returned to lobby.");}
  });l.on("close",()=>{if(token!==roomToken||current!==l)return;if(joined)leave("Host disconnected.");else retry("The room connection failed after repeated attempts.")});l.on("error",()=>{if(token!==roomToken||current!==l)return;if(joined)leave("Connection lost.");else retry("The room connection failed after repeated attempts.")});
 };
 function startPeer(){if(token!==roomToken||joined)return;if(++attempts>6){leave("Room unavailable. Check the code and host version.");return}try{p=new Peer({config})}catch{retry("Could not start multiplayer after repeated attempts.");return}peer=p;const currentPeer=p;networkTimer=setTimeout(()=>{if(token===roomToken&&p===currentPeer&&!joined)retry("Room signaling timed out after repeated attempts.")},10000);currentPeer.on("open",()=>{if(token!==roomToken||p!==currentPeer)return;clearTimeout(networkTimer);connect(currentPeer)});currentPeer.on("error",e=>{if(token!==roomToken||p!==currentPeer)return;if(e.type!=="peer-unavailable"&&!joined)retry("Room signaling failed after repeated attempts.")});currentPeer.on("disconnected",()=>{if(token!==roomToken||p!==currentPeer)return;if(joined){try{currentPeer.reconnect()}catch{leave("Connection to the room service was lost.")}}else retry("Room signaling disconnected after repeated attempts.")})}
 startPeer();
}
$("rrSolo").onclick=()=>{if(!renderer)return;shutdown();mode="solo";localID="local";startMatch();};
$("rrHost").onclick=host;$("rrJoin").onclick=join;$("rrStart").onclick=()=>{if(mode==="host"&&!connecting){window.discardJoinFriend?.stop("rumble-rooftops",peerID(roomCode));startMatch();}};
$("rrJoinCode").addEventListener("input",()=>{$("rrJoinCode").value=$("rrJoinCode").value.toUpperCase().replace(/[^A-Z]/g,"").slice(0,5);});
window.discardJoinFriend?.attachInput({gameId:"rumble-rooftops",gameName:"Rumble Rooftops",input:$("rrJoinCode"),join:()=>join()});
$("rrJoinCode").addEventListener("keydown",e=>{if(e.key==="Enter")join();});
$("rrCopy").onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);status("Room code copied.");}catch{status("Room code: "+roomCode);}};
$("rrLeave").onclick=()=>{if(mode==="host"&&match){broadcast({type:"lobby-return"});match=null;members=members.filter(m=>!m.bot);arena("roof",false);lobby();roster();status("Start another match or invite friends.");window.discardJoinFriend?.host("rumble-rooftops","Rumble Rooftops",peerID(roomCode),roomCode,"hosting");}else leave();};
$("rrReturn").onclick=()=>{window.discardBrowserTabs?.activate("discard");};
function pulse(k){pulses.set(k,performance.now()+125);}
function hand(i,source,on,cancel=false){const set=hands[i];if(on){if(!set.size)handAt[i]=performance.now();set.add(source);}else if(set.delete(source)&&!set.size&&!cancel&&performance.now()-handAt[i]<155)pulse(i?"KeyK":"KeyJ");}
function clearControls(){localKeys.clear();pulses.clear();hands.forEach(x=>x.clear());padButtons.clear();padMask=0;for(const el of root.querySelectorAll(".held"))el.classList.remove("held");}
function key(e,on){if(!visible()||!menu.hidden||e.target?.matches("input,textarea,select"))return;const aliases={ControlLeft:"KeyR",ControlRight:"KeyR",ShiftRight:"ShiftLeft",ArrowUp:"KeyW",ArrowDown:"KeyS",ArrowLeft:"KeyA",ArrowRight:"KeyD"},k=aliases[e.code]||e.code;if(k==="Comma"||k==="Period"){if(!e.repeat)hand(k==="Comma"?0:1,e.code,on);}else if(keys.includes(k)){if(on){localKeys.add(k);if(!e.repeat&&["Space","KeyM","KeyR","KeyF","KeyJ","KeyK"].includes(k))pulse(k);}else localKeys.delete(k);}else return;e.preventDefault();e.stopImmediatePropagation();}
window.addEventListener("keydown",e=>key(e,true),true);window.addEventListener("keyup",e=>key(e,false),true);
stage.addEventListener("mousedown",e=>{if(!menu.hidden||![0,2].includes(e.button)||e.target.closest("button"))return;e.preventDefault();hand(e.button===0?0:1,"mouse",true);});
window.addEventListener("mouseup",e=>{if([0,2].includes(e.button))hand(e.button===0?0:1,"mouse",false);});
stage.addEventListener("contextmenu",e=>{if(menu.hidden)e.preventDefault();});
window.addEventListener("blur",clearControls);document.addEventListener("visibilitychange",clearControls);
for(const b of root.querySelectorAll("[data-key]")){const k=b.dataset.key;const i=k==="HandL"?0:k==="HandR"?1:-1;b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(i>=0)hand(i,"touch"+e.pointerId,true);else{localKeys.add(k);if(["Space","KeyM","KeyR","KeyF"].includes(k))pulse(k);}b.classList.add("held");});const off=e=>{if(i>=0)hand(i,"touch"+e.pointerId,false,e.type!=="pointerup");else localKeys.delete(k);b.classList.remove("held");};b.addEventListener("pointerup",off);b.addEventListener("pointercancel",off);b.addEventListener("lostpointercapture",off);}
function pollGamepad(){padMask=0;if(!menu.hidden)return;let pad;try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected);}catch{}if(!pad){for(let i=0;i<2;i++)hand(i,"pad",false,true);padButtons.clear();return;}const bit=k=>padMask|=1<<keys.indexOf(k),down=i=>!!pad.buttons[i]?.pressed;const x=pad.axes[0]||0,z=pad.axes[1]||0;if(x<-.24||down(14))bit("KeyA");if(x>.24||down(15))bit("KeyD");if(z<-.24||down(12))bit("KeyW");if(z>.24||down(13))bit("KeyS");for(const [i,k] of [[0,"Space"],[1,"KeyR"],[2,"KeyM"],[3,"ShiftLeft"]]){if(down(i)){bit(k);if(!padButtons.has(i)&&i!==3)pulse(k);padButtons.add(i);}else padButtons.delete(i);}for(let i=0;i<2;i++)hand(i,"pad",down(i+4));}
new MutationObserver(()=>{if(!visible())clearControls();else resize();}).observe(root,{attributes:true,attributeFilter:["class"]});
window.openRumble=async()=>{const token=++loadToken;document.getElementById("gamesHub")?.classList.add("hidden");root.classList.remove("hidden");window.discardBrowserTabs?.open("rumble");if(renderer){resize();return;}status("Loading 3D engine…");controlsReady(false);try{await engine();if(token!==loadToken)return;arena("roof",false);controlsReady(true);status("Ready. Choose solo or invite your friends.");}catch(e){if(token!==loadToken)return;status("3D engine could not load. Check internet / WebGL and reopen the game.");}};
window.closeRumble=()=>{loadToken++;shutdown();root.classList.add("hidden");};
document.getElementById("hubPlayRumble")?.addEventListener("click",window.openRumble);
window.addEventListener("pagehide",()=>shutdown());
})();