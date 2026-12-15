const courses=[
 {name:'Free roam',path:[]},
 {name:'Ocean sprint',path:[[0,-160],[0,-320],[-160,-320],[-320,-320],[-320,-480],[-320,-640],[-160,-640],[0,-640]],laps:1},
 {name:'Neon circuit',path:[[0,-160],[0,-320],[-160,-320],[-320,-320],[-320,-160],[-320,0],[-160,0],[0,0]],laps:3},
 {name:'Quarter mile',path:[[0,-402.34]],laps:1},
 {name:'Drift session',path:[],duration:90},
 {name:'Bridge time trial',path:[[0,-320],[0,-640],[0,-1120],[0,-1280],[-320,-1280],[-640,-1280]],laps:1}
];
let event,gate,opponents=[],traffic=[],destination=null;
const progress=o=>o.next*10000-hypot(o.x-(event.path[o.next%event.path.length]?.[0]||0),o.z-(event.path[o.next%event.path.length]?.[1]||0));
function rivals(){
 return online?[friend]:opponents;
}
function standings(){
 return [player,...rivals()].sort((a,b)=>a.done||b.done?(a.done||Infinity)-(b.done||Infinity):progress(b)-progress(a));
}
function actor(id,name,color){
 const o=driver(id,models[id].axles);o.name=name;o.next=0;o.visual=carModel(id,false);
 o.tune={...stock,paint:color};o.visual.style(o.tune);scene.add(o.visual.root);
 return o;
}
function beginEvent(){
 event=courses[mode];player.next=0;player.done=0;player.score=0;
 if(online){
  friend=actor(remote.id,remote.name,remote.paint);
  const offset=hosting?-6:6;
  relocate(friend,player.x+offset*cos(player.a),player.z+offset*sin(player.a),player.a,ground);
 }else if([1,2,3].includes(mode)){
  for(let i=0;i<(mode===3?1:3);i++){
   const o=actor([7,9,5][i],['Maya','Leon','Kai'][i],['#f8bf40','#17ede2','#b690ff'][i]);
   relocate(o,[-3,7,-7][i],i===0?0:6,0,ground);o.skill=[.79,.91,1][i];opponents.push(o);
  }
 }
 if(!mode&&!online){
  for(let i=0;i<12;i++){
   const o=actor(4+i%6,'Traffic',['#bb4553','#557994','#f1e7df'][i%3]);
   o.axis=i%3===2;o.dir=i%2?-1:1;o.cruise=12+i%4;
   resetTraffic(o,i);traffic.push(o);
  }
 }
 gate=new T.Group();scene.add(gate);
 const cyan=lit(0x6dffed);gate.userData.mat=cyan;
 for(const side of [-1,1])box(gate,cyan,side*10,3,0,.35,6,.35);
 box(gate,cyan,0,6,0,20,.28,.28);
 updateGate();
}
function endEvent(){
 for(const o of [...opponents,...traffic,friend])o?.visual.dispose();
 opponents=[];traffic=[];friend=null;
 gate?.removeFromParent();gate?.userData.mat.dispose();gate=null;
}
function updateGate(){
 const point=event.path[player.next%event.path.length]||destination;
 gate.visible=!!point;if(!point)return;
 const [x,z]=point,prev=event.path[(player.next-1)%event.path.length]||[0,0];
 gate.position.set(x,ground(x,z),z);gate.rotation.y=abs(prev[0]-x)>abs(prev[1]-z)?PI/2:0;
}
function resetTraffic(o,i){
 const lane=o.dir*4;
 let cross=clamp(nearest(o.axis?player.z:player.x)-(Math.floor(i/2)%3-1)*160,o.axis?-1280:-960,o.axis?960:0);
 if(o.axis&&cross===-960)cross=-1120;
 const center=o.axis?player.x:player.z;
 const min=o.axis?-1050:-1370,max=o.axis?-20:1000;
 const spacing=64+44*Math.floor(i/3);
 let along=clamp(center-o.dir*spacing,min,max);
 if(abs(along-center)<45)along=clamp(center+o.dir*spacing,min,max);
 relocate(o,o.axis?along:cross+lane,o.axis?cross+lane:along,o.axis?o.dir*PI/2:o.dir===1?0:PI,ground);
 o.speed=8;
}
function rollActor(o,dt,oldAngle){
 o.y=ground(o.x,o.z);
 for(const w of o.wheels){
  w.spin+=o.speed*dt/w.r;w.ground=o.y;
  if(w.f>0)w.steer=clamp(wrap(o.a-oldAngle)/dt*.20,-.45,.45);
 }
}
function trafficTick(o,i,dt){
 const axis=o.axis?'x':'z',d=o.axis?o.dir:-o.dir;
 const delta=(nearest(o[axis])-o[axis])*d;
 const red=(clock%16<8)===o.axis;
 let desired=red&&delta>12&&delta<50?Math.min(o.cruise,Math.sqrt(Math.max(0,delta-15)*7)):o.cruise;
 for(let j=-1;j<traffic.length;j++){
  const b=j<0?player:traffic[j];
  const gap=(b[axis]-o[axis])*d;
  if(b!==o&&gap>0&&gap<19&&abs(b[o.axis?'z':'x']-o[o.axis?'z':'x'])<2.2)desired=Math.min(desired,Math.max(0,gap-6));
 }
 o.braking=desired<o.speed;o.speed+=clamp(desired-o.speed,-8*dt,3*dt);
 o.vx=o.axis?o.speed*d:0;o.vz=o.axis?0:o.speed*d;
 o[axis]+=o.speed*d*dt;
 if(hypot(o.x-player.x,o.z-player.z)>430||o.z< -1380||o.z>1090||o.x< -1080||o.x>11)resetTraffic(o,i);
 rollActor(o,dt,o.a);
}
function aiTick(o,dt){
 if(o.done)return;
 const [x,z]=event.path[o.next%event.path.length],before=o.a;
 const turn=wrap(Math.atan2(x-o.x,o.z-z)-o.a);
 const gap=hypot(x-o.x,z-o.z),corner=event.path.length>1&&gap<55;
 const target=(corner?17:53)*o.skill/(1+abs(turn)*1.8);
 o.a=wrap(o.a+clamp(turn,-dt*1.75,dt*1.75));
 o.speed+=clamp(target-o.speed,-12*dt,7*o.skill*dt);
 o.vx=sin(o.a)*o.speed;o.vz=-cos(o.a)*o.speed;o.x+=o.vx*dt;o.z+=o.vz*dt;
 rollActor(o,dt,before);
 if(gap<(mode===3?5:12)&&++o.next>=event.path.length*event.laps)o.done=clock;
}
function eventTick(dt){
 if(online)interpolateFriend(dt);
 for(const o of opponents)aiTick(o,dt);
 if(player.x> -1350)for(let i=0;i<traffic.length;i++)trafficTick(traffic[i],i,dt);
 const impact=collision(player,online?[friend]:mode?opponents:traffic);
 if(impact>3){burst(impact);soundFX('hit',impact)}
 if(event.duration){
  const lateral=abs(player.vx*cos(player.a)+player.vz*sin(player.a));
  if(lateral>3&&player.speed>7)player.score+=dt*lateral*player.speed;
  if(clock>=event.duration)finish();
 }else if(event.path.length){
  const [x,z]=event.path[player.next%event.path.length];
  if(hypot(player.x-x,player.z-z)<(mode===3?5:13)){
   player.next++;soundFX('gate');
   if(player.next>=event.path.length*event.laps)finish();else updateGate();
  }
 }else if(destination&&hypot(player.x-destination[0],player.z-destination[1])<14){
  destination=null;updateGate();
 }
}
