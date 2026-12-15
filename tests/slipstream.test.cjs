// Run with Node 22+. Use the real page script, including mesh decompression
// and rasterization. Stub only the browser and the final canvas compositor.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = name => fs.readFileSync(__dirname + '/../' + name, 'utf8');
const page = read('apex-racing.html');
const hub = read('index.html');
assert(hub.includes(page.match(/name="apex-build" content="[^"]+"/)[0]));
assert(hub.includes('Play Slipstream'));
const noop = () => {};
const context = new Proxy({
  createImageData: (w,h) => ({data: new Uint8ClampedArray(w*h*4)}),
  createLinearGradient: () => ({addColorStop:noop}),
  putImageData: image => assert(image.data.some(n=>n>0))
}, {get:(obj,k)=>obj[k]??noop});
function element(){
  return {style:{}, children:[], append(b){this.children.push(b)}, setAttribute:noop,
    selectedIndex:0, selectedOptions:[{text:'Test'}], focus:noop, getContext:()=>context};
}
const nodes = {};
const sandbox = vm.createContext({
  document:{getElementById:id=>nodes[id]??=element(),createElement:element,addEventListener:noop,querySelectorAll:()=>[]},
  innerWidth:1366,innerHeight:690, Blob,Response,DecompressionStream,atob,
  addEventListener:noop,requestAnimationFrame:noop,focus:noop,clearTimeout,assert
});
sandbox.window=sandbox.parent=sandbox;
const run = code => vm.runInContext(code,sandbox);
run(page.split('<script>')[1].split('</script>')[0]).then(()=>{
  run(`
    assert.equal(state,'menu');
    assert.equal(meshes.length,4);
    for(car=0;car<4;car++) {
      refresh();
      assert(meshes[car].length>10);
    }
    car=0;
    assert.equal(mode,3);
    start();
    const advance=n=>{for(let i=0;i<n;i++)tick(1/120)};
    keys.add('w');advance(240);
    assert(player.vz>10&&player.z>-305);
    keys.add('d');advance(60);
    assert(player.heading>.05&&player.vx>0);
    keys.add(' ');advance(85);
    assert(Math.abs(player.slip)>2&&player.drift>0);
    coast();
    recover();keys.clear();keys.add('s');advance(120);
    assert(player.vz<0&&player.reverse);
    recover();keys.clear();
    Object.assign(player,{x:-180,z:25,vz:26});
    advance(108);
    assert(player.air&&player.y>3.5);
    advance(260);
    assert(!player.air&&player.y===0);
    Object.assign(player,{x:-180,z:49,vz:-17});
    advance(40);
    assert(player.z>44&&player.y===0&&player.vz>=0);
    recover();
    Object.assign(player,{x:-10,z:25,vx:-28});
    advance(45);
    assert(player.x>-16&&player.vx>=0);
    home();
    for(route=0;route<3;route++){
      for(mode=0;mode<3;mode++){
        start();
        assert.equal(field.length,mode===0?6:1);
        keys.add('w');
        keys.add('shift');
        for(let i=0;i<480;i++)tick(1/90);
        assert(player.v>0 && player.tank<1);
        road();
        pause();
        assert.equal(state,'paused');
        $('resume').onclick();
        assert.equal(state,'race');
        player.m=lengthM()-.01;
        tick(1/90);
        assert.equal(state,mode===2?'race':'finish');
        if(mode!==2)assert(best[route+'-'+mode]>0);
        home();
      }
    }
  `);
  console.log('Slipstream passed all car, route and mode checks');
});
