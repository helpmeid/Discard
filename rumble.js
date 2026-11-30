(() => {
"use strict";
const root=document.createElement("section");root.id="rumbleRoot";root.className="hidden";root.setAttribute("aria-label","Rumble Rooftops");
root.innerHTML='<style>#rumbleRoot{position:fixed;inset:0;z-index:1100;display:flex;flex-direction:column;background:#12182a;color:#fff;font:15px system-ui;overflow:hidden}#rumbleRoot.hidden,#rumbleRoot.db-away{display:none!important}#rumbleRoot *{box-sizing:border-box}#rrBar{display:flex;align-items:center;gap:10px;padding:7px 12px;background:#171c32;z-index:2}#rrBar strong{font-size:14px;letter-spacing:.08em}#rrBar button:last-child{margin-left:auto}#rrStage{position:relative;flex:1;min-height:0;overflow:hidden;isolation:isolate}#rrStage canvas{display:block;width:100%;height:100%;touch-action:none}#rrMenu{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(135deg,#131b30e8,#351b43cc);overflow:auto;padding:14px;z-index:3}#rumbleRoot [hidden]{display:none!important}.rr-panel{width:min(660px,100%);background:#202942ed;border:1px solid #ffffff2b;border-radius:24px;padding:clamp(15px,3vw,28px);box-shadow:0 24px 60px #0007}.rr-panel h1{font-size:clamp(32px,6vw,58px);line-height:.93;letter-spacing:-.05em;margin:10px 0;color:#ffd67f;text-shadow:0 4px #8b466c}.rr-panel p{color:#c1cbe1;margin:9px 0;line-height:1.4}.rr-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}#rumbleRoot button,#rumbleRoot select,#rumbleRoot input{font:inherit;color:white;background:#34425e;border:1px solid #ffffff26;border-radius:10px;padding:9px 12px;min-height:39px}#rumbleRoot button{cursor:pointer;font-weight:650}#rumbleRoot button:disabled{opacity:.5;cursor:default}#rumbleRoot .rr-primary{background:#f8c66d;color:#242036;border-color:#ffe4a4}.rr-panel label{font-size:13px;color:#c5d2ed}.rr-panel select{margin-left:5px}.rr-code{font:800 30px ui-monospace,monospace;letter-spacing:.15em;color:#ffd67f}#rrJoinCode{width:110px;text-transform:uppercase;letter-spacing:.15em}#rrStatus{min-height:24px;color:#f4d391!important}#rrHud{position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;pointer-events:none;z-index:1;text-shadow:0 2px 4px #000}#rrRoster{display:flex;gap:6px;flex-wrap:wrap;max-width:75%}.rr-player{padding:6px 10px;background:#141a2bdc;border:1px solid #ffffff33;border-radius:9px;font-size:12px}.rr-life{height:4px;background:#ffffff24;border-radius:4px;overflow:hidden;margin-top:4px}.rr-life i{display:block;height:100%;background:#93f2bd}#rrBanner{position:absolute;top:38%;left:0;right:0;text-align:center;font-weight:900;font-size:clamp(30px,7vw,76px);color:#ffd67f;text-shadow:0 5px #6f3457,0 8px 24px #000b;pointer-events:none;z-index:1}#rrHelp{position:absolute;bottom:9px;left:10px;right:10px;text-align:center;font-size:11px;color:#d4dfef;pointer-events:none;text-shadow:0 1px 4px #000}#rrTouch{position:absolute;inset:auto 8px 8px;display:flex;justify-content:space-between;pointer-events:none;z-index:2}#rrTouch .rr-pad{display:grid;grid-template-columns:repeat(3,42px);gap:4px}#rrTouch button{pointer-events:auto;touch-action:none;min-height:42px;padding:2px;font-size:12px;background:#25324cbb}#rrTouch button.held{background:#f8c66d;color:#222}@media(pointer:fine){#rrTouch{display:none}}@media(pointer:coarse){#rrHelp{display:none}}</style><div id="rrBar"><strong>RUMBLE ROOFTOPS</strong><span id="rrNet">Offline</span><button id="rrLeave" type="button">Lobby</button><button id="rrReturn" type="button">Return to Discard</button></div><div id="rrStage"><div id="rrHud" hidden><div id="rrRoster"></div><span id="rrTime"></span></div><div id="rrBanner" hidden></div><div id="rrHelp" hidden>WASD move · Space jump · J/K punch · Q/E grab · Shift lift · F throw · R headbutt</div><div id="rrTouch" hidden><div class="rr-pad"><span></span><button data-key="KeyW">▲</button><span></span><button data-key="KeyA">◀</button><button data-key="KeyS">▼</button><button data-key="KeyD">▶</button><span></span><button data-key="Space">Jump</button></div><div class="rr-pad"><button data-key="KeyQ">Grab L</button><button data-key="ShiftLeft">Lift</button><button data-key="KeyE">Grab R</button><button data-key="KeyJ">Punch L</button><button data-key="KeyF">Throw</button><button data-key="KeyK">Punch R</button><span></span><button data-key="KeyR">Head</button></div></div><div id="rrMenu"><div class="rr-panel"><div style="font-size:11px;letter-spacing:.16em;color:#a8b9e0">DISCARD ORIGINAL · PHYSICS PARTY</div><h1>RUMBLE<br>ROOFTOPS</h1><p>Last fighter standing wins. Grab your friends, lift them up, and send them over the edge!</p><div class="rr-row"><label>Arena <select id="rrMap"><option value="roof">Rooftop</option><option value="barge">Cargo Barge</option><option value="mill">Spinner Mill</option><option value="yard">Scrap Yard</option></select></label><label>Bots <select id="rrBots"><option>0</option><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option></select></label><label>Wins <select id="rrWins"><option>1</option><option selected>3</option><option>5</option></select></label></div><div class="rr-row"><button class="rr-primary" id="rrSolo">Play with bots</button><button id="rrHost">Host friends</button><input id="rrJoinCode" maxlength="5" placeholder="ABCDE" autocomplete="off" aria-label="Room code"><button id="rrJoin">Join</button></div><div id="rrRoom" hidden><div class="rr-row"><span class="rr-code" id="rrCode"></span><button id="rrCopy">Copy code</button><button class="rr-primary" id="rrStart">Start match</button></div><p id="rrMembers"></p></div><p id="rrStatus" role="status">Loading 3D engine…</p><p style="font-size:12px">Controls: WASD, Space, J/K punches, Q/E hold to grab, Shift lift, F throw, R headbutt. Touch controls on phones. 2–6 fighters.</p></div></div></div>';
document.body.append(root);
const $=id=>root.querySelector("#"+id), stage=$("rrStage"),menu=$("rrMenu");
const colors=[0xff6b72,0x50b9ff,0xfbd067,0x7cdd9b,0xbb8af3,0xff9664], maps=["roof","barge","mill","yard"], parts=["body","head","leftArm","rightArm","leftLeg","rightLeg"];
const keys=["KeyW","KeyA","KeyS","KeyD","Space","KeyJ","KeyK","KeyQ","KeyE","ShiftLeft","KeyF","KeyR"];
let T,C,renderer,scene,camera,world,enginePromise,renderID=0,prev=0,acc=0,netTick=0,uiTick=0,lastSnapshot=0,lastInput=0,paused=false,loadToken=0,roomToken=0;
let peer=null,hostLink=null,links=new Map(),members=[],mode="idle",localID="local",roomCode="",connecting=false,networkTimer=0,joinRetry=0;
let fighters=[],meshes=new Map(),arenaMeshes=[],moving=[],score={},match=null,mapID="roof",remoteState=null,remoteSeq=-1,snapshotSeq=0,localKeys=new Set(),inputs=new Map(),effects=[];
const status=s=>$("rrStatus").textContent=s;
const visible=()=>!root.classList.contains("hidden")&&!root.classList.contains("db-away");
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const escapeText=s=>String(s).replace(/[<>&"' ]/g,x=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&#39;"," ":" "}[x]));
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[x%26]).join("");
const freshID=()=>Array.from(crypto.getRandomValues(new Uint32Array(2)),x=>x.toString(36)).join("");
const peerID=c=>"discard-rumble-v2-"+c;
const config={iceServers:[{urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302","stun:global.stun.twilio.com:3478"]},{urls:["turn:openrelay.metered.ca:80","turn:openrelay.metered.ca:443","turns:openrelay.metered.ca:443?transport=tcp"],username:"openrelayproject",credential:"openrelayproject"}]};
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
 } else {
  box(14,1,14,0,-.5,0,0x60677f);box(2,1,2,0,.5,0,0x333e55);
  const beam=box(12,.55,.55,0,.75,0,0xe9a751,false);const body=floorBody(12,.55,.55,0,.75,0,{type:C.Body.KINEMATIC});moving.push({m:beam.m,b:body});
  for(let i=0;i<8;i++){const a=i*Math.PI/4;box(.6,.18,.6,Math.cos(a)*6.5,.09,Math.sin(a)*6.5,0xffd26e,false);}
 }
}
function makeVisual(id,index,name){
 if(meshes.has(id))return meshes.get(id);
 const col=colors[index%colors.length], v={parts:[],shadow:null,name,index};
 function shape(geo,color){const m=new T.Mesh(geo,mat(color));scene.add(m);v.parts.push(m);return m;}
 const body=shape(new T.CapsuleGeometry(.48,.55,6,12),col);
 const belly=new T.Mesh(new T.SphereGeometry(.35,8,6),mat(0xffffff));belly.scale.set(.85,1,.35);belly.position.set(0,-.03,.40);body.add(belly);
 const head=shape(new T.SphereGeometry(.43,16,12),col);head.scale.set(1,1.03,1);
 for(const x of [-.15,.15]){const eye=new T.Mesh(new T.SphereGeometry(.075,8,6),mat(0x20283a));eye.position.set(x,.08,.397);head.add(eye);}
 const brow=new T.Mesh(new T.BoxGeometry(.38,.045,.07),mat(col));brow.position.set(0,.18,.39);head.add(brow);
 const mouth=new T.Mesh(new T.BoxGeometry(.14,.045,.03),mat(0x382f40));mouth.position.set(0,-.11,.425);head.add(mouth);
 for(let i=0;i<2;i++){const hand=shape(new T.CapsuleGeometry(.22,.37,3,8),col);const glove=new T.Mesh(new T.SphereGeometry(.255,8,6),mat(col));glove.position.y=-.21;hand.add(glove);}
 for(let i=0;i<2;i++){const leg=shape(new T.CapsuleGeometry(.22,.33,3,8),col);const shoe=new T.Mesh(new T.BoxGeometry(.42,.24,.54),mat(0x29374b));shoe.position.set(0,-.20,.13);leg.add(shoe);}
 v.shadow=new T.Mesh(new T.CircleGeometry(.68,16),new T.MeshBasicMaterial({color:0x111b2b,transparent:true,opacity:.22,depthWrite:false}));v.shadow.rotation.x=-Math.PI/2;v.shadow.position.y=.035;scene.add(v.shadow);meshes.set(id,v);return v;
}
function makeFighter(m,index){
 const a=index*2*Math.PI/Math.max(2,members.length),x=Math.sin(a)*3.6,z=Math.cos(a)*3.6,group=1<<(index+1);
 const f={id:m.id,name:m.name,index,bot:!!m.bot,bodies:[],joints:[],grabs:[null,null],hp:100,ko:0,alive:true,angle:Math.atan2(-x,-z),cool:[0,0],headCool:0,jumpCool:0,throwCool:0,punch:[0,0],hit:[false,false],headHit:false,previous:0,botNext:0,botMask:0,botTarget:null};
 const offsets=[[0,0,0],[0,.94,0],[-.70,.05,0],[.70,.05,0],[-.26,-.87,0],[.26,-.87,0]];
 for(let i=0;i<6;i++){const p=offsets[i],mass=i===0?4.2:i===1?1.1:.72;const b=new C.Body({mass,position:V(x+p[0],1.75+p[1],z),linearDamping:.19,angularDamping:.35,collisionFilterGroup:group,collisionFilterMask:~group});
  if(i===0)b.addShape(new C.Sphere(.46),V(0,.27,0)),b.addShape(new C.Sphere(.47),V(0,-.27,0));else if(i===1)b.addShape(new C.Sphere(.42));else b.addShape(new C.Sphere(.22),V(0,.18,0)),b.addShape(new C.Sphere(.24),V(0,-.18,0));
  b.allowSleep=false;b.quaternion.setFromAxisAngle(V(0,1,0),f.angle);world.addBody(b);f.bodies.push(b);
 }
 const pivots=[[0,.52,0,0,-.42,0],[-.43,.28,0,.18,.22,0],[.43,.28,0,-.18,.22,0],[-.25,-.53,0,0,.32,0],[.25,-.53,0,0,.32,0]];
 for(let i=1;i<6;i++){const p=pivots[i-1];const j=new C.PointToPointConstraint(f.bodies[0],V(...p.slice(0,3)),f.bodies[i],V(...p.slice(3)),95);j.collideConnected=false;world.addConstraint(j);f.joints.push(j);}
 makeVisual(f.id,index,f.name);return f;
}
function releaseGrab(f,side,throwing=false){
 const g=f.grabs[side];if(!g)return;world?.removeConstraint(g.joint);f.grabs[side]=null;
 if(throwing&&g.target?.alive){const d=V(Math.sin(f.angle)*17,10,Math.cos(f.angle)*17);g.target.bodies[0].applyImpulse(d);g.target.hp=Math.max(0,g.target.hp-12);if(g.target.hp<=0)knock(g.target);}
}
function knock(f){if(f.ko>0||!f.alive)return;f.ko=3.8;f.hp=0;releaseGrab(f,0);releaseGrab(f,1);f.bodies[0].applyImpulse(V(0,1.3,0),V(.4,.4,0));}
function kill(f){if(!f.alive)return;f.alive=false;releaseGrab(f,0);releaseGrab(f,1);for(const other of fighters)for(let i=0;i<2;i++)if(other.grabs[i]?.target===f)releaseGrab(other,i);for(const b of f.bodies)world.removeBody(b);for(const j of f.joints)world.removeConstraint(j);}
function inputMask(){let m=0;keys.forEach((k,i)=>{if(localKeys.has(k))m|=1<<i;});return m;}
const has=(m,k)=>!!(m&(1<<keys.indexOf(k)));
function botInput(f,dt){
 f.botNext-=dt;if(f.botNext>0)return f.botMask;f.botNext=.13+Math.random()*.13;
 const b=f.bodies[0],alive=fighters.filter(o=>o!==f&&o.alive);
 let target=alive.sort((a,c)=>b.position.distanceTo(a.bodies[0].position)-b.position.distanceTo(c.bodies[0].position))[0];
 if(!target)return 0;let dx=target.bodies[0].position.x-b.position.x,dz=target.bodies[0].position.z-b.position.z;
 const edge=Math.abs(b.position.x)>6||Math.abs(b.position.z)>(mapID==="barge"?4:5);
 if(edge){dx=-b.position.x;dz=-b.position.z;}
 let m=0,dist=Math.hypot(dx,dz);const set=k=>m|=1<<keys.indexOf(k);
 if(dist>1.1||edge){if(dx>.35)set("KeyD");if(dx<-.35)set("KeyA");if(dz>.35)set("KeyS");if(dz<-.35)set("KeyW");}
 if(dist<1.7&&!edge){if(Math.random()<.68)set(Math.random()<.5?"KeyJ":"KeyK");if(Math.random()<.22||f.grabs[0])set("KeyQ");if(Math.random()<.22||f.grabs[1])set("KeyE");if(f.grabs.some(Boolean)){set("ShiftLeft");if(Math.random()<.22)set("KeyF");}if(Math.random()<.13)set("KeyR");}
 if(Math.random()<.06)set("Space");return f.botMask=m;
}
function supportForRecovery(p){return p.y>0&&Math.abs(p.x)<(mapID==="mill"?7:7.5)&&Math.abs(p.z)<(mapID==="barge"?5:mapID==="roof"?6:7);}
function steer(f,mask,dt){
 if(!f.alive)return;const b=f.bodies[0],pos=b.position;f.cool=f.cool.map(n=>Math.max(0,n-dt));f.punch=f.punch.map(n=>Math.max(0,n-dt));f.headCool=Math.max(0,f.headCool-dt);f.jumpCool=Math.max(0,f.jumpCool-dt);f.throwCool=Math.max(0,f.throwCool-dt);
 if(pos.y< -5.0||Math.abs(pos.x)>30||Math.abs(pos.z)>30){kill(f);return;}
 if(f.ko>0){f.ko=Math.max(0,f.ko-dt);if(f.ko===0){f.hp=60;if(supportForRecovery(pos))b.applyImpulse(V(0,7,0));}f.previous=mask;return;}
 f.hp=Math.min(100,f.hp+dt*2.2);
 const dx=Number(has(mask,"KeyD"))-Number(has(mask,"KeyA")),dz=Number(has(mask,"KeyS"))-Number(has(mask,"KeyW")),len=Math.hypot(dx,dz);
 if(len>.01){let desired=Math.atan2(dx,dz),d=Math.atan2(Math.sin(desired-f.angle),Math.cos(desired-f.angle));f.angle+=clamp(d,-dt*11,dt*11);}
 const forward=V(Math.sin(f.angle),0,Math.cos(f.angle)),right=V(Math.cos(f.angle),0,-Math.sin(f.angle));
 let support=Math.abs(pos.x)<(mapID==="mill"?7:7.5)&&Math.abs(pos.z)<(mapID==="barge"?5:mapID==="roof"?6:7);
 const onGround=support&&pos.y<2.1&&pos.y>0.35&&b.velocity.y<2;
 const speed=f.grabs.some(Boolean)?3.0:4.6;const vx=len?dx/len*speed:0,vz=len?dz/len*speed:0;
 const up=b.quaternion.vmult(V(0,1,0)),cross=up.cross(V(0,1,0));b.torque.vadd(V(cross.x*52-b.angularVelocity.x*7,0,cross.z*52-b.angularVelocity.z*7),b.torque);
 const facing=b.quaternion.vmult(V(0,0,1)),yaw=Math.atan2(facing.x,facing.z),dy=Math.atan2(Math.sin(f.angle-yaw),Math.cos(f.angle-yaw));b.torque.y+=dy*20-b.angularVelocity.y*4;
 const gain=onGround?26:4.5;b.force.x+=clamp((vx-b.velocity.x)*gain,-60,60);b.force.z+=clamp((vz-b.velocity.z)*gain,-60,60);
 if(onGround){b.force.y+=clamp((1.72-pos.y)*125-b.velocity.y*16+70,-25,155);}
 if(has(mask,"Space")&&!has(f.previous,"Space")&&onGround&&f.jumpCool===0){b.applyImpulse(V(0,26,0));f.jumpCool=.48;}
 const t=match.elapsed*11,walk=len&&onGround?Math.sin(t+f.index):0,lift=has(mask,"ShiftLeft");
 for(let i=1;i<6;i++){
  const limb=f.bodies[i];let x=0,y=0,z=0;
  if(i===1){y=.93;z=has(mask,"KeyR")&&f.headCool>.25?.20:0;}
  else if(i===2||i===3){const side=i-2;x=side===0?-.74:.74;y=lift?.60:f.grabs[side]?.target?.ko>0?.30:.02;z=f.punch[side]>0?(.55+.40*Math.sin(Math.PI*(1-f.punch[side]/.26))):has(mask,side===0?"KeyQ":"KeyE")?.55:.10; if(f.grabs[side]?.target){if(lift){const target=f.grabs[side].target.bodies[0];const desired=pos.y+1.05;target.applyForce(V(forward.x*12,clamp((desired-target.position.y)*52-target.velocity.y*8,0,75),forward.z*12));}if(!lift)continue;y=.70;z=.55;}else if(f.grabs[side])continue;}
  else{x=i===4?-.27:.27;y=-.90;z=(i===4?walk:-walk)*.23;}
  const target=V(pos.x+right.x*x+forward.x*z,pos.y+y,pos.z+right.z*x+forward.z*z),error=target.vsub(limb.position),relative=b.velocity.vsub(limb.velocity);
  const force=V(clamp(error.x*48+relative.x*6,-45,45),clamp(error.y*48+relative.y*6,-45,45),clamp(error.z*48+relative.z*6,-45,45));limb.applyForce(force);
 }
 for(let s=0;s<2;s++){
  const punch=s===0?"KeyJ":"KeyK",grab=s===0?"KeyQ":"KeyE",hand=f.bodies[s+2];
  if(has(mask,punch)&&f.cool[s]===0&&!f.grabs[s]){f.cool[s]=.39;f.punch[s]=.26;f.hit[s]=false;hand.applyImpulse(V(forward.x*3.6,.25,forward.z*3.6));}
  if(f.punch[s]>.035&&f.punch[s]<.22&&!f.hit[s]){
   const tip=hand.position.vadd(forward.scale(.20));
   let victim=null,hitPart=0,best=.70;
   for(const o of fighters){if(o===f||!o.alive)continue;for(let i=0;i<2;i++){const d=tip.distanceTo(o.bodies[i].position);if(d<best){best=d;victim=o;hitPart=i;}}}
   if(victim){f.hit[s]=true;const power=hitPart===1?23:15;victim.hp=Math.max(0,victim.hp-power);victim.bodies[hitPart].applyImpulse(V(forward.x*4.8,1.5,forward.z*4.8));victim.bodies[0].applyImpulse(V(forward.x*4.0,1.1,forward.z*4.0),V(0,.35,0));burst(victim.bodies[hitPart].position,0xffdd87);if(!victim.hp)knock(victim);}
  }
  if(!has(mask,grab)){releaseGrab(f,s);continue;}
  if(!f.grabs[s]&&f.throwCool===0){
   let near=null,nd=1.30;for(const o of fighters){if(o===f||!o.alive)continue;const d=hand.position.distanceTo(o.bodies[0].position);if(d<nd){nd=d;near=o;}}
   if(near){const j=new C.PointToPointConstraint(hand,V(0,-.12,0),near.bodies[0],V(s===0?.32:-.32,.25,0),100);j.collideConnected=false;world.addConstraint(j);f.grabs[s]={joint:j,target:near};}
   else if(pos.y<1.2&&pos.y>-.9){const hx=mapID==="mill"?7:7.5,hz=mapID==="barge"?5:mapID==="roof"?6:7;let ex=clamp(pos.x,-hx,hx),ez=clamp(pos.z,-hz,hz);if(Math.abs(Math.abs(pos.x)-hx)<.85||Math.abs(Math.abs(pos.z)-hz)<.85){if(Math.abs(Math.abs(pos.x)-hx)<Math.abs(Math.abs(pos.z)-hz))ex=Math.sign(pos.x)*hx;else ez=Math.sign(pos.z)*hz;const anchor=V(ex,.12,ez);if(hand.position.distanceTo(anchor)<1.65){const ground=world.bodies[0],pivot=anchor.vsub(ground.position);const j=new C.PointToPointConstraint(hand,V(0,0,0),ground,pivot,180);world.addConstraint(j);f.grabs[s]={joint:j,target:null,edge:anchor};}}}
  }else if(f.grabs[s]?.edge&&(lift||has(mask,"Space"))){const e=f.grabs[s].edge;b.applyForce(V(-Math.sign(e.x)*24,95,-Math.sign(e.z)*24));if(pos.y>1.1)releaseGrab(f,s);}
 }
 if(has(mask,"KeyF")&&!has(f.previous,"KeyF")&&f.throwCool===0){f.throwCool=.55;const same=f.grabs[0]?.target&&f.grabs[0].target===f.grabs[1]?.target;releaseGrab(f,0,true);releaseGrab(f,1,!same);}
 if(has(mask,"KeyR")&&f.headCool===0){f.headCool=.50;f.headHit=false;f.bodies[1].applyImpulse(V(forward.x*3,.2,forward.z*3));}if(f.headCool>.22&&f.headCool<.44&&!f.headHit){for(const o of fighters){if(o===f||!o.alive)continue;const d=o.bodies[0].position.vsub(pos);if(d.dot(forward)>0&&Math.min(f.bodies[1].position.distanceTo(o.bodies[1].position),f.bodies[1].position.distanceTo(o.bodies[0].position))<.95){f.headHit=true;o.hp=Math.max(0,o.hp-26);o.bodies[0].applyImpulse(V(forward.x*5,1,forward.z*5));burst(o.bodies[0].position,0xfff0b5);if(!o.hp)knock(o);break;}}}
 f.previous=mask;
}
function burst(pos,color){if(effects.length>18)return;for(let i=0;i<3;i++){const m=new T.Mesh(new T.SphereGeometry(.075,5,4),new T.MeshBasicMaterial({color}));m.position.set(pos.x,pos.y+.4,pos.z);scene.add(m);effects.push({m,t:.30,v:new T.Vector3((Math.random()-.5)*5,2+Math.random()*3,(Math.random()-.5)*5)});}}
function startMatch(){
 if(mode==="guest")return;const human=mode==="host"?members.filter(x=>!x.bot):[{id:localID,name:"You"}];const n=Math.min(6-human.length,Math.max(mode==="solo"?1:0,Number($("rrBots").value)));
 members=[...human,...Array.from({length:n},(_,i)=>({id:"bot-"+i,name:"Bot "+(i+1),bot:true}))];if(members.length<2){status("Add a bot or invite a friend first.");return;}
 score=Object.fromEntries(members.map(x=>[x.id,0]));match={phase:"countdown",clock:3,elapsed:0,round:1,target:Number($("rrWins").value),winner:"",map:$("rrMap").value};newRound();
 if(mode==="host")broadcast({type:"start",members,map:match.map,target:match.target});showGame();
}
function newRound(){arena(match.map,true);fighters=members.map(makeFighter);match.phase="countdown";match.clock=3;match.elapsed=0;match.winner="";inputs.clear();}
function showGame(){menu.hidden=true;$("rrHud").hidden=false;$("rrHelp").hidden=false;$("rrTouch").hidden=false;$("rrBanner").hidden=false;localKeys.clear();resize();}
function sim(dt){
 if(!match||!world)return;
 if(match.phase==="countdown"){for(const f of fighters)steer(f,0,dt);match.clock-=dt;if(match.clock<=0){match.phase="fight";match.clock=95;}}
 if(match.phase==="fight"){match.elapsed+=dt;match.clock-=dt;
  for(const f of fighters){const entry=inputs.get(f.id),m=f.bot?botInput(f,dt):f.id===localID?inputMask():entry&&performance.now()-entry.at<650?entry.mask:0;steer(f,m,dt);}
  const alive=fighters.filter(f=>f.alive);
  if(alive.length<=1||match.clock<=0){let winner=alive.length===1?alive[0]:null;if(!winner&&match.clock<=0)winner=alive.slice().sort((a,b)=>b.hp-a.hp)[0];if(winner)score[winner.id]=(score[winner.id]||0)+1;match.winner=winner?.name||"Draw";match.phase=winner&&score[winner.id]>=match.target?"finished":"roundover";match.clock=3.5;}
 }
 if(match.phase==="roundover"){match.clock-=dt;if(match.clock<=0){match.round++;newRound();}}
 for(const m of moving){const a=match.elapsed*.85;if(m.b){m.b.angularVelocity.set(0,.85,0);m.b.quaternion.setFromAxisAngle(V(0,1,0),a);}m.m.rotation.y=a;}
 if(match.phase!=="finished")world.step(dt);
}
function state(increment=true){return {type:"snapshot",seq:increment?++snapshotSeq:snapshotSeq,match:{...match},score:{...score},fighters:fighters.map(f=>({id:f.id,name:f.name,index:f.index,hp:f.hp,ko:f.ko,alive:f.alive,grab:f.grabs.some(Boolean),p:f.bodies.map(b=>[b.position.x,b.position.y,b.position.z,b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w])}))};}
function drawState(s,dt,interpolate){
 if(!s||!scene)return;for(const f of s.fighters){const v=makeVisual(f.id,f.index,f.name);const a=interpolate?1-Math.exp(-dt*18):1;for(let i=0;i<6;i++){const m=v.parts[i],p=f.p[i];m.visible=f.alive;if(!f.alive)continue;const target=new T.Vector3(p[0],p[1],p[2]),q=new T.Quaternion(p[3],p[4],p[5],p[6]);if(interpolate&&i===1&&v.lastHP!==undefined&&f.hp<v.lastHP-5)burst({x:p[0],y:p[1],z:p[2]},0xffdd87);if(!v.seen||m.position.distanceTo(target)>5){m.position.copy(target);m.quaternion.copy(q);}else{m.position.lerp(target,a);m.quaternion.slerp(q,a);}}v.seen=true;v.lastHP=f.hp;v.shadow.visible=f.alive&&f.p[0][1]>.1&&Math.abs(f.p[0][0])<7.5&&Math.abs(f.p[0][2])<7;v.shadow.position.set(f.p[0][0],.035,f.p[0][2]);}
 if(interpolate)for(const m of moving)m.m.rotation.y=s.match.elapsed*.85;
 const active=s.fighters.filter(f=>f.alive);let x=0,z=0;for(const f of active){x+=f.p[0][0];z+=f.p[0][2];}if(active.length){x/=active.length;z/=active.length;}const spread=active.reduce((max,f)=>Math.max(max,Math.hypot(f.p[0][0]-x,f.p[0][2]-z)),0),zoom=clamp(spread,2.5,8);camera.position.lerp(new T.Vector3(x*.55,12+zoom*.65,z*.55+15+zoom*.8),1-Math.exp(-dt*5));camera.lookAt(x*.32,.25,z*.32);
}
function hud(s){if(!s)return;const m=s.match;$("rrTime").textContent="ROUND "+m.round+" · "+Math.max(0,Math.ceil(m.clock))+"s";$("rrRoster").innerHTML=s.fighters.map(f=>'<div class="rr-player" style="border-color:#'+colors[f.index%colors.length].toString(16).padStart(6,"0")+'">'+escapeText(f.name)+(f.id===localID?" (you)":"")+' · '+(s.score[f.id]||0)+' '+(!f.alive?"OUT":f.ko>0?"KO":f.grab?"GRAB":"")+'<div class="rr-life"><i style="width:'+clamp(f.hp,0,100)+'%"></i></div></div>').join("");
 const banner=$("rrBanner");banner.hidden=m.phase==="fight";banner.textContent=m.phase==="countdown"?String(Math.max(1,Math.ceil(m.clock))):m.phase==="roundover"?(m.winner==="Draw"?"DRAW":m.winner+" WINS!"):m.phase==="finished"?m.winner+" WINS THE MATCH!":"";
}
function frame(now){renderID=requestAnimationFrame(frame);const dt=Math.min(.075,(now-(prev||now))/1000);prev=now;if(!renderer)return;const live=visible()&&!document.hidden;
 if(!live&&mode!=="host"&&mode!=="guest"){acc=0;return;}
 if(match&&mode!=="guest"){acc=Math.min(acc+dt,.13);while(acc>=1/60){sim(1/60);acc-=1/60;}netTick+=dt;if(mode==="host"&&netTick>=.05){netTick=0;broadcast(state());}}
 if(mode==="guest"&&match&&hostLink?.open){if(now-lastInput>33){lastInput=now;try{hostLink.send({type:"input",mask:live?inputMask():0});}catch{}}if(now-lastSnapshot>9000&&match.phase!=="finished"){leave("Host stopped responding. Rejoin the room.");}}
 if(!live)return;const s=mode==="guest"?remoteState:match?state(false):null;
 if(s){drawState(s,dt,mode==="guest");uiTick+=dt;if(uiTick>.1){uiTick=0;hud(s);}}
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.t-=dt;e.m.position.addScaledVector(e.v,dt);if(e.t<=0){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose();effects.splice(i,1);}}
 renderer.render(scene,camera);
}
function send(c,m){if(c?.open)try{c.send(m);}catch{}}
function broadcast(m){for(const c of links.values())send(c,m);}
function lobby(){menu.hidden=false;$("rrHud").hidden=true;$("rrHelp").hidden=true;$("rrTouch").hidden=true;$("rrBanner").hidden=true;localKeys.clear();}
function roster(){const humans=members.filter(m=>!m.bot);$("rrRoom").hidden=!(mode==="host"||mode==="guest");$("rrCode").textContent=roomCode;$("rrStart").hidden=mode!=="host";$("rrCopy").hidden=!roomCode;$("rrMembers").textContent=humans.map(m=>m.name).join(" · ")+" ("+humans.length+"/6 players)";$("rrNet").textContent=mode==="host"?"Host · "+roomCode:mode==="guest"?"Guest · "+roomCode:"Offline";if(mode==="host")broadcast({type:"lobby",members:humans,map:$("rrMap").value});}
function shutdown(){roomToken++;clearTimeout(networkTimer);clearTimeout(joinRetry);connecting=false;const p=peer,c=hostLink,all=[...links.values()];peer=null;hostLink=null;links.clear();try{c?.close();}catch{}for(const l of all)try{l.close();}catch{}try{p?.destroy();}catch{}members=[];roomCode="";mode="idle";match=null;remoteSeq=-1;remoteState=null;inputs.clear();localKeys.clear();if(scene)arena("roof",false);lobby();roster();controlsReady(!!renderer);}
function leave(message="Choose solo play or create a friend room."){shutdown();status(message);}
function host(){if(!renderer||typeof Peer!=="function"){status("Multiplayer library unavailable. Check internet and reload.");return;}shutdown();mode="host";localID="host-"+freshID();members=[{id:localID,name:"Host"}];roomCode=code();const token=roomToken;connecting=true;controlsReady(false);status("Creating room…");
 const p=new Peer(peerID(roomCode),{config});peer=p;networkTimer=setTimeout(()=>{if(token===roomToken&&connecting)leave("Could not create room. Try again.");},15000);
 p.on("open",()=>{if(token!==roomToken)return;connecting=false;clearTimeout(networkTimer);controlsReady(true);roster();status("Share the code with friends, then start.");});
 p.on("connection",c=>{if(token!==roomToken||match||members.length>=6||c.metadata?.game!=="rumble-v2"){c.on("open",()=>{send(c,{type:"reject",reason:"Room full, already playing, or different game version."});setTimeout(()=>c.close(),350);});return;}
 let registered=false;const expiry=setTimeout(()=>{if(!registered)c.close();},5000);
 c.on("open",()=>{if(token!==roomToken)c.close();});
 c.on("data",m=>{if(token!==roomToken||!m||typeof m!=="object")return;if(!registered){if(m.type!=="hello"||members.length>=6||match)return;clearTimeout(expiry);registered=true;links.set(c.peer,c);members.push({id:c.peer,name:"Player "+(members.length+1)});send(c,{type:"welcome",id:c.peer,code:roomCode});roster();return;}if(m.type==="input"&&Number.isInteger(m.mask))inputs.set(c.peer,{mask:m.mask&4095,at:performance.now()});});
 const closed=()=>{clearTimeout(expiry);if(token!==roomToken||!registered)return;registered=false;links.delete(c.peer);inputs.delete(c.peer);if(match){const f=fighters.find(f=>f.id===c.peer);if(f)kill(f);members=members.filter(m=>m.id!==c.peer);}else{members=members.filter(m=>m.id!==c.peer);roster();}};c.on("close",closed);c.on("error",closed);
 });p.on("disconnected",()=>{if(token===roomToken)try{p.reconnect();}catch{}});p.on("error",e=>{if(token===roomToken&&connecting)leave("Room error: "+(e.type||"network")+". Try again.");});}
function join(){
 const c=$("rrJoinCode").value.trim().toUpperCase();if(!/^[A-Z]{5}$/.test(c)){status("Enter a five-letter room code.");return;}if(!renderer||typeof Peer!=="function"){status("Multiplayer library unavailable.");return;}
 shutdown();mode="guest";roomCode=c;const token=roomToken;connecting=true;controlsReady(false);status("Joining "+c+"…");
 const p=new Peer({config});peer=p;let attempts=0,joined=false,current=null;
 const connect=()=>{if(token!==roomToken||joined)return;if(++attempts>4){leave("Room unavailable. Check the code and host version.");return;}try{current?.close();}catch{}const l=p.connect(peerID(c),{reliable:true,metadata:{game:"rumble-v2"}});current=l;hostLink=l;
  clearTimeout(joinRetry);joinRetry=setTimeout(connect,4200);
  l.on("open",()=>{if(token!==roomToken||current!==l)return;send(l,{type:"hello"});});
  l.on("data",m=>{if(token!==roomToken||current!==l||!m||typeof m!=="object")return;
   if(m.type==="reject"){leave(m.reason||"Cannot join this room.");return;}
   if(m.type==="welcome"){joined=true;connecting=false;localID=m.id;clearTimeout(joinRetry);clearTimeout(networkTimer);controlsReady(true);roster();status("Connected. Waiting for host.");}
   else if(joined&&m.type==="lobby"&&Array.isArray(m.members)){members=m.members.slice(0,6);roster();if(maps.includes(m.map))$("rrMap").value=m.map;}
   else if(joined&&m.type==="start"&&Array.isArray(m.members)&&maps.includes(m.map)){members=m.members.slice(0,6);arena(m.map,false);match={phase:"countdown"};remoteSeq=-1;lastSnapshot=performance.now();showGame();}
   else if(joined&&match&&m.type==="snapshot"&&Number.isInteger(m.seq)&&m.seq>remoteSeq&&Array.isArray(m.fighters)&&m.fighters.length<=6&&m.match&&m.score){remoteSeq=m.seq;remoteState=m;match=m.match;lastSnapshot=performance.now();}
   else if(m.type==="lobby-return"){match=null;arena("roof",false);lobby();roster();status("Host returned to lobby.");}
  });l.on("close",()=>{if(token===roomToken&&current===l&&joined)leave("Host disconnected.");});l.on("error",()=>{if(token===roomToken&&current===l&&joined)leave("Connection lost.");});
 };
 p.on("open",connect);p.on("error",e=>{if(token!==roomToken)return;if(e.type==="peer-unavailable"&&!joined)return;if(!joined)leave("Connection error: "+(e.type||"network"));});p.on("disconnected",()=>{if(token===roomToken)try{p.reconnect();}catch{}});networkTimer=setTimeout(()=>{if(token===roomToken&&!joined)leave("Joining timed out. Try again.");},22000);
}
$("rrSolo").onclick=()=>{if(!renderer)return;shutdown();mode="solo";localID="local";startMatch();};
$("rrHost").onclick=host;$("rrJoin").onclick=join;$("rrStart").onclick=()=>{if(mode==="host"&&!connecting)startMatch();};
$("rrJoinCode").addEventListener("input",()=>{$("rrJoinCode").value=$("rrJoinCode").value.toUpperCase().replace(/[^A-Z]/g,"").slice(0,5);});
$("rrJoinCode").addEventListener("keydown",e=>{if(e.key==="Enter")join();});
$("rrCopy").onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);status("Room code copied.");}catch{status("Room code: "+roomCode);}};
$("rrLeave").onclick=()=>{if(mode==="host"&&match){broadcast({type:"lobby-return"});match=null;members=members.filter(m=>!m.bot);arena("roof",false);lobby();roster();status("Start another match or invite friends.");}else leave();};
$("rrReturn").onclick=()=>{window.discardBrowserTabs?.activate("discard");};
function key(e,on){if(!visible()||menu.hidden===false||!keys.includes(e.code)||e.target?.matches("input,textarea,select"))return;if(on)localKeys.add(e.code);else localKeys.delete(e.code);e.preventDefault();e.stopImmediatePropagation();}
window.addEventListener("keydown",e=>key(e,true),true);window.addEventListener("keyup",e=>key(e,false),true);
window.addEventListener("blur",()=>localKeys.clear());document.addEventListener("visibilitychange",()=>{localKeys.clear();});
for(const b of root.querySelectorAll("[data-key]")){const k=b.dataset.key;b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);localKeys.add(k);b.classList.add("held");});const off=()=>{localKeys.delete(k);b.classList.remove("held");};b.addEventListener("pointerup",off);b.addEventListener("pointercancel",off);b.addEventListener("lostpointercapture",off);}
new MutationObserver(()=>{if(!visible())localKeys.clear();else resize();}).observe(root,{attributes:true,attributeFilter:["class"]});
window.openRumble=async()=>{const token=++loadToken;document.getElementById("gamesHub")?.classList.add("hidden");root.classList.remove("hidden");window.discardBrowserTabs?.open("rumble");if(renderer){resize();return;}status("Loading 3D engine…");controlsReady(false);try{await engine();if(token!==loadToken)return;arena("roof",false);controlsReady(true);status("Ready. Choose solo or invite your friends.");}catch(e){if(token!==loadToken)return;status("3D engine could not load. Check internet / WebGL and reopen the game.");}};
window.closeRumble=()=>{loadToken++;shutdown();root.classList.add("hidden");};
document.getElementById("hubPlayRumble")?.addEventListener("click",window.openRumble);
window.addEventListener("pagehide",()=>shutdown());
})();