"""Playwright integration and FPS benchmark. Routes are local fixtures, never public rooms."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
index=(root/'index.html').read_text()
game=(root/'apex-racing.html').read_text()
# Exercise the actual launcher in isolation from chat/auth and other games.
shell='<button id="hubPlayRacing">Play</button><div id="gamesHub"></div>'
shell+=index[index.index('<section id="apexRoot"'):].split('</script>',1)[0]+'</script>'
shell+='<script>window.apexAccount={id:"test-local",name:"Local Pilot"};</script>'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--use-gl=swiftshader','--ignore-gpu-blocklist'])
    p=browser.new_page(viewport={'width':1366,'height':720})
    p.set_default_timeout(25000)
    failures=[]
    p.on('pageerror',lambda e:failures.append(str(e)))
    p.on('console',lambda m:failures.append(m.text[:200]) if m.type=='error' and 'THREE' in m.text else None)
    def route(r):
        if r.request.url.startswith('https://discard.test/'):
            doc=game if 'apex-racing.html' in r.request.url else shell
            r.fulfill(content_type='text/html; charset=utf-8',body=doc)
        else:r.abort()
    p.route('**/*',route)
    p.goto('https://discard.test/')
    p.click('#hubPlayRacing')
    f=p.frame_locator('#apexFrame')
    f.locator('#play').wait_for()
    assert f.locator('#driverName').text_content()=='Local Pilot'
    f.locator('#play').click()
    p.keyboard.down('w')
    p.wait_for_timeout(4000)
    gameframe=p.frames[1]
    stats=gameframe.evaluate('''async()=>{
      const t=performance.now();let frames=0;
      while(performance.now()-t<8000){await new Promise(requestAnimationFrame);frames++}
      const c=document.getElementById('stage'),gl=c.getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');
      return {frames,seconds:(performance.now()-t)/1000,width:c.width,height:c.height,device:e&&gl.getParameter(e.UNMASKED_RENDERER_WEBGL),status:document.getElementById('score').textContent}
    }''')
    p.keyboard.up('w')
    print('Automatic, free roam',json.dumps(stats),round(stats['frames']/stats['seconds'],1),'FPS',flush=True)
    assert int(stats['status'].split(' · ')[1].split()[0])>0
    for key in ['c','c','c','c','h','l','v','r','m','m']:p.keyboard.press(key)
    p.evaluate('document.getElementById("apexRoot").classList.add("db-away")')
    p.evaluate('document.getElementById("apexRoot").classList.remove("db-away")')
    f.locator('#resume').click()
    p.keyboard.press('Escape')
    f.locator('#retry').click()
    f.locator('#hud').wait_for()
    p.keyboard.press('Escape')
    f.locator('#home').click()
    f.locator('#config summary').click()
    f.locator('#panel input[type=checkbox]').last.check()
    assert '9,500' in f.locator('#money').text_content()
    p.reload();p.click('#hubPlayRacing');f.locator('#play').wait_for()
    assert f.locator('#panel input[type=checkbox]').last.is_checked()
    assert not failures,failures
    print('Discard iframe boot, identity, movement, camera controls, pause, tab return and upgrade persistence OK')
