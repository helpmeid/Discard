const T=THREE,$=id=>document.getElementById(id),models=/*MODELS*/;
const group=parent=>{const g=new T.Group();parent.add(g);return g};
function mesh(parent,geometry,material,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
const rgb=color=>new T.Color(color);
const solid=color=>new T.MeshLambertMaterial({color,side:T.DoubleSide});
const lit=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
const cube=new T.BoxGeometry();
function box(parent,mat,x,y,z,w,h,d,geo=cube){
 const m=mesh(parent,geo,mat,x,y,z);m.scale.set(w,h,d);return m;
}
// Combine geometry by material once at load time, retaining distinct tire rigs.
function combine(items,colors=false){
 const pts=[],norm=[],indices=[],tints=[],v=new T.Vector3(),n=new T.Matrix3();
 for(const part of items){
  const g=part.geometry,offset=pts.length/3,attrs=g.attributes;
  if(part.matrix)n.getNormalMatrix(part.matrix);
  for(let i=0;i<attrs.position.count;i++){
   v.fromBufferAttribute(attrs.position,i);if(part.matrix)v.applyMatrix4(part.matrix);
   pts.push(v.x,v.y,v.z);
   v.fromBufferAttribute(attrs.normal,i);if(part.matrix)v.applyNormalMatrix(n);
   norm.push(v.x,v.y,v.z);
   if(colors)tints.push(part.color.r,part.color.g,part.color.b);
  }
  const count=g.index?g.index.count:attrs.position.count;
  for(let i=0;i<count;i++)indices.push(offset+(g.index?g.index.array[i]:i));
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 g.setIndex(indices);g.computeBoundingSphere();return g;
}
async function decode(model){
 const bytes=Uint8Array.from(atob(model.data),c=>c.charCodeAt(0));
 const data=new DataView(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 let cursor=0;const parts={};
 while(cursor<data.byteLength){
  const node=data.getUint8(cursor),kind=data.getUint8(cursor+1),count=data.getUint16(cursor+2,true),tris=data.getUint32(cursor+4,true);
  cursor+=8;
  const pos=new Float32Array(count*3),normal=new Int8Array(count*3),ix=new Uint16Array(tris*3);
  for(let i=0;i<pos.length;i++,cursor+=2)pos[i]=data.getInt16(cursor,true)/5000;
  for(let i=0;i<normal.length;i++)normal[i]=data.getInt8(cursor++);
  for(let i=0;i<ix.length;i++,cursor+=2)ix[i]=data.getUint16(cursor,true);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,3,true));g.setIndex(new T.BufferAttribute(ix,1));
  const key=node*10+kind;(parts[key]??=[]).push({geometry:g});
 }
 model.geo={};
 for(const [key,list] of Object.entries(parts))model.geo[key]=combine(list);
 model.geo[1].computeBoundingBox();
 model.size=model.geo[1].boundingBox.getSize(new T.Vector3());
 delete model.data;
 if(model.low){const low={data:model.low};delete model.low;await decode(low);model.reduced=low.geo}
}
function canvasTexture(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 draw(canvas.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const shadowMap=canvasTexture(64,128,(g,w,h)=>{
 g.scale(1,2);const gr=g.createRadialGradient(32,32,9,32,32,32);
 gr.addColorStop(0,'white');gr.addColorStop(.62,'#ffffffba');gr.addColorStop(1,'#ffffff00');
 g.fillStyle=gr;g.fillRect(0,0,64,64);
});
const reflections=new T.CubeTexture(Array.from({length:6},(_,i)=>canvasTexture(64,64,(g,w,h)=>{
 const grad=g.createLinearGradient(0,0,0,h);
 ['#768fff','#f4cdff','#ff9184','#423856','#29273a'].forEach((c,j)=>grad.addColorStop([0,.41,.49,.51,1][j],c));
 g.fillStyle=i===2?'#e0eaff':i===3?'#393145':grad;g.fillRect(0,0,w,h);
 if(i!==2&&i!==3){g.fillStyle='#fff0cd';g.fillRect(0,23,64,3)}
}).image));
reflections.colorSpace=T.SRGBColorSpace;reflections.needsUpdate=true;
const flat=new T.PlaneGeometry(),rubber=solid(0x171622),alloy=solid(0x888594),leather=solid(0x302332);
const ring=new T.TorusGeometry(.16,.018,6,22),pipe=new T.CylinderGeometry(.055,.055,.17,10);
const rotor=solid(0x454552),caliper=solid(0xe23d27);
const wheelMeshes=new Map();
// Unit radius, axle along X. One tire and one alloy draw per corner.
function wheelGeometry(style,detail){
 const key=style+detail;
 if(wheelMeshes.has(key))return wheelMeshes.get(key);
 const trail=style==='trail',drag=style==='slick';
 const rim=trail?.57:drag?.65:.745,depth=trail?.37:drag?.45:.355;
 const segments=detail?40:16;
 function lathe(profile){
  const points=profile.map(([radius,offset])=>new T.Vector2(radius,offset));
  return new T.LatheGeometry(points,segments).rotateZ(-PI/2);
 }
 const tire=[{geometry:lathe([[rim,-depth],[.9,-depth],[.97,-depth*.86],[1,-depth*.7],
  [1,depth*.7],[.97,depth*.86],[.89,depth],[rim,depth],[rim,-depth]])}];
 const metal=[{geometry:lathe([[rim-.075,-depth],[rim,-depth],[rim,depth+.01],
  [rim-.055,depth+.01],[rim-.075,depth-.03],[rim-.075,-depth]])}];
 const stamp=new T.Object3D();
 function bar(list,angle,x,r,w,h,d){
  stamp.position.set(x,r*cos(angle),r*sin(angle));stamp.scale.set(w,h,d);
  stamp.rotation.set(angle,0,0);stamp.updateMatrix();
  list.push({geometry:cube,matrix:stamp.matrix.clone()});
 }
 if(detail&&trail)for(let i=0;i<30;i++)bar(tire,i*PI/15,0,.974,.64,.052,.128);
 const count=trail?8:drag?5:6;
 for(let i=0;i<count;i++)bar(metal,2*PI*i/count,depth-.067,rim*.53,.085,rim*.86,drag?.158:.103);
 metal.push({geometry:lathe([[0,depth-.15],[.19,depth-.15],[.17,depth],[0,depth]])});
 const extra=[];
 for(let i=0;i<count;i++)bar(extra,(2*i+1)*PI/count,depth-.074,rim*.53,.075,rim*.86,.055);
 const parts={tire:combine(tire),alloy:combine(metal),extra:combine(extra),
  disc:lathe([[0,.014],[rim*.78,.014],[rim*.78,.107],[0,.107]])};
 wheelMeshes.set(key,parts);
 return parts;
}
function carModel(id,detail=true){
 const model=models[id],g=model.geo,body=new T.Group(),frame=group(body),shell=group(frame);
 shell.rotation.y=PI;
 const paint=new T.MeshPhongMaterial({color:0xff4056,envMap:reflections,combine:T.MixOperation,reflectivity:.26,shininess:90,side:T.DoubleSide});
 const glass=new T.MeshPhongMaterial({color:0x222b44,transparent:true,opacity:.58,envMap:reflections,reflectivity:.26,combine:T.MixOperation,side:T.DoubleSide,depthWrite:false});
 glass.forceSinglePass=true;
 const head=lit(0xffedce),tail=lit(0xdf1530),reverse=lit(0x653745),rim=solid(0xa8a8b4);
 const mats=[rubber,paint,glass,head,tail,alloy];
 for(let i=0;i<6;i++)if(g[i])mesh(shell,g[i],mats[i]);
 const w=model.size.x/2,l=model.size.z/2,h=model.size.y+model.geo[1].boundingBox.min.y;
 const swaps=[];
 const wheels=[],steering=group(shell);
 const shade=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,color:0x130d24,opacity:.9});
 const shadow=mesh(body,flat,shade,0,.032,0);shadow.rotation.x=-PI/2;shadow.scale.set(w*3.7,l*3,1);
 const extras=group(shell),wing=group(shell),kit=group(shell),spokes=[];
 if(detail){
  const st=model.steering||[.37,h*.55,.24];steering.position.set(...st);
  for(let key=30;key<36;key++)if(g[key])mesh(steering,g[key],mats[key-30]);
  if(!model.steering){
   mesh(steering,ring,rubber);box(steering,rubber,0,0,0,.29,.052,.03);
   box(shell,rubber,0,h*.52,.54,w*1.44,.22,.42);
   for(const side of [-1,1]){
    box(shell,leather,side*.36,h*.51,-.46,.51,.61,.14).rotation.x=-.18;
    box(shell,leather,side*.36,h*.77,-.48,.28,.19,.13);
    box(shell,leather,side*.36,h*.31,-.21,.52,.14,.54);
    mesh(shell,pipe,alloy,side*w*.63,.32,-l).rotation.x=PI/2;
   }
   for(let i=-4;i<=4;i++)box(shell,rubber,i*.102,.395,l-.014,.058,.155,.035);
  }
  if(id===4){
   // Bed liner, tailgate, rock sliders and a roof-mounted lamp bar.
   box(shell,rubber,0,1.11,-1.55,1.88,.1,1.8);
   box(shell,paint,0,1.15,-2.47,1.94,.4,.15);
   box(shell,rubber,0,1.25,-2.56,.36,.09,.03);
   box(shell,rubber,0,1.89,.78,1.56,.12,.15);
   box(shell,head,0,1.89,.863,1.45,.073,.025);
   for(const s of [-1,1]){
    box(shell,paint,s*.935,1.12,-1.56,.14,.43,1.78);
    box(shell,rubber,s*.94,1.35,-1.56,.16,.055,1.78);
    box(shell,rubber,s*1.01,.43,0,.17,.1,1.94);
    box(shell,rubber,s*1.025,1.11,-.24,.055,.062,.27);
    box(shell,rubber,s*.86,1.5,.15,.09,.61,.095);
    box(shell,rubber,s*.83,1.45,-.68,.1,.7,.12);
    box(shell,tail,s*.845,1.01,-2.569,.152,.42,.05);
    box(shell,rubber,s*.9,1.15,1.78,.26,.08,.2);
   }
  }
  for(const side of [-1,1]){
   box(wing,rubber,side*w*.58,h*.67,-l*.83,.05,.34,.12);
   box(kit,paint,side*w,.23,0,.08,.11,l);
   box(extras,reverse,side*w*.56,h*.44,-l-.006,.13,.046,.022);
  }
  box(wing,paint,0,h*.67+.16,-l*.83,w*1.91,.055,.27);
  box(kit,rubber,0,.21,l-.09,w*1.7,.08,.36);
 }
 for(const [index,[x,y,z]] of model.axles.entries())for(const sign of [-1,1]){
  const knuckle=group(body),wheel=group(knuckle),hub=group(wheel);
  knuckle.position.set(sign*abs(x),y,-z);hub.rotation.y=sign>0?0:PI;
  const parts=wheelGeometry(id===4?'trail':id===1&&index===1?'slick':'road',detail);
  hub.scale.setScalar(y);
  mesh(hub,parts.tire,rubber);mesh(hub,parts.alloy,rim);
  if(detail){
   mesh(knuckle,parts.disc,rotor).scale.set(sign*y,y,y);
   box(knuckle,caliper,sign*y*.157,0,y*.417,y*.13,y*.44,y*.17);
   spokes.push(mesh(hub,parts.extra,rim));
  }
  wheels.push({knuckle,wheel,y});
 }
 if(model.reduced){
  const slots=new Map(Object.entries(g).map(([k,v])=>[v,k]));
  body.traverse(m=>{if(m.geometry&&slots.has(m.geometry))swaps.push([m,m.geometry,model.reduced[slots.get(m.geometry)]])});
 }
 const low=new T.LOD();
 if(!detail){
  // Keep tire silhouettes at distance, batched across all four wheels.
  const proxy=model.reduced?.[1]||g[1];
  low.addLevel(body,0);
  const distant=new T.Group();
  mesh(distant,proxy,paint).rotation.y=PI;
  if(!model.farTires){
   const unit=wheelGeometry('road',false).tire;
   const tires=wheels.map(({knuckle,y})=>{
    const matrix=new T.Matrix4().makeScale(y,y,y).setPosition(knuckle.position);
    return {matrix,geometry:unit};
   });
   model.farTires=combine(tires);
  }
  mesh(distant,model.farTires,rubber);
  low.addLevel(distant,54);
 }
 const root=detail?body:low;
 function style(t){
  paint.color.set(t.paint);rim.color.set(t.rims);glass.opacity=t.tint;
  paint.reflectivity=[.34,.035,.2,.42][t.finish];paint.shininess=[82,5,130,100][t.finish];
  paint.specular.set(t.finish===3?0xf584ff:0x87848f);
  wing.visible=t.wing;kit.visible=t.kit;spokes.forEach(o=>o.visible=t.spokes);
  shade.color.set(t.glow?t.glowColor:0x130d24);frame.position.y=t.ride;
 }
 function update(p,t){
  const lowDetail=!detail||((profile.quality===1||(!profile.quality&&scale<.8))&&camMode!==1);
  for(const [m,full,lite] of swaps){
   m.visible=!lowDetail||!!lite;m.geometry=lowDetail&&lite?lite:full;
  }
  root.position.set(p.x,p.y,p.z);root.rotation.y=-p.a;
  if(!detail&&root.position.distanceToSquared(camera.position)>60*60)return;
  frame.position.y=t.ride;frame.rotation.set(p.pitch,0,p.roll);
  for(let i=0;i<4;i++){
   const q=p.wheels[i],{wheel,knuckle,y}=wheels[i];
   knuckle.position.y=y+q.compression+p.pitch*q.f+p.roll*q.x;
   knuckle.rotation.y=-q.steer;wheel.rotation.x=-q.spin;
  }
  steering.rotation.z=-p.steer*4;
  head.color.set(p.lights?0xffffef:0x9b99a8);tail.color.set(p.braking?0xff3940:0x8a0c25);
  reverse.color.set(p.gear<0?0xffffff:0x522b41);
  shadow.position.y=p.wheels.reduce((m,q)=>m+q.ground,0)/4-p.y+.035;
  shadow.rotation.set(-PI/2+p.pitch,0,p.roll,'ZXY');
  // Leave axle centres aligned with the wheel arches after an impact.
  shell.scale.y=1-p.damage*.026;
 }
 function dispose(){
  root.removeFromParent();[paint,glass,head,tail,reverse,rim,shade].forEach(m=>m.dispose());
 }
 return {root,frame,style,update,dispose,h,l};
}
