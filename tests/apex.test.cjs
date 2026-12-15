// Run with Node 22+ after python apex/build.py.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=name=>fs.readFileSync(__dirname+'/../'+name,'utf8');
const page=read('apex-racing.html'),index=read('index.html');
assert(index.includes(page.match(/name="apex-build" content="[^"]+"/)[0]));
assert(index.includes('Play Slipstream'));
assert(!page.includes('<script src='));
const models=JSON.parse(page.split(',models=')[1].split(';\n')[0]);
assert.equal(models.length,14);
for(const m of models)for(const source of [m.data,m.low].filter(Boolean)){
 const binary=require('node:zlib').gunzipSync(Buffer.from(source,'base64'));
 const kinds=new Set();let n=0;
 while(n<binary.length){
  kinds.add(binary[n+1]);const count=binary.readUInt16LE(n+2),faces=binary.readUInt32LE(n+4);
  n+=8+count*9;
  for(let i=0;i<faces*3;i++,n+=2)assert(binary.readUInt16LE(n)<count);
 }
 assert.equal(n,binary.length);assert(kinds.has(1)&&kinds.has(2));
}
const physics=read('apex/physics.js');
assert(page.includes(physics));
vm.runInNewContext(physics+`
const t={ratio:3.45},flat=()=>0,gas={gas:1,brake:0,turn:0},brakes={gas:0,brake:1,turn:0};
function testDrive(i,wet){
 const p=driver(i,models[i].axles);
 for(let n=0;n<1600&&p.speed<26.82;n++)simulate(p,gas,t,fixed,flat,wet);
 assert(p.speed>=26.82);assert(p.gear>=2);
 const start=p.z;
 for(let n=0;n<900&&p.speed>.1;n++)simulate(p,brakes,t,fixed,flat,wet);
 assert(p.speed<.1&&start-p.z>20&&start-p.z<80);
 return start-p.z;
}
for(let i=0;i<models.length;i++)assert(testDrive(i,false)<testDrive(i,true));
const p=driver(0,models[0].axles);
simulate(p,gas,t,fixed,(x,z)=>x>0&&z<0?.05:0,false);
assert(p.wheels[1].load>p.wheels[0].load);
for(let i=0;i<240;i++)simulate(p,gas,t,fixed,flat,false);
assert(p.pitch>0&&p.wheels[3].load>p.wheels[1].load);
for(let i=0;i<100;i++)simulate(p,{...gas,turn:1},t,fixed,flat,false);
assert(p.a>0&&p.roll>0&&p.wheels[0].steer>0);
for(let i=0;i<90;i++)simulate(p,{...gas,hand:true,turn:1},t,fixed,flat,false);
assert(p.skid>.5);
relocate(p,0,0,0,flat);
for(let i=0;i<130;i++)simulate(p,brakes,t,fixed,flat,false);
assert(p.gear===-1&&p.vz>1);
p.vx=24;bounce(p,-1,0,.2,0);
assert(p.vx<0&&p.damage>0);
relocate(p,0,0,0,flat);changeGear(p,1,t);assert.equal(p.gear,2);
function launch(build,dirt){
 const p=driver(build.id,models[build.id].axles);
 for(let i=0;i<480;i++)simulate(p,gas,build,fixed,flat,false,()=>dirt);
 return p.speed;
}
const [coupe,truck,muscle]=garageCars;
assert(launch(muscle,false)>launch(coupe,false));
assert(launch(truck,true)>launch(muscle,true));
assert(launch(truck,true)>launch(coupe,true));
const slide=driver(coupe.id,models[coupe.id].axles);
slide.vz=-20;slide.gear=2;
let peak=0;
for(let i=0;i<300;i++){
 const input={...gas,gas:i<130?.62:.25,turn:i<100?1:0,hand:i>=30&&i<63};
 simulate(slide,input,coupe,fixed,flat,false);
 peak=Math.max(peak,Math.abs(slide.slide));
}
assert(peak>.3&&Math.abs(slide.slide)<.08&&slide.forward>10);
`,{assert,models});
console.log('Verified geometry indices, 14 dry/wet stopping tests, wheel loads, steering, slides, reverse, impact and gear shift');
