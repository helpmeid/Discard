(()=>{
'use strict';
const SHAPES=[[[0,0]],[[0,0],[1,0]],[[0,0],[0,1]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0],[4,0]],[[0,0],[0,1],[0,2],[0,3],[0,4]],[[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],[[0,0],[1,0],[2,0],[0,1]],[[0,0],[1,0],[2,0],[2,1]],[[0,0],[0,1],[1,1],[2,1]],[[2,0],[0,1],[1,1],[2,1]],[[0,0],[1,0],[0,1]],[[0,0],[1,0],[1,1]],[[0,0],[0,1],[1,1]],[[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[1,1]],[[1,0],[0,1],[1,1],[2,1]],[[0,0],[1,0],[1,1],[2,1]],[[1,0],[2,0],[0,1],[1,1]],[[0,0],[1,0],[0,1],[1,1],[0,2],[1,2]]];
const LEGACY_RULES = 1;
const SCORING_RULES = 2;
let matchRules = SCORING_RULES;
let guestEpoch = 0, lastGuestRequest = 0, rejectedGuestRequest = 0;
const guestPending = new Map();
const COLORS=['#37c4fb','#9878ff','#ffd05b','#ff6b99','#52e6bd','#699bff'];
const $=id=>document.getElementById('bb'+id), net=()=>window.bbNetwork||{};
const localHand=()=>mode==='solo'||host?0:1;
const chosen=()=>hands[localHand()];
const pieceKey=piece=>piece?piece.color+':'+piece.cells.map(([x,y])=>x+','+y).join(';'):'';
let invitePicker=false,dragPointerType='mouse',misses=0,scoreFrame=0;
let reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
try{const p=JSON.parse(localStorage.getItem('discard-bb-settings'));if(p){reduced=!!p.reduced;}}catch{}
function settings(){try{localStorage.setItem('discard-bb-settings',JSON.stringify({reduced}))}catch{}root?.classList.toggle('bb-reduced',reduced);}
function comboStep(lines){if(lines){combo=combo+1;misses=0;}else if(combo&&++misses>=4){combo=0;misses=0;}return combo;}
function countScore(){const el=$('Score');if(!el||el.dataset.value===String(score))return;cancelAnimationFrame(scoreFrame);const from=Number(el.textContent.replace(/[^0-9]/g,''))||0,to=score,start=performance.now();el.dataset.value=String(to);const frame=now=>{if(!el.isConnected)return;const t=reduced?1:Math.min(1,(now-start)/450);el.textContent=Math.round(from+(to-from)*(1-Math.pow(1-t,3))).toLocaleString();if(t<1)scoreFrame=requestAnimationFrame(frame)};scoreFrame=requestAnimationFrame(frame);}
let root,screen='menu',mode='solo',size=8,board=[],hands=[[],[]],score=0,best=0,combo=0,selected=-1,room='',host=false,peer='',session='',deadline=0,tick=null,playing=false,waiting=false,over=false,otherScore=0,otherBoard=[],seq=0,lastSeq=-1,guestSeq=0,drag=null,returnTimer=null,chatOpen=false,chatLines=[],statusText='',resultsShown=false;
const make=()=>({cells:(Math.random()<.12?SHAPES[0]:SHAPES[1+(Math.random()*(SHAPES.length-1)|0)]).map(x=>x.slice()),color:COLORS[Math.random()*COLORS.length|0]});
// Plan a playable three-piece tray against a copy of the current board.
// Prefer perfect clears, then line clears, then moves that set up near-full lines.
function deal(){
 const hand=[],sim=board.slice();
 if(sim.length!==size*size)return [make(),make(),make()];
 for(let slot=0;slot<3;slot++){
  const candidates=[];
  for(const cells of SHAPES){
   const piece={cells,color:COLORS[0]};
   let best=null,bestValue=-Infinity;
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    if(!placeOK(piece,x,y,sim,size))continue;
    const next=sim.slice(),result=tally(piece,x,y,next,size);
    const value=result.lines*8-next.filter(Boolean).length*.3+Math.random()*5;
    if(value>bestValue){bestValue=value;best={cells,next,value:bestValue};}
   }
   if(best)candidates.push(best);
  }
  if(!candidates.length){hand.push(make());continue;}
  const varied=candidates.filter(p=>p.cells.length>=2&&p.cells.length<=4);
  const pool=varied.length&&Math.random()<.65?varied:candidates;
  pool.sort((a,b)=>b.value-a.value);
  const pick=Math.random()<.65?pool[Math.random()*Math.min(4,pool.length)|0]:pool[Math.random()*pool.length|0];
  hand.push({cells:pick.cells.map(c=>c.slice()),color:COLORS[Math.random()*COLORS.length|0]});
  sim.splice(0,sim.length,...pick.next);
 }
 return hand;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timerText=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const send=(to,p)=>to&&net().send?.(to,{...p,room,session});
function stopTimers(){if(tick)clearInterval(tick);if(returnTimer)clearTimeout(returnTimer);tick=null;returnTimer=null;}
const SOLO_SAVE_KEY='discard-block-blast-solo-v2';
function readSoloSave(){
 try{
  const data=JSON.parse(localStorage.getItem(SOLO_SAVE_KEY)||'null');
  if(!data||![2,3].includes(data.v)||!Array.isArray(data.board)||data.board.length!==64||!Array.isArray(data.hand)||data.hand.length!==3)return null;
  if(!data.board.every(c=>c===''||COLORS.includes(c)))return null;
  if(!data.hand.every(p=>p===null||p&&COLORS.includes(p.color)&&Array.isArray(p.cells)&&p.cells.length>=1&&p.cells.length<=9&&p.cells.every(c=>Array.isArray(c)&&c.length===2&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=4))))return null;
  const n=Number(data.score),comboN=Number(data.combo);
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(comboN)||comboN<0||!Number.isInteger(data.misses??0)||(data.misses??0)<0||(data.misses??0)>3)return null;
  if(data.hand.every(p=>!p)||!possible(data.board,data.hand,8))return null;
  if(!data.hand.every(p=>!p||SHAPES.some(shape=>JSON.stringify(shape)===JSON.stringify(p.cells))))return null;
  return {board:data.board,hand:data.hand,score:n,combo:comboN,misses:data.misses||0};
 }catch{return null;}
}
function saveSolo(){
 if(mode!=='solo'||over||!playing)return;
 try{localStorage.setItem(SOLO_SAVE_KEY,JSON.stringify({v:3,board:board.slice(),hand:hands[0],score,combo,misses}))}catch{}
}
function clearSoloSave(){try{localStorage.removeItem(SOLO_SAVE_KEY)}catch{}}
function beginSolo(fromSave=false){
 mode='solo';host=true;size=8;peer='';room='';session='';
 const saved=fromSave?readSoloSave():null;
 if(!fromSave)clearSoloSave();
 stateReset();
 if(saved){board=saved.board.slice();hands[0]=saved.hand.map(p=>p?{cells:p.cells.map(c=>c.slice()),color:p.color}:null);score=saved.score;combo=saved.combo;misses=saved.misses;}
 screen='game';playing=true;saveSolo();render();
}
function showSoloChoice(){screen=readSoloSave()?'solo-choice':'game';if(screen==='solo-choice')render();else beginSolo(false)}
let localDone=false, rivalDone=false;
function stateReset(){matchRules=SCORING_RULES;guestEpoch=lastGuestRequest=rejectedGuestRequest=guestSeq=0;guestPending.clear();localDone=false;rivalDone=false;stopTimers();board=Array(size*size).fill('');hands=[deal(),deal()];score=0;combo=0;misses=0;selected=-1;over=false;playing=mode==='solo';otherScore=0;otherBoard=[];lastSeq=-1;seq=0;resultsShown=false;statusText='';}
function placeOK(piece,x,y,grid=board,n=size){return !!piece&&piece.cells.every(([dx,dy])=>x+dx>=0&&x+dx<n&&y+dy>=0&&y+dy<n&&!grid[(y+dy)*n+x+dx]);}
function possible(grid,hand,n){return hand.some(p=>p&&Array.from({length:n*n},(_,i)=>placeOK(p,i%n,Math.floor(i/n),grid,n)).some(Boolean));}
function teamRecordKey(){return 'discard-bb-team-best:'+encodeURIComponent(net().id||'local');}
function readTeamBest(){try{const r=JSON.parse(localStorage.getItem(teamRecordKey()));if(r&&Number.isSafeInteger(r.score)&&r.score>0&&typeof r.name==='string')return r;}catch{}return {score:0,name:''};}
function recordTeamBest(){if(!peer||!session||screen!=='game'||!['duo','separate'].includes(mode))return;const total=mode==='duo'?score:score+otherScore;if(!Number.isSafeInteger(total)||total<=readTeamBest().score)return;const name=String((net().friendList||[]).find(f=>f.id===peer)?.name||peer);try{localStorage.setItem(teamRecordKey(),JSON.stringify({score:total,name}));}catch{}}
function teamBestText(){const r=readTeamBest();return r.score.toLocaleString()+(r.name?' · '+r.name:'');}
function renderTeamBest(){recordTeamBest();const el=$('TeamBest');if(el)el.textContent=teamBestText();}
function persistBest(){recordTeamBest();if(mode!=='solo')return;if(score>best){best=score;try{localStorage.setItem('discard-block-puzzle-best',String(best))}catch{}}}
function tally(piece,x,y,grid,n){piece.cells.forEach(([dx,dy])=>grid[(y+dy)*n+x+dx]=piece.color);let rows=[],cols=[],cleared=new Set();for(let k=0;k<n;k++){if(grid.slice(k*n,(k+1)*n).every(Boolean))rows.push(k);if(Array.from({length:n},(_,r)=>grid[r*n+k]).every(Boolean))cols.push(k);}rows.forEach(r=>{for(let c=0;c<n;c++)cleared.add(r*n+c)});cols.forEach(c=>{for(let r=0;r<n;r++)cleared.add(r*n+c)});cleared.forEach(i=>grid[i]='');return {lines:rows.length+cols.length,cleared:[...cleared],intersections:rows.flatMap(r=>cols.map(c=>r*n+c)),perfect:cleared.size>0&&grid.every(c=>!c)};}
function burst(indexes,amount){let el=$('Particles'),rect=$('Board')?.getBoundingClientRect();if(!el||!rect||reduced)return;const unit=rect.width/size;const points=indexes.length?indexes:[Math.floor(Math.random()*size*size)];points.slice(0,35).forEach((idx,i)=>{let particle=document.createElement('span');particle.className='bb-particle';let x=(idx%size+.5)*unit,y=(Math.floor(idx/size)+.5)*unit;particle.style.cssText='left:'+x+'px;top:'+y+'px;--dx:'+((Math.random()-.5)*115)+'px;--dy:'+(-25-Math.random()*120)+'px;--p:'+COLORS[i%COLORS.length];el.appendChild(particle);setTimeout(()=>particle.remove(),850)});if(amount>0){let pop=document.createElement('div');pop.className='bb-float';pop.style.left='50%';pop.style.top='40%';pop.textContent='+'+amount;el.appendChild(pop);setTimeout(()=>pop.remove(),1000)}}
let flashTimer;
function flash(message, result){
 const el=$('Flash');if(!el)return;
 clearTimeout(flashTimer);
 el.getAnimations?.().forEach(animation=>animation.cancel());
 const label=document.createElement('span');label.className='bb-clear-label';label.textContent=message;
 el.replaceChildren(label);
 if(result){
  const points=document.createElement('strong');points.className='bb-clear-points';points.textContent='+'+result.earned.toLocaleString();
  const streak=document.createElement('span');streak.className='bb-clear-streak';streak.textContent='Combo ×'+combo;
  label.textContent=result.perfect?'BOARD CLEAR':'COMBO'; streak.textContent='×'+combo; el.append(streak);
 }
 el.dataset.perfect=String(Boolean(result?.perfect));
 if(result){label.style.fontSize='clamp(28px,6vw,64px)';label.style.display='block';const multiplier=el.querySelector('.bb-clear-streak');multiplier.style.fontSize='clamp(32px,7vw,76px)';multiplier.style.display='block';}
 el.classList.add('show');
 if(!reduced&&el.animate)el.animate([{opacity:0,transform:'translateY(8px) scale(.92)'},{opacity:1,transform:'translateY(0) scale(1)',offset:.18},{opacity:1,offset:.75},{opacity:0,transform:'translateY(-11px)'}],{duration:1100});
 flashTimer=setTimeout(()=>el.classList.remove('show'),1100);
}
function celebrate(r){
 const tier=Math.min(6,r.lines),labels=['','NICE CLEAR','DOUBLE BLAST','TRIPLE BLAST','QUAD BLAST','MEGA BLAST','LEGENDARY BLAST'];
 flash(r.perfect?'Perfect clear':labels[tier],r);
 const el=$('Particles');if(!el)return;el.dataset.tier=tier;el.dataset.combo=combo>=6?'legend':combo>=3?'fire':'glow';
 burst(r.cleared,r.earned);if(r.perfect){const b=$('Board');if(b){b.dataset.texture=String((Number(b.dataset.texture||0)%8)+1);$('Hand')?.setAttribute('data-texture',b.dataset.texture);if(!reduced){b.animate?.([{filter:'brightness(1.65)',transform:'scale(.985)'},{filter:'brightness(1)',transform:'scale(1)'}],{duration:480,easing:'ease-out'});}if(!reduced){const pulse=document.createElement('div');pulse.className='bb-perfect-pulse';el.appendChild(pulse);setTimeout(()=>pulse.remove(),950);}}}if(reduced)return;
 r.cleared.forEach(i=>{const p=document.createElement('span'),cell=$('Board')?.children[i];if(!cell)return;const a=cell.getBoundingClientRect(),b=el.getBoundingClientRect();p.className='bb-clear-tile'+(r.intersections.includes(i)?' bb-intersection':'');p.style.cssText='left:'+(a.left-b.left)+'px;top:'+(a.top-b.top)+'px;width:'+a.width+'px;height:'+a.height+'px';el.appendChild(p);setTimeout(()=>p.remove(),700)});
}
function scorePlacement(blocks, result, streak, rules = SCORING_RULES) {
 const cleared = result.cleared.length;
 const linePower = result.lines * result.lines;
 if(rules===LEGACY_RULES) return Math.round((cleared*10+10*linePower)*(streak>0?1.1:1))+(result.perfect?300:0);
 const lineValue = 28*cleared+180*linePower;
 const base = blocks*20+lineValue;
 return Math.round(base*(streak>0?1.1:1))+(result.perfect?4500:0);
}
function applyPiece(which,index,x,y){const hand=hands[which],piece=hand[index];if(!playing||over||!placeOK(piece,x,y))return false;let r=tally(piece,x,y,board,size);
 comboStep(r.lines);r.earned=scorePlacement(piece.cells.length,r,combo,matchRules);score+=r.earned;

 hand[index]=null;if(hand.every(p=>!p)){
  hands[which]=deal();
  if(mode==='duo'&&which===1)guestEpoch++;
 }if(which===localHand())selected=-1;persistBest();if(mode==='solo')saveSolo();if(mode==='solo'&&!possible(board,hands[0],size))lose();if(mode==='duo'&&!possible(board,hands[0],size)&&!possible(board,hands[1],size))lose();if((mode==='versus'||mode==='separate')&&!possible(board,hands[which],size))lose();const partnerMove=mode==='duo'&&which!==localHand();renderGame(false,partnerMove);if(r.lines&&!(partnerMove&&drag))celebrate(r);return true;}
function lose(){
 if(over)return;
 if((mode==='versus'||mode==='separate')){
   localDone=true;
   playing=false;
   sendRivalState('bb-end');
   if(rivalDone)finishVersus();
   else flash('Out of moves · waiting for your rival');
   return;
 }
 if(mode==='solo')clearSoloSave();over=true;playing=false;stopTimers();if(mode!=='solo'&&peer)send(peer,{t:'bb-end',score,otherScore,reason:'lost'});const message=mode==='duo'?'No more moves — you lost!':(mode==='versus'||mode==='separate')?'You lost!':'You lost!';showLoss(message);}
function showLoss(message){screen='game';render();const e=$('Overlay');if(e){e.classList.add('visible');e.innerHTML='<div class="bb-result"><div class="bb-result-icon">💔</div><h2>'+esc(message)+'</h2><p>Going back to main menu…</p><div class="bb-result-score">'+score.toLocaleString()+' points</div></div>';}returnTimer=setTimeout(()=>openMenu(),2600);}
function finishVersus(rivalLeft=false){
 if(over)return;
 const message=mode==='separate'?'Team score: '+(score+otherScore).toLocaleString():rivalLeft?'Your rival left · you won!':score>otherScore?'You won! 🎉':score<otherScore?'You lost!':'It’s a tie!';
 finish(message);
}
function finish(msg='Your teammate left'){
 if(over)return;
 if(host&&session)window.discardJoinFriend?.stop('block-blast',session);
 playing=false;over=true;stopTimers();removeGhost();drag=null;screen='game';render();const e=$('Overlay');if(e){e.classList.add('visible');e.innerHTML='<div class="bb-result"><h2>'+esc(msg)+'</h2><p>Going back to main menu…</p></div>';}returnTimer=setTimeout(openMenu,2900);}
function startClock(){deadline=0;playing=true;waiting=false;over=false;stopTimers();screen='game';render();}
function openMenu(){if(mode==='solo'&&playing&&!over)saveSolo();if(host&&session)window.discardJoinFriend?.stop('block-blast',session);stopTimers();removeGhost();drag=null;invitePicker=false;if(peer&&!over&&(playing||localDone))send(peer,{t:'bb-leave'});screen='menu';playing=false;waiting=false;over=false;peer='';room='';session='';chatOpen=false;chatLines=[];render();}
function selectMode(m){mode=m;size=8;screen='hostjoin';render();}
function newSolo(){showSoloChoice();}
function createRoom(){host=true;peer='';waiting=true;room=Array.from({length:5},()=>String.fromCharCode(65+(Math.random()*26|0))).join('');session=room+'-'+Date.now();window.discardJoinFriend?.host('block-blast','Block Blast',session,room,'hosting');stateReset();playing=false;screen='lobby';render();}
function joinRoom(){let code=$('CodeInput')?.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,5)||'';if(code.length!==5){$('JoinStatus').textContent='Enter the 5-letter room code.';return;}if(!(net().friends||[]).length){$('JoinStatus').textContent='You must have the host added as a Discard friend.';return;}host=false;peer='';room=code;session='';waiting=true;stateReset();playing=false;screen='lobby';render();(net().friends||[]).forEach(id=>net().send?.(id,{t:'bb-join',room,mode,rules:SCORING_RULES}));}
function sync(){if(mode!=='duo'||!host||!peer)return;send(peer,{t:'bb-sync',seq:++seq,board,score,combo,misses,hands,playing,deadline,guestEpoch,guestAck:lastGuestRequest,guestRejected:rejectedGuestRequest});}
function handle(from,d){if(!d||typeof d.t!=='string'||!d.t.startsWith('bb-')||!from||from===net().id)return;
if(d.t==='bb-join'){if(host&&waiting&&!peer&&d.room===room&&d.mode===mode){window.discardJoinFriend?.stop('block-blast',session);peer=from;waiting=false;matchRules=d.rules===SCORING_RULES?SCORING_RULES:LEGACY_RULES;send(from,{t:'bb-accept',mode,rules:matchRules});send(from,{t:'bb-start',mode,hands,board,rules:matchRules});startClock();if(mode==='duo')sync();else sendRivalState('bb-state');}return;}
if(d.t==='bb-accept'){if(!host&&waiting&&d.room===room&&(!peer||peer===from)){peer=from;session=d.session;matchRules=d.rules===SCORING_RULES?SCORING_RULES:LEGACY_RULES;mode=d.mode==='duo'?'duo':d.mode==='separate'?'separate':'versus';size=8;render();}return;}
if(d.t==='bb-start'&&!host&&waiting&&!peer&&d.room===room&&d.mode===mode&&d.session){peer=from;session=d.session;matchRules=d.rules===SCORING_RULES?SCORING_RULES:LEGACY_RULES;}
if(!peer||from!==peer||d.room!==room||d.session!==session)return;
if(d.t==='bb-start'&&!host&&waiting){mode=d.mode==='duo'?'duo':d.mode==='separate'?'separate':'versus';size=8;if(Array.isArray(d.board)&&d.board.length===size*size)board=d.board.slice();if(Array.isArray(d.hands)&&d.hands.length===2)hands=d.hands;startClock();if(mode!=='duo')sendRivalState('bb-state');return;}
if(d.t==='bb-place'&&host&&mode==='duo'&&playing){
 const {i,x,y,request}=d;
 if(matchRules===SCORING_RULES){
  if(!Number.isSafeInteger(request)||request<=lastGuestRequest)return;
  lastGuestRequest=request;
  if(d.epoch!==guestEpoch){
   rejectedGuestRequest=request;
   sync();
   return;
  }
 }
 const valid=Number.isInteger(i)&&i>=0&&i<3&&Number.isInteger(x)&&Number.isInteger(y)&&
  placeOK(hands[1][i],x,y);
 if(!valid){rejectedGuestRequest=request;sync();return;}
 applyPiece(1,i,x,y);
 if(matchRules===LEGACY_RULES)send(from,{t:'bb-ack',request});
 sync();
 return;
}
if(d.t==='bb-sync'&&!host&&mode==='duo'&&Number(d.seq)>lastSeq&&Array.isArray(d.board)&&d.board.length===64&&Array.isArray(d.hands)&&d.hands.length===2){
 lastSeq=Number(d.seq);
 board=d.board.map(c=>COLORS.includes(c)?c:'');
 hands=d.hands;
 score=Number(d.score)||0;
 combo=Number.isSafeInteger(d.combo)&&d.combo>=0?d.combo:0;
 misses=Math.max(0,Math.min(3,Number(d.misses)||0));
 let showConflict=false;
 if(matchRules===SCORING_RULES&&Number.isSafeInteger(d.guestAck)&&Number.isSafeInteger(d.guestEpoch)){
  guestEpoch=d.guestEpoch;
  for(const [slot,request] of guestPending){
   if(request>d.guestAck)continue;
   guestPending.delete(slot);
   if(request===d.guestRejected)showConflict=true;
  }
 }
 recordTeamBest();renderGame(false,true);
 if(showConflict&&!drag)flash('The board changed before that move landed. Try again.');
 return;
}
if((mode==='versus'||mode==='separate')&&(d.t==='bb-state'||d.t==='bb-end')){
 if(screen!=='game'||over||rivalDone)return;
 const revision=Number(d.seq);
 if(Number.isSafeInteger(revision)){
   if(revision<=lastSeq)return;
   lastSeq=revision;
 }else if(d.t==='bb-state')return;
 otherScore=Number(d.score)||0;
 if(Array.isArray(d.board)&&d.board.length===64)otherBoard=d.board.map(c=>COLORS.includes(c)?c:'');
 recordTeamBest();rivalDone=d.t==='bb-end';
 if(rivalDone&&localDone)finishVersus();
 else renderRival();
 return;
}
if(d.t==='bb-ping'&&mode==='separate'&&screen==='game'&&Number.isInteger(d.cell)&&d.cell>=0&&d.cell<64){markPing($('Board'),d.cell);return;}
if(d.t==='bb-chat'&&typeof d.text==='string'){addChat('Friend',d.text.slice(0,180));return;}
if(d.t==='bb-leave'){
 if(screen==='game'&&!over){
   if((mode==='versus'||mode==='separate'))finishVersus(!rivalDone);
   else finish();
 }else if(waiting){peer='';render();}
 return;
}
if(d.t==='bb-end'&&mode==='duo'&&!over){if(Number.isSafeInteger(d.score)&&d.score>=score)score=d.score;recordTeamBest();playing=false;over=true;stopTimers();showLoss('No more moves — game over!');}
}
function sendRivalState(type){send(peer,{t:type,score,board,seq:++seq});}
window.bbHandle=handle;
function tryPlace(i,x,y){
 if(!playing||over||!Number.isInteger(i)||!Number.isInteger(x)||!Number.isInteger(y))return;
 if(mode==='duo'&&!host){
  if(guestPending.has(i)||!placeOK(hands[1][i],x,y))return;
  const request=++guestSeq;
  if(!send(peer,{t:'bb-place',i,x,y,request,epoch:guestEpoch})){
   flash('Could not send that move. Try again.');
   return;
  }
  if(matchRules===SCORING_RULES){
   guestPending.set(i,request);
   const activeSession=session;
   setTimeout(()=>{
    if(session!==activeSession||guestPending.get(i)!==request)return;
    guestPending.delete(i);
    renderHand();
    flash('Still waiting for the shared board. Try again.');
   },4500);
  }
  selected=-1;
  renderHand();
  return;
 }
 if(applyPiece(localHand(),i,x,y)){
  if(mode==='duo')sync();
  else if((mode==='versus'||mode==='separate')&&!localDone)sendRivalState('bb-state');
 }
}

function addChat(name,text){chatLines.push({name,text});chatLines=chatLines.slice(-45);renderChat();}
function sendChat(){const input=$('ChatInput'),value=input?.value?.trim();if(!value||!peer)return;send(peer,{t:'bb-chat',text:value.slice(0,180)});addChat('You',value.slice(0,180));input.value='';}
function renderChat(){const list=$('ChatLines');if(list){list.innerHTML=chatLines.map(x=>'<div><strong>'+esc(x.name)+':</strong> '+esc(x.text)+'</div>').join('');list.scrollTop=list.scrollHeight;}}
function nav(btn,target,fn){let b=$(btn);if(b)b.addEventListener('click',fn||(()=>{screen=target;render()}));}
function showInvitePicker(){const box=$('InvitePicker');if(!box)return;box.classList.toggle('hidden',!invitePicker);if(!invitePicker)return;const friends=net().friendList||[];box.innerHTML='<h3>Send an invite in chat</h3>'+(friends.length?friends.map(f=>'<button type="button" class="bb-invite-friend" data-id="'+esc(f.id)+'"><span class="bb-friend-avatar">👤</span><span>'+esc(f.name)+'</span><span>Send →</span></button>').join(''):'<p>Add a friend on Discard first to invite them.</p>');box.querySelectorAll('[data-id]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.id;const text='Join me in Block Blast! 🧩\nGame mode: '+(mode==='duo'?'Shared Board Co-op':mode==='separate'?'Co-op Separate Boards':'1v1 Score Battle')+'\nRoom code: '+room+'\nOpen Discard → Games → Block Blast → Multiplayer → '+(mode==='duo'?'Shared Board Co-op':mode==='separate'?'Co-op Separate Boards':'1v1 Score Battle')+' → Join Room.';const sent=net().sendInvite?.(id,text);$('InviteStatus').textContent=sent?'Invite sent to '+(friends.find(f=>f.id===id)?.name||'friend')+' in your Discard chat!':'Could not send invitation; check your connection.';if(sent){invitePicker=false;box.classList.add('hidden')}});}
function render(){if(!root)return;root.innerHTML='<div class="bb-shell"><div class="bb-top"><div class="bb-logo"><span>▦</span><div><small>DISCARD ARCADE</small><h1>BLOCK <em>BLAST</em></h1></div></div><button class="bb-button subtle" id="bbExit">✕</button></div><div class="bb-view" id="bbView"></div></div>';nav('Exit','menu',()=>{root.classList.add('hidden');openMenu();document.querySelector('#gamesHub')?.classList.remove('hidden');window.setDiscardGameActivity?.('')});
let view=$('View');
if(screen==='solo-choice'){
const saved=readSoloSave();
if(!saved){beginSolo(false);return;}
view.innerHTML='<div class="bb-save-choice"><div class="bb-save-info"><div class="bb-save-eyebrow">YOUR SAVED GAME</div><h2>Welcome back!</h2><p>Pick up where you left off or start a fresh board.</p><div class="bb-saved-score">SAVED SCORE <strong>'+saved.score.toLocaleString()+'</strong></div><div id="bbSavedBoard" class="bb-saved-board" aria-label="Saved Block Blast board preview">'+saved.board.map(c=>'<span class="bb-cell '+(c?'filled':'')+'" style="'+(c?'--tile:'+c:'')+'"></span>').join('')+'</div></div><div class="bb-save-actions"><button class="bb-button primary big" id="bbContinue">▶ Continue <small>Resume your saved score and layout</small></button><button class="bb-button violet big" id="bbNewSolo">✦ New Game <small>Replace your current save</small></button><button class="bb-button outline big" id="bbSaveBack">← Main Menu</button></div></div>';
nav('Continue','game',()=>beginSolo(true));nav('NewSolo','game',()=>beginSolo(false));nav('SaveBack','menu');return;
}
if(screen==='menu'){view.innerHTML='<div class="bb-menu"><div class="bb-hero"><div class="bb-hero-tiles"><span>▦</span><span>▣</span><span>▤</span></div><h2>READY TO BLAST?</h2><p>Brilliant combos, satisfying clears, and real-time battles.</p><div class="bb-best-big">👑 BEST SCORE <strong>'+best.toLocaleString()+'</strong></div><div class="bb-best-big">🏆 TEAM HIGH SCORE <strong>'+esc(teamBestText())+'</strong></div><small class="bb-playtime" data-playtime="blockblast">0h 0m played</small></div><div class="bb-menu-actions"><button id="bbSingle" class="bb-button primary big">▶ Singleplayer <small>Classic endless puzzle</small></button><button id="bbModes" class="bb-button violet big">⚔ Multiplayer <small>Battle or build together</small></button><button id="bbBackGames" class="bb-button outline big">✕ Close Tab <small>Close this game tab</small></button></div></div>';nav('Single','game',newSolo);nav('Modes','modes');nav('BackGames','menu',()=>{root.classList.add('hidden');openMenu();document.querySelector('#gamesHub')?.classList.remove('hidden');window.setDiscardGameActivity?.('')});return;}
if(screen==='modes'){view.innerHTML='<div class="bb-panel"><h2>Choose a gamemode</h2><p>Play together online with a Discard friend.</p><div class="bb-mode-cards"><button id="bbVersus" class="bb-mode-card"><div class="bb-mode-emoji">⚔️</div><h3>1v1 Score Battle</h3><p>Separate 8×8 boards. Keep playing until you run out of moves.</p></button><button id="bbDuo" class="bb-mode-card"><div class="bb-mode-emoji">🤝</div><h3>Shared Board Co-op</h3><p>One shared 8×8 board. Both place blocks and build combos together.</p></button><button id="bbSeparate" class="bb-mode-card"><h3>Co-op Separate Boards</h3><p>Play on your own board, combine scores and ping your teammate.</p></button></div><button id="bbBackMenu" class="bb-button outline">← Main Menu</button></div>';nav('Versus','hostjoin',()=>selectMode('versus'));nav('Duo','hostjoin',()=>selectMode('duo'));nav('Separate','hostjoin',()=>selectMode('separate'));nav('BackMenu','menu');return;}
if(screen==='hostjoin'){view.innerHTML='<div class="bb-panel bb-narrow"><h2>'+(mode==='duo'?'🤝 Shared Board':'⚔️ Score Battle')+'</h2><p>Host a new room or join a friend using their five-letter code.</p><button class="bb-button primary big" id="bbHost">Create Room <small>Host a multiplayer game</small></button><div class="bb-or">OR JOIN</div><input id="bbCodeInput" class="bb-code-input" maxlength="5" placeholder="ABCDE" autocomplete="off"><button class="bb-button violet big" id="bbJoin">Join Room</button><p class="bb-status" id="bbJoinStatus"></p><button id="bbBackModes" class="bb-button outline">← Gamemodes</button></div>';window.discardJoinFriend?.attachInput({gameId:'block-blast',gameName:'Block Blast',input:$('CodeInput'),join:joinRoom});nav('Host','lobby',createRoom);nav('Join','lobby',joinRoom);nav('BackModes','modes');return;}
if(screen==='lobby'){view.innerHTML='<div class="bb-panel bb-narrow"><div class="bb-spinner">▦</div><h2>'+(host?'Your Room':'Joining Room')+'</h2><p>'+(mode==='duo'?'Shared Board Co-op':mode==='separate'?'Co-op Separate Boards':'1v1 Score Battle')+'</p><div class="bb-room-code">'+esc(room)+'</div><p>'+(host?'Share this code with a connected Discard friend.':'Searching your online friends for this room…')+'</p><button id="bbCopy" class="bb-button primary">Copy Room Code</button><button id="bbSendCode" class="bb-button violet">✉ Send Code to Friend</button><div id="bbInvitePicker" class="bb-invite-picker hidden"></div><p id="bbInviteStatus" class="bb-status" role="status"></p><button id="bbBackModes" class="bb-button outline">← Cancel</button></div>';nav('BackModes','modes',()=>{if(host&&session)window.discardJoinFriend?.stop('block-blast',session);if(peer)send(peer,{t:'bb-leave'});host=false;peer='';room='';session='';waiting=false;screen='modes';render()});nav('Copy','lobby',()=>{navigator.clipboard?.writeText(room).then(()=>{$('Copy').textContent='Copied!'})});nav('SendCode','lobby',()=>{invitePicker=!invitePicker;showInvitePicker()});if(invitePicker)showInvitePicker();return;}
if(screen==='game')renderGame(true);
}
function renderGame(full=false,peerUpdate=false){if(!root||screen!=='game')return;const view=$('View');if(full||!$('Board')){view.innerHTML='<div class="bb-game"><div class="bb-play-area"><div class="bb-stats"><div><small>SCORE</small><strong id="bbScore">0</strong></div><div><small>👑 BEST</small><strong id="bbBest">0</strong></div>'+(['duo','separate'].includes(mode)?'<div><small>TEAM HIGH SCORE</small><strong id="bbTeamBest"></strong></div>':'')+'<div><small>TIME</small><strong id="bbClock">∞</strong></div></div><div class="bb-board-wrap"><div id="bbBoard" class="bb-board"></div><div id="bbParticles" class="bb-particles"></div><div id="bbFlash" class="bb-flash" role="status"></div></div><div id="bbHand" class="bb-hand"></div><p class="bb-hint">Select a piece and tap the board, or drag, pause briefly, then release.'+(mode==='solo'?' Press R to restart.':'')+'</p></div><div class="bb-sidebar"><small class="bb-playtime" data-playtime="blockblast">0h 0m played</small><div class="bb-settings"><button class="bb-button" id="bbMotion"></button></div><button class="bb-button outline" id="bbMainMenu">← Main Menu</button><div class="bb-info"><h3>'+(mode==='solo'?'Classic Mode':mode==='duo'?'🤝 Shared Board':'⚔ 1v1 Battle')+'</h3><p>'+(mode==='solo'?'Every block scores. Clear multiple lines at once, keep your combo going, and empty the board for a perfect-clear bonus. Four moves without a clear reset your combo.':mode==='duo'?'You and your friend place pieces on the SAME 8×8 grid. Every clear boosts the team score.':'Play until both players run out of moves. Highest score wins.')+'</p></div><div id="bbOpponent" class="'+((mode==='versus'||mode==='separate')?'':'hidden')+'"><h3>'+(mode==='separate'?'Teammate · tap to ping':'Rival Score')+' <span id="bbOtherScore">0</span></h3><div id="bbOppBoard" class="bb-miniboard"></div></div><div id="bbChatArea" class="'+(mode==='solo'?'hidden':'')+'"><button id="bbChatToggle" class="bb-button outline">💬 Open Match Chat</button><div id="bbChatPanel" class="'+(chatOpen?'':'hidden')+'"><div id="bbChatLines" class="bb-chat-lines"></div><div class="bb-chat-compose"><input maxlength="180" id="bbChatInput" placeholder="Message teammate…"><button id="bbChatSend" class="bb-button primary">Send</button></div></div></div></div></div><div id="bbOverlay" class="bb-overlay"></div>';nav('MainMenu','menu',()=>{openMenu()});let toggle=$('ChatToggle');if(toggle)toggle.onclick=()=>{chatOpen=!chatOpen;$('ChatPanel').classList.toggle('hidden',!chatOpen);toggle.textContent=chatOpen?'✕ Close Match Chat':'💬 Open Match Chat';if(chatOpen)renderChat()};nav('ChatSend','game',sendChat);if($('ChatInput'))$('ChatInput').onkeydown=e=>{if(e.key==='Enter')sendChat()};nav('Motion','game',()=>{reduced=!reduced;settings();renderGame()});if(mode==='separate'){const opponent=$('Opponent'),wrap=$('Board').parentElement,pair=document.createElement('div');pair.className='bb-board-pair';wrap.before(pair);pair.append(wrap,opponent);}const b=$('Board');b.onpointerleave=()=>{if(!drag)clearPreview()};}
const b=$('Board');b.style.setProperty('--bb-n',size);if(b.children.length!==board.length){b.innerHTML=board.map((c,i)=>'<button class="bb-cell '+(c?'filled':'')+'" style="'+(c?'--tile:'+c:'')+'" data-n="'+i+'" aria-label="Row '+(Math.floor(i/size)+1)+', column '+((i%size)+1)+'"></button>').join('');b.querySelectorAll('button').forEach(cell=>{cell.onclick=()=>{if(Date.now()-(window.bbLastDragAt||0)<260)return;if(selected>=0)tryPlace(selected,Number(cell.dataset.n)%size,Math.floor(Number(cell.dataset.n)/size))};cell.onpointerenter=()=>{if(selected>=0&&!drag)highlight(Number(cell.dataset.n)%size,Math.floor(Number(cell.dataset.n)/size))}});}for(let i=0;i<board.length;i++){const cell=b.children[i],c=board[i];cell.classList.toggle('filled',!!c);if(c)cell.style.setProperty('--tile',c);else cell.style.removeProperty('--tile');}b.onpointerleave=()=>{if(!drag)clearPreview()};const hand=chosen();const el=$('Hand');const handKey=hand.map(pieceKey).join('|');if(drag&&(!playing||pieceKey(hand[drag.index])!==pieceKey(drag.piece))){removeGhost();drag=null;selected=-1;}if(selected>=0&&!hand[selected])selected=-1;if(el.dataset.handKey!==handKey){el.dataset.handKey=handKey;el.innerHTML=hand.map((p,i)=>'<button data-i="'+i+'" aria-label="Piece '+(i+1)+(p?', '+p.cells.length+' blocks':' used')+'" class="bb-piece '+(i===selected?'active':'')+'" '+(!p||!playing?'disabled':'')+'>'+(p?'<span class="bb-shape">'+p.cells.map(([x,y])=>'<span style="grid-column:'+(x+1)+';grid-row:'+(y+1)+';--tile:'+p.color+'"></span>').join('')+'</span>':'<small>USED</small>')+'</button>').join('');el.querySelectorAll('button').forEach(btn=>{const p=hand[Number(btn.dataset.i)],shape=btn.querySelector('.bb-shape');if(p&&shape){shape.style.gridTemplateColumns='repeat('+(Math.max(...p.cells.map(c=>c[0]))+1)+',var(--tray-cell,14px))';shape.style.gridTemplateRows='repeat('+(Math.max(...p.cells.map(c=>c[1]))+1)+',var(--tray-cell,14px))';}btn.onpointerdown=e=>{if(e.button!==0&&e.pointerType==='mouse')return;let i=Number(btn.dataset.i),p=chosen()[i];if(!p||!playing||drag||guestPending.has(i))return;e.preventDefault();drag={index:i,piece:p,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,active:false,startedAt:performance.now()};dragPointerType=e.pointerType||'mouse';try{btn.setPointerCapture?.(e.pointerId);}catch{}};btn.onclick=e=>{e.preventDefault()}});}for(const btn of el.children){const i=Number(btn.dataset.i);btn.disabled=!hand[i]||!playing||guestPending.has(i);btn.classList.toggle('bb-pending',guestPending.has(i));btn.classList.toggle('active',i===selected);}if(drag?.active&&Number.isFinite(drag.lastX)){moveGhost(drag.lastX,drag.lastY);}else if(!drag&&selected<0)clearPreview();countScore();$('Motion').textContent=reduced?'Motion: Reduced':'Motion: Full';$('Motion').setAttribute('aria-pressed',String(reduced));$('Best').textContent=best.toLocaleString();renderTeamBest();$('Clock').textContent='∞';if((mode==='versus'||mode==='separate'))renderRival();if(!peerUpdate)renderChat();}
function markPing(grid,i){const cell=grid?.children[i];if(!cell)return;cell.classList.add('bb-ping');setTimeout(()=>cell.classList.remove('bb-ping'),1800);}
function renderRival(){
 renderTeamBest();
 const scoreLabel=$('OtherScore'), grid=$('OppBoard');
 if(!scoreLabel||!grid)return;
 scoreLabel.textContent=otherScore.toLocaleString()+(rivalDone?' · Final':'');
 grid.innerHTML=Array.from({length:64},(_,i)=>'<span class="bb-cell '+(otherBoard[i]?'filled':'')+'" style="'+(otherBoard[i]?'--tile:'+otherBoard[i]:'')+'"></span>').join('');
 if(mode==='separate'){scoreLabel.textContent=otherScore.toLocaleString()+' · Team '+(score+otherScore).toLocaleString();grid.onclick=e=>{const i=Array.from(grid.children).indexOf(e.target);if(i>=0){send(peer,{t:'bb-ping',cell:i});markPing(grid,i);}};}
 const hint=$('Hand')?.nextElementSibling;
 if(hint&&localDone&&!over)hint.textContent='Out of moves. Waiting for your rival to finish.';
}
function renderHand(){if(screen==='game')renderGame();}
function boardCoords(clientX,clientY,p){
 const b=$('Board'),r=b?.getBoundingClientRect(),first=b?.children?.[0]?.getBoundingClientRect(),next=b?.children?.[1]?.getBoundingClientRect();
 if(!r||!first||!p)return null;
 const step=next?next.left-first.left:first.width;
 const offsetY=dragPointerType==='touch'?Math.min(92,step*1.6):0;
 const pointY=clientY-offsetY;
 if(clientX<r.left||clientX>r.right||pointY<r.top||pointY>r.bottom)return null;
 const w=Math.max(...p.cells.map(c=>c[0]))+1,h=Math.max(...p.cells.map(c=>c[1]))+1;
 const x=Math.round((clientX-first.left-first.width/2)/step-(w-1)/2);
 const y=Math.round((pointY-first.top-first.height/2)/step-(h-1)/2);
 return {x,y};
}
function highlight(x,y,p=chosen()[selected]){clearPreview();if(!p)return;let ok=placeOK(p,x,y);p.cells.forEach(([dx,dy])=>{let i=(y+dy)*size+x+dx;if(x+dx>=0&&y+dy>=0&&x+dx<size&&y+dy<size&&i>=0&&i<size*size)$('Board').children[i]?.classList.add(ok?'ghost':'bad')});}
function clearPreview(){$('Board')?.querySelectorAll('.ghost,.bad').forEach(c=>c.classList.remove('ghost','bad'));}
function drawPreview(x,y,p){const at=boardCoords(x,y,p);if(drag){const key=at?at.x+','+at.y:'';if(drag.previewKey!==key){drag.previewKey=key;drag.previewSince=performance.now();}}if(at)highlight(at.x,at.y,p);else clearPreview();}
function makeGhost(p,x,y){removeGhost();let e=document.createElement('div');e.id='bbDragGhost';e.className='bb-drag-ghost';const width=Math.max(...p.cells.map(c=>c[0]))+1,height=Math.max(...p.cells.map(c=>c[1]))+1;e.innerHTML='<div class="bb-shape">'+p.cells.map(([cx,cy])=>'<span style="grid-column:'+(cx+1)+';grid-row:'+(cy+1)+';--tile:'+p.color+'"></span>').join('')+'</div>';e.dataset.w=width;e.dataset.h=height;document.body.appendChild(e);moveGhost(x,y);}
function moveGhost(x,y){
 const e=$('DragGhost'),p=drag?.piece,b=$('Board'),first=b?.children[0]?.getBoundingClientRect(),next=b?.children[1]?.getBoundingClientRect();if(!e||!p||!first)return;
 const step=next.left-first.left,w=Number(e.dataset.w),h=Number(e.dataset.h),at=boardCoords(x,y,p),offset=dragPointerType==='touch'?Math.min(92,step*1.6):0;
 e.style.left=(x-(w*step-(step-first.width))/2)+'px';
 e.style.top=(y-offset-(h*step-(step-first.height))/2)+'px';
 e.style.setProperty('--ghost-cell',first.width+'px');e.firstElementChild.style.cssText='grid-template-columns:repeat('+w+','+first.width+'px);grid-template-rows:repeat('+h+','+first.height+'px);gap:'+(step-first.width)+'px';drawPreview(x,y,p);
}
function returnGhost(index){const ghost=$('DragGhost'),target=$('Hand')?.children[index];clearPreview();if(!ghost||!target||reduced){removeGhost();return;}ghost.id='';const a=ghost.getBoundingClientRect(),b=target.getBoundingClientRect();ghost.animate([{transform:'translate(0,0) scale(1)',opacity:.8},{transform:'translate('+(b.left+b.width/2-a.left-a.width/2)+'px,'+(b.top+b.height/2-a.top-a.height/2)+'px) scale(.42)',opacity:0}],{duration:230,easing:'cubic-bezier(.2,.8,.2,1)'}).finished.then(()=>ghost.remove(),()=>ghost.remove());}
function removeGhost(){$('DragGhost')?.remove();clearPreview();}
function init(){if(root)return;const css=document.createElement('style');css.textContent=`
#bbRoot{position:fixed;inset:0;z-index:155;overflow:auto;background:radial-gradient(ellipse at 15% -10%,#243c83 0%,transparent 50%),radial-gradient(ellipse at 95% 90%,#40256f 0%,transparent 60%),#090f26;color:#f3f6ff;font:600 14px system-ui,sans-serif}#bbRoot.hidden,#bbRoot .hidden{display:none!important}#bbRoot *{box-sizing:border-box}#bbRoot button{font:inherit;cursor:pointer}#bbRoot button:disabled{cursor:default}#bbRoot button:focus-visible{outline:3px solid #fff}
.bb-shell{max-width:1120px;margin:auto;padding:22px 22px 15px}.bb-top,.bb-logo,.bb-stats,.bb-chat-compose{display:flex;align-items:center;gap:12px}.bb-top{justify-content:space-between}.bb-logo>span{font-size:38px;color:#69d7ff}.bb-logo small{font-size:10px;letter-spacing:3px;color:#a4b8ee}.bb-logo h1{margin:0;font-size:25px;letter-spacing:1px}.bb-logo em{font-style:normal;color:#ffc854}.bb-button{border:1px solid #5d729f;border-radius:13px;background:#22345b;color:white;padding:13px 17px;font-weight:850!important;transition:transform .15s,filter .15s}.bb-button:hover{filter:brightness(1.2);transform:translateY(-2px)}.bb-button.primary{background:linear-gradient(120deg,#198df3,#5954dc);border-color:#78aafa}.bb-button.violet{background:linear-gradient(120deg,#7255ea,#b35fe1);border-color:#c6a6ff}.bb-button.outline,.bb-button.subtle{background:#182342ad}.bb-button.big{min-height:66px;display:block;width:100%;font-size:19px;text-align:left}.bb-button.big small{display:block;font-size:12px;color:#e0e6ffb9;font-weight:500;padding-top:4px}.bb-menu{display:grid;grid-template-columns:1.1fr 1fr;align-items:center;gap:30px;margin:48px auto;max-width:940px}.bb-hero{text-align:center;padding:35px 20px;border:1px solid #405785;border-radius:25px;background:linear-gradient(160deg,#243e83ad,#17183c99);box-shadow:0 25px 60px #0005}.bb-hero-tiles{font-size:65px;letter-spacing:12px;color:#5bdbf9;text-shadow:0 10px 24px #3e92fa}.bb-hero-tiles span:nth-child(2){color:#ffca65}.bb-hero-tiles span:nth-child(3){color:#bb89ff}.bb-hero h2{font-size:38px;margin:10px 0}.bb-hero p,.bb-panel p{color:#c3cff0;line-height:1.6}.bb-best-big{border:1px solid #ffdf8060;border-radius:15px;background:#ffc85a15;padding:15px;color:#ffdb74;margin-top:22px}.bb-best-big strong{display:block;font-size:30px;margin-top:7px}.bb-menu-actions{display:grid;gap:15px}.bb-panel{max-width:760px;margin:45px auto;text-align:center;padding:30px;background:#192748c9;border:1px solid #41567f;border-radius:24px}.bb-panel h2{font-size:30px;margin:0}.bb-panel>.bb-button{margin:12px auto}.bb-narrow{max-width:470px}.bb-mode-cards{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:27px 0}.bb-mode-card{border:2px solid #566c9f;background:#24345d;border-radius:20px;color:white;padding:24px 15px}.bb-mode-card:hover{border-color:#ffc765;transform:translateY(-3px)}.bb-mode-card h3{margin:8px 0}.bb-mode-card p{font-size:13px}.bb-mode-emoji,.bb-spinner{font-size:55px}.bb-code-input{display:block;text-align:center;text-transform:uppercase;font-size:27px;letter-spacing:7px;font-weight:900;background:#121e39;color:white;border:2px solid #6073a5;border-radius:14px;padding:14px;max-width:100%;width:100%;margin:14px 0}.bb-room-code{font-size:50px;letter-spacing:8px;color:#ffdb79;font-weight:900;margin:22px}.bb-or{margin:18px;color:#b2c1ea}.bb-status{min-height:28px}.bb-footer{color:#8f9fc5;text-align:center;font-size:12px;margin-top:20px}
.bb-game{display:grid;grid-template-columns:minmax(0,640px) minmax(220px,280px);justify-content:center;gap:22px;margin:14px auto}.bb-stats{justify-content:space-between;gap:7px;margin-bottom:13px}.bb-stats>div{text-align:center;border:1px solid #41567e;border-radius:12px;background:#1b2b4e;padding:8px 12px;flex:1;min-width:0}.bb-stats small{display:block;font-size:10px;color:#acbce2}.bb-stats strong{display:block;font-size:21px;color:#fff}.bb-stats>div:nth-child(2) strong{color:#ffd56e}.bb-board-wrap{position:relative}.bb-board{display:grid;grid-template-columns:repeat(var(--bb-n),1fr);gap:4px;padding:9px;background:#101b39;border:2px solid #45629d;border-radius:18px;aspect-ratio:1;touch-action:none}.bb-cell{display:block;min-width:0;min-height:0;border-radius:5px;border:1px solid #3b5080;background:#26375b}.bb-cell.filled,.bb-shape span{background:var(--tile);box-shadow:inset 0 3px 2px #ffffff88,inset 0 -3px 1px #0003,0 2px 7px #0004;border-color:#ffffff30}.bb-cell.ghost{background:#f4e1a788;border-color:#ffefb8}.bb-cell.bad{background:#ff6b8d77}.bb-particles{pointer-events:none;position:absolute;inset:9px;overflow:hidden}.bb-particle{position:absolute;width:9px;height:9px;background:var(--p);border-radius:3px;animation:bbBurst .8s ease-out forwards}.bb-float{position:absolute;font-size:38px;font-weight:950;color:#ffe587;text-shadow:0 3px 10px #000;animation:bbFloat 1s forwards}.bb-flash{pointer-events:none;position:absolute;top:30%;width:100%;text-align:center;font-size:35px;font-weight:1000;color:#ffda69;text-shadow:0 3px 20px #000,0 0 16px #fff4;opacity:0}.bb-flash.show{animation:bbPop 1s forwards}.bb-hand{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:12px}.bb-piece{height:99px;display:grid;place-items:center;border:2px solid #455e90;background:linear-gradient(160deg,#263965,#172b4d);border-radius:18px;color:#b5c3e5;touch-action:none;user-select:none}.bb-piece.active{border-color:#ffda6c;box-shadow:0 0 0 3px #e2b94844}.bb-piece:disabled{opacity:.38}.bb-shape{display:grid;grid-template-columns:repeat(5,16px);grid-template-rows:repeat(4,16px);gap:2px;pointer-events:none}.bb-shape span{border-radius:4px}.bb-hint{color:#a8b7da;text-align:center;font-size:12px}.bb-sidebar{display:grid;align-content:start;gap:13px}.bb-info,#bbOpponent,#bbChatArea{padding:15px;border-radius:16px;border:1px solid #3c517e;background:#172442cf}.bb-info h3{margin:0}.bb-info p{line-height:1.55;color:#bdc9e6}.bb-miniboard{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;aspect-ratio:1;margin-top:10px}.bb-miniboard .bb-cell{border-radius:2px}#bbOtherScore{color:#ffd87a;float:right}.bb-chat-lines{height:150px;overflow-y:auto;background:#0d1834;margin:10px 0;padding:8px;border-radius:10px;font-size:12px;line-height:1.6}.bb-chat-lines strong{color:#ffdc77}.bb-chat-compose input{min-width:0;flex:1;width:100px;background:#152444;border:1px solid #4d6398;color:white;padding:10px;border-radius:8px}.bb-chat-compose .bb-button{padding:10px}.bb-overlay{display:none;position:fixed;inset:0;background:#070d20df;z-index:5;place-items:center;text-align:center}.bb-overlay.visible{display:grid}.bb-result{background:#202f59;border:2px solid #8799ce;border-radius:25px;padding:32px;box-shadow:0 30px 80px #000a}.bb-result h2{font-size:33px}.bb-result-icon{font-size:60px}.bb-result-score{font-size:28px;color:#ffd76f}.bb-drag-ghost{position:fixed;transform:translate(-50%,-65%) scale(1.6);pointer-events:none;z-index:999;opacity:.9;filter:drop-shadow(0 6px 8px #0008)}
@keyframes bbBurst{to{transform:translate(var(--dx),var(--dy)) rotate(320deg) scale(.1);opacity:0}}@keyframes bbFloat{to{transform:translateY(-90px);opacity:0}}@keyframes bbPop{15%{opacity:1;transform:scale(1.2)}70%{opacity:1}100%{opacity:0;transform:scale(.85)}}@media(max-width:740px){.bb-menu{grid-template-columns:1fr;margin:20px auto}.bb-game{grid-template-columns:1fr}.bb-shell{padding:12px}.bb-hero{padding:16px}.bb-hero h2{font-size:27px}.bb-panel{margin:20px auto;padding:18px}.bb-mode-cards{grid-template-columns:1fr}.bb-board{gap:3px}.bb-stats strong{font-size:16px}.bb-stats>div{padding:7px}.bb-hand .bb-piece{height:85px}.bb-sidebar{max-width:640px}.bb-room-code{font-size:36px}}
`;
css.textContent+="\n/* Full viewport arcade presentation */\n#bbRoot{height:100dvh;min-height:100dvh;overflow:auto}\n#bbRoot .bb-shell{max-width:none;width:100%;min-height:100dvh;display:flex;flex-direction:column;padding:clamp(12px,2vw,28px) clamp(15px,3.4vw,58px);gap:18px}\n#bbRoot .bb-view{flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0}\n#bbRoot .bb-menu{width:100%;max-width:1700px;flex:1;min-height:600px;margin:0 auto;grid-template-columns:minmax(0,1.2fr) minmax(350px,.8fr);gap:clamp(25px,4vw,85px)}\n#bbRoot .bb-hero{height:100%;display:flex;flex-direction:column;justify-content:center;position:relative;overflow:hidden;border-radius:32px;background:radial-gradient(circle at 50% 20%,#4e58bd55,transparent 50%),linear-gradient(155deg,#283e88,#161e4f 75%,#15182f);border:2px solid #607bce}\n#bbRoot .bb-hero:before{content:\"\";position:absolute;inset:12px;pointer-events:none;border:1px solid #ffffff1c;border-radius:26px}\n#bbRoot .bb-hero-tiles{font-size:clamp(72px,9vw,156px);line-height:1.2}\n#bbRoot .bb-hero h2{font-size:clamp(38px,5vw,76px);line-height:1.04;letter-spacing:-.045em;text-shadow:0 5px 24px #0008}\n#bbRoot .bb-hero p{font-size:clamp(15px,1.5vw,23px);max-width:540px;margin:16px auto 0}\n#bbRoot .bb-best-big{max-width:370px;width:100%;align-self:center;margin-top:clamp(20px,4vh,65px);font-size:16px}\n#bbRoot .bb-best-big strong{font-size:clamp(34px,4vw,60px)}\n#bbRoot .bb-menu-actions{width:100%;gap:clamp(16px,3vh,33px);align-self:center}\n#bbRoot .bb-menu-actions .bb-button{min-height:clamp(88px,16vh,150px);border-radius:22px;padding:clamp(20px,3vw,38px);font-size:clamp(21px,2.2vw,34px);box-shadow:0 15px 35px #0003}\n#bbRoot .bb-menu-actions .bb-button small{font-size:clamp(13px,1.1vw,17px)}\n#bbRoot .bb-panel{width:min(100%,1150px);max-width:none;margin:auto;min-height:min(580px,76vh);display:flex;flex-direction:column;justify-content:center;align-items:center;padding:clamp(24px,4vw,65px)}\n#bbRoot .bb-panel.bb-narrow{max-width:650px}\n#bbRoot .bb-mode-cards{width:100%;gap:26px}\n#bbRoot .bb-mode-card{min-height:220px}\n#bbRoot .bb-game{width:100%;max-width:1450px;margin:auto;grid-template-columns:minmax(0,1fr) minmax(270px,360px);align-items:center;gap:clamp(20px,3vw,60px)}\n#bbRoot .bb-play-area{width:min(100%,min(76dvh,760px));margin:auto}\n#bbRoot .bb-sidebar{width:100%}\n.bb-drag-ghost{transform:none;opacity:.88;filter:drop-shadow(0 8px 12px #0009);transition:none}\n.bb-drag-ghost .bb-shape{grid-template-columns:repeat(5,var(--ghost-cell,38px));grid-auto-rows:var(--ghost-cell,38px);gap:0}\n.bb-drag-ghost .bb-shape span{border:2px solid #ffffff9a;border-radius:6px}\n#bbRoot .bb-invite-picker{width:100%;max-height:260px;overflow-y:auto;margin:14px auto;padding:14px;background:#0f1a39;border:1px solid #5470a9;border-radius:14px}\n#bbRoot .bb-invite-picker h3{margin:0 0 12px}\n#bbRoot .bb-invite-friend{width:100%;display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;border:1px solid #445b8b;background:#223660;color:#fff;margin:5px auto;text-align:left}\n#bbRoot .bb-invite-friend span:last-child{margin-left:auto;color:#ffdc78}\n@media(max-width:850px){#bbRoot .bb-menu{grid-template-columns:1fr;min-height:0}#bbRoot .bb-hero{min-height:33vh}#bbRoot .bb-menu-actions .bb-button{min-height:85px}#bbRoot .bb-game{grid-template-columns:1fr}#bbRoot .bb-play-area{width:min(100%,min(70dvh,700px))}#bbRoot .bb-panel{min-height:0}#bbRoot .bb-mode-cards{grid-template-columns:1fr}}\n";css.textContent+="\n#bbRoot:has(.bb-menu){overflow:hidden}\n#bbRoot:has(.bb-menu) .bb-shell{height:100dvh;min-height:0;gap:clamp(5px,1.2vh,14px);padding-block:clamp(7px,1.5vh,16px)}\n#bbRoot:has(.bb-menu) .bb-view{flex:1;min-height:0;overflow:hidden}\n#bbRoot .bb-menu{height:100%;min-height:0;max-height:100%;flex:1;gap:clamp(10px,2.4vw,40px);grid-template-columns:minmax(0,1.12fr) minmax(260px,.88fr);align-items:stretch}\n#bbRoot .bb-menu .bb-hero{min-height:0;height:100%;padding:clamp(12px,2vw,28px)}\n#bbRoot .bb-menu .bb-hero-tiles{font-size:clamp(42px,min(7.5vw,12vh),110px);letter-spacing:clamp(2px,1vw,12px)}\n#bbRoot .bb-menu .bb-hero h2{font-size:clamp(24px,min(4.5vw,7vh),60px);margin:clamp(2px,1vh,8px) 0}\n#bbRoot .bb-menu .bb-hero p{font-size:clamp(11px,1.15vw,16px);margin:clamp(2px,.8vh,8px) auto}\n#bbRoot .bb-menu .bb-best-big{margin-top:clamp(5px,2vh,22px);padding:clamp(6px,1.6vh,14px)}\n#bbRoot .bb-menu .bb-best-big strong{font-size:clamp(22px,min(4vw,6vh),48px);margin-top:2px}\n#bbRoot .bb-menu .bb-menu-actions{align-self:stretch;min-height:0;height:100%;grid-template-rows:repeat(3,minmax(0,1fr));gap:clamp(6px,1.8vh,16px)}\n#bbRoot .bb-menu .bb-menu-actions .bb-button{height:100%;min-height:0;padding:clamp(9px,2vh,24px);font-size:clamp(17px,min(2.4vw,4.4vh),30px);border-radius:clamp(12px,2vw,20px)}\n#bbRoot .bb-menu .bb-menu-actions .bb-button small{font-size:clamp(10px,min(1.2vw,2.6vh),15px);padding-top:2px}\n@media(max-width:700px){\n#bbRoot:has(.bb-menu) .bb-shell{padding:8px 12px;gap:7px}\n#bbRoot:has(.bb-menu) .bb-logo h1{font-size:18px}\n#bbRoot:has(.bb-menu) .bb-logo>span{font-size:25px}\n#bbRoot .bb-menu{grid-template-columns:1fr;grid-template-rows:minmax(0,.72fr) minmax(0,1.28fr);gap:8px}\n#bbRoot .bb-menu .bb-hero{min-height:0;padding:10px;border-radius:18px}\n#bbRoot .bb-menu .bb-hero-tiles{font-size:clamp(24px,5.5vh,48px)}\n#bbRoot .bb-menu .bb-hero h2{font-size:clamp(19px,3.6vh,28px)}\n#bbRoot .bb-menu .bb-hero p{font-size:11px;margin:1px auto}\n#bbRoot .bb-menu .bb-best-big{margin-top:4px;padding:4px;font-size:11px}\n#bbRoot .bb-menu .bb-best-big strong{font-size:clamp(17px,3.2vh,24px)}\n#bbRoot .bb-menu .bb-menu-actions .bb-button{font-size:clamp(15px,3vh,22px);padding:8px 14px}\n#bbRoot .bb-menu .bb-menu-actions .bb-button small{font-size:11px}\n}\n@media(max-height:510px) and (min-width:701px){\n#bbRoot:has(.bb-menu) .bb-shell{padding-block:5px;gap:4px}\n#bbRoot:has(.bb-menu) .bb-top{min-height:32px}\n#bbRoot .bb-menu .bb-hero-tiles{font-size:36px}\n#bbRoot .bb-menu .bb-hero p{display:none}\n#bbRoot .bb-menu .bb-best-big{margin-top:5px;padding:5px}\n}\n";css.textContent+="\n/* Game layout is fitted to the viewport; menu and board do not require page scrolling */\n#bbRoot:has(.bb-game){overflow:hidden;height:100dvh}\n#bbRoot:has(.bb-game) .bb-shell{height:100dvh;min-height:0;padding:clamp(6px,1vh,12px) clamp(10px,1.5vw,22px);gap:clamp(4px,.8vh,9px);overflow:hidden}\n#bbRoot:has(.bb-game) .bb-view{flex:1;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center}\n#bbRoot:has(.bb-game) .bb-top{flex-shrink:0;min-height:36px}\n#bbRoot:has(.bb-game) .bb-game{width:100%;height:100%;min-height:0;max-width:1450px;grid-template-columns:minmax(0,1fr) minmax(220px,290px);gap:clamp(10px,2vw,27px);align-items:center;margin:0 auto}\n#bbRoot:has(.bb-game) .bb-play-area{height:100%;min-height:0;display:flex;flex-direction:column;justify-content:center;width:min(100%,calc(100dvh - 186px),710px);max-width:100%;margin:auto}\n#bbRoot:has(.bb-game) .bb-stats{margin:0 0 clamp(3px,.8vh,9px);gap:5px;flex-shrink:0}\n#bbRoot:has(.bb-game) .bb-stats>div{padding:clamp(4px,.6vh,8px)}\n#bbRoot:has(.bb-game) .bb-stats strong{font-size:clamp(14px,2.7vh,21px)}\n#bbRoot:has(.bb-game) .bb-board-wrap{width:100%;max-height:min(100%,calc(100dvh - 225px));aspect-ratio:1;align-self:center;flex-shrink:1;min-height:0}\n#bbRoot:has(.bb-game) .bb-board{width:100%;height:100%;aspect-ratio:1;gap:clamp(2px,.4vh,4px);padding:clamp(3px,.6vh,8px)}\n#bbRoot:has(.bb-game) .bb-hand{flex-shrink:0;gap:8px;margin-top:clamp(3px,.7vh,10px)}\n#bbRoot:has(.bb-game) .bb-piece{height:clamp(56px,11vh,90px)}\n#bbRoot:has(.bb-game) .bb-hint{font-size:clamp(10px,1.5vh,12px);margin:clamp(3px,.6vh,7px) 0 0}\n#bbRoot:has(.bb-game) .bb-sidebar{max-height:100%;min-height:0;overflow-y:auto;gap:clamp(7px,1vh,13px);align-self:center}\n#bbRoot:has(.bb-game) #bbMainMenu{font-size:clamp(19px,2.7vh,25px);font-weight:950!important;min-height:clamp(52px,9vh,78px);padding:12px 18px;background:linear-gradient(120deg,#385aa4,#6651ce);border:2px solid #9faefa;box-shadow:0 5px 15px #0004}\n#bbRoot:has(.bb-game) .bb-info,#bbRoot:has(.bb-game) #bbOpponent,#bbRoot:has(.bb-game) #bbChatArea{padding:clamp(8px,1.3vh,14px)}\n#bbRoot:has(.bb-game) .bb-info p{font-size:12px;margin:8px 0 0}\n#bbRoot .bb-save-choice{width:min(100%,1030px);height:min(100%,690px);margin:auto;display:grid;grid-template-columns:1fr 1fr;gap:clamp(16px,4vw,55px);align-items:center;padding:clamp(15px,3vw,38px);border-radius:25px;background:linear-gradient(140deg,#213c78,#161e40);border:2px solid #4c6eaf}\n#bbRoot .bb-save-info{text-align:center;min-height:0}\n#bbRoot .bb-save-eyebrow{color:#ffc86a;letter-spacing:3px;font-size:11px;font-weight:900}\n#bbRoot .bb-save-info h2{font-size:clamp(25px,3vw,45px);margin:8px 0}\n#bbRoot .bb-save-info p{color:#c4d1f1}\n#bbRoot .bb-saved-score{border:1px solid #e5bf6d77;background:#f6c76e17;color:#f5d788;padding:9px;border-radius:13px;margin:12px auto;width:min(100%,270px)}\n#bbRoot .bb-saved-score strong{font-size:28px;display:block}\n#bbRoot .bb-saved-board{display:grid;grid-template-columns:repeat(8,1fr);gap:3px;aspect-ratio:1;width:min(100%,min(33vh,280px));margin:auto;background:#101b39;border:5px solid #304d84;border-radius:12px;padding:5px}\n#bbRoot .bb-save-actions{display:grid;gap:clamp(9px,2vh,18px)}\n#bbRoot .bb-save-actions .bb-button{min-height:clamp(75px,15vh,115px);text-align:left}\n@media(max-width:760px){\n#bbRoot:has(.bb-game) .bb-shell{padding:5px 8px;gap:3px}\n#bbRoot:has(.bb-game) .bb-game{display:flex;flex-direction:column;justify-content:flex-start;gap:clamp(4px,.8vh,9px)}\n#bbRoot:has(.bb-game) .bb-play-area{height:auto;flex:0 0 auto;width:min(100%,calc(100dvh - 300px),440px)}\n#bbRoot:has(.bb-game) .bb-board-wrap{max-height:calc(100dvh - 345px)}\n#bbRoot:has(.bb-game) .bb-sidebar{display:flex;flex-wrap:wrap;justify-content:center;max-height:30vh;overflow:auto}\n#bbRoot:has(.bb-game) #bbMainMenu{width:100%;min-height:45px;padding:7px;font-size:19px}\n#bbRoot:has(.bb-game) .bb-info{display:none}\n#bbRoot:has(.bb-game) .bb-piece{height:clamp(46px,9vh,70px)}\n#bbRoot:has(.bb-game) .bb-hint{display:none}\n#bbRoot .bb-save-choice{grid-template-columns:1fr;height:auto;gap:10px;overflow:auto;max-height:100%}\n#bbRoot .bb-save-info p{margin:3px 0}\n#bbRoot .bb-saved-board{width:min(100%,18vh)}\n#bbRoot .bb-save-actions .bb-button{min-height:52px}\n}\n";css.textContent+=`
/* Polished clear tiers and compact viewport controls. */
.bb-combo-bar{flex-shrink:0;margin:0 0 7px;padding:8px 11px;border:1px solid #53638c;border-radius:12px;background:linear-gradient(110deg,#1c2d53,#25264e);box-shadow:0 3px 14px #0003}.bb-combo-bar>div:first-child{display:flex;align-items:center;justify-content:space-between;gap:8px}.bb-combo-bar strong{font-size:13px;letter-spacing:1px;color:#b9cbef}.bb-combo-bar span{font-size:10px;color:#b8c8e6}.bb-combo-meter{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin-top:6px}.bb-combo-meter span{height:5px;border-radius:4px;background:#ffffff16}.bb-combo-meter .lit{background:#66dbff;box-shadow:0 0 8px #66dbff77}.bb-combo-bar[data-tier=fire]{border-color:#ffb660}.bb-combo-bar[data-tier=fire] strong{color:#ffd58a}.bb-combo-bar[data-tier=fire] .lit{background:#ffb660;box-shadow:0 0 8px #ffb66077}.bb-combo-bar[data-tier=legend]{border-color:#d99bff;background:linear-gradient(110deg,#362659,#222c62)}.bb-combo-bar[data-tier=legend] strong{color:#efc3ff}.bb-combo-bar[data-tier=legend] .lit{background:#e4a8ff;box-shadow:0 0 10px #d99bff99}.bb-combo-bar[data-tier=active] strong{color:#8ae9ff}
@media(max-width:420px){.bb-combo-bar{padding:6px 8px}.bb-combo-bar strong{font-size:11px}.bb-combo-bar span{font-size:9px}}

.bb-piece{--tray-cell:clamp(8px,1.7vh,14px)}
.bb-settings{display:flex;gap:6px}.bb-settings button{flex:1;padding:9px;font-size:11px}
#bbMisses{font-size:9px;white-space:nowrap;color:#b9ccf6}#bbCombo[data-tier=fire]{color:#ffbd68;text-shadow:0 0 14px #ff7b30}#bbCombo[data-tier=legend]{color:#efb3ff;text-shadow:0 0 16px #cb53ff}
.bb-clear-tile{position:absolute;pointer-events:none;background:#d5f8ff;border-radius:5px;animation:bbClear .5s ease-out forwards}.bb-intersection{background:#fff3a3;animation:bbCross .65s ease-out forwards;z-index:2}
.bb-particles[data-tier="2"]{filter:drop-shadow(0 0 3px #66bfff)}.bb-particles[data-tier="3"]{filter:drop-shadow(0 0 6px #ad8aff)}.bb-particles[data-tier="4"]{filter:drop-shadow(0 0 8px #ffad55)}.bb-particles[data-tier="5"]{filter:drop-shadow(0 0 11px #ff79a8)}.bb-particles[data-tier="6"]{filter:drop-shadow(0 0 15px #ffe58f)}
.bb-particles[data-combo=fire] .bb-particle{border-radius:50%;width:12px;height:12px}.bb-particles[data-combo=legend] .bb-particle{box-shadow:0 0 12px white;width:15px;height:15px}
.bb-cell.ghost{background:#a6e4ff66;box-shadow:inset 0 0 0 2px #bcefff}.bb-cell.bad{background:#ff677b40;box-shadow:inset 0 0 0 2px #ff859777}.bb-drag-ghost{opacity:.65}.bb-flash{font-size:clamp(16px,3vw,32px);padding:0 10px}.bb-particles{inset:0}
@keyframes bbClear{0%{opacity:1;transform:scale(1)}45%{opacity:1;transform:scale(1.12)}100%{opacity:0;transform:scale(.1) rotate(15deg)}}
@keyframes bbCross{0%{opacity:1;transform:scale(.5)}40%{opacity:1;transform:scale(1.8);box-shadow:0 0 30px #ffe68b}100%{opacity:0;transform:scale(2.6)}}
#bbRoot.bb-reduced *,#bbRoot.bb-reduced *:before{animation:none!important;transition:none!important}.bb-reduced .bb-flash.show{opacity:1}
#bbRoot:has(.bb-game) .bb-board-wrap{flex-shrink:0;max-height:none}
#bbRoot:has(.bb-game) .bb-play-area{width:min(100%,calc(100dvh - 290px),710px)}
@media(max-width:760px){#bbRoot:has(.bb-game) .bb-play-area{width:min(100%,calc(100dvh - 330px),500px)}#bbRoot:has(.bb-game) .bb-sidebar{width:min(100%,500px);max-height:none;overflow:visible;gap:5px}#bbRoot:has(.bb-game) .bb-settings{width:100%;order:2}#bbRoot:has(.bb-game) .bb-top .bb-logo h1{font-size:18px}#bbRoot:has(.bb-game) .bb-top .bb-logo>span{font-size:25px}.bb-shape{grid-template-columns:repeat(5,12px);grid-template-rows:repeat(5,10px)}}
@media(max-height:500px) and (min-width:600px){#bbRoot:has(.bb-game) .bb-game{display:grid;grid-template-columns:1fr 220px}#bbRoot:has(.bb-game) .bb-play-area{width:min(100%,calc(100dvh - 225px))}#bbRoot:has(.bb-game) .bb-piece{height:44px}#bbRoot:has(.bb-game) .bb-hint{display:none}}
#bbRoot .bb-stats strong{white-space:nowrap;font-variant-numeric:tabular-nums}#bbRoot .bb-stats>div{container-type:inline-size;box-sizing:border-box;min-width:0}#bbRoot .bb-stats strong{max-width:100%;font-size:clamp(9px,12cqi,24px);line-height:1.2;overflow-wrap:anywhere;white-space:normal}#bbRoot .bb-play-area{min-width:0}#bbRoot .bb-stats small,#bbRoot .bb-combo-bar strong,#bbRoot .bb-combo-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}#bbRoot .bb-combo-bar>div:first-child{min-height:19px}#bbRoot .bb-piece.bb-pending{opacity:.55;}`;css.textContent+=` .bb-board-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}.bb-board-pair #bbOpponent{padding:5px;min-width:0}.bb-board-pair .bb-miniboard{cursor:crosshair}.bb-ping{outline:3px solid #ffdc55!important;outline-offset:-3px;box-shadow:inset 0 0 12px #ffdc55!important}.bb-board[data-texture="1"] .filled{background-image:linear-gradient(135deg,#fff7,transparent 45%,#0004)}.bb-board[data-texture="2"] .filled{background-image:repeating-linear-gradient(45deg,#fff4 0 3px,transparent 3px 8px)}.bb-board[data-texture="3"] .filled{background-image:radial-gradient(circle at 30% 25%,#fff9,transparent 60%)}.bb-board[data-texture="4"] .filled{background-image:linear-gradient(90deg,#0005,#fff6,#0005)}.bb-perfect-pulse{position:absolute;inset:0;border:5px solid #fff;border-radius:50%;animation:bbPerfectPulse .9s ease-out forwards;pointer-events:none}@keyframes bbPerfectPulse{from{transform:scale(.08);opacity:1;box-shadow:0 0 25px cyan}to{transform:scale(1.5);opacity:0}}`;css.textContent+=`.bb-board[data-texture="1"] .bb-cell.filled,.bb-hand[data-texture="1"] .bb-shape span{background-image:repeating-linear-gradient(8deg,#4b210b55 0 1px,transparent 2px 5px,#fff2 6px 7px,transparent 8px 12px),linear-gradient(135deg,#f5c18a99,#713a1766);border-radius:3px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="2"] .bb-cell.filled,.bb-hand[data-texture="2"] .bb-shape span{background-image:linear-gradient(135deg,#fff9 0%,#fff2 22%,transparent 24% 48%,#fff7 49%,transparent 53%),linear-gradient(0deg,#071b4455,#d8faff55);border-radius:5px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="3"] .bb-cell.filled,.bb-hand[data-texture="3"] .bb-shape span{background-image:radial-gradient(ellipse at 32% 16%,#fffC,transparent 36%),linear-gradient(0deg,#0005,transparent 50%,#fff4);border-radius:10px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="4"] .bb-cell.filled,.bb-hand[data-texture="4"] .bb-shape span{background-image:conic-gradient(from 45deg at 50% 50%,#fff6,#0003,#fff8,#0005,#fff6);border-radius:3px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="5"] .bb-cell.filled,.bb-hand[data-texture="5"] .bb-shape span{background-image:repeating-linear-gradient(0deg,#fff2 0 1px,transparent 1px 3px),linear-gradient(125deg,#0008,#fff9 40%,#0005 65%,#fff5);border-radius:4px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="6"] .bb-cell.filled,.bb-hand[data-texture="6"] .bb-shape span{background-image:repeating-linear-gradient(115deg,transparent 0 9px,#ffbf42bb 10px,#ff562b 11px,transparent 13px 22px),radial-gradient(ellipse,#9e260a88,#160708aa);border-radius:4px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="7"] .bb-cell.filled,.bb-hand[data-texture="7"] .bb-shape span{background-image:linear-gradient(35deg,transparent 40%,#e5ffff88 42%,transparent 45%),radial-gradient(ellipse at 20% 10%,#fff9,#8ce9ff44 55%,#003a6c55);border-radius:5px;border-color:#ffffff70;box-shadow:inset 0 2px 2px #ffffff80,inset 0 -3px 4px #0005,0 2px 4px #0005}
.bb-board[data-texture="8"] .bb-cell.filled,.bb-hand[data-texture="8"] .bb-shape span{background-image:linear-gradient(145deg,#07152bbb,#0006),radial-gradient(ellipse,#fff5,transparent);border-radius:5px;border-color:var(--tile);box-shadow:inset 0 0 7px var(--tile),0 0 5px var(--tile)}.bb-particle{box-shadow:0 0 7px var(--p),inset 0 1px 2px #fff9;animation:bbMaterialBurst .8s cubic-bezier(.15,.65,.3,1) forwards}@keyframes bbMaterialBurst{0%{transform:translate(-50%,-50%) scale(.5);opacity:1}20%{opacity:1;transform:translate(-50%,-50%) scale(1.25)}100%{transform:translate(var(--dx),var(--dy)) rotate(180deg) scale(.15);opacity:0}}.bb-perfect-pulse{border:4px solid #fff;box-shadow:0 0 22px #8efaff,inset 0 0 22px #8efaff;animation:bbPerfectPulse .9s ease-out forwards}.bb-flash[data-perfect=true] .bb-clear-label{color:#fff5bd;text-shadow:0 0 14px #ffae38,0 3px 8px #000}.bb-clear-tile{box-shadow:inset 0 0 12px #fff9,0 0 9px #a5eaff}`;document.head.appendChild(css);root=document.createElement('div');root.id='bbRoot';root.className='hidden';document.body.appendChild(root);settings();window.addEventListener('pagehide',saveSolo);window.addEventListener('blur',()=>{if(drag){returnGhost(drag.index);drag=null;selected=-1;renderHand()}});try{best=Number(localStorage.getItem('discard-block-puzzle-best'))||0}catch{};document.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointerId)return;
 drag.lastX=e.clientX;drag.lastY=e.clientY;
 if(!drag.active&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>=9){
   drag.active=true;selected=-1;makeGhost(drag.piece,e.clientX,e.clientY);
 }
 if(drag.active){e.preventDefault();moveGhost(e.clientX,e.clientY);}
});
document.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.pointerId)return;
 const p=drag,wasDragging=p.active;
 const at=wasDragging?boardCoords(e.clientX,e.clientY,p.piece):null;
 const stable=at&&p.previewKey===at.x+','+at.y&&performance.now()-(p.previewSince||0)>=90;
 const fits=at&&placeOK(p.piece,at.x,at.y);
 const valid=stable&&fits&&pieceKey(chosen()[p.index])===pieceKey(p.piece);
 if(wasDragging&&!valid)returnGhost(p.index);else removeGhost();drag=null;
 window.bbLastDragAt=Date.now();
 if(wasDragging){
   selected=-1;
   if(valid)tryPlace(p.index,at.x,at.y);
   else {flash(at&&!fits?'That space is blocked. Try another spot.':'Hold over a square briefly to place');renderHand();}
 }else{
   // A tap toggles selection. A held piece is never left selected after release.
   selected=(performance.now()-p.startedAt<350)?(selected===p.index?-1:p.index):-1;
   renderHand();
 }
});
document.addEventListener('pointercancel',e=>{if(!drag||e.pointerId!==drag.pointerId)return;returnGhost(drag.index);drag=null;selected=-1;renderHand();});}
function confirmSoloRestart(){
 const prompt=document.createElement('dialog');
 prompt.className='bb-restart-prompt';
 prompt.setAttribute('aria-label','Restart Block Blast');
 prompt.style.cssText='max-width:calc(100vw - 32px);padding:20px;border:1px solid #7d99d2;border-radius:16px;background:#192b52;color:#fff;';
 prompt.innerHTML='<h2>Restart this run?</h2><p>Your current score and board will reset.</p><form method="dialog"><button class="bb-button outline" type="button">Cancel</button> <button class="bb-button primary" type="submit" value="restart" autofocus>Restart</button></form>';
 prompt.querySelector('button').onclick=()=>prompt.close();
 prompt.addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();prompt.close('restart');}
 });
 prompt.addEventListener('close',()=>{
  prompt.remove();
  if(prompt.returnValue==='restart'){
   removeGhost();drag=null;beginSolo();
  }else if(over&&screen==='game')returnTimer=setTimeout(()=>openMenu(),2600);
 });
 if(over)stopTimers();
 root.append(prompt);
 prompt.showModal();
}
document.addEventListener('keydown',event=>{
 if(event.key.toLowerCase()!=='r'||event.repeat||event.ctrlKey||event.metaKey||event.altKey||
  event.defaultPrevented||event.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')||
  mode!=='solo'||screen!=='game'||!root||root.classList.contains('hidden')||root.classList.contains('db-away')||
  root.querySelector('.bb-restart-prompt'))return;
 event.preventDefault();
 confirmSoloRestart();
});
window.blockBlastIsPlaying=()=>!!(root&&!root.classList.contains('hidden')&&screen==='game'&&playing&&!over);
window.openBlockBlast=()=>{init();screen='menu';root.classList.remove('hidden');window.setDiscardGameActivity?.('Block Blast');render();};
})();