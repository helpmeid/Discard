"""Exercise two game instances with a local Peer-compatible transport, without an account."""
import os
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--use-gl=swiftshader","--ignore-gpu-blocklist"])
 p=b.new_page(viewport={'width':1280,'height':480})
 p.set_default_timeout(30000)
 p.on('pageerror',lambda e:print('ERROR',e))
 root=Path(__file__).resolve().parents[1]
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content('''<script>
 const peers={}; class E{
 constructor(){this.f={}}
 on(k,f){this.f[k]=f}
 send(o){setTimeout(()=>this.r.f.data({...o}),0)}
 }
 class Peer extends E{
 constructor(name){super();if(typeof name==='string')peers[name]=this;setTimeout(()=>this.f.open(),0)}
 connect(name){const a=new E(),b=new E();a.r=b;b.r=a;setTimeout(()=>{peers[name].f.connection(b);a.open=b.open=true;a.f.open();b.f.open()},10);return a}
 destroy(){}
 }
 window.Peer=Peer;window.apexAccount={id:'tester',name:'Pilot',friends:()=>[{id:'p2',name:'Second user'}],invite:()=>true};
 </script><iframe width=600 height=440></iframe><iframe width=600 height=440></iframe>''')
 p.evaluate('doc=>document.querySelectorAll("iframe").forEach(f=>f.srcdoc=doc)',(root/'apex-racing.html').read_text().replace('boot().catch(reportError);','window.otherCar=()=>friend?.z;boot().catch(reportError);'))
 a,b=p.frames[1:]
 a.wait_for_selector('#play');b.wait_for_selector('#play')
 a.click('#host')
 a.wait_for_function("document.getElementById('network').textContent.includes('Share room')")
 code=a.locator('#network').inner_text().split()[-1]
 assert len(code)==5 and code.isalpha()
 a.click('#invite')
 b.fill('#code',code);b.click('#join')
 a.wait_for_function("!document.getElementById('play').disabled")
 a.click('#play')
 b.wait_for_selector('#hud')
 print(a.locator('#score').text_content(),b.locator('#score').text_content(),flush=True)
 a.locator('#stage').focus();p.keyboard.down('w');p.wait_for_timeout(2500);p.keyboard.up('w')
 print('two local room clients',a.locator('#score').text_content(),b.locator('#score').text_content(),flush=True)
 b.wait_for_function('window.otherCar() < -1')
 assert not errors,errors
 print('Remote car moved',b.evaluate('window.otherCar()'))
