(function (root) {
  'use strict';

  const {maps, arena, TILE} = typeof module === 'object' && module.exports
    ? require('./block-mystery-maps.js') : root.BlockMysteryMaps;
  const MAX_PLAYERS = 12;
  const ROLE = Object.freeze({murderer:'Murderer', sheriff:'Sheriff', innocent:'Innocent'});
  const cosmetics = {
    skin: [['Honey',0xd89a69],['Porcelain',0xffd2ad],['Umber',0x855439],['Rose',0xeeb09b],['Bronze',0xb47850],['Slate',0x829db0]],
    shirt: [['Sunset jacket',0xd75b48],['Metro hoodie',0x5487cf],['Evergreen vest',0x438877],['Plum pullover',0x915c9c],['Honey varsity',0xc98a34],['Moonlight coat',0x516484]],
    pants: [['Dark denim',0x344663],['Olive cargos',0x4a594b],['Sand chinos',0x8c745d],['Black joggers',0x302c3b],['Violet slacks',0x5c4873]],
    hair: [['Side sweep',0x38303d],['Curly crop',0x814d37],['High fade',0x241f2a],['Spiked platinum',0xe0b989],['Rose bob',0xb44469],['Shaved',0]],
    face: [['Smile',0],['Skeptic',0],['Freckles',0],['Grin',0],['Sleepy',0]],
    accessory: [['None',0],['Round glasses',0x332738],['Headphones',0x42a2aa],['Field pack',0xa86647],['Beanie',0xbd4869],['Neck scarf',0xe5a845]],
    knife: [['Street Steel',0xc6deec],['Ember Edge',0xff6955],['Frost Shard',0x89eaff],['Gilded Fang',0xffcd62],['Black Orchid',0xc38dff],['Jade Signal',0x6ef4ae]],
    gun: [['Carbon',0x51617f],['Copperline',0xf48e63],['Glacier',0x9bdfff],['Signal Gold',0xffcf69],['Grape Static',0xbf8dff],['Verdigris',0x75dca6]],
    effect: [['None',0],['Cinder Sparks',0xff995e],['Ice Crystals',0x83e1ff],['Neon Pulse',0xf57be9],['Golden Confetti',0xffd26e]],
  };
  const fields = Object.keys(cosmetics);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
  const cleanLook = look => Object.fromEntries(fields.map(key => [key, Math.trunc(clamp(look?.[key], 0, cosmetics[key].length - 1))]));
  const cleanName = name => typeof name === 'string' ? name.trim().slice(0,24) || 'Player' : 'Player';
  const cleanInput = raw => ({
    x:clamp(raw?.x,-1,1), z:clamp(raw?.z,-1,1),
    yaw:clamp(raw?.yaw,-Math.PI,Math.PI), pitch:clamp(raw?.pitch,-.55,.45),
    moveYaw:Number.isFinite(raw?.moveYaw) ? clamp(raw.moveYaw,-Math.PI,Math.PI) : undefined,
    strafe:raw?.strafe === true,
    interact:raw?.interact===true, attack:raw?.attack === true, throwKnife:raw?.throwKnife === true, ability:raw?.ability==="rush"||raw?.ability==="sense"||raw?.ability==="lights"||raw?.ability==="oxygen"?raw.ability:"", jump:raw?.jump === true, equip:raw?.equip === true,
  });
  const deltaAngle = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const cell = (map,x,z) => map.grid[Math.floor(z/TILE)]?.[Math.floor(x/TILE)] ?? 1;
  const range = (number) => Array.from({length:number},(_,i)=>i);

  function clearLine(map, a, b) {
    const hidden=p=>(map.doors||[]).find(d=>d.closet&&!d.open&&Math.floor(p.x/TILE)===d.i&&Math.floor(p.z/TILE)===d.j);
    const ha=hidden(a),hb=hidden(b);if(ha!==hb&&(ha||hb))return false;
    // Intersect the segment with the full tile footprint, including corner grazes.
    const dx = b.x-a.x, dz = b.z-a.z;
    for (let j = Math.floor(Math.min(a.z,b.z)/TILE); j <= Math.floor(Math.max(a.z,b.z)/TILE); j++) {
      for (let i = Math.floor(Math.min(a.x,b.x)/TILE); i <= Math.floor(Math.max(a.x,b.x)/TILE); i++) {
        if (!map.grid[j]?.[i]) continue;
        const slab = (origin, step, min) => {
          if (!step) return origin >= min && origin <= min+TILE ? [-Infinity,Infinity] : [Infinity,-Infinity];
          const low = (min-origin)/step, high = (min+TILE-origin)/step;
          return [Math.min(low,high),Math.max(low,high)];
        };
        const [x1,x2] = slab(a.x,dx,i*TILE), [z1,z2] = slab(a.z,dz,j*TILE);
        if (Math.max(x1,z1,0) <= Math.min(x2,z2,1)) return false;
      }
    }
    return true;
  }

  function move(map,p,dx,dz) {
    const r = .33;
    const locked=(x,z)=>(map.doors||[]).some(d=>d.closet&&!d.open&&Math.floor(x/TILE)===d.i&&Math.floor(z/TILE)===d.j);
    if(locked(p.x,p.z))return;
    const fits = (x,z) => !locked(x,z) && !cell(map,x-r,z-r) && !cell(map,x+r,z-r) && !cell(map,x-r,z+r) && !cell(map,x+r,z+r);
    if (fits(p.x+dx,p.z)) p.x += dx;
    if (fits(p.x,p.z+dz)) p.z += dz;
  }

  function bestHeading(map, spot) {
    let best = 0, rating = -1;
    for (const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
      const direction = length => ({x:spot.x+Math.sin(yaw)*length,z:spot.z+Math.cos(yaw)*length});
      let score = 0;
      for (const length of [2,4,6,8]) if (clearLine(map,spot,direction(length))) score++;
      if (clearLine(map,spot,direction(-2.7))) score+=2;
      if (score>rating) { best=yaw; rating=score; }
    }
    return best;
  }

  function route(map, from, to) {
    const {width,depth,grid} = map;
    const index = p => Math.floor(p.z/TILE)*width+Math.floor(p.x/TILE);
    const start = index(from), end = index(to);
    if (start === end) return [to];
    const trace = new Int16Array(width*depth).fill(-1);
    const steps = [start];
    trace[start] = start;
    for (let k = 0; k < steps.length && trace[end] === -1; k++) {
      const n = steps[k], x = n%width, z = Math.floor(n/width);
      for (const [i,j] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]) {
        const next = j*width+i;
        if (grid[j]?.[i] !== 0 || trace[next] !== -1) continue;
        trace[next] = n;
        steps.push(next);
      }
    }
    if (trace[end] === -1) return [];
    const path = [];
    for (let n = end; n !== start; n = trace[n]) path.push({x:(n%width+.5)*TILE,z:(Math.floor(n/width)+.5)*TILE});
    return path.reverse();
  }

  class Match {
    constructor({fill = true, random = Math.random, voteSeconds = 15, playSeconds = 110, resultSeconds = 7} = {}) {
      this.random = random;
      this.voteSeconds = voteSeconds;
      this.playSeconds = playSeconds;
      this.resultSeconds = resultSeconds;
      this.fill = fill;
      this.people = new Map();
      this.votes = new Map();
      this.rotation = [];
      this.players = [];
      this.coins = [];
      this.events = [];
      this.time = 0;
      this.round = 0;
      this.phase = 'lobby';
    }

    shuffled(values) {
      const result = [...values];
      for (let i = result.length-1; i > 0; i--) {
        const j = Math.floor(this.random()*(i+1));
        [result[i],result[j]] = [result[j],result[i]];
      }
      return result;
    }

    add(id, name, look) {
      if (this.people.has(id) || this.people.size >= MAX_PLAYERS) return false;
      this.people.set(id, {id, name:cleanName(name), look:cleanLook(look), coins:0});
      return true;
    }

    remove(id) {
      this.people.delete(id);
      this.votes.delete(id);
      if (this.phase !== 'play') return;
      const player = this.players.find(p => p.id === id);
      if (player?.alive) this.eliminate(player);
      this.resolve();
    }

    start() {
      if (this.phase !== 'lobby' || this.people.size < (this.fill ? 1 : 3)) return false;
      this.beginVote();
      return true;
    }

    beginVote() {
      this.players = [];
      this.coins = [];
      this.events = [];
      this.map = null;
      this.gun = null;
      this.result = '';
      this.votes.clear();
      if (this.people.size < (this.fill ? 1 : 3)) {
        this.phase = 'lobby';
        return;
      }
      if(!this.rotation.length){
        this.rotation=this.shuffled(maps.map(map=>map.id));
        if(this.rotation[0]===this.lastMap && this.rotation.length>1)this.rotation.push(this.rotation.shift());
      }
      this.choices=[this.rotation.shift()];
      this.lastMap=this.choices[0];
      this.startRound();
    }

    vote(id, option) {
      if (this.phase === 'vote' && this.people.has(id) && this.choices.includes(option)) this.votes.set(id,option);
    }

    startRound() {
      if (this.people.size < (this.fill ? 1 : 3)) return this.beginVote();
      const count = id => [...this.votes.values()].filter(option => option === id).length;
      const [winner] = this.shuffled(this.choices).sort((a,b) => count(b)-count(a));
      this.map = arena(maps[winner]);
      for(const d of this.map.doors) this.map.grid[d.j][d.i]=d.closet?0:1;
      this.round++;
      this.phase = 'play';
      this.deadline = this.time+this.playSeconds;
      this.armedAt = this.time+4;
      this.weaponsReady = false;
      this.gun = null;
      this.events = [];
      this.sequence = 0;
      this.witnessed = false;
      this.lightsOut=false;
      this.oxygenOut=false;
      this.oxygenDeadline=0;
      this.repair=null;
      this.electrical=this.map.open.find(p=>!this.map.doors.some(d=>distance(p,d)<2))||this.map.open[0];
      const entrants = [...this.people.values()];
      const names = ['Rook','Nova','Jules','Pip','Echo','Quinn','Ash','Fern','Kit','Indigo','Wren'];
      for (let i = 0; this.fill && entrants.length < MAX_PLAYERS; i++) {
        const look = Object.fromEntries(fields.map(field => [field,Math.floor(this.random()*cosmetics[field].length)]));
        entrants.push({id:'npc:'+i,name:names[i],look,bot:true});
      }
      // Spread spawns by repeatedly choosing the cell farthest from a selected spawn.
      const cells = this.shuffled(this.map.open), spawns = [cells.shift()];
      while (spawns.length < entrants.length) {
        let best = 0, score = -1;
        for (const [i, spot] of cells.entries()) {
          const spacing = Math.min(...spawns.map(p => distance(p,spot)));
          if (spacing > score) { best = i; score = spacing; }
        }
        spawns.push(cells.splice(best,1)[0]);
      }
      this.players = this.shuffled(entrants).map((person,i) => {
        const yaw=bestHeading(this.map,spawns[i]);
        return {
          ...person, ...spawns[i], y:0, vy:0, yaw, pitch:0, speed:0, alive:true,
          role:[ROLE.murderer,ROLE.sheriff][i] || ROLE.innocent,
          armed:false, drawn:false, cooldown:0, swing:0, input:cleanInput({yaw}), inputAt:-Infinity,
          think:0, path:[],
        };
      });
      this.coinSpots = cells;
      this.coins = [];
      this.nextCoin = this.time;
      for (let i = 0; i < 16; i++) this.spawnCoin();
    }

    spawnCoin() {
      const spot = this.coinSpots.find(p => !this.coins.some(c => c.x === p.x && c.z === p.z) && !this.players.some(a => a.alive && distance(a,p) < 2));
      if (!spot) return;
      this.coins.push({x:spot.x,z:spot.z,id:++this.sequence});
      this.coinSpots = this.coinSpots.filter(p => p !== spot);
      this.coinSpots.push(spot);
    }

    input(id, raw) {
      if (this.phase !== 'play') return;
      const p = this.players.find(player => player.id === id && player.alive && !player.bot);
      if (!p) return;
      const command = cleanInput(raw);
      if (command.equip && !p.input.equip) p.drawn = p.armed && !p.drawn;
      if((command.attack || command.throwKnife) && !p.attackPending) p.attackPending = command;
      if(p.role===ROLE.murderer && p.armed && command.ability && !p.input.ability){
        if((command.ability==="lights"||command.ability==="oxygen") && !this.lightsOut && !this.oxygenOut && this.time >= (p.lightsCooldown||0)){this.lightsOut=command.ability==="lights";this.oxygenOut=command.ability==="oxygen";this.oxygenDeadline=this.oxygenOut?this.time+40:0;p.lightsCooldown=this.time+30;this.repair=null;}
        if(command.ability==="rush" && this.time >= (p.rushCooldown||0)){p.rushUntil=this.time+3;p.rushCooldown=this.time+18;}
        if(command.ability==="sense" && this.time >= (p.senseCooldown||0)){p.senseUntil=this.time+4;p.senseCooldown=this.time+25;}
      }
      if(command.interact&&!p.input.interact && (this.lightsOut||this.oxygenOut) && p.role!==ROLE.murderer && distance(p,this.electrical)<2.5 && clearLine(this.map,p,this.electrical)){
        if(!this.repair || this.repair.id!==p.id){this.repair={id:p.id,start:this.time,progress:0,target:.25+this.random()*.5};}
        else {const phase=((this.time-this.repair.start)%1.8)/1.8; if(Math.abs(phase-this.repair.target)<=.16){this.repair.progress++;if(this.repair.progress>=3){this.lightsOut=false;this.oxygenOut=false;this.repair=null;}else{this.repair.start=this.time;this.repair.target=.25+this.random()*.5;}}else{this.repair.progress=0;this.repair.start=this.time;}}
      } else if(command.interact&&!p.input.interact){
        const d=this.map.doors.filter(d=>distance(p,d)<3.2).sort((a,b)=>distance(p,a)-distance(p,b))[0];
        if(d && (d.closet || !d.open || !this.players.some(q=>q.alive&&distance(q,d)<1.6))){
          d.open=!d.open;this.map.grid[d.j][d.i]=d.open||d.closet?0:1;
        }
      }
      p.jumpPending ||= command.jump;
      p.input = command;
      p.inputAt = this.time;
    }

    botInput(p) {
      const others = this.players.filter(q => q !== p && q.alive);
      const sees = q => !!q && (!this.lightsOut || p.role===ROLE.murderer || distance(p,q)<5) && clearLine(this.map,p,q);
      const visible = others.filter(sees);
      const murderer = others.find(q => q.role===ROLE.murderer);
      const visibleKiller = visible.find(q => q.role===ROLE.murderer && q.drawn);
      const mayAttack = this.time >= this.armedAt;
      const isKiller = p.role === ROLE.murderer;
      const knownKiller = p.knownKillerUntil > this.time && murderer;
      if (visibleKiller) {
        p.knownKillerId = visibleKiller.id;
        p.knownKillerUntil = this.time + 9;
        p.lastThreat = {x:visibleKiller.x,z:visibleKiller.z,at:this.time};
      }
      const killerKnown = !!(visibleKiller || knownKiller);
      const threat = visibleKiller || (killerKnown ? murderer : null);
      const threatDistance = threat ? distance(p,threat) : Infinity;
      const flee = !isKiller && threat && threatDistance < (p.role===ROLE.sheriff && p.armed ? 5.5 : 9);
      const target = isKiller
        ? visible.filter(q => q.id !== p.id).sort((a,b)=>distance(p,a)-distance(p,b))[0]
        : p.role===ROLE.sheriff && mayAttack && p.armed && visibleKiller ? visibleKiller : null;
      const targetDistance = target ? distance(p,target) : Infinity;
      const canEngage = !!target && targetDistance <= (isKiller ? 2.15 : 18) && sees(target);
      const canShoot = canEngage && mayAttack && this.time >= p.cooldown;
      let destination = null;
      let movement = {x:0,z:1};
      let urgency = false;

      // A visible threat takes priority over loot. Pick a reachable position with
      // distance, cover, and escape-room scoring instead of fleeing at random.
      if (flee && !canShoot) {
        urgency = true;
        const candidates = this.shuffled(this.map.open).slice(0, Math.min(36,this.map.open.length));
        let bestScore = -Infinity;
        for (const spot of candidates) {
          const path = route(this.map,p,spot);
          if (!path.length) continue;
          const separation = distance(spot,threat);
          const exposed = clearLine(this.map,spot,threat) ? 1 : 0;
          const nearbySpace = this.map.open.filter(cell=>distance(cell,spot)<5).length;
          const score = separation*1.8 - exposed*3 + Math.min(nearbySpace,18)*.12 - path.length*.22;
          if (score > bestScore) { bestScore=score; destination=spot; }
        }
      }

      // Murderers pursue only targets they can currently see; civilians and the
      // Sheriff do not receive the killer's location through hidden game state.
      if (!destination && isKiller && target) destination=target;
      if (!destination && p.role===ROLE.sheriff && !p.armed && this.gun) destination=this.gun;
      if (!destination && p.role===ROLE.innocent && this.gun && !p.armed && visibleKiller===undefined) {
        const nearbyThreat=visible.some(q=>q.role===ROLE.murderer);
        if (!nearbyThreat) destination=this.gun;
      }

      // Choose reachable coins by path cost, with a small preference for safer routes.
      if (!destination && !canShoot && this.coins.length) {
        let best=null,bestCost=Infinity;
        for (const coin of this.coins) {
          const path=route(this.map,p,coin);
          if (!path.length) continue;
          const cost=path.length + (visible.some(q=>q.role===ROLE.murderer && distance(q,coin)<7)?8:0);
          if(cost<bestCost){bestCost=cost;best=coin;}
        }
        destination=best;
      }
      if (!destination && !canShoot) {
        const candidates=this.shuffled(this.map.open).slice(0,24);
        destination=candidates.sort((a,b)=>distance(b,p)-distance(a,p))[0] || this.map.open[0];
      }

      const repath = this.time >= (p.think||0) || urgency || (destination && p.goalId!==destination.id && destination!==p.goal);
      if (repath) {
        p.think=this.time+(urgency?.35:.65)+this.random()*.35;
        p.goal=destination;
        p.path=destination ? route(this.map,p,destination) : [];
      }
      if (p.path?.[0] && distance(p,p.path[0])<.48) p.path.shift();

      let goal = canShoot ? target : p.path?.[0];
      let angle = goal ? Math.atan2(goal.x-p.x,goal.z-p.z) : p.yaw;
      let x=0,z=goal?1:0;
      if (flee && !canShoot && threat) {
        // Keep the threat in view while backing toward the selected escape route.
        angle=Math.atan2(threat.x-p.x,threat.z-p.z);
        const escape=p.path?.[0];
        if(escape) {
          const escapeAngle=Math.atan2(escape.x-p.x,escape.z-p.z);
          x=Math.sin(deltaAngle(angle,escapeAngle));
          z=Math.cos(deltaAngle(angle,escapeAngle));
        } else z=-1;
      } else if (canShoot && !isKiller) {
        // Sheriff holds a useful firing distance and retreats if the killer closes.
        if(targetDistance<5.5) z=-1;
        else if(targetDistance>11) z=1;
        else z=0;
      }

      let ability='';
      if(isKiller && p.armed) {
        if(target && sees(target) && targetDistance>5 && this.time >= (p.rushCooldown||0)) {
          p.rushUntil=this.time+3;
          p.rushCooldown=this.time+18;
        }
        if(!target && visible.length===0 && this.time >= (p.senseCooldown||0)) {
          p.senseUntil=this.time+4;
          p.senseCooldown=this.time+25;
        }
        const remaining=this.deadline-this.time;
        if(!this.lightsOut && !this.oxygenOut && this.time >= (p.lightsCooldown||0) &&
          (remaining<65 || others.filter(q=>q.role!==ROLE.murderer).length>=4)) {
          this.lightsOut=true;
          this.oxygenOut=false;
          this.oxygenDeadline=0;
          this.repair=null;
          p.lightsCooldown=this.time+30;
        }
      }

      let attack=false;
      if(canShoot) {
        const accuracy=isKiller ? (targetDistance<1.5?.9:.68) : (targetDistance<7?.88:.7);
        attack=this.random()<accuracy;
        if(attack) {
          p.drawn=true;
          angle += (this.random()-.5)*(isKiller?.28:.12);
        }
      }
      return {x,z,yaw:angle,pitch:0,attack,ability};
    }

    attack(p, throwing=false) {
      if (!p.armed || this.time < p.cooldown || this.time < this.armedAt) return;
      p.drawn = true;
      const knife = p.role === ROLE.murderer;
      const thrown = knife && throwing && !p.bot;
      const reach = thrown ? 13 : knife ? 2.35 : 19;
      p.cooldown = this.time+(p.bot ? (knife ? 1.5 : 2.8) : (thrown ? 2.8 : knife ? .85 : 1.6));
      p.swing = this.time+.38;
      const dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
      const targets = this.players.filter(q => {
        if (q === p || !q.alive || !clearLine(this.map,p,q)) return false;
        const ox = q.x-p.x, oz = q.z-p.z;
        const forward = ox*dx+oz*dz;
        if (forward < -.15 || forward > reach+.35) return false;
        if (knife && !thrown) return distance(p,q) <= reach+.35 && Math.abs(deltaAngle(p.yaw,Math.atan2(ox,oz))) <= .82 && Math.abs(p.y-q.y)<1.3;
        const height=p.y+1.25-Math.tan(p.pitch)*forward;
        return Math.abs(ox*dz-oz*dx)<=.48 && height>=q.y-.08 && height<=q.y+2.18;
      }).sort((a,b) => distance(p,a)-distance(p,b));
      const target = targets[0];
      if (knife && (target || this.players.some(q => q !== p && q.alive && distance(p,q)<12 && clearLine(this.map,p,q)))) this.witnessed = true;
      this.events.push({
        id:++this.sequence, at:this.time, source:p.id, x:p.x, z:p.z, y:p.y+1.25,
        yaw:p.yaw, pitch:p.pitch, kind:thrown?'throw':knife?'knife':'gun', effect:p.look.effect,
        range:target ? distance(p,target) : reach,
        hit:target ? {x:target.x,y:target.y,z:target.z} : null,
      });
      if (!target) return;
      if (knife || target.role === ROLE.murderer) this.eliminate(target);
      else this.eliminate(p);
    }

    eliminate(p) {
      p.alive = false;
      p.drawn = false;
      if (p.armed && p.role !== ROLE.murderer) this.gun = {x:p.x,z:p.z};
    }

    resolve() {
      if (this.phase !== 'play') return;
      const alive = this.players.filter(p => p.alive);
      if (!alive.some(p => p.role === ROLE.murderer)) this.finish('Innocents win · Murderer stopped');
      else if (!alive.some(p => p.role !== ROLE.murderer)) this.finish('Murderer wins · Nobody escaped');
      else if (this.time >= this.deadline) this.finish('Innocents win · Time expired');
    }

    finish(message) {
      this.phase = 'result';
      this.result = message;
      this.deadline = this.time+this.resultSeconds;
    }

    step(dt) {
      dt = clamp(dt,0,.1);
      this.time += dt;
      if (this.phase === 'vote' && (this.time >= this.deadline || (this.people.size > 0 && [...this.people.keys()].every(id => this.votes.has(id))))) this.startRound();
      else if (this.phase === 'result' && this.time >= this.deadline) this.beginVote();
      if (this.phase !== 'play') return;
      if(this.oxygenOut && this.time>=this.oxygenDeadline){for(const p of this.players)if(p.alive&&p.role!==ROLE.murderer)this.eliminate(p);this.oxygenOut=false;this.repair=null;this.resolve();return;}
      if(this.repair){const p=this.players.find(p=>p.id===this.repair.id);if(!p?.alive||distance(p,this.electrical)>=2.5||!clearLine(this.map,p,this.electrical))this.repair=null;}
      const ready = this.time >= this.armedAt;
      if (ready && !this.weaponsReady) {
        for (const p of this.players) if (p.alive && p.role !== ROLE.innocent) p.armed = true;
      }
      this.weaponsReady = ready;
      for (const p of this.players) {
        if (!p.alive) continue;
        const a = p.bot ? this.botInput(p) : this.time-p.inputAt < .5 ? p.input : {...p.input,x:0,z:0};
        const heading = a.moveYaw ?? a.yaw;
        const sin = Math.sin(heading), cos = Math.cos(heading);
        const dx = sin*a.z-cos*a.x, dz = cos*a.z+sin*a.x;
        const len = Math.max(1,Math.hypot(dx,dz));
        const speed = (p.bot ? (p.role === ROLE.murderer ? 4.5 : 4.3) : 6.4)*(p.rushUntil>this.time?1.45:1);
        if(p.bot)for(const d of this.map.doors)if(!d.closet&&!d.open&&distance(p,d)<2.8){d.open=true;this.map.grid[d.j][d.i]=0;}
        const oldX = p.x, oldZ = p.z;
        if (a.moveYaw === undefined || a.strafe || p.attackPending) p.yaw = p.attackPending?.yaw ?? a.yaw;
        else if (Math.hypot(dx,dz)>.05) {
          const turn = deltaAngle(p.yaw, Math.atan2(dx,dz));
          p.yaw += turn*Math.min(1,dt*16);
        }
        p.pitch = p.attackPending?.pitch ?? a.pitch;
        move(this.map,p,dx*speed*dt/len,dz*speed*dt/len);
        p.speed = Math.hypot(p.x-oldX,p.z-oldZ)/dt || 0;
        if (p.jumpPending && !p.y) p.vy = 5.7;
        p.jumpPending = false;
        p.vy -= 15*dt;
        p.y = Math.max(0,p.y+p.vy*dt);
        if (!p.y) p.vy = 0;
        if (this.gun && !p.armed && p.role !== ROLE.murderer && distance(p,this.gun)<.9) {
          p.armed = true;
          this.gun = null;
        }
        if ((p.bot ? a.attack : p.attackPending) && ready) this.attack(p,p.attackPending?.throwKnife===true);
        p.attackPending = false;
        const coin = this.coins.findIndex(c => distance(p,c)<.65);
        if (p.alive && coin !== -1) {
          this.coins.splice(coin,1);
          const person = this.people.get(p.id);
          if (person) person.coins++;
        }
      }
      if (this.time >= this.nextCoin) {
        this.nextCoin = this.time+2;
        if (this.coins.length < 24) this.spawnCoin();
      }
      this.events = this.events.filter(event => this.time-event.at < .45);
      this.resolve();
    }

    view(id) {
      const self = this.players.find(p => p.id === id);
      return {
        time:this.time, phase:this.phase, round:this.round,
        seconds:Math.max(0,Math.ceil((this.deadline ?? this.time)-this.time)),
        warmup:Math.max(0,Math.ceil((this.armedAt ?? this.time)-this.time)),
        people:[...this.people.values()].map(({id,name}) => ({id,name})),
        choices:this.phase === 'vote' ? this.choices.map(map => ({map,count:[...this.votes.values()].filter(choice => choice === map).length})) : [],
        vote:this.votes.get(id), map:this.map?.id, result:this.result, fill:this.fill,
        abilities:self?.role===ROLE.murderer?{rush:Math.max(0,Math.ceil((self.rushCooldown||0)-this.time)),sense:Math.max(0,Math.ceil((self.senseCooldown||0)-this.time)),sensing:self.senseUntil>this.time}:null,
        oxygenSeconds:this.oxygenOut?Math.max(0,Math.ceil(this.oxygenDeadline-this.time)):0, oxygenOut:this.phase==="play" && !!this.oxygenOut, repair:this.repair?.id===id?this.repair:null,
        lightsOut:this.phase==="play" && !!this.lightsOut, electrical:this.electrical, lightsCooldown:Math.max(0,Math.ceil((self?.lightsCooldown||0)-this.time)),
        role:self?.role, armed:!!self?.armed, coinsEarned:this.people.get(id)?.coins ?? 0,
        players:this.players.map(p => ({
          id:p.id,name:p.name,bot:p.bot,look:((p.drawn && p.alive)||p.id===id||this.phase==='result')
            ? p.look : {...p.look,knife:0,gun:0,effect:0},
          x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,speed:p.speed,alive:p.alive,
          weapon:p.drawn && p.alive ? (p.role === ROLE.murderer?'knife':'gun') : '',
          swinging:p.swing > this.time, role:this.phase === 'result' ? p.role : undefined,
        })),
        doors:this.map?.doors||[], coins:this.coins, gun:this.gun, events:this.events,
      };
    }
  }

  const api = {Match, ROLE, MAX_PLAYERS, cosmetics, cleanLook, cleanInput, cleanName, clearLine, move, route, deltaAngle};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BlockMysteryCore = api;
})(globalThis);
