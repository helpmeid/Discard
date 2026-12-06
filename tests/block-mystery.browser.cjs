/*
 * Serve the repository on port 3000, then run node tests/block-mystery.browser.cjs.
 * BM_CHROMIUM points to a system Chromium. BM_LIVE_NETWORK=1 uses public PeerJS
 * and real WebRTC. The default controls delivery across separate browser contexts.
 */
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const base = process.env.BM_URL || 'http://127.0.0.1:3000/';
const live = process.env.BM_LIVE_NETWORK === '1';
const peers = new Map();
let nextPeer = 0;

async function controlledPeers(page) {
  await page.exposeBinding('bmRelay',async ({page:source},{op,from,to,key,value})=>{
    const registered = peers.get(from);
    if(op==='register') {
      if(registered) return false;
      peers.set(from,source);
      return true;
    }
    if(op==='unregister') {
      peers.delete(from);
      return true;
    }
    const target=peers.get(to);
    if(!target || target.isClosed()) return false;
    await target.evaluate(packet=>window.bmReceive(packet),{op,from,to,key,value});
    return true;
  });
  await page.evaluate(prefix=>{
    const peers = new Map();
    class Emitter {
      events = new Map();
      on(key,fn) {
        if(!this.events.has(key)) this.events.set(key,[]);
        this.events.get(key).push(fn);
      }
      emit(key,value) { for(const fn of this.events.get(key)||[]) fn(value); }
    }
    class Connection extends Emitter {
      open = false;
      dataChannel = {bufferedAmount:0};
      constructor(owner,peer,key,metadata) {
        super();
        Object.assign(this,{owner,peer,key,metadata});
      }
      send(value) {
        void window.bmRelay({op:'data',from:this.owner.id,to:this.peer,key:this.key,value:JSON.parse(JSON.stringify(value))});
      }
      close(remote=false) {
        if(!this.open) return;
        this.open=false;
        if(!remote) void window.bmRelay({op:'close',from:this.owner.id,to:this.peer,key:this.key});
        this.emit('close');
      }
    }
    window.Peer=class extends Emitter {
      constructor(id) {
        super();
        this.id=typeof id==='string' ? id : prefix+'-'+crypto.randomUUID();
        this.connections=new Map();
        this.destroyed=false;
        peers.set(this.id,this);
        void (async()=>{
          const ok=await window.bmRelay({op:'register',from:this.id});
          if(this.destroyed) return;
          if(ok) this.emit('open',this.id);
          else this.emit('error',{type:'unavailable-id'});
        })();
      }
      connect(peer, options) {
        const key=crypto.randomUUID(), conn=new Connection(this,peer,key,options.metadata);
        this.connections.set(key,conn);
        void (async()=>{
          if(await window.bmRelay({op:'connect',from:this.id,to:peer,key,value:options.metadata})) {
            conn.open=true;
            conn.emit('open');
          } else this.emit('error',{type:'peer-unavailable'});
        })();
        return conn;
      }
      destroy() {
        this.destroyed=true;
        for(const conn of this.connections.values()) conn.close();
        peers.delete(this.id);
        void window.bmRelay({op:'unregister',from:this.id});
      }
    };
    window.bmReceive=({op,from,to,key,value})=>{
      const peer=peers.get(to);
      if(!peer) return;
      if(op==='connect') {
        const conn=new Connection(peer,from,key,value);
        peer.connections.set(key,conn);
        peer.emit('connection',conn);
        conn.open=true;
        conn.emit('open');
      }
      if(op==='data') peer.connections.get(key)?.emit('data',value);
      if(op==='close') peer.connections.get(key)?.close(true);
    };
  },'test-'+ ++nextPeer);
}

async function profile(browser, name, mobile, errors) {
  const context=await browser.newContext({
    ignoreHTTPSErrors:true,
    ...(mobile ? {viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:2} :
      {viewport:{width:1140,height:720}}),
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(name+': '+error.message));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Add profile'}).click();
  await page.locator('#username').fill(name.toLowerCase()+'_test');
  await page.locator('#displayName').fill(name);
  await page.getByRole('button',{name:'Create profile'}).click();
  await page.locator('#updateLogClose').click();
  await page.evaluate(()=>{
    // Record actual inputs and frames while delegating to production code.
    window.bmInputs=[];
    window.bmViews=[];
    const prototype=BlockMysteryCore.Match.prototype, input=prototype.input, startRound=prototype.startRound;
    prototype.startRound=function () {
      startRound.call(this);
      if(this.phase!=='play') return;
      // Keep the camera and rejoin assertions independent of randomized combat.
      const killer=this.players.find(player=>player.role==='Murderer');
      const bot=this.players.find(player=>player.bot && player.role==='Innocent');
      if(killer && !killer.bot && bot) [killer.role,bot.role]=[bot.role,killer.role];
      this.armedAt=this.time+25;
    };
    prototype.input=function (id,command) {
      if(command.x || command.z || command.jump || command.attack) window.bmInputs.push({id,...command});
      return input.call(this,id,command);
    };
    const create=BlockMysteryRenderer.createRenderer;
    BlockMysteryRenderer.createRenderer=(T,canvas)=>{
      const renderer=create(T,canvas), draw=renderer.draw;
      renderer.draw=(view,...rest)=>{
        if(view?.phase==='play') {
          const me=rest[0], p=view.players.find(player=>player.id===me);
          window.bmViews.push({map:view.map,players:view.players.length,alive:p?.alive,x:p?.x,z:p?.z,width:canvas.width,height:canvas.height,yaw:rest[2].yaw,zoom:rest[2].zoom});
          if(window.bmViews.length>500) window.bmViews.shift();
        }
        return draw(view,...rest);
      };
      return renderer;
    };
  });
  if(!live) await controlledPeers(page);
  await openGame(page,mobile);
  return page;
}

async function openGame(page,mobile) {
  if(mobile) await page.locator('#discardMobileNav [data-page=Games]').click();
  else await page.locator('#gamesToggle').click();
  await page.getByRole('button',{name:'Play Block Mystery'}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#blockMysteryRoot button')].some(b=>b.textContent==='Play Solo'&&!b.disabled));
}

async function seat(page, code) {
  await page.getByRole('textbox',{name:'Five-letter lobby code'}).fill(code.toLowerCase());
  await page.getByRole('button',{name:'Join Lobby'}).click();
}

async function capacity(host,guest,code) {
  const outcomes=await guest.evaluate(async code=>{
    window.extraRooms=[];
    const openSeat=index=>new Promise(resolve=>{
      let seat;
      seat=new BlockMysteryNet.Room({
        code,host:false,config:{iceServers:[]},Peer,
        onJoin:host=>seat.send(host,{type:'join',name:'Seat '+index,look:{}}),
        onMessage:(id,data)=>{
          if(data.type==='joined') {
            seat.accept();
            window.extraRooms.push(seat);
            resolve('joined');
          }
          if(data.type==='reject') {
            seat.close();
            resolve('full');
          }
        },
        onState:()=>{},onError:message=>resolve(message),
      });
    });
    const outcomes=[];
    for(let i=1;i<=11;i++) outcomes.push(await openSeat(i));
    return outcomes;
  },code);
  assert.deepEqual(outcomes,[...Array(10).fill('joined'),'full']);
  await host.getByText('12/12 players',{exact:false}).waitFor();
  await guest.evaluate(()=>{for(const room of window.extraRooms) room.close();});
  await host.getByText('2/12 players',{exact:false}).waitFor();
}

async function touchMovement(page) {
  const session=await page.context().newCDPSession(page);
  const stick=await page.locator('.bm-stick').boundingBox();
  assert.ok(stick);
  const point={x:Math.round(stick.x+stick.width/2),y:Math.round(stick.y+stick.height*.2),id:1};
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await page.waitForTimeout(350);
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const aim=await page.locator('.bm-canvas').boundingBox();
  const look={x:Math.round(aim.x+aim.width*.67),y:Math.round(aim.y+aim.height*.52),id:2};
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[look]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...look,x:look.x+36}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const oldZoom=await page.evaluate(()=>bmViews.at(-1).zoom);
  const other={x:look.x-35,y:look.y-40,id:3};
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[look,other]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...look,x:look.x+42},{...other,x:other.x-34}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(value=>bmViews.at(-1)?.zoom<value,oldZoom);
  await page.getByRole('button',{name:'Jump',exact:true}).tap();
  await session.detach();
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.BM_CHROMIUM || undefined,
    args:['--no-sandbox','--enable-unsafe-swiftshader'],
  });
  const errors=[];
  try {
    const host=await profile(browser,'Host',false,errors);
    await host.getByRole('button',{name:'Locker'}).click();
    await host.getByLabel('Hair',{exact:true}).selectOption({label:'Rose bob'});
    await host.getByLabel('Knife skin').selectOption({label:'Frost Shard'});
    await host.getByLabel('Gun skin').selectOption({label:'Copperline'});
    await host.getByLabel('Weapon effect').selectOption({label:'Ice Crystals'});
    const low=host.getByLabel('Low graphics');
    if(!(await low.isChecked())) await low.check();
    await host.getByRole('button',{name:'Return to Games'}).click();
    await host.getByRole('button',{name:'Play Block Mystery'}).click();
    await host.getByRole('button',{name:'Locker'}).click();
    assert.equal(await host.getByLabel('Hair',{exact:true}).inputValue(),'4');
    assert.equal(await host.getByLabel('Weapon effect').inputValue(),'2');
    await host.getByRole('button',{name:'Back',exact:true}).click();
    await host.getByRole('button',{name:'Map Catalog'}).click();
    assert.equal(await host.locator('.bm-catalog li').count(),42);
    await host.getByRole('button',{name:'Back',exact:true}).click();

    const guest=await profile(browser,'Guest',true,errors);
    await host.getByRole('button',{name:'Host Lobby'}).click();
    await host.getByRole('button',{name:'Copy Code'}).waitFor({timeout:18000});
    const code=await host.locator('.bm-room-code').innerText();
    assert.match(code,/^[A-Z]{5}$/);
    await seat(guest,code);
    await host.getByText('2/12 players',{exact:false}).waitFor({timeout:18000});
    await guest.getByText('Host',{exact:true}).waitFor();
    if (!live) await capacity(host,guest,code);

    const fill=host.getByLabel('Fill empty seats with NPCs');
    await fill.uncheck();
    assert.ok(await host.getByRole('button',{name:'Start Rounds'}).isDisabled());
    await fill.check();
    await host.getByRole('button',{name:'Start Rounds'}).click();
    const mapName=await guest.locator('.bm-ballot button').first().locator('span').first().evaluate(node=>node.firstChild.textContent);
    await guest.locator('.bm-ballot button').first().tap();
    await host.getByText('1 vote',{exact:true}).waitFor();
    await guest.locator('.bm-live-top').getByText(mapName,{exact:true}).waitFor({timeout:35000});
    await guest.locator('.bm-live-top').getByText(/^(Innocent|Murderer|Sheriff)$/).waitFor();
    await host.waitForFunction(()=>bmViews.at(-1)?.players===12 && bmViews.at(-1)?.width<900);
    await guest.waitForFunction(()=>bmViews.at(-1)?.players===12);

    await host.bringToFront();
    const canvas=host.locator('.bm-canvas');
    await canvas.focus();
    const box=await canvas.boundingBox();
    const start=await host.evaluate(()=>bmViews.at(-1));
    await host.mouse.move(box.x+box.width*.41,box.y+box.height*.45);
    await host.mouse.down({button:'right'});
    await host.mouse.move(box.x+box.width*.56,box.y+box.height*.47,{steps:6});
    await host.mouse.up({button:'right'});
    await host.waitForFunction(yaw=>Math.abs(bmViews.at(-1)?.yaw-yaw)>.13,start.yaw);
    await host.mouse.wheel(0,-130);
    await host.waitForFunction(zoom=>bmViews.at(-1)?.zoom<zoom,start.zoom);
    await host.keyboard.press('Shift');
    await host.locator('.bm-camera-toggle[aria-pressed="true"]').waitFor();
    await host.keyboard.press('Shift');
    await host.locator('.bm-camera-toggle[aria-pressed="false"]').waitFor();
    for(let i=0;i<8;i++) await host.keyboard.press('KeyI');
    await host.waitForFunction(()=>bmViews.at(-1)?.zoom<.75);
    await host.keyboard.press('KeyO');
    await host.waitForFunction(()=>bmViews.at(-1)?.zoom>=.75);
    await host.keyboard.down('KeyW');
    await host.waitForFunction(()=>bmInputs.some(p=>p.id==='local' && p.z>0));
    await host.keyboard.up('KeyW');
    await guest.bringToFront();
    await touchMovement(guest);
    await host.waitForFunction(()=>bmInputs.some(p=>p.id!=='local' && p.z>.5) && bmInputs.some(p=>p.id!=='local' && p.jump));

    await guest.getByRole('button',{name:'Return to Games'}).tap();
    await guest.getByRole('button',{name:'Play Block Mystery'}).tap();
    await guest.waitForFunction(()=>[...document.querySelectorAll('#blockMysteryRoot button')].some(b=>b.textContent==='Join Lobby'&&!b.disabled));
    await seat(guest,code);
    await guest.getByText('Spectating · You’ll join the next round.',{exact:true}).waitFor({timeout:18000});
    const first=await guest.locator('.bm-spectate .bm-pill').innerText();
    await guest.getByRole('button',{name:'Next player'}).tap();
    assert.notEqual(await guest.locator('.bm-spectate .bm-pill').innerText(),first);

    await host.getByRole('button',{name:'Return to Games'}).click();
    await guest.getByText(/The host closed the lobby|The connection to the host ended/).waitFor();
    await host.getByRole('button',{name:'Play Block Mystery'}).click();
    await host.getByRole('button',{name:'Play Solo'}).click();
    await host.getByRole('heading',{name:'Vote for a Map'}).waitFor();
    await host.getByRole('button',{name:'Return to Games'}).click();
    for (const [id,launcher,root] of [['tetris','#hubPlayTetris','#tetRoot'],['blockblast','#hubPlayBlockBlast','#bbRoot'],['deadzone','#hubPlayDeadZone','#deadZoneRoot']]) {
      await host.locator(launcher).click();
      await host.locator(root).waitFor();
      await host.waitForFunction(id=>window.discardBrowserTabs.activeTab()===id,id);
      await host.locator('#discardBrowser .db-new[aria-label=Games]').click();
      await host.locator(root).waitFor({state:'hidden'});
    }
    assert.deepEqual(errors,[]);
    console.log('Games entry, locker persistence, 42 maps, lobby join and capacity, voting, rendering, keyboard, touch, late spectating, host departure, solo entry, and existing game launchers passed ('+(live?'public PeerJS/WebRTC':'controlled multiplayer transport')+').');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
