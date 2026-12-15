const test = require('node:test');
const assert = require('node:assert/strict');
const {maps, arena} = require('../block-mystery-maps.js');
const {Match, ROLE, MAX_PLAYERS, cleanLook, cosmetics, route, clearLine, move} = require('../block-mystery-core.js');
const {createJoinCode} = require('../dead-zone-net.js');

function make(fill = true) {
  let seed=7289;
  const MatchOptions = {fill,random:()=>((seed=(1664525*seed+1013904223)>>>0)/2**32),voteSeconds:1,playSeconds:30,resultSeconds:1};
  const game = new Match(MatchOptions);
  game.add('human','Tester',{knife:3,gun:4,effect:3});
  return game;
}

function advance(game,seconds) {
  for(let i=0;i<Math.ceil(seconds*30);i++) game.step(1/30);
}

test('every map has a connected walkable layout and sufficient spawn space',()=>{
  assert.equal(maps.length,42);
  assert.equal(new Set(maps.map(map=>map.name)).size,maps.length);
  const layouts=new Set();
  for (const map of maps) {
    const board=arena(map);
    layouts.add(board.grid.map(row=>row.join('')).join('/'));
    assert.ok(board.open.length>MAX_PLAYERS+24,map.name);
    assert.ok(board.landmarks.some(prop=>prop.solid),map.name);
    for(const point of board.open.slice(1)) assert.ok(route(board,board.open[0],point).length,map.name);
  }
  assert.equal(layouts.size,maps.length);
});

test('solo voting, unique roles and spawns, hidden roles, and automatic round cycling',()=>{
  const game=make();
  assert.ok(game.start());
  const choice=game.choices[1], other=game.choices[2];
  game.vote('unknown',other);
  game.vote('human',other);
  game.vote('human',choice);
  game.vote('human',-1);
  assert.equal(game.view('human').choices.find(o=>o.map===choice).count,1);
  assert.equal(game.view('human').choices.find(o=>o.map===other).count,0);
  advance(game,1.1);
  const v=game.view('human');
  assert.equal(v.map,choice);
  assert.equal(v.players.length,12);
  assert.equal(v.players.filter(p=>p.bot).length,11);
  assert.ok(Object.values(ROLE).includes(v.role));
  assert.ok(v.players.every(p=>p.role===undefined));
  assert.equal(new Set(v.players.map(p=>p.x+','+p.z)).size,12);
  assert.equal(game.players.filter(p=>p.role===ROLE.murderer).length,1);
  assert.equal(game.players.filter(p=>p.role===ROLE.sheriff).length,1);
  assert.equal(game.players.filter(p=>p.armed).length,0);
  advance(game,4.1);
  assert.equal(game.players.filter(p=>p.armed).length,2);
  const killer=game.players.find(p=>p.role===ROLE.murderer);
  game.eliminate(killer);
  game.resolve();
  assert.match(game.view('human').result,/Murderer stopped/);
  assert.equal(game.view('human').players.find(p=>p.id===killer.id).role,ROLE.murderer);
  advance(game,1.1);
  assert.equal(game.phase,'vote');
  assert.ok(!game.choices.includes(choice));
  advance(game,1.1);
  assert.equal(game.view('human').round,2);
  assert.equal(game.players.filter(p=>p.armed).length,0);
});

test('twelve-human limit, NPC toggle, mid-round spectating, and late seats next round',()=>{
  const game=make(false);
  assert.equal(game.start(),false);
  for(let i=1;i<12;i++) assert.ok(game.add('p'+i,'Player '+i,{}));
  assert.equal(game.add('p12','Too many',{}),false);
  assert.equal(game.add('human','Duplicate',{}),false);
  assert.equal(game.start(),true);
  advance(game,1.1);
  assert.equal(game.players.filter(p=>!p.bot).length,12);
  const departed=game.players.find(p=>p.role===ROLE.innocent && p.id!=='human');
  game.remove(departed.id);
  assert.ok(game.add('late','Late joiner',{}));
  assert.equal(game.view('late').role,undefined);
  assert.equal(game.view('late').players.find(p=>p.id===departed.id).alive,false);
  game.finish('Round ended');
  advance(game,2.2);
  assert.equal(game.players.length,12);
  assert.ok(game.view('late').role);
});

function combat() {
  const game=make(false);
  for (const id of ['sheriff','murderer','another']) game.add(id,id,{});
  game.start();
  advance(game,1.1);
  advance(game,4.1);
  game.map={width:5,depth:5,grid:Array.from({length:5},()=>[0,0,0,0,0]),open:Array.from({length:25},(_,i)=>({x:(i%5+.5)*2,z:(Math.floor(i/5)+.5)*2}))};
  game.coinSpots=[];
  const killer=game.players.find(p=>p.role===ROLE.murderer);
  const sheriff=game.players.find(p=>p.role===ROLE.sheriff);
  const innocents=game.players.filter(p=>p.role===ROLE.innocent);
  for(const [p,x,z] of [[killer,4,5],[sheriff,4,3],...innocents.map((p,i)=>[p,8+i,8])]) {
    Object.assign(p,{x,z,y:0,yaw:0,pitch:0});
  }
  game.coins=[];
  return {game,killer,sheriff,innocents};
}

test('knife, gun drop and recovery, weapon skins, holstering, and victory',()=>{
  const {game,killer,sheriff,innocents}=combat();
  assert.equal(game.view(sheriff.id).players.find(p=>p.id===killer.id).weapon,'');
  assert.equal(game.view(sheriff.id).players.find(p=>p.id===killer.id).look.effect,0);
  killer.look.effect=3;
  game.input(killer.id,{yaw:Math.PI,attack:true});
  game.step(1/30);
  assert.equal(sheriff.alive,false);
  assert.ok(game.gun);
  assert.equal(game.events.at(-1).effect,3);
  const hero=innocents[0];
  Object.assign(hero,game.gun);
  game.step(1/30);
  assert.equal(hero.armed,true);
  assert.equal(game.gun,null);
  game.input(hero.id,{equip:true});
  game.step(1/30);
  assert.equal(game.view(hero.id).players.find(p=>p.id===hero.id).weapon,'gun');
  game.input(hero.id,{attack:true});
  game.step(1/30);
  assert.equal(killer.alive,false);
  assert.match(game.result,/Innocents win/);
});

test('walls block movement and attacks; friendly fire eliminates the gun holder',()=>{
  const {game,killer,sheriff,innocents}=combat();
  const target=innocents[0];
  Object.assign(target,{x:4,z:6.8});
  Object.assign(killer,{x:9,z:9});
  game.map.grid[2][1]=1;
  assert.equal(clearLine(game.map,sheriff,target),false);
  const formerZ=sheriff.z;
  move(game.map,sheriff,0,2.2);
  assert.equal(sheriff.z,formerZ);
  game.input(sheriff.id,{attack:true});
  game.step(1/30);
  assert.ok(sheriff.alive);
  assert.ok(target.alive);
  game.map.grid[2][1]=0;
  advance(game,1.7);
  game.input(sheriff.id,{attack:true});
  game.step(1/30);
  assert.equal(sheriff.alive,false);
  assert.ok(target.alive);
});

test('coin credit, bounded sanitized equipment, and five-letter codes',()=>{
  const {game,sheriff}=combat();
  game.coins=[{x:sheriff.x,z:sheriff.z,id:17}];
  game.step(1/30);
  assert.equal(game.view(sheriff.id).coinsEarned,1);
  assert.ok(!game.coins.some(c=>c.id===17));
  for(const [name,items] of Object.entries(cosmetics)) {
    assert.equal(cleanLook({[name]:Infinity})[name],0);
    assert.equal(cleanLook({[name]:1000})[name],items.length-1);
  }
  for(let i=0;i<16;i++) assert.match(createJoinCode(),/^[A-Z]{5}$/);
});

test('NPCs navigate, collect coins, fight, and finish without human input',()=>{
  const game=make();
  game.start();
  advance(game,1.1);
  const bots=game.players.filter(p=>p.bot);
  const start=bots.map(p=>p.x+','+p.z);
  advance(game,8);
  assert.ok(bots.filter((p,i)=>p.x+','+p.z!==start[i]).length>=9);
  const killer=game.players.find(p=>p.role===ROLE.murderer);
  if(!killer.bot) game.input(killer.id,{equip:true});
  while(game.phase==='play') game.step(1/30);
  assert.match(game.result,/wins? ·/);
});

test('free orbit separates movement and facing, while camera lock strafes',()=>{
  const {game,sheriff}=combat();
  sheriff.yaw=0;
  game.input(sheriff.id,{yaw:Math.PI/2,moveYaw:Math.PI/2});
  game.step(1/30);
  assert.equal(sheriff.yaw,0,'orbiting alone cannot turn an idle avatar');
  const startX=sheriff.x;
  game.input(sheriff.id,{x:1,yaw:Math.PI/2,moveYaw:0});
  advance(game,.2);
  assert.ok(sheriff.x<startX);
  assert.ok(sheriff.yaw<-1,'avatar faces the movement direction');
  game.input(sheriff.id,{x:1,yaw:0,moveYaw:0,strafe:true});
  game.step(1/30);
  assert.equal(sheriff.yaw,0);
});


test('Sheriff bots only fire after personally seeing the armed Murderer',()=>{
  const {game,killer,sheriff}=combat();
  sheriff.bot=true;
  game.random=()=>.1;
  killer.drawn=false;
  const hidden=game.botInput(sheriff);
  assert.equal(hidden.attack,false,'hidden role information must not reveal the Murderer');
  killer.drawn=true;
  const spotted=game.botInput(sheriff);
  assert.equal(spotted.attack,true,'a Sheriff should engage a visible armed Murderer');
  assert.ok(Math.abs(spotted.yaw-Math.atan2(killer.x-sheriff.x,killer.z-sheriff.z))<.2);
});

test('Murderer bots pursue visible targets and trigger tactical abilities',()=>{
  const {game,killer,sheriff}=combat();
  killer.bot=true;
  game.random=()=>.1;
  killer.drawn=true;
  Object.assign(killer,{x:4,z:2});
  Object.assign(sheriff,{x:4,z:9,drawn:false});
  const action=game.botInput(killer);
  assert.equal(action.z,1,'the Murderer should close distance to a visible target');
  assert.ok(Math.abs(action.yaw-Math.atan2(sheriff.x-killer.x,sheriff.z-killer.z))<.2);
  assert.ok(killer.rushUntil>game.time,'the Murderer should use Rush when closing a gap');
  assert.equal(game.lightsOut,true,'the Murderer should use sabotage strategically');
});

test('Innocent bots flee a visible armed Murderer before pursuing coins',()=>{
  const {game,killer,innocents}=combat();
  const innocent=innocents[0];
  innocent.bot=true;
  killer.drawn=true;
  Object.assign(killer,{x:innocent.x,z:innocent.z+3});
  game.coins=[{x:innocent.x,z:innocent.z+1,id:99}];
  const action=game.botInput(innocent);
  assert.ok(innocent.path?.length,'the Innocent should select an escape route');
  assert.notEqual(innocent.goal,game.coins[0],'survival should take priority over nearby coins');
});
