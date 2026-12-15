(function (root) {
  'use strict';

  const {Match, MAX_PLAYERS, cosmetics, cleanLook, cleanInput, clearLine, move} = root.BlockMysteryCore;
  const {maps,arena,TILE} = root.BlockMysteryMaps;
  let prediction=null,predictionMap=null,predictionRound=-1,predictionDoors='',predictionSnapshot=-1;
  const {Room, codePattern} = root.BlockMysteryNet;
  const labels = {skin:'Skin tone',shirt:'Top',pants:'Bottoms',hair:'Hair',face:'Face',accessory:'Accessory',knife:'Knife skin',gun:'Gun skin',effect:'Weapon effect'};
  const roleText = {
    Murderer:'Eliminate everyone before time runs out.',
    Sheriff:'Find the Murderer. Shooting an Innocent costs you the round.',
    Innocent:'Survive, collect coins, and recover the Sheriff’s dropped gun.',
  };
  const lowDevice = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8)<=4 || matchMedia('(any-pointer: coarse)').matches;
  const controlKeys = new Set(["KeyL","KeyK","KeyT",'KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyQ','KeyF','Digit1','ShiftLeft','ShiftRight','KeyI','KeyO','KeyE','KeyR','KeyT','KeyG']);
  const keys = new Set();
  let nodes, renderer, loadPromise, loading = false, rendererError = '';
  let active=false, profile, look, bank=0, low=lowDevice;
  let room, match, state, mode, screen, status='', me, hostId, timer, raf, lastTick, lastFrame=0, nextSend=0, nextPing=0, lastEarned=0, joinAttempt=null, hostPresenceStatus='';
  let uiKey='', rosterKey='', storedVote, watchId='', lastRound=-1, lastFocus='', focusDefault=true, yaw=0, pitch=0;
  let zoom=.25, shiftLock=false, aimPoint=null;
  const orbitTouches=new Map();
  let interact=false, ability="", moveX=0, moveZ=0, attack=false, throwKnife=false, jump=false, equip=false, drag=null, touchMove=null;
  const bridge = () => root.blockMysteryDiscard;
  const visible = () => active && !document.hidden && !nodes.shell.classList.contains('db-away');
  const element = (tag, attrs={}, ...children) => {
    const node = document.createElement(tag);
    for(const [key,value] of Object.entries(attrs)) {
      if (key==='class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2),value);
      else node.setAttribute(key,value);
    }
    node.append(...children);
    return node;
  };
  const button = (label, action, cls='') => element('button',{type:'button',class:cls,onclick:action},label);
  const p = text => element('p',{},text);
  const saveKey = () => 'discard-block-mystery-v1:'+profile;
  function load() {
    let data;
    try { data = JSON.parse(localStorage.getItem(saveKey())); } catch {}
    look=cleanLook(data?.look);
    bank=Number.isSafeInteger(data?.coins) && data.coins>=0 ? data.coins : 0;
    low=typeof data?.low==='boolean' ? data.low : lowDevice;
  }
  function save() {
    try { localStorage.setItem(saveKey(),JSON.stringify({look,coins:bank,low})); }
    catch { setStatus('This browser could not save Block Mystery settings.'); }
  }
  function setStatus(message) {
    status=message;
    if(nodes?.status) nodes.status.textContent=message;
  }

  function build() {
    const shell=element('section',{id:'blockMysteryRoot','aria-label':'Block Mystery'});
    const balance=element('span',{class:'bm-balance'});
    const exit=button('Return to Games',()=>close());
    const header=element('header',{class:'bm-header'},element('span',{class:'bm-wordmark'},'Block Mystery'),balance,exit);
    const canvas=element('canvas',{class:'bm-canvas','aria-label':'3D Block Mystery arena',tabindex:'0'});
    const pane=element('div',{class:'bm-panel'});
    const menu=element('div',{class:'bm-menu'},pane);
    const top=element('div',{class:'bm-live-top'});
    const names=element('div',{class:'bm-names','aria-hidden':'true'});
    const aim=element('div',{class:'bm-aim','aria-hidden':'true'},'+');
    const hint=element('div',{class:'bm-hint'});
    const focusName=element('span',{class:'bm-pill'});
    const spectate=element('div',{class:'bm-spectate'},button('‹',()=>cycle(-1)),focusName,button('›',()=>cycle(1)));
    spectate.firstChild.setAttribute('aria-label','Previous player');
    spectate.lastChild.setAttribute('aria-label','Next player');
    const result=element('section',{class:'bm-results','aria-live':'polite'});
    const tool=button('',()=>{equip=true;canvas.focus();},'bm-tool');
    const toolIcon=element('span',{class:'bm-tool-icon','aria-hidden':'true'});
    tool.append(element('kbd',{},'1'),toolIcon);
    const cameraToggle=button('Camera lock',toggleLock,'bm-camera-toggle');
    const sabotage=button('Sabotage lights',()=>{ability='lights';canvas.focus();},'bm-pill');
    sabotage.style.cssText='position:absolute;right:12px;top:65px;pointer-events:auto;z-index:5';
    const comms=button('Sabotage oxygen [K]',()=>{ability='oxygen';canvas.focus();},'bm-pill');
    comms.style.cssText='position:absolute;right:12px;top:105px;pointer-events:auto;z-index:5';
    const repairPanel=element('div',{});repairPanel.style.cssText='position:absolute;left:50%;top:32%;transform:translateX(-50%);width:min(300px,75%);padding:14px;background:#17212f;color:white;border:1px solid #8796ac;border-radius:10px;pointer-events:auto;z-index:6';
    const repairText=element('div',{}),track=element('div',{}),target=element('div',{}),needle=element('div',{});track.style.cssText='position:relative;height:22px;background:#394657;margin:12px 0';target.style.cssText='position:absolute;height:100%;background:#39a86b';needle.style.cssText='position:absolute;height:100%;width:4px;background:white';track.append(target,needle);repairPanel.append(repairText,track,button('Repair [G]',()=>{interact=true;canvas.focus();}));
    const sabotageMap=element('canvas',{width:240,height:180,'aria-label':'Sabotage repair minimap',hidden:''});
    sabotageMap.style.cssText='position:absolute;right:12px;top:65px;width:min(160px,35%);height:auto;background:#101722;border:1px solid #8796ac;border-radius:8px;pointer-events:none;z-index:5';
    const hud=element('div',{class:'bm-hud'},names,top,aim,hint,spectate,result,tool,cameraToggle,sabotage,comms,repairPanel,sabotageMap);
    const thumb=element('div',{class:'bm-thumb'});
    const stick=element('div',{class:'bm-stick','aria-label':'Move joystick'},thumb);
    const moveZone=element('div',{class:'bm-move-zone'},stick);
    const jumpButton=button('Jump',()=>{});
    const strike=button('Attack',()=>{},'bm-strike');
    for(const [control,action] of [[jumpButton,()=>jump=true],[strike,()=>fire()]]) {
      control.addEventListener('pointerdown',e=>{e.preventDefault();action();});
      control.addEventListener('click',e=>{if(!e.detail)action();});
    }
    const touch=element('div',{class:'bm-touch'},moveZone,element('div',{class:'bm-touch-actions'},jumpButton,strike,button('Throw',()=>fire(undefined,true),'bm-strike'),button('Rush',()=>ability='rush','bm-strike'),button('Sense',()=>ability='sense','bm-strike'),button('Interact',()=>interact=true,'bm-strike')));
    const stage=element('div',{class:'bm-stage'},canvas,menu,hud,touch);
    shell.append(header,stage);
    document.body.append(shell);
    nodes={shell,stage,canvas,pane,menu,hud,top,balance,exit,names,aim,hint,spectate,focusName,result,touch,moveZone,stick,thumb,strike,tool,toolIcon,cameraToggle,sabotage,comms,repairPanel,repairText,target,needle,sabotageMap,labels:new Map()};
    bindPointers();
    canvas.addEventListener('webglcontextlost',()=>{if(active) setStatus('3D graphics were interrupted. Waiting for the browser to restore them.');});
    canvas.addEventListener('webglcontextrestored',()=>{if(active) setStatus('');});
  }

  function bindPointers() {
    const {canvas,moveZone,stick,thumb}=nodes;
    const stickDrag=e=>{
      const box=stick.getBoundingClientRect(), r=box.width*.32;
      const dx=(e.clientX-box.left-box.width/2)/r, dy=(e.clientY-box.top-box.height/2)/r;
      const scale=Math.max(1,Math.hypot(dx,dy));
      moveX=dx/scale; moveZ=-dy/scale;
      thumb.style.transform='translate('+moveX*r+'px,'+-moveZ*r+'px)';
    };
    moveZone.addEventListener('pointerdown',e=>{
      if (touchMove!==null) return;
      e.preventDefault();
      touchMove=e.pointerId;
      if(!stick.contains(e.target)) {
        const zone=moveZone.getBoundingClientRect();
        stick.style.left=(e.clientX-zone.left-stick.offsetWidth/2)+'px';
        stick.style.top=(e.clientY-zone.top-stick.offsetHeight/2)+'px';
      }
      moveZone.setPointerCapture(e.pointerId);
      stickDrag(e);
    });
    moveZone.addEventListener('pointermove',e=>{if(e.pointerId===touchMove) stickDrag(e);});
    const stopStick=e=>{
      if(e.pointerId!==touchMove) return;
      touchMove=null; moveX=0; moveZ=0; thumb.style.transform='';
      stick.style.left=''; stick.style.top='';
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture']) moveZone.addEventListener(type,stopStick);
    canvas.addEventListener('pointerdown',e=>{
      if(state?.phase!=='play') return;
      canvas.focus();
      if(e.pointerType==='touch') {
        e.preventDefault();
        orbitTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      if(e.button===0) {
        const locked=document.pointerLockElement===canvas || shiftLock || zoom<.75;
        if(locked && document.pointerLockElement!==canvas) attemptLock();
        fire(locked ? null : e);
      }
      if(e.button===2 && !drag && document.pointerLockElement!==canvas) {
        e.preventDefault();
        drag={id:e.pointerId,x:e.clientX,y:e.clientY};
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener('contextmenu',e=>{if(state?.phase==='play')e.preventDefault();});
    canvas.addEventListener('wheel',e=>{
      if(state?.phase!=='play') return;
      e.preventDefault();
      changeZoom(Math.sign(e.deltaY)*Math.max(.65,zoom*.14));
    },{passive:false});
    for(const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,e=>{
      orbitTouches.delete(e.pointerId);
      if(e.pointerId===drag?.id) drag=null;
    });
    root.addEventListener('pointermove',e=>{
      if (!visible() || state?.phase!=='play') return;
      if(document.pointerLockElement===canvas) {
        turn(e.movementX,e.movementY,.003);
      } else if(drag?.id===e.pointerId) {
        turn(e.clientX-drag.x,e.clientY-drag.y,.005);
        drag.x=e.clientX; drag.y=e.clientY;
      } else if(orbitTouches.has(e.pointerId)) {
        const prior=orbitTouches.get(e.pointerId);
        const other=[...orbitTouches.entries()].find(([id])=>id!==e.pointerId)?.[1];
        if(other) {
          const before=Math.hypot(prior.x-other.x,prior.y-other.y);
          const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
          changeZoom((before-after)*.04,false);
        } else turn(e.clientX-prior.x,e.clientY-prior.y,.007);
        orbitTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      }
    });
  }

  let knifeChargeAt=0;
  function fire(event, throwing=false) {
    const self=state?.players.find(p=>p.id===me);
    if(state?.phase!=='play' || !self?.alive || !self.weapon) return;
    aimPoint=renderer?.aim(event?.clientX,event?.clientY) || null;
    if(throwing){if(self.weapon!=="knife")return;throwKnife=true;}else attack=true;
  }

  function toggleLock() {
    if(state?.phase!=='play') return;
    nodes.canvas.focus();
    shiftLock=!shiftLock;
    if(shiftLock && !matchMedia('(any-pointer: coarse)').matches) attemptLock();
    else if(document.pointerLockElement===nodes.canvas && zoom>=.75) document.exitPointerLock();
    paintHud(false);
  }

  function changeZoom(amount,lockMouse=true) {
    const wasFirst=zoom<.75;
    zoom=.25;
    if(lockMouse && !wasFirst && zoom<.75) attemptLock();
    if(wasFirst && zoom>=.75 && !shiftLock && document.pointerLockElement===nodes.canvas) document.exitPointerLock();
  }

  function attemptLock() {
    try {
      const result=nodes.canvas.requestPointerLock?.();
      result?.catch(()=>{});
    } catch {}
  }

  function turn(dx,dy,rate) {
    yaw=Math.atan2(Math.sin(yaw-dx*rate),Math.cos(yaw-dx*rate));
    pitch=Math.max(-.95,Math.min(1.32,pitch+dy*rate));
    focusDefault=false;
  }
  function resetInput() {
    knifeChargeAt=0; keys.clear(); orbitTouches.clear(); aimPoint=null;
    drag=null; touchMove=null; moveX=0; moveZ=0;
    jump=false; attack=false; throwKnife=false; ability=""; interact=false; equip=false;
    if(nodes) { nodes.thumb.style.transform=''; nodes.stick.style.left=''; nodes.stick.style.top=''; }
  }
  function command() {
    const has=(a,b)=>Number(keys.has(a)||keys.has(b));
    const self=state?.players.find(p=>p.id===me);
    const dx=aimPoint && self ? aimPoint.x-self.x : 0;
    const dz=aimPoint && self ? aimPoint.z-self.z : 0;
    const aiming=(attack || throwKnife) && aimPoint && self && Math.hypot(dx,dz)>.08;
    const aimYaw=aiming ? Math.atan2(dx,dz) : yaw;
    const aimPitch=aiming ? Math.atan2(self.y+1.25-aimPoint.y,Math.hypot(dx,dz)) : pitch;
    return cleanInput({
      x:has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')+moveX,
      z:has('KeyW','ArrowUp')-has('KeyS','ArrowDown')+moveZ,
      yaw:aimYaw,pitch:aimPitch,moveYaw:yaw,strafe:shiftLock || zoom<.75,
      attack,throwKnife,ability,interact,jump:jump || keys.has('Space'),equip,
    });
  }
  window.addEventListener('keydown',e=>{
    if(!visible() || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.code==='Escape' && state?.phase==='play' && document.pointerLockElement===nodes.canvas) return;
    if(state?.phase!=='play' || !controlKeys.has(e.code) || /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)) return;
    e.preventDefault();
    keys.add(e.code);
    if(e.repeat) return;
    if(e.code==='KeyF') fire();
    if(e.code==='KeyE' && state?.players.find(p=>p.id===me)?.weapon==='knife') knifeChargeAt=performance.now();
    if(e.code==='KeyG') interact=true;
    if(e.code==='KeyR') ability='rush';
    if(e.code==='KeyT') ability='sense';
    if(e.code==='KeyL') ability='lights';
    if(e.code==='KeyK') ability='oxygen';
    if(e.code==='KeyQ' || e.code==='Digit1') equip=true;
    if(e.code==='ShiftLeft' || e.code==='ShiftRight') toggleLock();
    if(e.code==='KeyI') changeZoom(-1);
    if(e.code==='KeyO') changeZoom(1);
    if(e.code==='Space') jump=true;
  });
  window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyE'&&knifeChargeAt){knifeChargeAt=0;if(visible())fire(undefined,true);}});
  window.addEventListener('blur',resetInput);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) resetInput(); });
  window.addEventListener('resize',()=>{
    if(active && !visible()) {
      resetInput();
      if(document.pointerLockElement===nodes.canvas) document.exitPointerLock();
    }
  });
  window.addEventListener('pagehide',()=>close(false));
  document.addEventListener('pointerlockchange',()=>{
    if (nodes && document.pointerLockElement!==nodes.canvas) {
      shiftLock=false;
      zoom=.25;
      resetInput();
    }
  });

  function renderReady() {
    if (renderer || loading) return;
    loading = true;
    rendererError='';
    if (!loadPromise) {
      let deadline;
      loadPromise=Promise.race([
        Promise.any([
          import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js'),
          import('https://unpkg.com/three@0.160.1/build/three.module.js'),
        ]),
        new Promise((_,reject)=>{deadline=setTimeout(()=>reject(new Error('Graphics library timed out')),12000);}),
      ]).finally(()=>clearTimeout(deadline));
    }
    loadPromise.then(T=>{
      if (!active || renderer) return;
      renderer=root.BlockMysteryRenderer.createRenderer(T,nodes.canvas);
      renderer.quality(low);
    }).catch(()=>{
      loadPromise=null;
      rendererError='3D could not start. Check WebGL and your connection, then retry.';
    }).finally(()=>{
      loading=false;
      if(active) paint(true);
    });
  }

  function open() {
    if(active) return;
    if(!nodes) build();
    profile=bridge()?.id || 'guest';
    load();
    active=true;
    nodes.shell.hidden=false;
    screen='home'; mode=null; state=null; status=''; lastRound=-1; lastFocus=''; lastFrame=0;
    renderReady();
    renderer?.quality(low);
    paint(true);
    raf=requestAnimationFrame(frame);
    nodes.exit.focus();
  }

  function dropSession() {
    if(joinAttempt) {
      const pending=joinAttempt;
      joinAttempt=null;
      pending.reject(new Error('The join attempt was cancelled.'));
    }
    if(timer) clearInterval(timer);
    timer=null;
    hostPresenceStatus='';
    if(room) {
      if(mode==='host') {
        window.discardJoinFriend?.stop('block-mystery',room.peer?.id);
        for(const id of match.people.keys()) if(id!==me) room.send(id,{type:'end'});
      } else if(hostId) room.send(hostId,{type:'leave'});
      room.close();
    }
    room=null; match=null; state=null; mode=null; me=null; hostId=null;
    zoom=.25; shiftLock=false;
    lastEarned=0; lastRound=-1; lastFocus=''; watchId=''; yaw=0; pitch=.24; focusDefault=true;
    nextPing=0; nextSend=0; rosterKey='';
    if(document.pointerLockElement===nodes?.canvas) document.exitPointerLock();
    resetInput();
  }

  function close(returnToGames=true) {
    if(!active) return;
    active=false;
    dropSession();
    cancelAnimationFrame(raf);
    nodes.shell.hidden=true;
    renderer?.dispose();
    renderer=null;
    if(returnToGames) bridge()?.showGames();
  }

  function home(message='') {
    dropSession();
    screen='home'; status=message;
    paint(true);
  }
  function newMatch(fill) {
    me='local';
    match=new Match({fill});
    match.add(me,bridge()?.name||'You',look);
    update(match.view(me));
  }
  function simulate() {
    lastTick=performance.now();
    timer=setInterval(()=>{try { tick(); } catch(error) { recover(error); }},1000/30);
  }
  function solo() {
    mode='solo'; screen='room'; setStatus('');
    newMatch(true);
    match.start();
    update(match.view(me));
    simulate();
  }
  function host(attempt=0) {
    mode='host'; screen='room'; setStatus('');
    hostPresenceStatus='';
    newMatch(true);
    try {
      room=new Room({
        host:true,code:bridge().createCode(),config:bridge().peerConfig(),Peer:root.Peer,
        onState:()=>{
          if(room?.ready) {
            hostPresenceStatus='hosting';
            window.discardJoinFriend?.host('block-mystery','Block Mystery',room.peer?.id,room.code,hostPresenceStatus);
          }
          paint(true);
        }, onJoin:()=>{},
        onMessage:fromGuest, onLeave:id=>match?.remove(id),
        onError:(message,collision)=>{
          home(message);
          if(collision && attempt<4) host(attempt+1);
        },
      });
      paint(true);
      simulate();
    } catch(error) { home(error.message); }
  }

  function join(code) {
    code=String(code||'').trim().toUpperCase();
    if(!codePattern.test(code)) {
      const error=new Error('Enter exactly five letters.');
      setStatus(error.message);
      return Promise.reject(error);
    }
    if(joinAttempt) return Promise.reject(new Error('A lobby connection is already in progress.'));
    mode='guest'; screen='room'; setStatus('Connecting to the host…');
    return new Promise((resolve,reject)=>{
      const attempt={resolve,reject};
      joinAttempt=attempt;
      try {
        room=new Room({
          host:false,code,config:bridge().peerConfig(),Peer:root.Peer,
          onState:()=>{
            paint(true);
            if(room?.ready && joinAttempt===attempt) {
              joinAttempt=null;
              resolve(true);
            }
          }, onJoin:id=>{
            hostId=id;
            room.send(id,{type:'join',name:bridge().name,look});
          },
          onMessage:fromHost, onLeave:()=>{}, onError:message=>{
            if(joinAttempt===attempt) {
              joinAttempt=null;
              reject(new Error(message));
            }
            home(message);
          },
        });
        paint(true);
        simulate();
      } catch(error) {
        if(joinAttempt===attempt) joinAttempt=null;
        home(error.message);
        reject(error);
      }
    });
  }

  function fromGuest(id,data) {
    const entry=room?.connections.get(id);
    if(!entry || !match) return;
    if (data.type==='join' && !entry.joined) {
      if(!match.add(id,data.name,data.look)) {
        room.send(id,{type:'reject'});
        return;
      }
      entry.joined=true;
      room.send(id,{type:'joined',id});
      room.send(id,{type:'snapshot',view:match.view(id)});
      return;
    }
    if(data.type==='join' && entry.joined) {
      room.send(id,{type:'joined',id});
      room.send(id,{type:'snapshot',view:match.view(id)});
      return;
    }
    if(!entry.joined) return;
    if(data.type==='input') match.input(id,data.command);
    if(data.type==='vote') match.vote(id,data.map);
    if(data.type==='leave') {
      entry.joined=false;
      match.remove(id);
      entry.connection.close();
    }
  }

  function fromHost(id,data) {
    if(!room || id!==hostId) return;
    if(data.type==='end') return home('The host closed the lobby.');
    if(data.type==='reject') return home('This lobby is full.');
    if(data.type==='kicked') return home('The host removed you from the lobby.');
    if(data.type==='joined' && typeof data.id==='string' && !room.ready) {
      me=data.id;
      room.accept();
      return;
    }
    const v=data.view;
    if(data.type==='snapshot' && room.ready && v && ['lobby','vote','play','result'].includes(v.phase) &&
      Array.isArray(v.people) && v.people.length<=MAX_PLAYERS && Array.isArray(v.players) && v.players.length<=MAX_PLAYERS &&
      Array.isArray(v.choices) && v.choices.length<=3 && Number.isFinite(v.time) &&
      Array.isArray(v.coins) && v.coins.length<=24 && Array.isArray(v.events) && v.events.length<=32 &&
      (v.map===undefined || maps[v.map]) && (!state || v.time>=state.time)) {
      for(const player of v.players) player.look=cleanLook(player.look);
      update(v);
    }
  }

  function tick() {
    const now=performance.now(), dt=Math.min(.1,(now-lastTick)/1000);
    lastTick=now;
    if(match) {
      const self=state?.players.find(a=>a.id===me);
      if(state?.phase==='play' && self?.alive) match.input(me,command());
      attack=false; throwKnife=false; ability=""; interact=false; jump=false; equip=false;
      match.step(dt);
      update(match.view(me));
      if(mode==='host' && room?.ready) {
        const nextStatus=state?.phase==='lobby'?'hosting':'in-game';
        if(nextStatus!==hostPresenceStatus) {
          hostPresenceStatus=nextStatus;
          window.discardJoinFriend?.host('block-mystery','Block Mystery',room.peer?.id,room.code,nextStatus);
        }
      }
      if(mode==='host' && now>=nextSend) {
        nextSend=now+(state.phase==='play'?40:200);
        for(const id of match.people.keys()) if(id!==me) room?.send(id,{type:'snapshot',view:match.view(id)},true);
      }
    } else if(mode==='guest' && room?.ready && now>=nextSend) {
      const self=state?.players.find(a=>a.id===me);
      const playing=state?.phase==='play' && self?.alive;
      nextSend=now+(playing?25:750);
      const urgent=attack||throwKnife||ability||interact||jump||equip;const sent=room.send(hostId,playing ? {type:'input',command:command()} : {type:'ping'},!urgent);
      if(sent) { attack=false; throwKnife=false; ability=""; interact=false; jump=false; equip=false; }
    }
    if(room && now>=nextPing) {
      nextPing=now+1500;
      room.expire();
    }
  }

  function update(value) {
    const previous=state;
    state=value;
    const last=Number.isSafeInteger(value.coinsEarned) ? value.coinsEarned : lastEarned;
    if(last>lastEarned) {
      bank=Math.min(Number.MAX_SAFE_INTEGER,bank+last-lastEarned);
      lastEarned=last;
      save();
    }
    if(state.phase==='play' && (lastRound!==state.round || previous?.phase!=='play')) {
      lastRound=state.round;
      lastFocus=''; watchId=''; yaw=state.players.find(p=>p.id===me)?.yaw || 0; pitch=.24; focusDefault=true;
      resetInput();
      setTimeout(()=>{if(visible() && state?.phase==='play') nodes.canvas.focus();},0);
    }
    if(previous?.phase==='play' && state.phase!=='play' && document.pointerLockElement===nodes.canvas) document.exitPointerLock();
    const self=state.players.find(p=>p.id===me);
    if(state.phase==='play' && !self?.alive && !state.players.some(p=>p.id===watchId && p.alive)) {
      watchId=state.players.find(p=>p.alive)?.id || '';
    }
    if(watchId!==lastFocus) {
      const target=state.players.find(p=>p.id===watchId);
      if(target) { yaw=target.yaw; pitch=0; }
      lastFocus=watchId; focusDefault=true;
    }
    paint();
  }

  function cycle(step) {
    const live=state?.players.filter(a=>a.alive) || [];
    if(!live.length) return;
    const prior=live.findIndex(a=>a.id===watchId);
    const target=live[(prior+step+live.length)%live.length];
    watchId=target.id; lastFocus=watchId; yaw=target.yaw; pitch=.24; focusDefault=true;
    paint(true);
  }

  function vote(id) {
    if(!state?.choices.some(choice=>choice.map===id)) return;
    if(match) {
      match.vote(me,id);
      update(match.view(me));
    } else {
      room?.send(hostId,{type:'vote',map:id});
    }
  }

  function homePanel() {
    const heading=element('h1',{},'Block Mystery');
    const help=p('Three secret roles. Vote for an arena, collect coins, and survive the round.');
    const controls=element('div',{class:'bm-actions'},
      button('Play Solo',solo,'bm-primary'),button('Host Lobby',()=>host()),button('Locker',()=>{screen='locker';paint(true);}),
      button('Map Catalog',()=>{screen='catalog';paint(true);}));
    controls.firstChild.disabled=!renderer;
    controls.children[1].disabled=!renderer;
    const code=element('input',{maxlength:'5',placeholder:'ABCDE','aria-label':'Five-letter lobby code',autocomplete:'off',autocapitalize:'characters',spellcheck:'false'});
    code.addEventListener('input',()=>{code.value=code.value.replace(/[^a-z]/gi,'').toUpperCase();});
    const joinButton=element('button',{type:'submit'},'Join Lobby');
    joinButton.disabled=!renderer;
    const form=element('form',{class:'bm-actions',onsubmit:e=>{e.preventDefault();join(code.value).catch(error=>setStatus(error?.message||'Could not join the lobby.'));}},code,joinButton);
    window.discardJoinFriend?.attachInput({
      gameId:'block-mystery',
      gameName:'Block Mystery',
      input:code,
      join:()=>join(code.value),
    });
    const content=[heading,help,controls,form];
    if(loading) content.push(p('Loading 3D graphics…'));
    if(rendererError) content.push(p(rendererError),button('Retry 3D graphics',()=>{renderReady();paint(true);}));
    return content;
  }

  function lockerPanel() {
    const fields=element('div',{class:'bm-wardrobe'});
    for(const [field,items] of Object.entries(cosmetics)) {
      const select=element('select',{'aria-label':labels[field],onchange:e=>{look[field]=Number(e.target.value);save();}},
        ...items.map(([title],i)=>element('option',{value:i},title)));
      select.value=look[field];
      fields.append(element('label',{},labels[field],select));
    }
    const quality=element('input',{type:'checkbox',onchange:e=>{low=e.target.checked;renderer?.quality(low);save();}});
    quality.checked=low;
    return [
      element('h2',{},'Locker'),p('Every weapon skin and effect is ready to equip.'),fields,
      element('label',{class:'bm-actions'},quality,'Low graphics'),
      button('Back',()=>{screen='home';paint(true);}),
    ];
  }

  function catalogPanel() {
    const list=element('ol',{class:'bm-catalog'},...maps.map(map=>element('li',{},map.name,' ',element('small',{},map.collection+' · '+map.inspiration))));
    return [element('h2',{},'Map Catalog'),p(maps.length+' original arenas in the automatic rotation.'),list,button('Back',()=>{screen='home';paint(true);})];
  }

  function roomPanel() {
    if(mode==='guest' && !room?.ready) return [element('h2',{},'Joining lobby'),p('Connecting to the host…'),button('Cancel',()=>home())];
    const roster=element('ul',{class:'bm-roster'});
    const count=element('p');
    nodes.roster=roster; nodes.rosterCount=count; rosterKey='';
    const preview=mode==='host'
      ? [element('div',{class:'bm-room-code'},room?.code || '·····'),p(room?.ready?'Share this five-letter code with players.':'Registering your lobby code…')]
      : [element('div',{class:'bm-room-code'},room?.code||''),p('The host starts the match. Maps are selected automatically.')];
    const controls=element('div',{class:'bm-actions'});
    if(mode==='host') {
      const toggle=element('input',{type:'checkbox',onchange:e=>{match.fill=e.target.checked;update(match.view(me));}});
      toggle.checked=state?.fill!==false;
      preview.push(element('label',{class:'bm-actions'},toggle,'Fill empty seats with NPCs'));
      const begin=button('Start Rounds',()=>{if(match.start()) update(match.view(me));},'bm-primary');
      nodes.start=begin;
      if(room?.ready) controls.append(button('Copy Code',async()=>{
        try { await navigator.clipboard.writeText(room.code); if(mode==='host') setStatus('Code copied.'); }
        catch { if(mode==='host') setStatus('Select the code to copy it.'); }
      }));
      controls.append(begin);
    }
    controls.append(button('Leave Lobby',()=>home()));
    return [element('h2',{},'Private Lobby'),...preview,count,roster,controls];
  }

  function ballotPanel() {
    const choices=element('div',{class:'bm-ballot'});
    storedVote=new Map();
    for(const {map} of state.choices) {
      const title=element('span',{},maps[map].name,element('small',{},maps[map].collection));
      const count=element('span',{},'0');
      const choice=button('',()=>vote(map));
      choice.append(title,count);
      choices.append(choice);
      storedVote.set(map,{count,choice});
    }
    nodes.voteTime=p('');
    return [element('h2',{},'Vote for a Map'),nodes.voteTime,choices,element('div',{class:'bm-actions'},button('Leave Match',()=>home()))];
  }

  function paint(force=false) {
    if(!active) return;
    const phase=state?.phase;
    const live=phase==='play'||phase==='result';
    const key=[screen,mode,phase,room?.ready,phase==='vote'?state.choices.map(x=>x.map).join(','):''].join(':');
    nodes.balance.textContent=bank.toLocaleString()+' coins';
    nodes.stage.classList.toggle('bm-live',live);
    nodes.menu.hidden=live;
    nodes.hud.hidden=!live;
    if(force || uiKey!==key) {
      uiKey=key;
      nodes.status=element('p',{class:'bm-status',role:'status'},status);
      nodes.roster=null; nodes.start=null;
      let content=[];
      if(!live) {
        if(phase==='vote') content=ballotPanel();
        else if(screen==='room') content=roomPanel();
        else if(screen==='locker') content=lockerPanel();
        else if(screen==='catalog') content=catalogPanel();
        else content=homePanel();
      }
      nodes.pane.replaceChildren(...content,nodes.status);
    }
    if(phase==='lobby' && nodes.roster) {
      const signature=JSON.stringify([state.people,state.fill,room?.ready]);
      if(rosterKey!==signature) {
        rosterKey=signature;
        nodes.roster.replaceChildren(...state.people.map(({id,name})=>{
          const item=element('li',{},name+(id===me?' (you)':''));
          if(mode==='host'&&id!==me) item.append(button('Kick',()=>{
            if(room?.kick(id)) paint(true);
          }));
          return item;
        }));
        nodes.rosterCount.textContent=state.people.length+'/'+MAX_PLAYERS+' players'+(state.fill?' · '+(MAX_PLAYERS-state.people.length)+' NPC seats':' · 3 players required');
        if(nodes.start) nodes.start.disabled=!room?.ready || (!state.fill && state.people.length<3);
      }
    }
    if(phase==='vote') {
      nodes.voteTime.textContent='Next round in '+state.seconds+'s';
      for(const {map,count} of state.choices) {
        const {count:counter,choice}=storedVote.get(map);
        counter.textContent=count+' '+(count===1?'vote':'votes');
        choice.setAttribute('aria-pressed',String(state.vote===map));
      }
    }
    if(live) paintHud(force);
  }

  const touchControls=()=>matchMedia('(any-pointer: coarse)').matches;

  let pingMap=null;
  function drawSabotageMap(self){
    if(!pingMap || pingMap.id!==state.map) pingMap=arena(maps[state.map]);
    const c=nodes.sabotageMap,ctx=c.getContext('2d');
    if(!ctx)return;
    const w=c.width,h=c.height,scale=Math.min((w-16)/pingMap.width,(h-30)/pingMap.depth);
    const ox=(w-pingMap.width*scale)/2,oy=22;
    ctx.fillStyle='#101722';ctx.fillRect(0,0,w,h);
    for(let j=0;j<pingMap.depth;j++)for(let i=0;i<pingMap.width;i++){
      ctx.fillStyle=pingMap.grid[j][i]?'#475569':'#202e40';
      ctx.fillRect(ox+i*scale,oy+j*scale,scale+.2,scale+.2);
    }
    const dot=(p,r,color)=>{ctx.beginPath();ctx.arc(ox+p.x/TILE*scale,oy+p.z/TILE*scale,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
    dot(self,4,'#60d9ff');
    const e=state.electrical,x=ox+e.x/TILE*scale,y=oy+e.z/TILE*scale;
    ctx.beginPath();ctx.arc(x,y,7+3*(1+Math.sin(performance.now()/180)),0,Math.PI*2);ctx.strokeStyle='#ff5555';ctx.lineWidth=2;ctx.stroke();
    dot(e,5,'#ff4545');
    ctx.font='bold 12px sans-serif';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText('Electrical repair',w/2,15);
  }

  function paintHud(force) {
    const self=state.players.find(p=>p.id===me);
    const playing=state.phase==='play';
    const alive=playing && !!self?.alive;
    const roundLabel=maps[state.map].name;
    const seconds=Math.floor(state.seconds/60)+':'+String(state.seconds%60).padStart(2,'0');
    const chips=[roundLabel,'Round '+state.round+' · '+seconds,state.role||'Spectator'];
    if(alive && state.abilities) chips.push('R Rush '+(state.abilities.rush||'Ready')+' · T Sense '+(state.abilities.sensing?'ACTIVE':state.abilities.sense||'Ready'));
    if(state.warmup && alive) chips.push('Weapons in '+state.warmup+'s');
    const blackout=alive && state.lightsOut && state.role!=='Murderer';
    nodes.canvas.style.filter=blackout?'brightness(.32)':'none';
    nodes.sabotage.hidden=!alive||state.role!=='Murderer';
    nodes.sabotage.disabled=!state.armed||state.lightsOut||state.oxygenOut||state.lightsCooldown>0;
    nodes.comms.hidden=nodes.sabotage.hidden;nodes.comms.disabled=nodes.sabotage.disabled;
    nodes.repairPanel.hidden=!alive||!state.repair||!(state.lightsOut||state.oxygenOut);
    if(!nodes.repairPanel.hidden){const r=state.repair;nodes.repairText.textContent='Electrical repair · '+r.progress+'/3 · Press in green';nodes.target.style.left=((r.target-.16)*100)+'%';nodes.target.style.width='32%';nodes.needle.style.left=(((Math.max(0,state.time-r.start)%1.8)/1.8)*100)+'%';}
    nodes.sabotage.textContent=state.lightsOut?'Lights out':state.lightsCooldown?'Lights · '+state.lightsCooldown+'s':'Sabotage lights [L]';
    const showPing=alive && state.role!=='Murderer' && (state.lightsOut||state.oxygenOut) && state.electrical;
    nodes.sabotageMap.hidden=!showPing;
    if(showPing){
      drawSabotageMap(self);
      if(Math.hypot(state.electrical.x-self.x,state.electrical.z-self.z)<2.5) chips.push('Electrical · G / Interact to repair');
    }
    if(playing && state.oxygenOut) chips.push('OXYGEN FAILURE · '+state.oxygenSeconds+'s');
    const key=chips.join('|');
    if(nodes.top.dataset.key!==key) {
      nodes.top.dataset.key=key;
      nodes.top.replaceChildren(...chips.map((text,i)=>element('span',{class:'bm-pill','data-role':i===2?text:''},text)));
    }
    nodes.aim.hidden=!alive || !self.weapon || (!touchControls() && !shiftLock && zoom>=.75);
    nodes.tool.hidden=!alive || !state.armed;
    nodes.tool.setAttribute('aria-pressed',String(Boolean(self?.weapon)));
    const weapon=state.role==='Murderer'?'Knife':'Revolver';
    nodes.tool.setAttribute('aria-label',(self?.weapon?'Holster ':'Equip ')+weapon.toLowerCase());
    nodes.toolIcon.textContent=weapon;
    nodes.cameraToggle.hidden=!alive;
    nodes.cameraToggle.setAttribute('aria-pressed',String(shiftLock));
    nodes.touch.hidden=!alive;
    nodes.strike.disabled=!self?.weapon;
    nodes.spectate.hidden=!playing || alive;
    const watching=state.players.find(p=>p.id===watchId);
    nodes.focusName.textContent=watching ? 'Watching '+watching.name : 'Waiting for next round';
    nodes.result.hidden=playing;
    if(!playing && (force || nodes.result.dataset.key!==state.round+'|'+state.result)) {
      nodes.result.dataset.key=state.round+'|'+state.result;
      const murderer=state.players.find(p=>p.role==='Murderer');
      nodes.result.replaceChildren(element('h2',{},state.result),p(murderer ? 'Murderer · '+murderer.name : ''));
    }
    const touch=touchControls();
    const desktop='WASD move · Mouse look · G open/close door · Space jump'+(state.armed?' · 1 equip · Click attack · Hold E to charge · release to throw':'');
    const mobile='Joystick move · Swipe to look'+(state.armed?' · Tap slot to equip':'');
    const instruction=alive ? (state.armed && state.role==='Innocent'?'You recovered the gun. Stop the Murderer.':roleText[state.role]) : '';
    nodes.hint.textContent=alive ? instruction+' '+(touch?mobile:desktop) : playing ? 'Spectating · You’ll join the next round.' : 'Next round in '+state.seconds+'s';
  }

  function drawNames(frame) {
    const show=new Set();
    if(frame) for(const p of frame.people) {
      if(p===frame.follow || !p.alive || (state?.lightsOut && state.role!=='Murderer' && Math.hypot(p.x-frame.follow.x,p.z-frame.follow.z)>2) || (!state?.abilities?.sensing && (Math.hypot(p.x-frame.follow.x,p.z-frame.follow.z)>4 ||
        !clearLine(frame.map,frame.follow,p)))) continue;
      const sensing=Boolean(state?.abilities?.sensing);
      const projected=renderer.project(p.x,2.33+p.y,p.z);
      if(sensing && (!projected.visible || projected.x<3 || projected.x>97 || projected.y<8 || projected.y>95)){const angle=Math.atan2(p.x-frame.follow.x,p.z-frame.follow.z)-frame.follow.yaw;projected.x=50+Math.sin(angle)*43;projected.y=50-Math.cos(angle)*35;projected.visible=true;}
      if(!projected.visible || projected.x<3 || projected.x>97 || projected.y<8 || projected.y>95) continue;
      if(!nodes.labels.has(p.id)) {
        const label=element('span',{class:'bm-name'});
        nodes.labels.set(p.id,label);
        nodes.names.append(label);
      }
      const label=nodes.labels.get(p.id);
      label.textContent=sensing?'◆ '+p.name+' · '+Math.round(Math.hypot(p.x-frame.follow.x,p.z-frame.follow.z))+'m':p.name+(p.bot?' · NPC':'');
      label.style.color=sensing?'#ff5555':'';label.style.background=sensing?'rgba(40,0,0,.85)':'';label.style.zIndex=sensing?'10':'';
      label.style.left=projected.x+'%'; label.style.top=projected.y+'%';
      show.add(p.id);
    }
    for(const [id,label] of nodes.labels) if(!show.has(id)) { label.remove();nodes.labels.delete(id); }
  }
  function recover(error) {
    console.error('Block Mystery recovered from an error',error);
    try { close(); } catch(cleanupError) {
      console.error(cleanupError); active=false; clearInterval(timer); timer=null; cancelAnimationFrame(raf);
      if(nodes) nodes.shell.hidden=true;
      try { renderer?.dispose(); } catch {} renderer=null;
      try { room?.close(); } catch {} room=null; match=null; state=null;
      bridge()?.showGames();
    }
  }
  function frame(now) {
    if(!active) return;
    raf=requestAnimationFrame(frame);
    const interval=state?.phase!=='play' ? 66 : low ? 33 : 16;
    if(!renderer || !visible() || document.hidden || now-lastFrame<interval) return;
    const dt=Math.min(.1,(now-lastFrame)/1000);
    lastFrame=now;
    const watching=watchId && state?.players.find(p=>p.id===watchId);
    if(watching && focusDefault) yaw=watching.yaw;
    try {
    let renderState=state;
    const self=state?.players.find(p=>p.id===me);
    if(mode==='guest'&&state?.phase==='play'&&self?.alive){
      if(!prediction||predictionRound!==state.round||predictionMap?.id!==state.map){prediction={...self};predictionMap=arena(maps[state.map]);predictionRound=state.round;predictionDoors='';predictionSnapshot=-1;}
      const doorKey=(state.doors||[]).map(d=>d.open?'1':'0').join('');if(doorKey!==predictionDoors){for(const door of state.doors||[])predictionMap.grid[door.j][door.i]=door.open||door.closet?0:1;predictionMap.doors=state.doors||[];predictionDoors=doorKey;}
      const a=command(),h=a.moveYaw??a.yaw,dx=Math.sin(h)*a.z-Math.cos(h)*a.x,dz=Math.cos(h)*a.z+Math.sin(h)*a.x,len=Math.max(1,Math.hypot(dx,dz));
      const moving=Math.hypot(dx,dz)>.01,speed=6.4*(state.abilities?.rushing?1.45:1);
      if(predictionSnapshot!==state.time){predictionSnapshot=state.time;const ex=self.x-prediction.x,ez=self.z-prediction.z,error=Math.hypot(ex,ez);if(error>3){prediction.x=self.x;prediction.z=self.z;}else if(!moving||error>1.1){const blend=moving?.16:.4;move(predictionMap,prediction,ex*blend,ez*blend);}}
      move(predictionMap,prediction,dx*speed*dt/len,dz*speed*dt/len);
      renderState={...state,players:state.players.map(p=>p.id===me?{...p,x:prediction.x,z:prediction.z}:p)};
    }else prediction=null;
    const image=renderer.draw(renderState,me,watchId,{yaw,pitch,zoom,knifeCharge:knifeChargeAt?Math.min(1,(performance.now()-knifeChargeAt)/900):0,shiftLock:shiftLock || (touchControls() && Boolean(state?.players.find(p=>p.id===me)?.weapon))},look,dt);
    drawNames(image);
    } catch(error) { recover(error); }
  }

  root.openBlockMystery=open;
  root.closeBlockMystery=close;
})(window);
