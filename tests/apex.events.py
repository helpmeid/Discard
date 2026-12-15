"""Run each mode through retry and finish in a local browser fixture."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
page=(Path(__file__).resolve().parents[1]/'apex-racing.html').read_text()
check="""
window.checkEvents=()=>{
 function verify(ok,label){if(!ok)throw Error(label)}
 for(let i=0;i<courses.length;i++){
  mode=i;choose(i);start();pause();start();
  verify(traffic.length===(i===0?12:0),'traffic on retry');
  verify(opponents.length===[0,3,3,1,0,0][i],'opponents on retry');
  if(!i){
   relocate(player,-480,160,0,ground);service();
   verify(state==='garage'&&$('config').querySelector('details').open,'workshop');
   continue;
  }
  clock=10;
  if(event.duration){clock=event.duration;player.score=220;eventTick(fixed)}
  else for(let lap=0;lap<event.laps;lap++)for(const [x,z] of event.path){
   relocate(player,x,z,0,ground);clock+=5;eventTick(fixed);
  }
  verify(state==='finish'&&profile.best[i]>0,'finish '+i);
  garage();
 }
 return true;
};
"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--use-gl=swiftshader','--ignore-gpu-blocklist'])
    p=b.new_page()
    p.set_content(page.replace('boot().catch(reportError);',check+'boot().catch(reportError);'))
    p.wait_for_selector('#play')
    assert p.evaluate('window.checkEvents()')
    print('All six retries, workshop, gates, laps, drift timer and best records passed')
