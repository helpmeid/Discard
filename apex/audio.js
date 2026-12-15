let audio,synth,mute=false,lastGear=1;
function enableAudio(){
 if(audio){audio.resume().catch(()=>{});return}
 if(!window.AudioContext)return;
 audio=new AudioContext();
 function channel(src){
  const gain=audio.createGain();gain.gain.value=0;src.connect(gain);gain.connect(audio.destination);src.start();
  return {src,gain:gain.gain};
 }
 function wave(type){const osc=audio.createOscillator();osc.type=type;return channel(osc)}
 const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),samples=buffer.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
 function noise(){const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;return channel(source)}
 synth={motor:wave('triangle'),bass:wave('sine'),turbo:wave('sine'),wind:noise(),tires:noise(),hit:noise(),beep:wave('sine')};
}
function soundFX(type,value=1){
 if(!audio||mute)return;
 const noise=['hit','shift','vent'].includes(type),ch=noise?synth.hit:synth.beep,now=audio.currentTime;
 if(noise)ch.src.playbackRate.value=type==='hit'?.16:1;
 else ch.src.frequency.value=type==='horn'?365:880;
 ch.gain.cancelScheduledValues(now);ch.gain.setValueAtTime(Math.min(.16,value*.045),now);
 ch.gain.exponentialRampToValueAtTime(.0001,now+(type==='horn'?.56:.22));
}
function sound(){
 if(!audio)return;
 const active=!mute&&state==='drive'&&!hidden;
 const p=player,r=p.rpm/8000;
 if(active&&p.gear!==lastGear){soundFX(tune.turbo?'vent':'shift');lastGear=p.gear}
 for(const [key,level,f] of [
  ['motor',.038+r*.036,p.rpm/60*(2+car%4*.5)],['bass',.055,p.rpm/60*(1+car%3*.1)],
  ['turbo',tune.turbo?r*.015:0,500+1600*r],['tires',p.speed>4?clamp(p.skid-.42,0,1)*.065:0,1.7],
  ['wind',.002+.022*p.speed/80,.38+p.speed/120]]){
  const {src,gain}=synth[key];
  (src.frequency||src.playbackRate).setTargetAtTime(f,audio.currentTime,.044);
  gain.setTargetAtTime(active?level:0,audio.currentTime,.03);
 }
}
