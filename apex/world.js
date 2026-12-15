const block=160,city=[],lights=[],limits=[-1120,0,-1440,1120];
const shops=[[-160,-160,'MOTORS'],[-480,160,'CUSTOMS'],[-320,480,'FUEL']];
const sites=[[0,0,'Ocean Drive'],[-480,-320,'Downtown'],[-800,480,'Docks'],[-640,-1280,'North Shore']];
const nearest=n=>Math.round(n/block)*block;
function ground(x,z){
 // Tideway bridge across the inlet, a depressed parking court and the west hills.
 if(z< -800&&z> -1120)return 10*Math.sin(PI*(-z-800)/320)**2;
 if(x< -960)return 13*Math.sin(PI*(x+960)/320)**2*(.6+.4*cos(z/95));
 if(x< -16&&x> -144&&z< -16&&z> -144)return -Math.min(4,(-x-16)*.18,(x+144)*.18,(-z-16)*.18,(z+144)*.18);
 return 0;
}
function intersects(b,x,z){return x>b.x-b.w&&x<b.x+b.w&&z>b.z-b.d&&z<b.z+b.d}
function collision(p,vehicles=[]){
 let force=0;
 for(const arm of [-1.22,1.22]){
  const x=p.x+sin(p.a)*arm,z=p.z-cos(p.a)*arm;
  const hit=(nx,nz,d,ox,oz)=>{force=Math.max(force,bounce(p,nx,nz,d,arm,ox,oz))};
  if(x>22)hit(-1,0,x-22);if(x< -1133)hit(1,0,-1133-x);
  if(z< -1453)hit(0,1,-1453-z);if(z>1133)hit(0,-1,z-1133);
  if(z< -800&&z> -1120&&abs(x-nearest(x))>10){
   if(z> -802)hit(0,1,-800-z);
   else if(z< -1118)hit(0,-1,z+1120);
   else hit(Math.sign(nearest(x)-x),0,abs(x-nearest(x))-10);
  }
  if(x>10&&x<13.5&&z>-800&&z<1120){
   const row=z-Math.floor(z/160)*160;
   const dz=row-80-26*clamp(Math.round((row-80)/26),-2,2);
   const dx=x-11.5,d=hypot(dx,dz);
   if(d<1.1&&d>.001)hit(dx/d,dz/d,1.1-d);
  }
  if(z>346&&z<454&&abs(abs(x+800)-13)<1.5){
   const side=Math.sign(x+800),dist=abs(x+800)-13;
   hit(side*Math.sign(dist||1),0,1.5-abs(dist));
  }
  const local=blocks.get(Math.floor(x/block)+','+Math.floor(z/block));
  if(local)for(const b of local.walls){
   const dx=x-clamp(x,b.x-b.w,b.x+b.w),dz=z-clamp(z,b.z-b.d,b.z+b.d),d=hypot(dx,dz);
   if(d<1&&d>.0001)hit(dx/d,dz/d,1-d);
  }
  for(const o of vehicles){
   if(abs(o.x-x)>4||abs(o.z-z)>4||abs(o.y-p.y)>2)continue;
   const delta=clamp((x-o.x)*sin(o.a)-(z-o.z)*cos(o.a),-1.1,1.1);
   const dx=x-o.x-delta*sin(o.a),dz=z-o.z+delta*cos(o.a),d=hypot(dx,dz);
   if(d<1.94&&d>.01)hit(dx/d,dz/d,1.94-d,o.vx,o.vz);
  }
 }
 return force;
}
function cameraClip(from,to){
 let distance=1;
 for(let i=1;i<=20;i++){
  const u=i/20,x=mix(from.x,to.x,u),z=mix(from.z,to.z,u),y=mix(from.y,to.y,u);
  const cell=blocks.get(Math.floor(x/block)+','+Math.floor(z/block));
  if(cell&&cell.walls.some(b=>intersects(b,x,z)&&y<b.h+ground(x,z))){distance=Math.max(.04,u-.07);break}
  if(y<ground(x,z)+.35){distance=Math.max(.04,u-.06);break}
 }
 to.lerp(from,1-distance);
 if(to.x< -35&&to.x> -125&&to.z< -35&&to.z> -125&&from.y<0)to.y=Math.min(-.7,to.y);
}
const blocks=new Map();
const roadAtlas=canvasTexture(1024,1024,(g,w,h)=>{
 g.fillStyle='#484459';g.fillRect(0,0,w,h);
 g.fillStyle='#b4a1a8';g.fillRect(83,83,858,858);
 g.fillStyle='#706278';g.fillRect(99,99,826,826);
 for(let i=0;i<21000;i++){g.fillStyle=i%2?'#ffffff11':'#0e0c2422';g.fillRect((i*109.1)%1024,(i*i*3.191)%1024,2,2)}
 for(let j=0;j<4;j++){
  g.fillStyle='#ffbe66';g.fillRect(89,1,846,1.5);
  g.fillStyle='#f6dcd3';g.fillRect(90,76,844,1.7);
  for(let i=110;i<925;i+=52)g.fillRect(i,39,21,1.6);
  for(let i=0;i<76;i+=10){g.fillRect(84,i,16,6);g.fillRect(924,i,16,6)}
  g.translate(1024,0);g.rotate(PI/2);
 }
});
const roadMat=new T.MeshPhongMaterial({map:roadAtlas,shininess:26,side:T.DoubleSide});
const simpleRoad=new T.MeshLambertMaterial({map:roadAtlas});
const windows=canvasTexture(256,512,(g,w,h)=>{
 g.fillStyle='#463d68';g.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=24){
  g.fillStyle='#2b2c51';g.fillRect(0,y,w,19);
  for(let x=0;x<w;x+=16){
   const a=sin(x*19.21+y*49.8);
   g.fillStyle=a>.85?'#ffd3a3':a<-.82?'#68c4e2':'#676996';
   g.fillRect(x+1,y+2,12,14);
  }
 }
});
const facade=new T.MeshLambertMaterial({map:windows}),baseMat=solid(0xffffff),neonMat=lit(0xffffff);
const trunkGeo=new T.CylinderGeometry(.13,.25,1,6),leafGeo=new T.BufferGeometry();
leafGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.65,.9,1.55,.65,.9,1.55,0,-.8,3.85],3));
leafGeo.setIndex([0,1,2,1,3,2]);leafGeo.computeVertexNormals();
const signals=lit(0xff214b),crossSignals=lit(0x41ffc4);
function signTexture(text){
 return canvasTexture(512,96,(g,w,h)=>{
  g.fillStyle='#291739';g.fillRect(0,0,w,h);g.fillStyle='#ff75c3';
  g.font='italic 900 70px sans-serif';g.textAlign='center';g.fillText(text,w/2,74);
 });
}
const signMats=['MOTORS','CUSTOMS','FUEL','LUNA','PALMS','OCEAN','NOVA','PARK'].map(name=>new T.MeshBasicMaterial({map:signTexture(name),side:T.DoubleSide}));
function gridPatch(x,z,w,d,n=1){
 const geo=new T.PlaneGeometry(w,d,n,n);geo.rotateX(-PI/2);
 const a=geo.attributes.position;
 for(let i=0;i<a.count;i++)a.setY(i,ground(a.getX(i)+x,a.getZ(i)+z));
 geo.computeVertexNormals();return geo;
}
const standard=gridPatch(240,0,block,block);
function chunk(cell){
 const {x,z,seed,walls}=cell,root=new T.Group(),batches=new Map();
 const road=cell.special?gridPatch(x,z,160,160,20):standard;
 mesh(root,road,roadMat,x,0,z);
 const tmp=new T.Object3D();
 function stamp(mat,geo,color,X,Y,Z,w,h,d,ry=0,rz=0){
  const key=mat.id+':'+geo.id;
  if(!batches.has(key))batches.set(key,{geo,mat,items:[]});
  tmp.position.set(X,Y,Z);tmp.rotation.set(0,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
  batches.get(key).items.push([tmp.matrix.clone(),rgb(color)]);
 }
 const cubeAt=(m,c,X,Y,Z,w,h,d)=>stamp(m,cube,c,X,Y,Z,w,h,d);
 function palm(X,Z,n){
  const y=ground(X,Z),h=6+sin(n)*1.35;
  stamp(baseMat,trunkGeo,0x714555,X,y+h/2,Z,1,h,1);
  for(let j=0;j<7;j++)stamp(baseMat,leafGeo,j%2?0x146560:0x218473,X,y+h,Z,1,1,1,n+j*PI*2/7);
 }
 const accent=[0xff56ab,0x3fffe3,0xff9962,0xb57aff][seed%4];
 if(cell.parking){
  cubeAt(baseMat,0x676077,x,-.38,z,90,.36,90);
  for(const b of walls)cubeAt(baseMat,0xa49297,b.x,-2,b.z,1.5,4,1.5);
  for(let j=-2;j<=2;j++)cubeAt(neonMat,0x83fffb,x,-.57,z+j*16,24,.08,.33);
  mesh(root,flat,signMats[7],x,1.6,z+45).scale.set(12,2.3,1);
 }else for(const b of walls){
  const Y=ground(b.x,b.z);
  const hotel=b.h>20;
  cubeAt(hotel?facade:baseMat,hotel?0xffffff:[0xc47b87,0xe0ac9d,0xa8bbbc][seed%3],b.x,Y+b.h/2,b.z,b.w*2,b.h,b.d*2);
  cubeAt(baseMat,0x322f52,b.x,Y+b.h,b.z,b.w*1.78,1.1,b.d*1.8);
  cubeAt(neonMat,accent,b.x,Y+b.h-.45,b.z,b.w*2+.4,.34,b.d*2+.4);
  cubeAt(baseMat,0x372c4c,b.x,Y+2,b.z,b.w*2+.12,4,b.d*2+.12);
  cubeAt(neonMat,accent,b.x,Y+4,b.z,b.w*2+.6,.19,b.d*2+.6);
  for(let j=-2;j<=2;j++)cubeAt(baseMat,0x80729a,b.x+b.w*j*.36,Y+1.8,b.z,b.w*.28,2.9,b.d*2+.2);
  if(b.z>z){
   const tag=shops.findIndex(([a,c])=>a===x+80&&c===z+80);
   mesh(root,flat,signMats[tag>=0?tag:3+seed%4],b.x,Y+5.75,b.z+b.d+.24).scale.set(13,2.45,1);
  }
 }
 for(let j=-2;j<=2;j++){
  if(x===-80||seed%3===0)palm(x+65,z+j*26,j+seed);
  if(x===-80)palm(11.5,z+j*26,j);
 }
 if(x===-80){
  cubeAt(baseMat,0xfac187,18,.015,z,12,.03,160);
  cubeAt(baseMat,0x484459,6,-.03,z,12,.06,160);
  for(let j=0;j<13;j++)cubeAt(neonMat,0xffead0,6,.012,z-76+j*12,.12,.02,5);
 }
 if(x> -960&&z> -800){
  const X=x+69,Z=z+69;
  cubeAt(baseMat,0x342e48,X,3.2,Z,.22,6.4,.22);
  cubeAt(baseMat,0x342e48,X+4.2,6.3,Z,8.6,.18,.2);
  cubeAt(baseMat,0x342e48,X,6.3,Z+4.2,.2,.18,8.6);
  cubeAt(signals,0xffffff,X+7,5.88,Z,.68,.76,.45);
  cubeAt(crossSignals,0xffffff,X,5.88,Z+7,.45,.76,.68);
 }
 for(const {items,geo,mat} of batches.values()){
  const m=new T.InstancedMesh(geo,mat,items.length);
  items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
  root.add(m);
 }
 return root;
}
// A continuous hill highway merges back onto the western arterial at both ends.
function west(z){
 const u=(z+800)/1920;
 return -960-(72+35*sin(8*PI*u))*Math.min(1,Math.sin(u*PI)**2*15);
}
function hillRoad(root){
 const stripes=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const pts=[],colors=[],indices=[];
 const lanes=[[-12,-11,0xd8c6bd],[-11,-.22,0x453f53],[-.22,.22,0xffb052],[.22,11,0x453f53],[11,12,0xd8c6bd]];
 for(let z=-800;z<1120;z+=4)for(const [l,r,col] of lanes){
  const n=pts.length/3,c=rgb(col);
  for(const [a,b] of [[l,z],[r,z],[r,z+4],[l,z+4]]){
   const x=west(b)+a;pts.push(x,ground(x,b)+.105,b);colors.push(c.r,c.g,c.b);
  }
  indices.push(n,n+1,n+2,n,n+2,n+3);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
 mesh(root,geometry,stripes);
}
function railings(root){
 const beams=[],posts=[];
 function add(list,x,y,z,w,h,d,rot=0){
  const m=new T.Object3D();m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.x=rot;m.updateMatrix();list.push(m.matrix.clone());
 }
 for(let i=-7;i<=0;i++)for(let k=0;k<32;k++){
  const z=-1115+k*10,x=i*block;
  const a=-Math.atan((ground(x,z+1)-ground(x,z-1))*.5);
  for(const sign of [-1,1]){
   add(beams,x+sign*11,ground(x,z)+.7,z,.2,.22,10.16,a);
   if(k%2===0)add(posts,x+sign*11,ground(x,z)+.6,z,.2,1.2,.2);
   if(k%6===0)add(beams,x+sign*11,ground(x,z)+3.5,z,.16,7,.16);
  }
  add(beams,x,ground(x,z)+.07,z,.16,.03,5,a);
 }
 for(const [items,material] of [[beams,lit(0xffb68e)],[posts,solid(0x523653)]]){
  const geometry=new T.InstancedMesh(cube,material,items.length);
  items.forEach((matrix,i)=>geometry.setMatrixAt(i,matrix));root.add(geometry);
 }
}

function makeWorld(scene){
 const all=group(scene),active=new Set();
 for(let i=-7;i<=-1;i++)for(let j=-9;j<7;j++){
  if(j===-7||j===-6)continue;
  const x=i*block+80,z=j*block+80,seed=abs(i*97+j*53),parking=i===-1&&j===-1;
  const cell={x,z,seed,parking,walls:[],special:parking||i===-7};
  blocks.set(i+','+j,cell);city.push(cell);
  if(parking){
   for(const a of [-36,0,36])for(const b of [-36,36])cell.walls.push({x:x+a,z:z+b,w:.75,d:.75,h:4});
  }else if(i!==-7){
   for(let k=0;k<4;k++){
    const residential=z>320,industrial=residential&&x< -640;
    const h=industrial?11:residential?6+(seed+k)%5:x< -200&&x> -690?35+(seed+17*k)%70:13+(seed+k*11)%22;
    cell.walls.push({x:x+(k%2?33:-33),z:z+(k<2?-33:33),w:industrial?30:25,d:industrial?28:25,h});
   }
  }
 }
 const seaMat=new T.ShaderMaterial({
  uniforms:{seconds:{value:0},sunset:{value:rgb(0xffa679)}},
  vertexShader:`varying vec3 worldPos;void main(){worldPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);}`,
  fragmentShader:`varying vec3 worldPos;uniform float seconds;uniform vec3 sunset;
  void main(){
   vec2 uv=worldPos.xz;float wave=sin(uv.x*.49+sin(uv.y*.24)+seconds)*cos(uv.y*1.95-seconds*1.7);
   float far=smoothstep(20.,450.,distance(worldPos,cameraPosition));
   vec3 water=mix(vec3(.02,.32,.42),sunset,.12+.86*far);
   gl_FragColor=vec4(water+sunset*smoothstep(.68,1.,wave)*(1.-far)*.57,1.);
   #include <colorspace_fragment>
  }`
 });
 const sea=mesh(all,flat,seaMat,0,-5,0);sea.rotation.x=-PI/2;sea.scale.set(6000,6000,1);
 // Protect the two exposed edges of the road atlas.
 const edge=solid(0x484459);
 for(const z of [-1446,1126])box(all,edge,-560,-.12,z,1148,.24,12);
 for(const z of [-1280,160])box(all,edge,-1127,12.9,z,14,.2,z<0?320:1920);
 const bridgeMat=solid(0x59536a),stripe=lit(0xffc26e);
 for(let i=-7;i<=0;i++){
  const x=i*block;
  mesh(all,gridPatch(x,-960,23,320,24),bridgeMat,x,0,-960);

 }
 const hills=group(all),rails=group(all);hillRoad(hills);railings(rails);
 const tunnel=solid(0x625979);
 box(all,tunnel,-800,6,400,28,1,108);
 for(const sign of [-1,1])box(all,tunnel,-800+sign*13,3,400,1,6,108);
 for(let i=0;i<7;i++)box(all,stripe,-800,5.4,360+i*13,8,.15,.25);
 const skyMat=new T.ShaderMaterial({
  uniforms:{top:{value:rgb(0x5543ae)},rim:{value:rgb(0xff926f)},sun:{value:new T.Vector3(.4,.2,-1)}},
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 ray;uniform vec3 top,rim,sun;void main(){
   vec3 d=normalize(ray);float a=distance(d,normalize(sun));vec3 col=mix(rim,top,smoothstep(-.06,.54,d.y));
   col+=vec3(1.,.38,.22)*exp(-a*6.)+vec3(1.,.86,.4)*(1.-smoothstep(.070,.072,a));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 });
 const sky=mesh(all,new T.SphereGeometry(750,16,10),skyMat);sky.renderOrder=20;
 sea.renderOrder=19;
 const hemi=new T.HemisphereLight(0xffecfe,0xbc91d2,1.85),sun=new T.DirectionalLight(0xffdab2,2);
 all.add(hemi,sun);scene.fog=new T.Fog(0xffa9ad,80,265);
 const dawn=rgb(0xff948a),night=rgb(0x221d48),day=rgb(0x87dff5),violet=rgb(0x53278c);
 function update(p,time,range,wet,dayTime){
  hills.visible=p.x< -950+range;rails.visible=abs(p.z+960)<range+170;
  for(const cell of city){
   const d=hypot(p.x-cell.x,p.z-cell.z);
   if(d<range+100){
    if(!cell.obj){cell.obj=chunk(cell);all.add(cell.obj);active.add(cell)}
    cell.obj.visible=true;
    cell.obj.children[0].material=range<=158&&!wet?simpleRoad:roadMat;
    for(const m of cell.obj.children){
    if(m.geometry===trunkGeo||m.geometry===leafGeo)m.visible=d<range+75;
    else if(m.material===neonMat||m.geometry===flat)m.visible=d<range+15;
   }
   }else if(cell.obj)cell.obj.visible=false;
  }
  for(const cell of active)if(hypot(p.x-cell.x,p.z-cell.z)>range+230){
   cell.obj.traverse(m=>{if(m.isInstancedMesh)m.dispose()});
   if(cell.special)cell.obj.children[0].geometry.dispose();
   cell.obj.removeFromParent();cell.obj=null;active.delete(cell);
  }
  const a=dayTime*PI*2,daylight=clamp(sin(a)*1.65,0,1),dark=clamp(-sin(a)*2,0,1);
  sky.position.set(p.x,p.y,p.z);sky.position.y=0;
  skyMat.uniforms.rim.value.copy(dawn).lerp(day,daylight).lerp(night,dark);
  skyMat.uniforms.top.value.copy(violet).lerp(rgb(0x357fd8),daylight).lerp(rgb(0x07091f),dark);
  skyMat.uniforms.sun.value.set(-.34*cos(a),sin(a),-1);
  seaMat.uniforms.seconds.value=time;seaMat.uniforms.sunset.value.copy(skyMat.uniforms.rim.value);
  scene.fog.color.copy(skyMat.uniforms.rim.value);
  scene.fog.far=range*(wet?.76:1);scene.fog.near=range*.33;
  sun.position.set(-.4,Math.max(.12,sin(a)),.55);sun.intensity=(wet?.65:1)*(1.55+daylight-dark*1.3);
  hemi.intensity=1.72+daylight*.62-dark*1.04;
  roadMat.specular.set(wet?0xcd9ebf:0x1c1823);sea.position.y=-5.1+.14*sin(time*.8);sea.visible=p.x> -range||rails.visible||p.x< -1120+range||p.z< -1440+range||p.z>1120-range;
  signals.color.set(time%16<8?0x4cffa8:0xff1843);crossSignals.color.set(time%16<8?0xff1843:0x4cffa8);
 }
 return {all,update};
}
