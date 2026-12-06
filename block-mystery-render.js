(function (root) {
  'use strict';

  const {arena, maps, TILE} = root.BlockMysteryMaps;
  const {cosmetics, deltaAngle, clearLine} = root.BlockMysteryCore;
  const rgb = (field,look) => cosmetics[field][look[field]][1];
  const charcoal = 0x232136;
  const ivory = 0xffeddb;

  function kit(theme, accent, wall) {
    const parts = [];
    const b = (x,y,z,w,h,d,c,rx=0,ry=0,rz=0) => parts.push([x,y,z,w,h,d,c,rx,ry,rz]);
    switch (theme) {
      case 'vault':
        b(0,1,0,1.7,2,1.4,wall); b(0,1.1,-.73,1.35,1.4,.12,0x78899b);
        for(let i=0;i<6;i++) b(Math.cos(i*Math.PI/3)*.5,1.1+Math.sin(i*Math.PI/3)*.5,-.82,.13,.13,.12,accent);
        b(0,1.1,-.86,.4,.4,.19,charcoal,0,0,.78);
        break;
      case 'lab': case 'reactor':
        b(0,.18,0,1.8,.36,1.8,wall); b(0,1.25,0,.89,1.8,.89,accent,0,.78);
        for(const x of [-.63,.63]) for(const z of [-.63,.63]) b(x,1.2,z,.14,2.3,.14,wall);
        b(0,2.29,0,1.55,.24,1.55,wall); b(0,.76,-.68,1,.4,.28,charcoal,-.22);
        b(0,.82,-.85,.68,.12,.05,ivory);
        break;
      case 'plant': case 'rail': case 'yard':
        b(0,.65,0,1.8,1.3,1.42,wall); b(.3,1.45,.22,1, .46,.9,accent);
        for(const x of [-.76,.76]) {
          b(x,.68,-.73,.1,1.24,.11,accent);
          b(x,1.17,0,.13,.14,1.55,charcoal);
        }
        for(const x of [-.54,0,.54]) b(x,.65,-.79,.17,.8,.08,charcoal);
        break;
      case 'ward':
        b(0,.5,0,1.1,.28,1.86,wall); b(0,.69,0,1,.19,1.7,ivory);
        b(0,.83,.58,.72,.14,.44,0xfafbf9); b(0,.8,-.26,1.02,.09,.7,accent);
        b(-.82,1.47,.62,.43,.37,.13,charcoal); b(-.82,1.47,.54,.31,.11,.04,accent);
        b(-.82,.75,.62,.09,1.45,.09,wall);
        break;
      case 'hotel': case 'manor': case 'house':
        b(0,.36,.22,1.85,.46,1.05,wall); b(0,.61,.3,1.46,.27,.66,accent);
        b(0,.88,.71,1.8,.63,.23,accent);
        for(const x of [-.85,.85]) b(x,.7,.25,.23,.42,.96,wall);
        b(-.89,1.6,-.71,.09,2,.09,wall); b(-.89,2.34,-.71,.55,.44,.55,ivory,0,.78);
        break;
      case 'precinct': case 'office': case 'studio':
        b(0,.48,0,1.9,.91,.8,wall); b(0,.96,0,2,.13,.94,accent);
        b(-.27,1.12,.11,.08,.3,.1,charcoal); b(-.27,1.36,.11,.72,.47,.12,charcoal);
        b(-.27,1.36,-.01,.59,.33,.024,accent); b(.57,1.06,0,.33,.07,.53,ivory);
        if (theme === 'studio') b(.62,1.65,.5,.44,.6,.35,ivory,0,-.32);
        if (theme === 'precinct') {
          b(.65,1.12,.27,.1,.19,.12,0xec5769); b(.79,1.12,.27,.1,.19,.12,0x569eff);
        }
        break;
      case 'farm': case 'mine':
        for(const [x,z] of [[-.42,.32],[.42,.32],[0,-.47]]) {
          b(x,.36,z,.72,.72,.75,wall,0,z*.6); b(x,.4,z-.38,.58,.13,.04,accent);
        }
        b(.24,1.03,.28,.52,.6,.54,theme==='mine'?accent:0xd59a46,0,.55,.24);
        b(-.54,1,-.38,.38,.63,.36,wall,0,-.24,-.38);
        break;
      case 'coast':
        b(0,.46,0,.12,.92,.12,wall); b(0,.55,0,1.8,.16,.91,ivory);
        b(0,1.28,.14,.095,2.5,.095,wall);
        b(0,2.37,.14,1.83,.17,1.65,accent,0,.37);
        b(0,2.48,.14,1.21,.13,1.09,ivory,0,.37);
        break;
      default:
        b(0,.21,0,1.5,.42,1.5,wall);
        b(0,.93,0,1.08,1.05,1.08,accent,0,.78);
        b(0,1.65,0,.73,.82,.73,theme==='ice'?0xd3f4ff:0x77ada5,0,.78);
        b(0,2.23,0,.34,.43,.34,ivory,0,.78,.25);
    }
    return parts;
  }

  function createRenderer(T,canvas) {
    const gl = new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'low-power'});
    gl.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene();
    scene.background = new T.Color(0x171824);
    scene.fog = new T.FogExp2(0x222331,.025);
    scene.add(new T.HemisphereLight(0xffedd6,0x8c99d4,2.1));
    const key = new T.DirectionalLight(0xffd1a2,2.2);
    key.position.set(-8,15,-6);
    scene.add(key);
    const camera = new T.PerspectiveCamera(60,1,.06,100);
    const geometry = new T.BoxGeometry(1,1,1);
    const material = new T.MeshLambertMaterial();
    const color = new T.Color();
    const matrix = new T.Matrix4();
    const coordinate = new T.Vector3();
    const authored = new T.Object3D();
    const avatar = new T.Object3D();
    const bone = new T.Object3D();
    const dynamic = new T.InstancedMesh(geometry,material,1024);
    dynamic.instanceMatrix.setUsage(T.DynamicDrawUsage);
    dynamic.frustumCulled = false;
    scene.add(dynamic);
    let environment, map, loaded, glLost = false;
    let lastWidth = 0, lastHeight = 0, resolution = 1;
    const transitions = new Map();
    let count;
    function instance(batch,i,x,y,z,w,h,d,shade,rx=0,ry=0,rz=0,parent=null) {
      authored.position.set(x,y,z);
      authored.scale.set(w,h,d);
      authored.rotation.set(rx,ry,rz);
      authored.updateMatrix();
      if (parent) matrix.multiplyMatrices(parent,authored.matrix);
      else matrix.copy(authored.matrix);
      batch.setMatrixAt(i,matrix);
      batch.setColorAt(i,color.setHex(shade));
    }
    function install(id) {
      if (loaded === id) return;
      loaded = id;
      transitions.clear();
      if (environment) { scene.remove(environment); environment.dispose(); }
      const parts = [];
      const add = (...args) => parts.push(args);
      map = id === null ? null : arena(maps[id]);
      if (!map) {
        add(0,-.17,0,5,.32,5,0x674d64,0,.16);
        add(0,-.37,0,5.09,.09,5.09,0xc2827c,0,.16);
        add(0,-.54,0,6.8,.18,6.8,0x41354d,0,.16);
        for(const x of [-2.8,2.6]) {
          add(x,1.1,2.05,.38,3.35,.45,0x534363,0,.16);
          add(x,1.09,1.79,.085,2.98,.07,0xf1ac89,0,.16);
        }
        add(-1.24,.57,1.55,1.09,1.15,1.2,0x5d4469,0,.25);
        add(-1.24,.72,1.01,.77,.35,.1,0xe79988,0,.25);
        add(1.08,.25,1.48,.74,.51,.71,0x426783,0,-.15);
        add(1.08,.52,1.48,.77,.077,.75,0x70bcc4,0,-.15);
        scene.background.setHex(0x29223b);
        scene.fog.color.copy(scene.background);
      } else {
        scene.background.setHex(map.wall).multiplyScalar(.55);
        scene.fog.color.copy(scene.background);
        const outdoor = ['coast','garden','farm','yard','snow','ice','rail'].includes(map.theme);
        for (let j=0;j<map.depth;j++) for (let i=0;i<map.width;i++) {
          const x=(i+.5)*TILE, z=(j+.5)*TILE, v=map.grid[j][i];
          const edge = !i || !j || i===map.width-1 || j===map.depth-1;
          const tint = color.setHex(map.floor).multiplyScalar((i+j)%2 ? .94 : 1.04).getHex();
          add(x,-.11,z,TILE-.018,.2,TILE-.018,tint);
          if (v===1) {
            const h = edge ? (outdoor ? 3.4 : 4.4) : 3.15;
            add(x,h/2,z,TILE,h,TILE,map.wall);
            add(x,.14,z,TILE+.01,.27,TILE+.01,0x313043);
            add(x,h-.2,z,TILE+.018,.12,TILE+.018,map.accent);
            if ((i+j+id)%4===0) {
              const side = map.grid[j+1]?.[i]===0 ? 1 : map.grid[j-1]?.[i]===0 ? -1 : 0;
              if (side) {
                add(x,1.92,z+side*(TILE/2+.024),1.7,.8,.06,0x282839);
                for(const offset of [-.51,0,.51]) add(x+offset,1.92,z+side*(TILE/2+.067),.43,.56,.05,map.accent);
              }
            }
          } else if (v===2) {
            add(x,.16,z,TILE,.3,TILE,map.wall);
            // Border marks convey the entire collision footprint.
            for (const d of [-1,1]) {
              add(x+d*(TILE/2-.04),.32,z,.07,.027,TILE,map.accent);
              add(x,.32,z+d*(TILE/2-.04),TILE,.027,.07,map.accent);
            }
          }
        }
        for (const prop of map.landmarks) {
          const {x,z,index,solid} = prop;
          if (solid) {
            for (const [a,y,b,w,h,d,c,rx,ry,rz] of kit(map.theme,map.accent,map.wall)) {
              add(x+a,y+.28,z+b,w,h,d,c,rx,ry,rz);
            }
          } else {
            add(x,.017,z,1.5,.035,1.5,map.accent,0,Math.PI/4);
            add(x,.038,z,1.13,.035,1.13,map.floor,0,Math.PI/4);
            add(x,.061,z,.22,.035,.22,map.accent,0,index*.38);
          }
        }
        if (outdoor) add(map.width*TILE/2,-.25,map.depth*TILE/2,map.width*TILE+20,.2,map.depth*TILE+20,map.accent);
      }
      environment = new T.InstancedMesh(geometry,material,parts.length);
      parts.forEach((args,i)=>instance(environment,i,...args));
      scene.add(environment);
    }

    const part = (parent,...args) => {
      const [x,y,z,w,h,d,shade,rx,ry,rz] = args;
      instance(dynamic,count++,x,y,z,w,h,d,shade,rx,ry,rz,parent);
    };
    function figure(p,t,showFace) {
      const {look} = p;
      const skin=rgb('skin',look), shirt=rgb('shirt',look), pants=rgb('pants',look), hair=rgb('hair',look);
      const walk = Math.sin(t*10+(p.bot?2:0))*Math.min(1,p.speed/5)*.65;
      avatar.position.set(p.x,p.y+(p.alive?Math.abs(walk)*.045:0),p.z);
      avatar.rotation.set(0,p.yaw,p.alive?0:-Math.PI/2);
      if(!p.alive) avatar.position.y=.32;
      avatar.updateMatrix();
      const body = (...args) => part(avatar.matrix,...args);
      body(0,1.22,0,.64,.64,.35,shirt);
      body(0,.89,0,.645,.09,.36,pants);
      if (look.shirt===1) {
        body(0,1.53,-.135,.49,.23,.29,wallTone(shirt));
        for (const x of [-.10,.10]) body(x,1.39,.19,.027,.22,.021,ivory,0,0,x*.8);
        body(0,1.06,.187,.38,.13,.042,wallTone(shirt));
      } else if (look.shirt===2) {
        body(0,1.22,.184,.035,.63,.023,charcoal);
        for (const x of [-.18,.18]) body(x,1.095,.183,.2,.115,.057,wallTone(shirt));
      } else {
        body(0,1.24,.183,.037,.52,.024,charcoal);
        body(.18,1.37,.192,.13,.08,.021,ivory);
        if(look.shirt===3) body(0,1.24,.191,.61,.15,.027,wallTone(shirt));
        if(look.shirt===4) body(0,1.49,.188,.61,.083,.027,ivory);
      }
      body(0,1.53,0,.23,.17,.23,skin);
      body(0,1.8,0,.47,.46,.43,skin);
      if(look.hair!==5) {
        body(0,2.025,-.025,.5,.115,.475,hair);
        body(0,1.93,-.206,.51,.17,.09,hair);
        if(look.hair===0) body(-.08,1.996,.186,.35,.12,.105,hair,0,0,-.24);
        if(look.hair===1) for(const x of [-.17,0,.17]) body(x,2.1,.025,.17,.12,.35,hair,0,x*.8,.26);
        if(look.hair===2) body(0,2.07,-.043,.41,.12,.31,hair);
        if(look.hair===3) for(const x of [-.15,0,.15]) body(x,2.1,-.035,.14,.25,.25,hair,.44,0,x);
        if(look.hair===4) for(const x of [-.23,.23]) body(x,1.85,-.12,.11,.32,.26,hair);
      }
      if(showFace) {
        const eye = look.face===4?.018:.058;
        for(const x of [-.106,.106]) {
          body(x,1.828,.222,.045,eye,.017,charcoal);
          if(look.face===1) body(x,1.886,.219,.097,.02,.017,charcoal,0,0,x*2);
          if(look.face===2) for(let i=0;i<3;i++) body(x+(i-1)*.037,1.775+i%2*.027,.22,.019,.016,.013,0x966253);
        }
        body(0,1.728,.223,look.face===3?.19:.119,look.face===3?.057:.026,.019,look.face===3?ivory:charcoal);
        if(look.face===0) for(const x of [-.065,.065]) body(x,1.741,.223,.024,.033,.017,charcoal,0,0,x*5);
      }
      const accessory = rgb('accessory',look);
      if(look.accessory===1) {
        for(const x of [-.106,.106]) {
          for(const y of [1.778,1.875]) body(x,y,.233,.147,.018,.023,accessory);
          for(const side of [-1,1]) body(x+side*.068,1.826,.233,.018,.105,.023,accessory);
        }
        body(0,1.826,.234,.08,.02,.024,accessory);
      }
      if(look.accessory===2) {
        body(0,2.109,0,.55,.043,.12,accessory);
        for(const x of [-.265,.265]) body(x,1.884,0,.087,.24,.27,accessory);
      }
      if(look.accessory===3) {
        body(0,1.26,-.26,.53,.48,.24,accessory);
        body(0,1.15,-.4,.35,.15,.07,wallTone(accessory));
        for(const x of [-.215,.215]) body(x,1.28,.187,.051,.47,.043,accessory);
      }
      if(look.accessory===4) {
        body(0,2.086,0,.51,.17,.48,accessory);
        body(0,2.009,0,.55,.07,.49,wallTone(accessory));
      }
      if(look.accessory===5) {
        body(0,1.52,0,.53,.13,.51,accessory);
        body(-.12,1.335,.21,.13,.29,.074,accessory,0,0,.22);
      }
      for(const side of [-1,1]) {
        bone.position.set(side*.16,.9,0);
        bone.rotation.set(walk*side+(p.y>0?.34:0),0,0);
        bone.updateMatrix();
        const leg = new T.Matrix4().multiplyMatrices(avatar.matrix,bone.matrix);
        part(leg,0,-.33,0,.28,.62,.32,pants);
        part(leg,0,-.455,.169,.17,.16,.035,wallTone(pants));
        part(leg,0,-.77,.045,.29,.22,.44,charcoal);
        part(leg,0,-.87,.045,.29,.043,.44,ivory);
        const held = side===-1 && p.weapon;
        bone.position.set(side*.445,1.45,0);
        bone.rotation.set(held ? (p.swinging ? -1.9 : p.weapon==='gun' ? -1.39 : -.47) : -walk*side,0,held?.11:side*.07);
        bone.updateMatrix();
        const arm = new T.Matrix4().multiplyMatrices(avatar.matrix,bone.matrix);
        part(arm,0,-.18,0,.24,.45,.32,look.shirt===4 ? ivory : look.shirt===2 ? wallTone(shirt) : shirt);
        part(arm,0,-.39,0,.246,.068,.32,wallTone(shirt));
        part(arm,0,-.51,0,.206,.18,.25,skin);
        if(held==='knife') {
          part(arm,0,-.63,.042,.09,.23,.12,charcoal);
          part(arm,0,-.705,.065,.23,.05,.115,rgb('knife',look));
          part(arm,0,-.878,.065,.13,.33,.08,rgb('knife',look));
          part(arm,.023,-1.061,.065,.094,.103,.073,ivory,0,0,.36);
        }
        if(held==='gun') {
          part(arm,0,-.65,.041,.17,.43,.16,rgb('gun',look));
          part(arm,0,-.747,.124,.18,.32,.04,charcoal);
          part(arm,0,-.62,-.09,.13,.12,.25,charcoal,.28);
          part(arm,0,-.863,.048,.125,.037,.11,ivory);
        }
      }
    }
    const wallTone = shade => color.setHex(shade).multiplyScalar(.65).getHex();
    function size() {
      const w=canvas.clientWidth, h=canvas.clientHeight;
      if(!w || !h) return false;
      const scale = Math.min(1, resolution, Math.sqrt(900000/(w*h)));
      const width = Math.max(1,Math.round(w*scale)), height = Math.max(1,Math.round(h*scale));
      if(width!==lastWidth || height!==lastHeight) {
        lastWidth=width; lastHeight=height;
        gl.setSize(width,height,false);
        camera.aspect=w/h; camera.updateProjectionMatrix();
      }
      return true;
    }
    const preview = {x:0,z:0,y:0,speed:0,yaw:0,alive:true};
    const lost=e=>{e.preventDefault();glLost=true;};
    const restored=()=>{glLost=false;};
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',restored);
    function project(x,y,z) {
      coordinate.set(x,y,z).project(camera);
      return {x:(coordinate.x+1)*50,y:(1-coordinate.y)*50,visible:coordinate.z<1 && coordinate.z>-1};
    }
    function cameraAt(p,yaw,pitch) {
      const focus = {x:p.x,z:p.z};
      let back=2.7;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = -Math.cos(yaw), sz = Math.sin(yaw);
      let shoulder = .85;
      if (!clearLine(map,focus,{x:p.x+sx*shoulder,z:p.z+sz*shoulder})) shoulder = 0;
      for (;back>.3;back-=.25) {
        if (clearLine(map,focus,{x:p.x-fx*back+sx*shoulder,z:p.z-fz*back+sz*shoulder})) break;
      }
      const aim = 1.25+p.y;
      camera.position.set(p.x-fx*back+sx*shoulder,aim+.32+Math.tan(pitch)*back,p.z-fz*back+sz*shoulder);
      const run = p.weapon === 'knife' ? 2.35 : 10;
      camera.lookAt(p.x+fx*run,aim-Math.tan(pitch)*run,p.z+fz*run);
      return back;
    }
    function world(view, id, spectating, input, dt) {
      install(view.map);
      count=0;
      const time = performance.now()/1000;
      const people = view.players.map(p=>{
        let previous = transitions.get(p.id);
        if (!previous || Math.hypot(p.x-previous.x,p.z-previous.z)>6) {
          previous = {x:p.x,y:p.y,z:p.z,yaw:p.yaw};
          transitions.set(p.id,previous);
        }
        const blend = 1-Math.exp(-21*dt);
        for(const axis of ['x','y','z']) previous[axis] += (p[axis]-previous[axis])*blend;
        previous.yaw += deltaAngle(previous.yaw,p.yaw)*blend;
        return {...p,...previous};
      });
      const follow = people.find(p=>p.id===(spectating||id)) || people[0];
      if(!follow) return;
      const yaw = input.yaw;
      const back=cameraAt(follow,yaw,input.pitch);
      for(const p of people) if(p!==follow || back>1.16) figure(p,time,true);
      const box = (...args) => part(null,...args);
      for (const c of view.coins) {
        const y=.51+Math.sin(time*3+c.id)*.12, angle=time*2.7+c.id;
        box(c.x,y,c.z,.38,.49,.11,0xffc661,0,angle,.18);
        box(c.x,y,c.z,.17,.29,.122,0xffefaa,0,angle,.18);
      }
      if(view.gun) {
        const g=view.gun;
        box(g.x,.4,g.z,.62,.14,.24,0x71e6ff,0,time*2);
        box(g.x,.62,g.z,.16,.25,.19,ivory,0,time*2);
        box(g.x,.075,g.z,.8,.09,.8,0x68bfff,0,time*2);
      }
      for(const e of view.events) {
        const age=Math.max(0,view.time-e.at);
        const dx=Math.sin(e.yaw), dz=Math.cos(e.yaw);
        if(e.kind==='gun' && age<.14) {
          let length = e.range;
          for(;length>.2;length-=.3) if(clearLine(map,e,{x:e.x+dx*length,z:e.z+dz*length})) break;
          box(e.x+dx*length/2,e.y-Math.tan(e.pitch)*length/2,e.z+dz*length/2,.04,.043,length,0xffe19b,e.pitch,e.yaw);
        }
        if(e.kind==='knife' && age<.24) {
          for(let i=-2;i<=2;i++) {
            const angle=e.yaw+i*.24+age*2;
            box(e.x+Math.sin(angle)*1.2,e.y,e.z+Math.cos(angle)*1.2,.1,.045,.27,ivory,0,angle+Math.PI/2,-age);
          }
        }
        if(!e.effect) continue;
        const tint = cosmetics.effect[e.effect][1];
        for(let i=0;i<8;i++) {
          const angle=e.yaw+(i-3.5)*.19, spread=.35+age*(1.9+i*.3);
          const width = (1-age*1.7)*.14;
          const x=e.x+Math.sin(angle)*spread, z=e.z+Math.cos(angle)*spread;
          const y=e.y+Math.sin(i*2)*age*2.4;
          if(e.effect===1) box(x,y-age*age,z,width*.4,width*.4,width*3.2,tint,age,angle);
          if(e.effect===2) box(x,y,z,width,width*2,width,tint,age*i,angle,i);
          if(e.effect===3) box(x,y,z,width*2.5,width*.45,width*2.5,tint,0,angle+age*4);
          if(e.effect===4) box(x,y+age*.6,z,width*1.3,width*.38,width,tint,age*i,angle,i+age*6);
        }
      }
      dynamic.count=count;
      return {follow, people, map};
    }
    function draw(view,id,spectating,input,look,dt) {
      if(glLost || !size()) return null;
      let frame = null;
      if (view?.map !== undefined && (view.phase==='play'||view.phase==='result')) {
        frame=world(view,id,spectating,input,dt);
      } else {
        install(null);
        count=0;
        const time=performance.now()/1000;
        preview.yaw=Math.PI+Math.sin(time*.85)*.48;
        figure({...preview, look, weapon:'knife'},time,true);
        const second={...preview,x:1.05,z:.33,yaw:Math.PI+.55};
        figure({...second,look:{...look,shirt:(look.shirt+1)%6,hair:(look.hair+2)%6},weapon:'gun'},time,true);
        dynamic.count=count;
        camera.position.set(-1.75,2.15,-3.95);
        camera.lookAt(.22,1.02,0);
      }
      dynamic.instanceMatrix.needsUpdate=true;
      dynamic.instanceColor.needsUpdate=true;
      gl.render(scene,camera);
      return frame;
    }
    return {
      draw, project,
      quality(low) { resolution=low?.66:1; },
      dispose() {
        canvas.removeEventListener('webglcontextlost',lost);
        canvas.removeEventListener('webglcontextrestored',restored);
        environment?.dispose(); dynamic.dispose(); material.dispose(); geometry.dispose(); gl.dispose();
      },
    };
  }

  root.BlockMysteryRenderer = {createRenderer};
})(globalThis);
