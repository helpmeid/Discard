const stock={paint:'#ff414f',finish:0,rims:'#aeb5c6',tint:.58,ride:0,spokes:false,wing:false,kit:false,glow:false,glowColor:'#00ffff',manual:false,engine:false,turbo:false,fast:false,tires:false,ratio:3.45};
let account={name:'Guest',id:'guest'};
try{const a=parent.apexAccount;if(a?.id)account={id:String(a.id),name:String(a.name)}}catch{}
const saveKey='apex3:'+account.id;
let profile={cash:12000,car:0,builds:{},best:{},km:0,quality:0};
try{Object.assign(profile,JSON.parse(localStorage.getItem(saveKey))||{})}catch{}
let car=profile.car,mode=0,tune,state='boot',player,visual,scene,camera,renderer,world,display,preview;
let software=false,hidden=false,clock=0,weather=false,orbit=.76,drag=false,azimuth=0,camMode=0,camYaw=0,dayTime=.47,elapsed=0,fps=0,frames=0,scale=1,range=220;
let last=0,acc=0,playtime=0,saveTime=0,mapOpen=false,notice='',noticeTime=0,gamepadPrev=[];
const canvas=$('stage'),hud=$('mapCanvas'),pen=hud.getContext('2d'),keys=new Set();
const show=(str,seconds=2)=>{notice=str;noticeTime=seconds};
function save(){
 profile.car=car;
 try{localStorage.setItem(saveKey,JSON.stringify(profile))}catch{$('network').textContent='Local saves unavailable'}
}
function cash(){
 $('money').textContent='$'+profile.cash.toLocaleString()+'  ·  '+Math.floor(profile.km)+' KM';
}
function record(){
 const best=profile.best[mode];
 $('record').textContent=mode===0?'Explore the coast · M to set GPS':best?'Personal best  '+best.toFixed(2)+(mode===4?' pts':' s'):mode===4?'90 seconds · Score with controlled slides':(courses[mode].laps||1)+' lap · Follow cyan gates';
}
function workshop(){
 $('panel').replaceChildren();
 for(const [key,name,type,cost] of [
  ['paint','Paint','color'],['finish','Finish',['Metallic','Matte','Gloss','Pearl']],['rims','Rims','color'],
  ['spokes','Extra spokes','checkbox'],['tint','Window tint',[.2,.9,.05]],['ride','Ride height',[-.07,.1,.01]],
  ['wing','Spoiler','checkbox'],['kit','Aero kit','checkbox'],['glow','Underglow','checkbox'],['glowColor','Glow','color'],
  ['manual','Manual Q / E','checkbox'],['ratio','Final drive',[2.6,4.6,.05]],['engine','Engine','checkbox',4000],
  ['turbo','Turbo','checkbox',5000],['fast','Quick shift','checkbox',2000],['tires','Grip tires','checkbox',2500]]){
  const label=document.createElement('label'),select=Array.isArray(type)&&typeof type[0]==='string';
  const input=document.createElement(select?'select':'input');
  const price=cost&&!tune[key]?cost:0;
  label.textContent=name+(price?' $'+price:'');
  if(select){type.forEach((v,i)=>input.add(new Option(v,i)));input.value=tune[key]}
  else if(Array.isArray(type)){input.type='range';[input.min,input.max,input.step]=type;input.value=tune[key]}
  else if(type==='checkbox'){input.type=type;input.checked=tune[key];input.disabled=!!cost&&tune[key]}
  else{input.type=type;input.value=tune[key]}
  input.oninput=()=>{
   if(price&&profile.cash<price){input.checked=false;$('network').textContent='Earn more by racing.';return}
   if(price){profile.cash-=price;input.disabled=true;label.firstChild.textContent=name;cash()}
   tune[key]=type==='checkbox'?input.checked:type==='color'?input.value:Number(input.value);
   visual.style(tune);save();
  };
  label.append(input);$('panel').append(label);
 }
}
function choose(n){
 car=(n+models.length)%models.length;tune=profile.builds[car]??={...stock};
 player=driver(car,models[car].axles);player.name=account.name;
 visual?.dispose();visual=carModel(car);visual.style(tune);display.add(visual.root);
 const [name,mass,torque,drive]=specs[car];
 $('model').textContent=name;$('spec').textContent=drive+'   /   '+mass+' KG   /   '+torque+' NM';
 workshop();save();cash();record();
}
function garage(){
 if(state!=='boot'){save();endEvent();disconnect();soundOff();clearFX()}
 state='garage';$('garage').hidden=false;$('hud').hidden=$('overlay').hidden=$('boot').hidden=true;
 mapOpen=false;hud.style.pointerEvents='none';pen.clearRect(0,0,innerWidth,innerHeight);
 keys.clear();choose(car);resize();
}
function setupDisplay(){
 display=new T.Scene();display.background=rgb(0x231637);display.fog=new T.FogExp2(0x482454,.038);
 display.add(new T.HemisphereLight(0xe2e6ff,0xd295fa,2.3));
 const light=new T.DirectionalLight(0xffe2c0,2.9);light.position.set(-4,7,1);display.add(light);
 const wash=new T.PointLight(0x20cfff,52,12);wash.position.set(2,2,2);display.add(wash);
 const pad=solid(0x413553),pink=lit(0xff4fa8),ice=lit(0x61f3ff);
 box(display,pad,0,-.25,0,4,.5,4,new T.CylinderGeometry(1,1,1,64));
 box(display,solid(0x17162d),0,-.55,0,80,.1,80);
 const hoop=new T.TorusGeometry(3.89,.021,6,80);
 mesh(display,hoop,pink,0,.012,0).rotation.x=PI/2;
 for(let i=0;i<40;i++){
  const a=i*PI/20;
  box(display,i%2?ice:pink,sin(a)*10,1,cos(a)*10,.09,6+2*cos(a*7),.09);
 }
 for(let j=0;j<3;j++)mesh(display,hoop,j%2?ice:pink,0,4+j*.4,0).rotation.x=PI/2;
 preview=new T.PerspectiveCamera(38,1,.06,90);
}
function resize(){
 if(!renderer)return;
 const W=innerWidth||1,H=innerHeight||1;
 const limit=[1120*scale,640,1100,1550][profile.quality],factor=Math.min(1,limit/Math.max(W,H));
 renderer.setSize(Math.floor(W*factor)||1,Math.floor(H*factor)||1,false);
 range=[scale<.78?158:220,145,235,330][profile.quality];
 const density=profile.quality===1||(!profile.quality&&scale<.78)?Math.min(1,860/Math.max(W,H)):1;
 hud.width=Math.round(W*density);hud.height=Math.round(H*density);
 pen.setTransform(hud.width/W,0,0,hud.height/H,0,0);
 lastHud=-Infinity;
 for(const cam of [preview,camera]){cam.aspect=W/H;cam.updateProjectionMatrix()}
}
function start(){
 if(state==='paused'||state==='finish'){endEvent();clearFX()}
 mapOpen=false;hud.style.pointerEvents='none';lastHud=-Infinity;last=performance.now();
 enableAudio();keys.clear();state='drive';clock=mode&&mode!==4?-3:0;acc=0;elapsed=frames=0;
 dayTime=[.47,.44,.25,.72][$('weather').selectedIndex];
 if(!online||hosting)weather=$('weather').selectedIndex===1;
 if(hosting&&online)send({kind:'go',mode,wet:weather,sky:$('weather').selectedIndex});
 $('garage').hidden=$('overlay').hidden=true;$('hud').hidden=false;
 $('event').textContent=courses[mode].name;$('pause').textContent=online?'Exit':'Ⅱ';
 if(!profile.quality&&software)scale=.35;
 player=driver(car,models[car].axles);player.name=account.name;player.lights=dayTime>.5||weather;
 relocate(player,online&&!hosting?-3:3,0,0,ground);
 visual.root.rotation.set(0,0,0);scene.add(visual.root);
 destination=null;beginEvent();camMode=camYaw=azimuth=0;noticeTime=0;
 camera.position.set(player.x,3.1,7.6);canvas.focus();resize();
}
function reset(){
 const p=player;
 const [x,z]=mode&&event.path.length?(event.path[p.next-1]||[3,0]):[clamp(nearest(p.x),-1120,0),clamp(nearest(p.z),-1440,1120)];
 const [tx,tz]=event.path[p.next%event.path.length]||[x,z-1];
 relocate(p,x,z,Math.atan2(tx-x,z-tz),ground);p.damage=0;camYaw=p.a;
 if(mode&&clock>0)clock+=3;
 show('Recovered'+(mode?'  +3s':''));
}
function finish(){
 if(state!=='drive')return;
 player.done=clock;state='finish';soundOff();if(online)transmit();
 const result=mode===4?player.score:clock,prev=profile.best[mode];
 if(!prev||(mode===4?result>prev:result<prev))profile.best[mode]=result;
 const gains=mode===4?Math.round(player.score*.1):500+Math.max(0,4-standings().indexOf(player))*200;
 profile.cash+=gains;save();
 $('title').textContent=mode===4?Math.round(result)+' pts':clock.toFixed(2)+' s';
 $('result').textContent='Earned $'+gains+'   ·   '+(mode===4?'Drift session':standings().map((o,i)=>(i+1)+' '+o.name).join('   /   '));
 $('resume').hidden=true;$('overlay').hidden=false;$('retry').hidden=online;
}
function soundOff(){sound()}
function pause(){
 keys.clear();if(state!=='drive')return;
 if(online){garage();return}
 state='paused';soundOff();$('title').textContent='Paused';$('result').textContent='';$('resume').hidden=$('retry').hidden=$('overlay').hidden=false;
}
function resume(){state='drive';$('overlay').hidden=true;keys.clear();last=performance.now()}
function nearShop(){
 if(mode||online||player.speed>3)return -1;
 return shops.findIndex(([x,z])=>hypot(x-player.x,z-player.z)<25);
}
function service(){
 const i=nearShop();if(i<0)return;
 if(i===2){player.damage=0;player.boost=1;show('Repaired and refilled');return}
 garage();$('config').querySelector('details').open=i===1;
}
function action(key){
 if(key==='escape'&&state==='paused'){resume();return}
 if(state!=='drive')return;
 switch(key){
 case 'escape':pause();break;
 case 'r':reset();break;
 case 'c':camMode=(camMode+1)%4;azimuth=0;show(['Chase','Cockpit','Hood','Cinematic'][camMode]);break;
 case 'l':player.lights=!player.lights;show(player.lights?'Lights on':'Lights off');break;
 case 'f':service();break;
 case 'h':soundFX('horn');break;
 case 'm':mapOpen=!mapOpen;hud.style.pointerEvents=mapOpen?'auto':'none';break;
 case 'q':case 'e':if(tune.manual)changeGear(player,key==='q'?-1:1,tune);break;
 }
}
function bind(){
 $('service').onclick=service;
 $('driverName').textContent=account.name;
 $('quality').selectedIndex=profile.quality;
 $('quality').onchange=()=>{profile.quality=$('quality').selectedIndex;save();resize()};
 courses.forEach((c,i)=>$('mode').add(new Option(c.name,i)));
 $('mode').onchange=()=>{mode=$('mode').selectedIndex;record()};
 $('prev').onclick=()=>choose(car-1);$('next').onclick=()=>choose(car+1);
 $('play').onclick=start;$('retry').onclick=start;$('home').onclick=garage;$('resume').onclick=resume;
 $('cam').onclick=()=>action('c');$('pause').onclick=pause;$('mapBtn').onclick=()=>action('m');$('recover').onclick=reset;
 $('host').onclick=()=>peer?disconnect():connectRoom(true);
 $('join').onclick=()=>connectRoom(false,$('code').value.trim().toUpperCase());
 $('friends').onclick=()=>presence('picker');
 $('sound').onclick=()=>{mute=!mute;$('sound').textContent=mute?'Enable audio':'Mute audio'};
 canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)};
 canvas.onlostpointercapture=()=>drag=false;
 canvas.onpointermove=e=>{if(drag){if(state==='garage')orbit-=e.movementX*.009;else azimuth+=e.movementX*.007}};
 hud.onpointerdown=e=>{
  if(mode||!mapOpen||state!=='drive')return;
  const unit=Math.min(innerWidth/1370,innerHeight/2820);
  destination=[clamp(nearest((e.clientX-innerWidth/2)/unit-560),-1120,0),clamp(nearest((e.clientY-innerHeight/2)/unit-160),-1440,1120)];
  if(destination[1]===-960)destination[1]=-800;
  updateGate();action('m');
 };
 for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
  b.onlostpointercapture=()=>keys.delete(b.dataset.key);
 }
 const key=e=>({arrowleft:'a',arrowright:'d',arrowup:'w',arrowdown:'s'})[e.key.toLowerCase()]||e.key.toLowerCase();
 addEventListener('keydown',e=>{
  if(!['drive','paused'].includes(state)||e.ctrlKey||e.metaKey)return;
  if([' ','a','d','s','w'].includes(key(e)))e.preventDefault();
  if(!e.repeat)action(key(e));keys.add(key(e));
 });
 addEventListener('keyup',e=>keys.delete(key(e)));
 addEventListener('blur',()=>{keys.clear();if(!online)pause()});
 addEventListener('resize',resize);
 addEventListener('message',e=>{
  if(e.source!==parent)return;
  if(e.data==='apex:hide'||e.data==='apex:close'){hidden=true;pause();soundOff();if(e.data==='apex:close')disconnect()}
  if(e.data==='apex:show'){hidden=false;last=performance.now();resize()}
  if(e.data?.type==='discard:friend-hosting:selected'&&state==='garage')connectRoom(false,e.data.joinCode);
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();last=performance.now()});
 addEventListener('pagehide',()=>{save();disconnect()});
}
function controls(){
 const pad=navigator.getGamepads?.()[0],btn=i=>pad?.buttons[i]?.value||0;
 for(const [i,key] of [[2,'r'],[3,'c'],[4,'q'],[5,'e'],[9,'escape']]){
  if(btn(i)&&!gamepadPrev[i])action(key);gamepadPrev[i]=btn(i);
 }
 const x=pad?.axes[0]||0;
 return {gas:keys.has('w')?1:btn(7),brake:keys.has('s')?1:btn(6),turn:abs(x)>.12?x:Number(keys.has('d'))-Number(keys.has('a')),hand:keys.has(' ')||btn(0),boost:keys.has('shift')||btn(1)};
}
const target=new T.Vector3(),eye=new T.Vector3(),pivot=new T.Vector3();
function follow(dt){
 const p=player,s=sin(p.a),c=cos(p.a);
 const motion=p.speed>5&&p.forward>0?wrap(Math.atan2(p.vx,-p.vz)-p.a):0;
 camYaw=wrap(camYaw+wrap(p.a+motion*.32-camYaw)*(1-Math.exp(-dt*6)));
 if(!drag)azimuth*=Math.exp(-dt*3);
 const rear=keys.has('v'),view=rear?0:camMode;
 const a=camYaw+azimuth+(rear?PI:view===3?clock*.25:0);
 const dist=view===3?10:6.65+Math.min(1.25,p.speed*.021);
 pivot.set(p.x,p.y+1,p.z);
 if(view===1||view===2){
  const x=view===1?-.34:0,z=view===1?-.25:visual.l*.56;
  eye.set(p.x+x*c+z*s,p.y+visual.h*(view===1?.84:.82)+tune.ride+p.pitch*z,p.z+x*s-z*c);
  target.copy(eye).add(new T.Vector3(sin(p.a+azimuth)*10,p.pitch*7-.38,-cos(p.a+azimuth)*10));
 }else{
  eye.set(p.x-sin(a)*dist,p.y+(view===3?4.8:2.74)-clamp(p.accel*.018,-.24,.24),p.z+cos(a)*dist);
  target.set(p.x+sin(a)*3,p.y+.75,p.z-cos(a)*3);cameraClip(pivot,eye);
 }
 camera.position.copy(eye);camera.lookAt(target);
 camera.fov=mix(camera.fov,(view===1?76:58)+Math.min(15,p.speed*.16)+(p.nitro?5:0),Math.min(1,dt*5));camera.updateProjectionMatrix();
}
let sparks=[],tracks,rain,beam,mark=0,lastMark=0;
const stamp=new T.Object3D();
function fx(){
 tracks=new T.InstancedMesh(cube,solid(0x282437),240);tracks.frustumCulled=false;scene.add(tracks);
 const smoke=new T.SphereGeometry(1,5,4);
 for(let i=0;i<36;i++){
  const m=mesh(scene,i<20?cube:smoke,i<20?lit(0xffad4d):new T.MeshBasicMaterial({color:0xeed5dc,transparent:true,opacity:.25,depthWrite:false}));
  sparks.push(m);
 }
 const pos=[];
 for(let i=0;i<390;i++){
  const x=Math.random()*40-20,y=Math.random()*22,z=Math.random()*40-20;
  pos.push(x,y,z,x+.05,y+.62,z+.08);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xe8e5ff,transparent:true,opacity:.4}));scene.add(rain);
 beam=new T.SpotLight(0xffebcd,170,42,.61,.52,1.35);scene.add(beam,beam.target);clearFX();
}
function clearFX(){
 sparks.forEach(m=>m.visible=false);
 tracks.count=0;mark=lastMark=0;
}
function burst(force){
 for(const m of sparks.slice(0,20)){
  m.visible=true;m.position.set(player.x,player.y+.6,player.z);
  m.userData.v=new T.Vector3(Math.random()-.5,Math.random()*.6,Math.random()-.5).multiplyScalar(Math.min(force,18));
  m.scale.set(.04,.04,Math.random()*.23);m.userData.life=.65;
 }
}
function effects(dt){
 const p=player,s=sin(p.a),c=cos(p.a);
 beam.visible=p.lights;
 if(p.lights){
  beam.position.set(p.x+s*2.4,p.y+.95,p.z-c*2.4);beam.target.position.set(p.x+s*15,p.y,p.z-c*15);
 }
 rain.visible=weather;rain.position.set(p.x,p.y-(clock*18%7)-2,p.z);
 if(p.skid>.59&&p.speed>3&&clock-lastMark>.035){
  lastMark=clock;
  for(const side of [-.8,.8]){
   const x=p.x+c*side-s*1.25,z=p.z+s*side+c*1.25;
   stamp.position.set(x,ground(x,z)+.029,z);stamp.rotation.set(p.pitch,-p.a,p.roll);stamp.scale.set(.21,.013,Math.max(.44,p.speed*.07));stamp.updateMatrix();
   tracks.setMatrixAt(mark,stamp.matrix);tracks.count=Math.min(240,tracks.count+1);mark=(mark+1)%240;tracks.instanceMatrix.needsUpdate=true;
   const m=sparks.find((m,i)=>i>=20&&!m.visible);
   if(m){m.visible=true;m.position.copy(stamp.position);m.userData.life=.54;m.userData.v=new T.Vector3(side,1,0)}
  }
 }
 for(let i=0;i<sparks.length;i++){
  const m=sparks[i];if(!m.visible)continue;
  m.userData.life-=dt;m.position.addScaledVector(m.userData.v,dt);
  if(i<20)m.userData.v.y-=dt*14;
  else{m.scale.setScalar(.77-m.userData.life);m.material.opacity=m.userData.life*.47}
  if(m.userData.life<=0)m.visible=false;
 }
}
let lastHud=-Infinity;
function instruments(){
 const p=player,g=pen,w=innerWidth,h=innerHeight;
 g.clearRect(0,0,w,h);
 const big=mapOpen,rad=big?Math.min(w*.49,h*.49):Math.min(78,w*.16,h*.15);
 const X=big?w/2:rad+24,Y=big?h/2:h-rad-(matchMedia('(pointer:coarse)').matches?77:24);
 const zoom=big?Math.min(w/1370,h/2820):rad/245;
 g.save();g.translate(X,Y);g.beginPath();if(big)g.rect(-w/2,-h/2,w,h);else g.arc(0,0,rad,0,PI*2);
 g.clip();g.fillStyle='#13112be8';g.fillRect(-w,-h,w*2,h*2);
 if(!big)g.rotate(-p.a);
 g.scale(zoom,zoom);g.translate(big?560:-p.x,big?160:-p.z);
 g.fillStyle='#245d85';g.fillRect(14,-1500,1600,3000);g.fillRect(-1200,-1120,1300,320);
 g.fillStyle='#937ca4';
 for(let x=-1120;x<=0;x+=160)g.fillRect(x-5,-1440,10,2560);
 for(let z=-1440;z<=1120;z+=160)if(z!==-960)g.fillRect(-1120,z-5,1120,10);
 g.strokeStyle='#ffca86';g.lineWidth=8;g.beginPath();
 for(let z=-800;z<=1120;z+=8)g.lineTo(west(z),z);g.stroke();
 if(gate.visible){
  const {x,z}=gate.position;
  g.beginPath();g.moveTo(p.x,p.z);
  const bridge=(z< -960)!==(p.z< -960);
  if(bridge)g.lineTo(nearest(p.x),z);
  else g.lineTo(x,nearest(p.z));
  g.lineTo(x,z);g.strokeStyle='#60ffea';g.lineWidth=3/zoom;g.stroke();g.fillStyle='#ff78b6';g.fillRect(x-12,z-12,24,24);
 }
 if(big){
  g.font='bold '+13/zoom+'px sans-serif';g.fillStyle='white';
  for(const [x,z,name] of [...sites,...shops])g.fillText(name,x-77,z-29);
 }
 for(const o of [...rivals(),...traffic]){
  g.fillStyle=traffic.includes(o)?'#d0cbe0':'#ff6098';g.fillRect(o.x-2/zoom,o.z-2/zoom,4/zoom,4/zoom);
 }
 g.translate(p.x,p.z);g.rotate(p.a);g.scale(1/zoom,1/zoom);g.fillStyle='white';g.beginPath();g.moveTo(0,-10);g.lineTo(7,7);g.lineTo(0,4);g.lineTo(-7,7);g.fill();g.restore();
 if(big){g.fillStyle='white';g.font='14px sans-serif';g.fillText(mode?'M · Close map':'Tap a street to set GPS',20,h-20)}
 const r=$('readout').getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
 const radius=Math.min(w*.103,r.height*.72,r.width/2+w*.034);
 for(const [offset,value,col] of [[0,p.rpm/specs[car][5],'#ff5c99'],[6,p.boost,'#62ffea']]){
  for(const [n,active] of [[1,false],[value,true]]){
   g.beginPath();g.arc(cx,cy,radius+offset,.73*PI,(.73+1.54*clamp(n,0,1))*PI);
   g.lineWidth=offset?2:5;g.strokeStyle=!active?'#ffffff5a':col;g.stroke();
  }
 }
 const shop=nearShop();$('service').hidden=shop<0;
 if(shop>=0)$('service').textContent=['Dealership','Workshop','Refill & repair'][shop]+' · F';
 $('mph').textContent=Math.round(p.speed*2.23694);
 $('gear').textContent=(p.gear<0?'R':(tune.manual?'M':'D')+p.gear)+' · '+Math.round(p.rpm)+' RPM';
 $('metric').textContent=fps+' FPS';
 const status=mode===0?Math.round(p.travel)+' m · '+Math.round(p.damage*100)+'% damage':
 mode===4?Math.ceil(90-clock)+'s · '+Math.floor(p.score)+' PTS':
 'LAP '+Math.min(event.laps,1+Math.floor(p.next/event.path.length))+'/'+event.laps+' · '+(p.next%event.path.length+1)+'/'+event.path.length+' gates · '+Math.max(0,clock).toFixed(1)+'s\n'+standings().map((o,i)=>(i+1)+' '+o.name).join('   ');
 $('score').textContent=status;
 $('message').textContent=clock<0?Math.ceil(-clock):noticeTime>0?notice:'';
}
function frame(now){
 const delta=Math.max(0,(now-last)*.001);last=now;
 if(hidden||document.hidden||state==='paused'||state==='finish'){requestAnimationFrame(frame);return}
 const dt=Math.min(delta,.25);
 if(state==='garage'){
  if(!drag)orbit+=dt*.16;
  const narrow=innerWidth<innerHeight,dist=narrow?9:7.5;
  preview.position.set(sin(orbit)*dist,2.14,cos(orbit)*dist);
  preview.lookAt(0,.78,0);
  preview.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.165,narrow?innerHeight*.28:0,innerWidth,innerHeight);
  renderer.render(display,preview);
 }else if(state==='drive'){
  const k=controls();if(state!=='drive'){requestAnimationFrame(frame);return}acc+=dt;noticeTime-=dt;
  while(acc>=fixed&&state==='drive'){
   acc-=fixed;clock+=fixed;
   if(clock<0)continue;
   simulate(player,k,tune,fixed,ground,weather);
   eventTick(fixed);
   profile.km+=player.speed*fixed/1000;
  }
  playtime+=dt;saveTime+=dt;
  if(playtime>=1){post({type:'discard-game-playtime',game:'racing',seconds:playtime});playtime=0}
  if(saveTime>=15){save();saveTime=0}
  if(online&&now-lastPacket>60){transmit();lastPacket=now}
  visual.update(player,tune);
  for(const o of [...rivals(),...traffic]){
   o.visual.root.visible=hypot(o.x-player.x,o.z-player.z)<range;
   if(o.visual.root.visible)o.visual.update(o,o.tune);
  }
  dayTime=(dayTime+dt/660)%1;
  world.update(player,clock,range,weather,dayTime);
  effects(dt);follow(dt);sound();
  renderer.render(scene,camera);
  if(now-lastHud>=50||mapOpen){instruments();lastHud=now}
  elapsed+=delta;frames++;
  if(elapsed>=1.25){
   fps=Math.round(frames/elapsed);elapsed=frames=0;
   if(profile.quality===0){
    const next=clamp(scale+(fps<32?-.10:fps>55?.035:0),.35,1);
    if(next!==scale){scale=next;resize()}
   }
  }
 }
 requestAnimationFrame(frame);
}
async function boot(){
 renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'low-power'});
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 software=!!ext&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
 scene=new T.Scene();camera=new T.PerspectiveCamera(60,1,.055,950);
 await Promise.all(models.map(decode));setupDisplay();world=makeWorld(scene);fx();bind();garage();
 post({type:'apex-ready',build:'3.0.0'});requestAnimationFrame(frame);
}
boot().catch(reportError);
