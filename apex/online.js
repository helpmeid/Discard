// Reuse Discard's Peer client, account identity and friend presence bridge.
let peer,link,hosting=false,online=false,room='',remote,friend,lastPacket=0,netTimer,seq=0;
function post(msg){if(parent!==window)parent.postMessage(msg,'*')}
function presence(action){
 post({type:'discard:friend-hosting:'+action,gameId:'apex-collision',gameName:'Slipstream',sessionId:'apex3-'+room,joinCode:room,status:'hosting'});
}
function send(msg){if(link?.open)link.send(msg)}
function inviteList(){
 const friends=parent.apexAccount?.friends?.()||[];
 $('inviteList').replaceChildren();
 for(const person of friends)$('inviteList').add(new Option(person.name,person.id));
 $('invites').hidden=!friends.length;
}
$('invite').onclick=()=>{
 const sent=parent.apexAccount.invite($('inviteList').value,room);
 $('network').textContent=(sent?'Invite sent':'Friend unavailable')+' · '+room;
};
function disconnect(note=''){
 $('invites').hidden=true;clearTimeout(netTimer);if(hosting)presence('stop');
 const old=peer;peer=link=remote=null;online=hosting=false;old?.destroy();
 $('network').textContent=note;$('host').textContent='Host';
 $('play').disabled=false;$('play').textContent='Drive   ↗';
 $('config').disabled=false;$('join').disabled=$('friends').disabled=false;
}
function connectRoom(host,code){
 if(peer)return;
 if(!host&&!/^[A-Z]{5}$/.test(code))return $('network').textContent='Enter five letters.';
 let Peer;try{Peer=parent.Peer}catch{}
 if(!Peer)return $('network').textContent='Friend rooms need the Discard Peer service.';
 room=host?Array.from({length:5},()=>String.fromCharCode(65+Math.random()*26)).join(''):code;
 hosting=host;
 const options={config:parent.apexAccount?.peerConfig?.()};
 const client=peer=host?new Peer('apex3-'+room,options):new Peer(options);
 $('host').textContent='Cancel';$('network').textContent='Connecting…';
 $('play').disabled=$('config').disabled=$('join').disabled=$('friends').disabled=true;
 function lost(){
  if(peer!==client)return;
  if(state==='drive'||state==='paused')garage();
  disconnect('Room closed or unavailable.');
 }
 netTimer=setTimeout(lost,16000);client.on('error',lost);
 client.on('open',()=>{
  if(peer!==client)return;
  if(host){clearTimeout(netTimer);presence('host');inviteList();$('network').textContent='Share room '+room}
  else connect(client.connect('apex3-'+room,{reliable:true}));
 });
 client.on('connection',l=>{if(host&&!link&&peer===client)connect(l);else l.close()});
 function connect(l){
  link=l;l.on('close',lost);l.on('error',lost);
  const hello=()=>{if(peer===client&&link===l)send({kind:'hello',id:car,name:account.name,paint:tune.paint})};
  l.on('open',hello);if(l.open)hello();
  clearTimeout(netTimer);netTimer=setTimeout(lost,16000);
  l.on('data',d=>{
   if(peer!==client||link!==l||!d)return;
   if(d.kind==='hello'&&!online&&Number.isInteger(d.id)&&models[d.id]&&/^#[a-f0-9]{6}$/i.test(d.paint)){
    clearTimeout(netTimer);remote={id:d.id,name:String(d.name).slice(0,18),paint:d.paint};online=true;
    $('network').textContent=host?'Ready · '+remote.name:'Waiting for '+remote.name;
    if(host){presence('stop');$('invites').hidden=true;$('play').disabled=false;$('play').textContent='Start together ↗'}
   }else if(d.kind==='go'&&online&&!host&&state==='garage'&&Number.isInteger(d.mode)&&courses[d.mode]){
    remote.spawn=Number.isInteger(d.spawn)&&starts[d.spawn]?d.spawn:0;
    mode=d.mode;$('mode').value=mode;weather=d.wet===true;$('weather').selectedIndex=clamp(Number(d.sky)||0,0,3);start();
   }else if(d.kind==='drive'&&online&&friend&&state==='drive'&&
     [d.x,d.y,d.z,d.a,d.vx,d.vz,d.yaw,d.turn,d.next,d.seq,d.done].every(Number.isFinite)&&
     d.x>westEnd-10&&d.x<35&&abs(d.z)<1500&&abs(d.y)<140&&hypot(d.vx,d.vz)<155&&d.seq>(friend.goal?.seq||0)){
    friend.goal=d;d.age=0;friend.next=clamp(Math.floor(d.next),0,100);friend.done=clamp(d.done,0,9999);
   }
  });
 }
}
function transmit(){
 const {x,y,z,a,vx,vz,yaw,steer,next,done}=player;
 send({kind:'drive',seq:++seq,x,y,z,a,vx,vz,yaw,turn:steer,next,done});
}
function interpolateFriend(dt){
 const o=friend,g=o.goal;if(!g)return;
 g.age=Math.min(.17,g.age+dt);
 for(const k of ['x','z'])o[k]=mix(o[k]+o['v'+k]*dt,g[k]+g['v'+k]*g.age,dt*14);
 o.vx=g.age<.17?g.vx:0;o.vz=g.age<.17?g.vz:0;o.y=mix(o.y,g.y,dt*12);o.a=wrap(o.a+wrap(g.a+g.yaw*g.age-o.a)*dt*14);
 const forward=o.vx*sin(o.a)-o.vz*cos(o.a);
 for(const w of o.wheels){w.spin+=forward*dt/w.r;w.ground=o.y;if(w.f>0)w.steer=mix(w.steer,g.turn,dt*14)}
}
