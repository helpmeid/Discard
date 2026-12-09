(()=>{
'use strict';
const W=10,H=20,SHAPES={
 I:[[0,1],[1,1],[2,1],[3,1]],O:[[1,0],[2,0],[1,1],[2,1]],
 T:[[1,0],[0,1],[1,1],[2,1]],S:[[1,0],[2,0],[0,1],[1,1]],
 Z:[[0,0],[1,0],[1,1],[2,1]],J:[[0,0],[0,1],[1,1],[2,1]],
 L:[[2,0],[0,1],[1,1],[2,1]]
},COLORS={I:'#40dcff',O:'#ffe36a',T:'#b484ff',S:'#57eea1',Z:'#ff688b',J:'#6595ff',L:'#ffad62'};
const $=id=>document.getElementById('tet'+id);
let root, board, active, queue = [], bag = [], held = null, holdUsed = false;
let score = 0, lines = 0, level = 1, best = 0, playing = false, paused = false, over = false;
let frame = null, last = null, gravity = 0, grounded = 0, lockResets = 0, dirty = true;
let direction = null, repeatAt = 0, playTime = 0, displayedSecond = -1;
const heldKeys = new Map(), pointers = new Map(), oneShotKeys = new Set();
const REPEAT_DELAY = 125, REPEAT_RATE = 33, LOCK_DELAY = 440;
const key = 'discard-tetris-best-v1';
const stageCells = [], displayed = Array(W * H).fill(null), previews = new Map();
let displayedOverlay = null, clearBannerTimer;
let lastHardDrop = -Infinity;
const DROP_GUARD_MS = 90;
function editableTarget(target) {
  return target instanceof Element && !!target.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"],[role="textbox"]');
}
function clearControls() {
  heldKeys.clear();
  pointers.clear();
  direction = null;
}
function activeActions() { return [...heldKeys.values(), ...pointers.values()]; }
function syncDirection() {
  const next = activeActions().reverse().find(action => action === 'left' || action === 'right') || null;
  if (next === direction) return;
  direction = next;
  if (direction) {
    press(direction);
    repeatAt = performance.now() + REPEAT_DELAY;
  }
}
const empty = () => Array.from({ length: H }, () => Array(W).fill(''));
function refill() {
  if (!bag.length) {
    bag = Object.keys(SHAPES);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.random() * (i + 1) | 0;
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}
function fillQueue() { while (queue.length < 5) queue.push(refill()); }
function collides(piece, dx = 0, dy = 0, cells = piece.cells) {
  return cells.some(([cx, cy]) => {
    const x = piece.x + cx + dx, y = piece.y + cy + dy;
    return x < 0 || x >= W || y >= H || (y >= 0 && !!board[y][x]);
  });
}
function endGame() {
  clearControls();
  playing = false;
  over = true;
  render();
}
function spawn(type) {
  const next = type || queue.shift();
  active = { type: next, cells: SHAPES[next], x: 3, y: -1 };
  fillQueue();
  gravity = grounded = lockResets = 0;
  if (collides(active)) endGame();
}
function start() {
  stopFrame();
  clearControls();
  board = empty();
  queue = [];
  bag = [];
  held = null;
  holdUsed = false;
  score = lines = playTime = 0;
  displayedSecond = -1;
  clearTimeout(clearBannerTimer);
  setText("Time", "0:00");
  $("Clear").getAnimations?.().forEach(animation => animation.cancel());
  $("Clear").hidden = true;
  level = 1;
  playing = true;
  paused = over = false;
  fillQueue();
  spawn();
  last = null;
  render();
}
function stopFrame() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}
function render() {
  dirty = true;
  if (frame === null) frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = null;
  if (!root || root.classList.contains('hidden')) return;
  if (root.classList.contains('db-away') && playing && !paused) {
    clearControls();
    paused = true;
    last = null;
    dirty = true;
  }
  if (playing && !paused && !document.hidden) {
    const passed = last === null ? 0 : Math.max(0, now - last);
    const dt = Math.min(64, passed);
    last = now;
    playTime += passed;
    const seconds = Math.floor(playTime / 1000);
    if (seconds !== displayedSecond) {
      displayedSecond = seconds;
      setText("Time", Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0"));
    }
    if (direction && now >= repeatAt) {
      press(direction);
      repeatAt = Math.max(repeatAt + REPEAT_RATE, now);
    }
    const soft = activeActions().includes('down');
    const speed = soft ? 38 : Math.max(95, 820 * Math.pow(.82, level - 1));
    if (collides(active, 0, 1)) {
      grounded += dt;
      if (grounded >= LOCK_DELAY) lock();
    } else {
      grounded = 0;
      gravity += dt;
      while (gravity >= speed && !collides(active, 0, 1)) {
        gravity -= speed;
        active.y++;
        if (soft) score++;
        dirty = true;
      }
    }
  }
  if (dirty) {
    draw();
    dirty = false;
  }
  if (playing && !paused && !document.hidden && frame === null) frame = requestAnimationFrame(tick);
}
function resetLock(wasGrounded) {
  if (wasGrounded && lockResets < 12) {
    grounded = 0;
    lockResets++;
  }
}
function move(dx) {
  if (!playing || paused || collides(active, dx)) return;
  const wasGrounded = collides(active, 0, 1);
  active.x += dx;
  resetLock(wasGrounded);
  render();
}
function rotate() {
  if (!playing || paused || active.type === 'O') return;
  const pivot = active.type === 'I' ? 3 : 2;
  const rotated = active.cells.map(([x, y]) => [pivot - y, x]);
  const wasGrounded = collides(active, 0, 1);
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1], [0, -2]]) {
    if (collides(active, dx, dy, rotated)) continue;
    active.cells = rotated;
    active.x += dx;
    active.y += dy;
    resetLock(wasGrounded);
    render();
    return;
  }
}
function hardDrop() {
  if (!playing || paused) return;
  const now = performance.now();
  if (now - lastHardDrop < DROP_GUARD_MS) return;
  lastHardDrop = now;
  const target = ghostY();
  score += (target - active.y) * 2;
  active.y = target;
  lock();
}
function lock() {
  if (active.cells.some(([, cy]) => active.y + cy < 0)) {
    endGame();
    return;
  }
  for (const [cx, cy] of active.cells) board[active.y + cy][active.x + cx] = active.type;
  const kept = board.filter(row => !row.every(Boolean));
  const removed = H - kept.length;
  if (removed) {
    board = [...Array.from({ length: removed }, () => Array(W).fill('')), ...kept];
    const gained = [0, 100, 300, 500, 800][removed] * level;
    score += gained;
    const banner = $("Clear");
    const count = ["", "Single", "Double", "Triple", "Four lines"][removed];
    banner.textContent = count + "  +" + gained.toLocaleString();
    banner.hidden = false;
    banner.getAnimations?.().forEach(animation => animation.cancel());
    if (!banner.animate || $("Flash").hidden) {
      clearTimeout(clearBannerTimer);
      clearBannerTimer = setTimeout(() => { banner.hidden = true; }, 800);
    } else {
      banner.animate([{ opacity: 0, transform: "translateY(6px)" }, {
        opacity: 1, transform: "translateY(0)", offset: .18
      }, { opacity: 1, offset: .72 }, { opacity: 0, transform: "translateY(-15px)" }],
      { duration: 850 }).onfinish = () => { banner.hidden = true; };
    }
    lines += removed;
    level = 1 + Math.floor(lines / 10);
    if (!$('Flash').hidden && typeof $('Flash').animate === 'function') {
      $('Flash').animate([{ opacity: .62 }, { opacity: 0 }], { duration: 230 });
    }
  }
  if (score > best) {
    best = score;
    try { localStorage.setItem(key, String(best)); } catch {}
  }
  holdUsed = false;
  spawn();
  render();
}
function hold() {
  if (!playing || paused || holdUsed) return;
  const old = active.type;
  spawn(held);
  held = old;
  holdUsed = true;
  render();
}
function ghostY() {
  let dy = 0;
  while (!collides(active, 0, dy + 1)) dy++;
  return active.y + dy;
}
function cellMarkup(type) {
  return '<div class="tet-cell' + (type ? ' filled" style="--c:' + COLORS[type] + '"' : '"') + '></div>';
}
function miniature(type) {
  if (!type) return '';
  const cells = SHAPES[type];
  return '<div class="tet-mini">' + Array.from({ length: 16 }, (_, i) =>
    cellMarkup(cells.some(([x, y]) => x === i % 4 && y === (i >> 2)) ? type : '')).join('') + '</div>';
}
function setText(id, value) {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
}
function setPreview(id, signature, markup) {
  if (previews.get(id) === signature) return;
  previews.set(id, signature);
  $(id).innerHTML = markup();
}
function draw() {
  const cells = board.flat();
  if (playing && active) {
    const target = ghostY();
    for (const [x, y] of active.cells) {
      const row = target + y, index = row * W + active.x + x;
      if (row >= 0 && !cells[index]) cells[index] = 'ghost';
    }
    for (const [x, y] of active.cells) {
      const row = active.y + y;
      if (row >= 0) cells[row * W + active.x + x] = active.type;
    }
  }
  cells.forEach((type, i) => {
    if (displayed[i] === type) return;
    displayed[i] = type;
    stageCells[i].className = 'tet-cell' + (type === 'ghost' ? ' ghost' : type ? ' filled tet-color-' + type : '');
  });
  setText('Score', score.toLocaleString());
  setText('Best', best.toLocaleString());
  setText('Lines', String(lines));
  setText('Level', String(level));
  setText('Pause', paused ? '▶ Resume' : 'Ⅱ Pause');
  setPreview('Next', queue.slice(0, 3).join(''), () => queue.slice(0, 3).map(miniature).join(''));
  setPreview('Hold', held, () => miniature(held) || '<span class="tet-muted">Empty</span>');
  const overlay = over ? 'over' : paused ? 'paused' : 'ready';
  if (overlay !== displayedOverlay) {
    displayedOverlay = overlay;
    $('Overlay').classList.toggle('hidden', overlay === 'ready');
    $('Overlay').innerHTML = over ? '<h2>Game over</h2><p>Final score: ' + score.toLocaleString() +
      '</p><button class="tet-btn primary" id="tetAgain">Play again</button>' :
      paused ? '<h2>Paused</h2><button class="tet-btn primary" id="tetResume">Resume</button>' : '';
    if (over) $('Again').onclick = start;
    if (paused) $('Resume').onclick = togglePause;
  }
}
function togglePause() {
  if (!playing) return;
  clearControls();
  paused = !paused;
  last = null;
  render();
}
function close() {
  clearControls();
  oneShotKeys.clear();
  stopFrame();
  playing = paused = false;
  root?.classList.add('hidden');
  window.setDiscardGameActivity?.('');
  document.querySelector('#gamesHub')?.classList.remove('hidden');
}
function press(action) {
  switch (action) {
    case 'left': move(-1); break;
    case 'right': move(1); break;
    case 'rotate': rotate(); break;
    case 'down':
      if (playing && !paused && !collides(active, 0, 1)) {
        active.y++;
        gravity = 0;
        score++;
        render();
      }
      break;
    case 'drop': hardDrop(); break;
    case 'hold': hold(); break;
    case 'pause': togglePause(); break;
  }
}
function setup(){if(root)return;const style=document.createElement('style');style.textContent=`
#tetRoot{position:fixed;inset:0;z-index:15000;background:radial-gradient(ellipse at 45% -25%,#243e72,#090e22 65%);color:#f0f6ff;overflow:auto;font:500 14px/1.4 system-ui,sans-serif}
#tetRoot.hidden{display:none!important}#tetRoot *{box-sizing:border-box}
#tetRoot .tet-shell{max-width:980px;min-height:100dvh;margin:auto;padding:14px 20px;display:flex;flex-direction:column;gap:14px}
#tetRoot .tet-top{display:flex;justify-content:space-between;align-items:center;gap:12px}#tetRoot h1{font-size:clamp(22px,3vw,33px);margin:0;letter-spacing:3px;background:linear-gradient(90deg,#5bdcff,#bd85ff);background-clip:text;color:transparent}#tetRoot .tet-kicker{color:#8a9fca;letter-spacing:2px;font-size:10px;font-weight:800}
#tetRoot .tet-content{display:grid;grid-template-columns:minmax(0, min(340px, calc((100dvh - 130px) / 2))) minmax(0,240px);gap:24px;justify-content:center;align-items:start}
#tetRoot .tet-board-frame{position:relative;padding:7px;border:2px solid #58689e;border-radius:12px;background:#0e1733;box-shadow:0 0 60px #549aff20}
#tetRoot .tet-board{width:100%;aspect-ratio:1/2;display:grid;grid-template-columns:repeat(10,minmax(0,1fr));grid-template-rows:repeat(20,minmax(0,1fr));gap:2px;background:#091126;contain:layout paint}
#tetRoot .tet-cell{min-width:0;min-height:0;border:1px solid #23305055;border-radius:3px;background:#17233c45}
#tetRoot .tet-cell.filled{background:var(--c);border:1px solid #ffffff66;box-shadow:inset -2px -2px 0 #0003,inset 1px 1px 0 #fff7}
#tetRoot .tet-cell.ghost{border:1px dashed #b6d6ff95;background:#b6d6ff14}
${Object.entries(COLORS).map(([type,color])=>'#tetRoot .tet-color-'+type+'{--c:'+color+'}').join('')}
#tetRoot .tet-flash{position:absolute;inset:7px;pointer-events:none;background:#c4f0ff;border-radius:8px;opacity:0;z-index:3}
#tetRoot .tet-controls button{touch-action:none;user-select:none}
#tetRoot button:focus-visible{outline:2px solid #a8efff;outline-offset:2px}
#tetRoot .tet-side{display:flex;flex-direction:column;gap:10px}#tetRoot .tet-card{border:1px solid #475782;background:#151e3b;border-radius:12px;padding:11px 14px}
#tetRoot .tet-card small{display:block;color:#9bafd8;letter-spacing:1.6px;font-weight:750;font-size:10px}#tetRoot .tet-card strong{font-size:26px;font-variant-numeric:tabular-nums}
#tetRoot .tet-metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px}#tetRoot .tet-metrics .tet-card{padding:8px 11px}
#tetRoot .tet-mini{display:grid;grid-template-columns:repeat(4,20px);grid-template-rows:repeat(4,20px);gap:2px;margin:7px auto 11px;width:max-content}#tetRoot .tet-mini .tet-cell{border-color:transparent;background:transparent}#tetRoot .tet-mini .tet-cell.filled{background:var(--c);border-color:#ffffff55}
#tetRoot .tet-btn{border:1px solid #6274ac;background:#25365f;color:#f3f8ff;border-radius:10px;padding:10px 13px;cursor:pointer;font-weight:750}#tetRoot .tet-btn.primary{border-color:#5496ff;background:linear-gradient(125deg,#347cce,#7757d3)}#tetRoot .tet-btn:hover{filter:brightness(1.2)}
#tetRoot .tet-actions{display:flex;gap:8px;flex-wrap:wrap}#tetRoot .tet-help{color:#a7b8dd;font-size:12px;line-height:1.9}
#tetRoot .tet-overlay{position:absolute;inset:7px;background:#090e22dc;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:13px;z-index:4;border-radius:8px}#tetRoot .tet-overlay.hidden{display:none!important}#tetRoot .tet-overlay h2{letter-spacing:3px;font-size:27px;margin:0}#tetRoot .tet-overlay p{margin:0}
#tetRoot .tet-controls{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;touch-action:manipulation}#tetRoot .tet-controls .tet-btn{min-width:48px;padding:11px}
#tetRoot .tet-playtime{color:#a9c6f5;font-size:13px;text-align:center}#tetRoot .tet-muted{color:#8090b7}
@media(max-width:650px){#tetRoot .tet-shell{padding:8px;gap:7px}#tetRoot .tet-content{grid-template-columns:minmax(0, min(53vw,280px, calc((100dvh - 135px) / 2))) minmax(0,140px);gap:8px}#tetRoot .tet-card{padding:7px}#tetRoot .tet-card strong{font-size:18px}#tetRoot .tet-mini{grid-template-columns:repeat(4,13px);grid-template-rows:repeat(4,13px);gap:1px}#tetRoot .tet-help{font-size:10px}#tetRoot .tet-board{gap:1px}#tetRoot .tet-controls{gap:4px}#tetRoot .tet-controls .tet-btn{min-width:40px;padding:9px}#tetRoot .tet-side{gap:5px}#tetRoot .tet-controls{position:sticky;bottom:0;z-index:5;padding:6px;background:#101a31e8;border:1px solid #405583;border-radius:12px}}
@media(max-height:690px) and (min-width:651px){#tetRoot .tet-content{grid-template-columns:minmax(0,230px) minmax(0,250px)}}
`;document.head.appendChild(style);
root=document.createElement('section');root.id='tetRoot';root.className='hidden';root.innerHTML=`
<div class="tet-shell"><header class="tet-top"><div><h1>TETRIS</h1></div><button id="tetExit" class="tet-btn">✕ Close Tab</button></header>
<div class="tet-content"><div class="tet-board-frame"><div id="tetBoard" class="tet-board" aria-label="10 by 20 Tetris board"></div><div id="tetFlash" class="tet-flash" aria-hidden="true"></div><div id="tetClear" class="tet-clear" role="status" hidden></div><div id="tetOverlay" class="tet-overlay hidden"></div></div>
<aside class="tet-side"><div class="tet-card tet-next-card"><small>Next</small><div id="tetNext"></div></div><div class="tet-card tet-hold-card"><small>Hold</small><div id="tetHold"></div></div><div class="tet-metrics"><div class="tet-card"><small>SCORE</small><strong id="tetScore">0</strong></div><div class="tet-card"><small>BEST</small><strong id="tetBest">0</strong></div><div class="tet-card"><small>LINES</small><strong id="tetLines">0</strong></div><div class="tet-card"><small>LEVEL</small><strong id="tetLevel">1</strong></div><div class="tet-card tet-clock"><small>TIME</small><strong id="tetTime">0:00</strong></div></div><div class="tet-actions"><button class="tet-btn" id="tetPause">Ⅱ Pause</button><button class="tet-btn" id="tetRestart">↻ Restart</button></div><div class="tet-help">← → or A/D move · ↑ or W rotate · ↓ or S soft drop<br>Space hard drop · C hold · P pause</div></aside></div>
<div class="tet-controls"><button class="tet-btn" data-action="left">◀</button><button class="tet-btn" data-action="rotate">↻</button><button class="tet-btn" data-action="right">▶</button><button class="tet-btn" data-action="down">▼</button><button class="tet-btn primary" data-action="drop">DROP</button><button class="tet-btn" data-action="hold">HOLD</button></div><div class="tet-playtime" data-playtime="tetris">0h 0m played</div>
</div>`;document.body.appendChild(root);
$('Exit').onclick=close;$('Pause').onclick=togglePause;$('Restart').onclick=start;
$('Flash').hidden = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
for (let i = 0; i < W * H; i++) {
  const node = document.createElement('div');
  node.className = 'tet-cell';
  stageCells.push(node);
}
$('Board').append(...stageCells);
root.querySelectorAll('[data-action]').forEach(button => {
  const action = button.dataset.action;
  let lastPointerAction = -Infinity;
  button.onpointerdown = event => {
    if (event.button !== 0 || !playing || paused) return;
    event.preventDefault();
    if (pointers.has(event.pointerId)) return;
    lastPointerAction = performance.now();
    button.setPointerCapture(event.pointerId);
    if (action === 'left' || action === 'right' || action === 'down') {
      pointers.set(event.pointerId, action);
      if (action === 'down') press(action);
      else syncDirection();
    } else { pointers.set(event.pointerId, action); press(action); }
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = event => {
    if (pointers.delete(event.pointerId)) syncDirection();
  };
  button.onclick = event => {
    if (event.detail !== 0 || performance.now() - lastPointerAction < 700) return;
    if ([...oneShotKeys].some(key => keyActions[key] === action)) return;
    press(action);
  };
});
// Avoid a focused DROP button generating a second click from the same Space key.
root.querySelector('[data-action="drop"]').addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();}});
const keyActions={'ArrowLeft':'left','ArrowRight':'right','ArrowDown':'down','ArrowUp':'rotate','a':'left','d':'right','s':'down','w':'rotate',' ':'drop','c':'hold','p':'pause'};
window.addEventListener('keydown', event => {
  if ((root.classList.contains('hidden') || root.classList.contains('db-away')) || editableTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const action = keyActions[key];
  if (!action) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (event.repeat || heldKeys.has(key) || oneShotKeys.has(key)) return;
  if (action === 'left' || action === 'right' || action === 'down') {
    if (!playing || paused) return;
    heldKeys.set(key, action);
    if (action === 'down') press(action);
    else syncDirection();
  } else {
    oneShotKeys.add(key);
    press(action);
  }
}, { capture: true });
window.addEventListener('keyup', event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  oneShotKeys.delete(key);
  if (heldKeys.delete(key)) syncDirection();
});
window.addEventListener('blur', () => {
  clearControls();
  oneShotKeys.clear();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing && !paused) {
    clearControls();
    oneShotKeys.clear();
    paused = true;
    render();
  }
  last = null;
});
try{best=Number(localStorage.getItem(key))||0;}catch{}
}
window.tetrisIsPlaying=()=>!!(root&&!root.classList.contains('hidden')&&playing&&!paused&&!over);
window.openTetris=()=>{setup();root.classList.remove('hidden');window.setDiscardGameActivity?.('Tetris');start();};
})();
