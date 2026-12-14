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
    const gl = new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
    gl.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene();
    scene.background = new T.Color(0x171824);
    scene.fog = new T.FogExp2(0x222331,.025);
    const ambient=new T.HemisphereLight(0x8ba7d4,0x47332d,.65);scene.add(ambient);
    const key = new T.DirectionalLight(0xffeed9,.45);
    key.position.set(-8,15,-6);
    scene.add(key);
    const camera = new T.PerspectiveCamera(60,1,.06,100);
    const torch=new T.SpotLight(0xffedcf,32,22,.48,.65,1.5);scene.add(torch,torch.target);
    const peerTorches=Array.from({length:4},()=>{const light=new T.SpotLight(0xffedcf,0,19,.48,.65,1.5);scene.add(light,light.target);return light;});
    const geometry = new T.BoxGeometry(1,1,1);
    const material = new T.MeshLambertMaterial();
    const color = new T.Color();
    const matrix = new T.Matrix4();
    const coordinate = new T.Vector3();
    const raycaster = new T.Raycaster();
    const targetBox = new T.Box3();
    const hit = new T.Vector3();
    const tintBase = new T.Color(0xb5c4d0);
    let cameraDistance = 0, lastWorld = null;
    const authored = new T.Object3D();
    const avatar = new T.Object3D();
    const bone = new T.Object3D();
    const limbMatrix=new T.Matrix4();
    const dynamic = new T.InstancedMesh(geometry,material,1024);
    const shadowPixels=new Uint8Array(64*4);
    for(let i=0;i<64;i++) {
      const falloff=Math.max(0,1-Math.hypot(i%8-3.5,Math.floor(i/8)-3.5)/4);
      shadowPixels.set([0,0,0,Math.round(110*falloff)],i*4);
    }
    const shadowMap=new T.DataTexture(shadowPixels,8,8);
    shadowMap.magFilter=T.LinearFilter;
    shadowMap.minFilter=T.LinearFilter;
    shadowMap.needsUpdate=true;
    const shadowGeometry=new T.PlaneGeometry(1.7,1.7).rotateX(-Math.PI/2);
    const shadowMaterial=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
    const shadows=new T.InstancedMesh(shadowGeometry,shadowMaterial,12);
    shadows.frustumCulled=false;
    scene.add(shadows);
    dynamic.instanceMatrix.setUsage(T.DynamicDrawUsage);
    dynamic.frustumCulled = false;
    scene.add(dynamic);
    let environment, map, loaded, indoor = false, glLost = false;
    let lastWidth = 0, lastHeight = 0, resolution = 1, adaptive = .85, frameAverage = 16.7, frames = 0;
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
      cameraDistance=0;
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
        scene.background.setHex(0x263952);scene.fog.density=.025;
        scene.fog.color.copy(scene.background);
      } else {
        const outdoor = ['coast','garden','farm','yard','snow','ice','rail'].includes(map.theme);
        indoor=!outdoor;
        scene.background.setHex(outdoor ? 0x101927 : 0x08090e);
        scene.fog.density=outdoor?.065:.09;
        scene.fog.color.copy(scene.background);
        const wall=color.setHex(map.wall).lerp(tintBase,.28).getHex();
        const plinth=color.setHex(map.wall).multiplyScalar(.68).getHex();
        const cap=color.setHex(map.wall).lerp(tintBase,.55).getHex();
        const flooring=color.setHex(map.floor).lerp(tintBase,outdoor?.14:.21).getHex();
        const ground=outdoor && ['coast','ice','snow'].includes(map.theme) ?
          ({coast:0x4b9aca,ice:0xcddfec,snow:0xd5e6f4})[map.theme] : 0x6da26c;
        const midX=map.width*TILE/2, midZ=map.depth*TILE/2;
        add(midX,-.52,midZ,map.width*TILE+90,.55,map.depth*TILE+90,ground);
        if (indoor) {
          const ceiling=color.setHex(map.wall).lerp(tintBase,.66).getHex();
          add(midX,4.58,midZ,map.width*TILE,.25,map.depth*TILE,ceiling);
          for(let i=1;i<map.width-1;i+=3) {
            add((i+.5)*TILE,4.41,midZ,.23,.22,map.depth*TILE,cap);
          }
        }
        for(let i=0;i<12;i++) {
          const side=i%2===0, x=side?-4-i%3:map.width*TILE+5+i%3, z=(i+.8)*map.depth*TILE/12;
          if(outdoor && map.theme!=='coast') {
            add(x,1,z,.48,2.2,.48,0x855f43);
            add(x,2.65,z,2.2,2.1,2.2,0x438753,0,i*.43);
            add(x+.25,3.68,z-.15,1.4,.75,1.4,ground===0x6da26c?0x67a866:0xe2f6ff,0,.4);
          } else {
            const height=2.5+(i*7%9)*.7;
            add(x,height/2,z,3.2,height,3.1,cap);
            add(x,height,z,3.38,.2,3.25,plinth);
          }
        }
        for (let j=0;j<map.depth;j++) for (let i=0;i<map.width;i++) {
          const x=(i+.5)*TILE, z=(j+.5)*TILE, v=map.grid[j][i];
          if(v===3){add(x,2.2,z,TILE,4.4,TILE,wall);continue;}
          add(x,(outdoor?3.4:4.4)+.12,z,TILE+.015,.24,TILE+.015,cap);
          const edge = !i || !j || i===map.width-1 || j===map.depth-1;
          const tint = color.setHex(flooring).multiplyScalar((i+j)%2 ? .90 : 1.07).getHex();
          add(x,-.11,z,TILE-.018,.2,TILE-.018,tint);
          if (indoor && v===0 && (i%3===1 && j%3===1)) {
            add(x,4.41,z,1.3,.14,.53,plinth);
            add(x,4.32,z,1.16,.061,.41,0xf7f7ff);
          }
          if (v===1) {
            const h = outdoor ? 3.4 : 4.4;
            add(x,h/2,z,TILE,h,TILE,wall);
            add(x,.16,z,TILE+.022,.29,TILE+.022,plinth);
            add(x,h-.1,z,TILE+.09,.2,TILE+.09,cap);
            const front = (di,dj) => {
              if (map.grid[j+dj]?.[i+di]!==0) return;
              const px=x+di*(TILE/2+.022), pz=z+dj*(TILE/2+.022);
              const panel=(offset,y,w,ht,d,c)=>{
                if(di) add(px,y,pz+offset,d,ht,w,c);
                else add(px+offset,y,pz,w,ht,d,c);
              };
              panel(0,1.04,TILE,.085,.07,map.accent);
              panel(-TILE/2+.1,1.72,.11,2.72,.077,cap);
              if((i+j+id)%4===0) {
                panel(0,2.05,1.58,.87,.1,plinth);
                for(const offset of [-.47,0,.47]) panel(offset,2.05,.37,.61,.14,outdoor?0xb5e5ff:map.accent);
              } else if((i*3+j+id)%7===0) {
                panel(0,2.3,.58,.43,.1,ivory);
                panel(0,2.29,.4,.065,.13,map.accent);
              }
            };
            front(0,1); front(0,-1); front(1,0); front(-1,0);
          } else if (v===2) {
            add(x,.16,z,TILE,.3,TILE,map.wall);
            // Border marks convey the entire collision footprint.
            for (const d of [-1,1]) {
              add(x+d*(TILE/2-.04),.32,z,.07,.027,TILE,map.accent);
              add(x,.32,z+d*(TILE/2-.04),TILE,.027,.07,map.accent);
            }
          }
        }
        // Distinct environmental storytelling on existing solid tiles.
        for(let j=1;j<map.depth-1;j++)for(let i=1;i<map.width-1;i++){
          if(map.grid[j][i]!==1)continue;
          const x=(i+.5)*TILE,z=(j+.5)*TILE;
          for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
            if(map.grid[j+dj]?.[i+di]!==0)continue;
            const px=x+di*(TILE/2+.045),pz=z+dj*(TILE/2+.045);
            const panel=(o,y,w,h,d,c)=>di?add(px,y,pz+o,d,h,w,c):add(px+o,y,pz,w,h,d,c);
            const n=(i*17+j*31+map.id*13)%11;
            if(n>4)continue;
            switch(map.theme){
              case 'ward':case 'lab':
                panel(0,1.7,1.6,1.4,.07,0x26383b);for(let a=-.6;a<=.6;a+=.3)panel(a,1.7,.025,1.3,.09,0x687c78);panel(0,2.55,.7,.13,.1,0x9b3636);break;
              case 'mine':case 'farm':
                for(const a of [-.95,.95])panel(a,1.5,.17,2.9,.2,0x49352a);panel(0,2.88,2.2,.22,.22,0x49352a);break;
              case 'manor':case 'hotel':case 'house':
                panel(0,2,1.15,1.45,.12,0x60432b);panel(0,2,.91,1.19,.14,0x141018);panel(0,2.2,.36,.5,.16,0x62534b);break;
              case 'plant':case 'rail':case 'yard':case 'reactor':
                for(let a=-.7;a<=.7;a+=.35)panel(a,1.4,.12,2.3,.18,0x4a4b4b);panel(0,2.6,1.8,.2,.2,0x8c5b29);break;
              case 'coast':case 'ice':case 'snow':
                panel(0,1.9,1.8,1.3,.1,0x142e40);for(const a of [-.6,0,.6])panel(a,1.9,.06,1.3,.13,0x526477);break;
              default:
                panel(0,1.65,1.7,1.5,.08,0x20232b);panel(0,2.4,1.7,.1,.1,map.accent);
            }
            if(n===0){panel(.8,2.75,.19,.24,.17,0x8f2525);}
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

      }
      environment = new T.InstancedMesh(geometry,material,parts.length);
      parts.forEach((args,i)=>instance(environment,i,...args));
      scene.add(environment);
    }

    const part = (parent,...args) => {
      const [x,y,z,w,h,d,shade,rx,ry,rz] = args;
      if(count>=dynamic.instanceMatrix.count)return;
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
        const leg = limbMatrix.multiplyMatrices(avatar.matrix,bone.matrix);
        part(leg,0,-.33,0,.28,.62,.32,pants);
        part(leg,0,-.455,.169,.17,.16,.035,wallTone(pants));
        part(leg,0,-.77,.045,.29,.22,.44,charcoal);
        part(leg,0,-.87,.045,.29,.043,.44,ivory);
        const held = side===-1 && p.weapon;
        bone.position.set(side*.445,1.45,0);
        bone.rotation.set(held ? (p.swinging ? -1.9 : p.weapon==='gun' ? -1.39 : -.47) : -walk*side,0,held?.11:side*.07);
        bone.updateMatrix();
        const arm = limbMatrix.multiplyMatrices(avatar.matrix,bone.matrix);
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
      const scale = Math.min(1, resolution, adaptive, Math.sqrt(600000/(w*h)));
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
    function wallHeight(x,z) {
      const i=Math.floor(x/TILE), j=Math.floor(z/TILE);
      const tile=map.grid[j]?.[i];
      if(tile===undefined) return Infinity;
      if(tile===2) return 2.85;
      if(tile===0) return 0;
      const edge=i===0 || j===0 || i===map.width-1 || j===map.depth-1;
      return edge ? 4.4 : 3.15;
    }
    function cameraAt(p,input,dt) {
      const {yaw,pitch,zoom,shiftLock}=input;
      const first=zoom<.75;
      const fx=Math.sin(yaw), fz=Math.cos(yaw);
      const aimHeight=p.y+(first?1.88:1.35);
      const dx=first?0:-fx*Math.cos(pitch)*zoom;
      const dz=first?0:-fz*Math.cos(pitch)*zoom;
      const dy=first?0:Math.sin(pitch)*zoom;
      const shoulder=shiftLock && !first ? .88 : 0;
      const cx=dx-Math.cos(yaw)*shoulder, cz=dz+Math.sin(yaw)*shoulder;
      const distance=Math.hypot(cx,dy,cz);
      let allowed=distance;
      for(let s=.18;s<=distance;s+=.16) {
        const fraction=s/distance, x=p.x+cx*fraction, z=p.z+cz*fraction;
        const y=aimHeight+dy*fraction;
        if(y<.17 || (indoor && y>4.08) || wallHeight(x,z)+.15>y || wallHeight(x+.14,z)+.15>y || wallHeight(x-.14,z)+.15>y ||
          wallHeight(x,z+.14)+.15>y || wallHeight(x,z-.14)+.15>y) {
          allowed=Math.max(0,s-.19);
          break;
        }
      }
      cameraDistance=first||allowed<cameraDistance ? allowed : cameraDistance+(allowed-cameraDistance)*(1-Math.exp(-dt*14));
      const t=distance ? cameraDistance/distance : 0;
      camera.position.set(p.x+cx*t,aimHeight+dy*t,p.z+cz*t);
      camera.lookAt(camera.position.x+fx*Math.cos(pitch),camera.position.y-Math.sin(pitch),camera.position.z+fz*Math.cos(pitch));
      return cameraDistance;
    }
    function aim(clientX,clientY) {
      if(!lastWorld) return null;
      const bounds=canvas.getBoundingClientRect();
      const x=clientX===undefined ? 0 : (clientX-bounds.left)/bounds.width*2-1;
      const y=clientY===undefined ? 0 : 1-(clientY-bounds.top)/bounds.height*2;
      raycaster.setFromCamera({x,y},camera);
      const ray=raycaster.ray;
      let nearest=18, point=ray.at(nearest,new T.Vector3());
      for(const player of lastWorld.people) {
        if(player===lastWorld.follow || !player.alive || !clearLine(map,lastWorld.follow,player)) continue;
        targetBox.min.set(player.x-.5,player.y+.13,player.z-.5);
        targetBox.max.set(player.x+.5,player.y+2.12,player.z+.5);
        if(!ray.intersectBox(targetBox,hit)) continue;
        const distance=hit.distanceTo(ray.origin);
        if(distance<nearest) { nearest=distance; point.copy(hit); }
      }
      return point;
    }
    function world(view, id, spectating, input, dt) {
      install(view.map);
      count=0;
      const box = (...args) => part(null,...args);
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
      const cameraInput=spectating?{...input,yaw:follow.yaw,pitch:follow.pitch??0,zoom:.25,shiftLock:false}:input;
      const back=cameraAt(follow,cameraInput,dt);
      torch.position.copy(camera.position);torch.target.position.copy(camera.position).add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(12));torch.intensity=29+Math.sin(time*19)*.8;const pulse=Math.sin(time*1.7+view.map*2.1);if(pulse>.985)torch.intensity*=.68;
      const nearby=people.filter(p=>p.id!==follow.id&&p.alive&&Math.hypot(p.x-follow.x,p.z-follow.z)<24).sort((a,b)=>Math.hypot(a.x-follow.x,a.z-follow.z)-Math.hypot(b.x-follow.x,b.z-follow.z));
      peerTorches.forEach((light,i)=>{const p=nearby[i];light.intensity=0;if(!p)return;const pitch=p.pitch||0;const dx=Math.sin(p.yaw)*Math.cos(pitch),dz=Math.cos(p.yaw)*Math.cos(pitch);light.position.set(p.x+dx*.35,(p.y||0)+1.65,p.z+dz*.35);light.target.position.set(p.x+dx*12,(p.y||0)+1.65+Math.sin(pitch)*12,p.z+dz*12);light.intensity=24;});
      for(const d of view.doors||[]){
        map.grid[d.j][d.i]=d.open||d.closet?0:1;
        if(d.closet){
          const a=d.exitX||0,b=d.exitZ||0, x=d.x+a*(TILE/2-.08),z=d.z+b*(TILE/2-.08);
          const angle=b?0:Math.PI/2;
          box(x,3.5,z,b?TILE:.22,1.8,b?.22:TILE,0x392820);
          for(const side of [-1,1])box(x+b*side*(TILE/2-.1),1.3,z+a*side*(TILE/2-.1),.18,2.6,.18,0x392820);
          if(!d.open){box(x,1.3,z,TILE-.24,2.6,.16,0x49352a,0,angle);box(x+b*.55,1.25,z+a*.55,.13,.13,.13,0xb59a61);}
          else box(x-b*(TILE/2-.18)-a*.65,1.3,z-a*(TILE/2-.18)-b*.65,1.3,2.6,.14,0x49352a,0,angle+Math.PI/2);
          continue;
        }
        const angle=(d.horizontal?0:Math.PI/2)+(d.open?Math.PI/2:0);
        const offset=d.open?1.23:0;
        const depthOffset=d.open?1.23:0;
        box(d.x,3.5,d.z,d.horizontal?TILE:.22,1.8,d.horizontal?.22:TILE, map.wall);
        for(const side of [-1,1])box(d.x+(d.horizontal?side*1.24:0),1.3,d.z+(d.horizontal?0:side*1.24),.14,2.6,.14,map.wall);
        box(d.x+(d.horizontal?offset:depthOffset),1.3,d.z+(d.horizontal?depthOffset:offset),2.48,2.6,.14,d.closet?0x392820:0x594436,0,angle);
        box(d.x+(d.horizontal?.85:0),1.2,d.z+(d.horizontal?0:.85),.12,.12,.12,0xa58b50);
      }
      let shadowCount=0;
      for(const p of people) {
        if(p!==follow && Math.hypot(p.x-follow.x,p.z-follow.z)>32)continue;
        if(shadowCount<shadows.instanceMatrix.count){matrix.makeTranslation(p.x,.021,p.z);
        shadows.setMatrixAt(shadowCount++,matrix);}
        if((p!==follow || back>1.05)&&!(view.doors||[]).some(d=>d.closet&&!d.open&&Math.floor(p.x/TILE)===d.i&&Math.floor(p.z/TILE)===d.j&&!(Math.floor(follow.x/TILE)===d.i&&Math.floor(follow.z/TILE)===d.j))) figure(p,time,true);
        if(!p.alive){
          for(let i=0;i<6;i++){const a=i*2.399;const d=.12+i*.105;part(null,p.x+Math.cos(a)*d,.014+i*.001,p.z+Math.sin(a)*d,.23+i*.045,.012,.18+i*.035, i%2?0x64151c:0x400e16,0,a);}
        }
      }
      if(cameraInput.zoom<.75 && follow.weapon && follow.alive) {
        camera.updateMatrixWorld();
        function hand(x,y,z,w,h,d,shade,rx=0,ry=0,rz=0) {
          part(camera.matrixWorld,x,y,z,w,h,d,shade,rx,ry,rz);
        }
        hand(.31,-.31,-.65,.16,.19,.37,rgb('shirt',follow.look),-.18,0,-.2);
        hand(.29,-.22,-.78,.14,.14,.19,rgb('skin',follow.look));
        if(follow.weapon==='knife') {
          hand(.27,-.17,-.85,.075,.18,.075,charcoal,0,0,-.22);
          hand(.25,-.04,-.85,.075,.23,.038,rgb('knife',follow.look),0,0,-.22);
        } else {
          hand(.28,-.16,-.93,.12,.13,.29,rgb('gun',follow.look));
          hand(.28,-.11,-1.06,.097,.08,.21,rgb('gun',follow.look));
        }
      }
      shadows.count=shadowCount;
      shadows.instanceMatrix.needsUpdate=true;
      for (const c of view.coins) {
        if(Math.hypot(c.x-follow.x,c.z-follow.z)>28)continue;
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
        if(e.kind==='throw'){const travel=Math.min(e.range,age*42);box(e.x+Math.sin(e.yaw)*travel,e.y-Math.tan(e.pitch)*travel,e.z+Math.cos(e.yaw)*travel,.09,.08,.65,0xc6deec,age*14,e.yaw,0);}
        if(e.kind==='knife' && age<.24) {
          for(let i=-2;i<=2;i++) {
            const angle=e.yaw+i*.24+age*2;
            box(e.x+Math.sin(angle)*1.2,e.y,e.z+Math.cos(angle)*1.2,.1,.045,.27,ivory,0,angle+Math.PI/2,-age);
          }
        }
        if(e.hit && age<.38){
          for(let i=0;i<9;i++){const a=i*2.399+e.yaw,spread=age*(.8+i*.16);box(e.hit.x+Math.sin(a)*spread,Math.max(.04,e.hit.y+.9+age*(1.8-i*.19)-age*age*5),e.hit.z+Math.cos(a)*spread,.065,.065,.065,0x9b2632,age*8,a);}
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
      lastWorld={follow,people,map};
      return lastWorld;
    }
    function draw(view,id,spectating,input,look,dt) {
      if(dt>0&&dt<.2){frameAverage=frameAverage*.95+dt*1000*.05;if(++frames%60===0){if(frameAverage>23)adaptive=Math.max(.5,adaptive-.1);else if(frameAverage<17.5)adaptive=Math.min(1,adaptive+.05);}}
      if(glLost || !size()) return null;
      let frame = null;
      if (view?.map !== undefined && (view.phase==='play'||view.phase==='result')) {
        frame=world(view,id,spectating,input,dt);
      } else {
        install(null);
        torch.intensity=0;
        peerTorches.forEach(light=>light.intensity=0);
        lastWorld=null;
        matrix.makeTranslation(0,.01,0);
        shadows.setMatrixAt(0,matrix);
        matrix.makeTranslation(1.05,.01,.33);
        shadows.setMatrixAt(1,matrix);
        shadows.count=2;
        shadows.instanceMatrix.needsUpdate=true;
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
      const blackout=view?.phase==="play" && view.lightsOut && view.role!=="Murderer";
      const oldExposure=gl.toneMappingExposure;const oldFog=scene.fog.density,oldColor=scene.fog.color.clone(),oldBg=scene.background.clone(),oldTorch=torch.intensity;
      ambient.intensity=blackout?0:.65;key.intensity=blackout?0:.45;
      if(blackout){scene.fog.density=.38;scene.fog.color.setHex(0x000000);scene.background.setHex(0x000000);torch.intensity=oldTorch*.45;}
      gl.render(scene,camera);
      if(blackout){scene.fog.density=oldFog;scene.fog.color.copy(oldColor);scene.background.copy(oldBg);torch.intensity=oldTorch;}
      return frame;
    }
    return {
      draw, project, aim,
      quality(low) { resolution=low?.66:1; },
      dispose() {
        canvas.removeEventListener('webglcontextlost',lost);
        canvas.removeEventListener('webglcontextrestored',restored);
        environment?.dispose(); dynamic.dispose(); material.dispose(); geometry.dispose();
        shadows.dispose(); shadowGeometry.dispose(); shadowMaterial.dispose(); shadowMap.dispose(); gl.dispose();
      },
    };
  }

  root.BlockMysteryRenderer = {createRenderer};
})(globalThis);
