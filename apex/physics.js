// Metres, kilograms, seconds. Heading zero faces -Z. Body coordinates are
// right, up, forward. Pitch lifts the nose; roll lifts the right sill.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),{sin,cos,PI,abs,hypot}=Math;
const wrap=a=>Math.atan2(sin(a),cos(a)),mix=(a,b,t)=>a+(b-a)*t;
const specs=[
 // name, kg, peak engine torque Nm, drive, grip, redline, CoG height
 ['Veloce S',1460,560,'RWD',1.19,8500,.44],['Bandit 440',1790,910,'RWD',1.24,7000,.54],
 ['Mirage GT',1530,545,'RWD',1.11,7900,.47],['Solstice R',1405,480,'RWD',1.16,8200,.45],
 ['Mesa X',2210,710,'AWD',.94,6200,.74],['Kestrel RS',1340,395,'AWD',1.11,7300,.53],
 ['Orion LX',1835,460,'RWD',1.03,6900,.54],['Cobra Bay',1520,535,'RWD',.96,6400,.54],
 ['Pico',1070,245,'FWD',1.02,7600,.51],['Kaido',1295,365,'RWD',1.05,8000,.47],
 ['Asterion',1580,780,'AWD',1.23,8950,.42],['Voyager',1770,420,'FWD',1,6750,.58],
 ['Strada',1540,610,'RWD',1.14,8600,.46],['Marina 68',1320,320,'RWD',.94,6500,.51]
];
const ratios=[3.42,2.24,1.63,1.27,1.02,.82];
const garageCars=[
 {id:2,brand:'Nissan',role:'Drift',paint:'#17c7ce',rims:'#eff3fa',ratio:3.95,wing:true,ride:-.024},
 {id:4,brand:'Ford',role:'Off-road',paint:'#ff9324',rims:'#535662',ratio:4.3,ride:.065},
 {id:1,brand:'Dodge',role:'Drag',paint:'#c82247',rims:'#dedcdc',ratio:3.25,ride:-.016}
];
const gearSets={1:[3.08,2.08,1.52,1.16,.94,.76],4:[4.1,2.54,1.7,1.26,1,.79]};
const fixed=1/120;
function driver(id,axles){
 const wheels=[];
 for(const [x,y,z] of axles)for(const sign of [-1,1])
  wheels.push({x:sign*abs(x),f:z,r:y,compression:0,spin:0,load:0,steer:0,ground:0,slip:0,spinSlip:0,dirt:false});
 return {id,wheels,x:0,z:0,y:0,vx:0,vz:0,vy:0,a:0,yaw:0,pitch:0,roll:0,dp:0,dr:0,
  steer:0,gear:1,shift:0,rpm:900,damage:0,boost:1,speed:0,forward:0,braking:false,skid:0,travel:0,accel:0,
  throttle:0,reverseHold:0,slide:0};
}
function relocate(p,x,z,a,height){
 const keep={damage:p.damage,boost:p.boost,travel:p.travel};
 const axles=[p.wheels[0],p.wheels[2]].map(w=>[w.x,w.r,w.f]);
 Object.assign(p,driver(p.id,axles),keep,{x,z,a,y:height(x,z)});
 for(const w of p.wheels)w.ground=height(x+cos(a)*w.x+sin(a)*w.f,z+sin(a)*w.x-cos(a)*w.f);
}
function changeGear(p,d,tune){
 if(p.shift>0)return;
 const g=clamp(p.gear+d,1,6);
 if(g!==p.gear){p.gear=g;p.shift=tune.fast?.105:p.id===1?.155:.245}
}
function simulate(p,k,t,dt,height,wet,looseSurface){
 const [,mass,torque,drive,grip,limit,cg]=specs[p.id];
 const drift=p.id===2,truck=p.id===4,drag=p.id===1;
 const s=sin(p.a),c=cos(p.a),u=s*p.vx-c*p.vz,v=c*p.vx+s*p.vz;
 const wb=p.wheels[0].f-p.wheels[2].f,track=abs(p.wheels[0].x)*2;
 const speed=abs(u),direction=k.gas-k.brake;
 // Brake to a stop before engaging reverse. Holding the brake briefly selects R.
 p.reverseHold=direction<-.1&&speed<.4?p.reverseHold+dt:0;
 if(p.reverseHold>.22)p.gear=-1;
 if(direction>.1&&u>-.35&&p.gear<0)p.gear=1;
 const reverse=p.gear<0;
 const brake=reverse?k.gas:k.brake;
 p.braking=brake>.03||!!k.hand;
 const pedal=brake?0:reverse?k.brake:k.gas;
 p.throttle=mix(p.throttle,pedal,1-Math.exp(-dt*(pedal>p.throttle?9:19)));
 const gas=brake?0:p.throttle;
 const finalDrive=t.ratio*(reverse?3.2:(gearSets[p.id]||ratios)[p.gear-1]);
 const coupled=speed/p.wheels[drive==='FWD'?0:2].r*finalDrive*9.5493;
 p.shift=Math.max(0,p.shift-dt);
 p.rpm=mix(p.rpm,clamp(Math.max(coupled,850+gas*1500),850,limit+150),dt*15);
 if(!t.manual&&!reverse){
  if(coupled>limit*.94)changeGear(p,1,t);
  else if(coupled<limit*(gas>.7?.46:.31))changeGear(p,-1,t);
 }
 // Keep small inputs precise at speed. As the tail steps out the front
 // wheels self-align toward the direction of travel, with room to countersteer.
 const slipAngle=u>3?Math.atan2(v,u):0;
 p.slide=mix(p.slide,slipAngle,1-Math.exp(-dt*11));
 const lockAngle=drift?.85:truck?.61:.54;
 const steeringRange=lockAngle/(1+speed*.038+speed*speed*.009);
 const correction=clamp(p.slide*(drift?.82:.68)-p.yaw*.044,-.54,.54);
 const aim=clamp(k.turn*(steeringRange+abs(p.slide)*.36)+correction,-lockAngle,lockAngle);
 p.steer+=clamp((aim-p.steer)*(drift?10:8),-2.8,2.8)*dt;
 p.nitro=k.boost&&gas>.5&&!reverse&&p.boost>.006;
 p.boost=clamp(p.boost+dt*(p.nitro?-.26:k.boost?0:.027),0,1);
 const curve=1-.55*(p.rpm/limit-.65)**2;
 const torqueOut=(p.shift||coupled>limit?0:gas*torque*curve*finalDrive*.89)*(reverse?-1:1)*
  (t.engine?1.17:1)*(t.turbo?1+.28*p.rpm/limit:1)*(p.nitro?1.48:1)*(1-.45*p.damage);
 let Fx=0,Fz=0,Fy=-9.81*mass,yaw=0,pitch=0,roll=0,rough=0;
 p.skid=0;
 for(const w of p.wheels){
  const front=w.f>0,driven=drive==='AWD'||(drive==='FWD')===front;
  const X=p.x+c*w.x+s*w.f,Z=p.z+s*w.x-c*w.f;
  const ground=height(X,Z);
  const displacement=ground-p.y-p.pitch*w.f-p.roll*w.x;
  const damper=p.vy+p.dp*w.f+p.dr*w.x-(ground-w.ground)/dt;
  w.ground=ground;
  const share=abs(front?p.wheels[2].f:p.wheels[0].f)/wb*.5;
  const stiffness=truck?93:drift?168:138;
  const travel=truck?.24:.15;
  const spring=mass*share*(9.81+displacement*stiffness-clamp(damper,-4,4)*(truck?12:16));
  w.load=displacement< -travel?0:clamp(spring,0,mass*12);
  w.compression=clamp(displacement,-travel,truck?.23:.15);
  Fy+=w.load;pitch+=w.f*w.load;roll+=w.x*w.load;
  const steer=front?Math.atan(Math.tan(p.steer)/(1-w.x*Math.tan(p.steer)/wb)):0;
  w.steer=steer;
  const cs=cos(steer),sn=sin(steer);
  const longitudinal=u-p.yaw*w.x,lateral=v+p.yaw*w.f;
  const along=longitudinal*cs+lateral*sn,across=lateral*cs-longitudinal*sn;
  const lock=!front&&k.hand;
  w.dirt=looseSurface?looseSurface(X,Z):false;
  if(w.dirt)rough+=.25;
  const surface=w.dirt?(truck?.94:drag?.43:.58):1;
  const compound=drag?(front?.83:1.15):drift&&!front?.96:1;
  const loadFactor=clamp(1-.1*(w.load/(mass*share*9.81)-1),.8,1.08);
  const capacity=w.load*grip*compound*surface*loadFactor*(t.tires?1.09:1)*(wet?(drag?.63:.76):1);
  const stop=clamp(along*mass*.25/dt,-mass*4,mass*4);
  let thrust=(driven?torqueOut/(w.r*(drive==='AWD'?4:2)):0)-stop*brake*(front?1:.7);
  if(lock)thrust=-stop*.54;
  const slip=Math.atan2(across,Math.max(4,abs(along)));
  const excess=driven&&capacity>20&&!brake&&!lock?clamp(abs(thrust)/capacity-1,0,1):0;
  w.spinSlip=mix(w.spinSlip,excess,1-Math.exp(-dt*12));
  const lateralGrip=lock?.09:1-w.spinSlip*(drift?.59:.24);
  const side=-capacity*Math.tanh(slip*(front?8:9.5))*lateralGrip;
  const force=hypot(thrust,side),friction=Math.min(1,capacity/Math.max(.01,force));
  w.slip=capacity>10?Math.max(abs(slip)*3,force/capacity-1,lock?1:0):0;
  p.skid=Math.max(p.skid,w.slip);
  if(!lock)w.spin=wrap(w.spin+dt*(along/w.r+Math.sign(thrust)*w.spinSlip*38));
  const fx=(thrust*sn+side*cs)*friction,fz=(thrust*cs-side*sn)*friction;
  Fx+=fx;Fz+=fz;yaw+=fx*w.f-fz*w.x;
  pitch+=fz*cg;roll+=fx*cg;
 }
 // Rolling resistance, aerodynamic drag and rotational inertia.
 const resistance=.14+rough*(truck?.26:.75)+(1-gas)*(.18+.51*p.rpm/limit);
 Fz-=u*abs(u)*(truck?.76:.43);
 if(Fy> -9.8*mass){
  Fz-=clamp(u/dt,-resistance,resistance)*mass;
  Fz-=mass*9.81*sin(p.pitch)*clamp(speed,0,1);
 }
 p.accel=Fz/mass;
 p.vx+=(Fx*c+Fz*s)/mass*dt;p.vz+=(Fx*s-Fz*c)/mass*dt;
 p.yaw=clamp(p.yaw+(yaw/(mass*(truck?2.25:1.76))-p.yaw*(drift?.8:1.35))*dt,-4,4);
 p.dp+=(pitch/(mass*1.55)-p.dp*1.8)*dt;
 p.dr+=(roll/(mass*.60)-p.dr*2)*dt;
 p.vy+=Fy/mass*dt;p.y+=p.vy*dt;
 p.pitch=clamp(p.pitch+p.dp*dt,-.4,.4);p.roll=clamp(p.roll+p.dr*dt,-.32,.32);
 p.x+=p.vx*dt;p.z+=p.vz*dt;p.a=wrap(p.a+p.yaw*dt);
 p.speed=hypot(p.vx,p.vz);p.forward=u;p.travel+=p.speed*dt;
}
function bounce(p,nx,nz,depth,arm,otherX=0,otherZ=0){
 const lever=arm*(cos(p.a)*nx+sin(p.a)*nz);
 p.x+=nx*depth;p.z+=nz*depth;
 const vn=(p.vx-otherX)*nx+(p.vz-otherZ)*nz+p.yaw*lever;
 if(vn>=0)return 0;
 const impulse=-1.21*vn/(1+lever*lever/1.76);
 p.vx+=nx*impulse;p.vz+=nz*impulse;
 p.yaw=clamp(p.yaw+lever*impulse/1.76,-4,4);
 p.damage=clamp(p.damage+Math.max(0,-vn-4)**2*.00038,0,1);
 return -vn;
}
