const test = require('node:test');
const assert = require('node:assert/strict');
const { ThreePlayerChess, WIDTH, HEIGHT, isSquare } = require('../arcade-three-player-chess.js');

const piece = (game, color, type) => game.pieces.find(actor => actor?.color === color && actor.type === type);
const walk = (game, actor, dx, dy) => game.setControl(actor.color, { id: actor.id, dx, dy });

function arrange(...entries) {
  const game = new ThreePlayerChess();
  const active = entries.map(([color, type, x, y]) => Object.assign(piece(game, color, type), { x, y }));
  game.pieces = game.pieces.map(actor => active.includes(actor) ? actor : null);
  return { game, active };
}

function tick(game, count) {
  for (let step = 0; step < count; step++) game.step(1 / 30);
}

test('three full sets start on the three sides of the clipped board', () => {
  const game = new ThreePlayerChess();
  assert.equal(Array.from({ length: WIDTH * HEIGHT }, (_, index) => isSquare(index)).filter(Boolean).length, 112);
  for (const color of [0, 1, 2]) {
    const set = game.pieces.filter(actor => actor.color === color);
    assert.equal(set.map(actor => actor.type).sort().join(''), 'bbknnppppppppqrr');
    assert.equal(new Set(set.map(actor => actor.id)).size, 16);
    for (const { x, y } of set) assert.equal(isSquare(Math.floor(y) * WIDTH + Math.floor(x)), true);
  }
});

test('the three players steer their own pieces independently and release stops movement', () => {
  const game = new ThreePlayerChess();
  const white = piece(game, 0, 'p');
  const red = piece(game, 1, 'p');
  const blue = piece(game, 2, 'p');
  assert.equal(game.setControl(1, { id: blue.id, dx: -1, dy: 0 }), false);
  assert.equal(game.setControl(2, { id: blue.id, dx: 8, dy: 0 }), false);
  walk(game, white, 0, -1);
  walk(game, red, 1, 0);
  walk(game, blue, -1, 0);
  tick(game, 5);
  assert.ok(white.y < 8.5);
  assert.ok(red.x > 1.5);
  assert.ok(blue.x < 10.5);
  const previous = white.y;
  game.setControl(0, null);
  tick(game, 5);
  assert.equal(white.y, previous);
  assert.ok(red.x > 2);
});

test('diagonal walks have the same speed and friendly pieces block movement', () => {
  const { game, active: [white, red] } = arrange([0, 'p', 5, 5], [1, 'p', 8, 5]);
  walk(game, white, 1, -1);
  walk(game, red, 0, -1);
  tick(game, 5);
  assert.ok(Math.abs(Math.hypot(white.x - 5, white.y - 5) - (5 - red.y)) < 0.0001);

  const blocked = arrange([0, 'p', 5, 5], [0, 'n', 5, 4]);
  walk(blocked.game, blocked.active[0], 0, -1);
  tick(blocked.game, 20);
  assert.ok(blocked.active[0].y >= 4.66);
  assert.equal(blocked.active[1].y, 4);
});

test('pieces stop at the edge of the board and its cut-out corners', () => {
  const { game, active: [actor] } = arrange([0, 'p', 1.5, 7.2]);
  walk(game, actor, 0, 1);
  tick(game, 30);
  assert.ok(actor.y <= 8 - 0.33);
  walk(game, actor, -1, 0);
  tick(game, 30);
  assert.ok(actor.x >= 0.33);
});

test('walking into a stationary enemy captures it and leaves friendly pieces intact', () => {
  const { game, active: [white, red, blue] } = arrange([0, 'p', 5, 5], [1, 'n', 6, 5], [2, 'p', 9, 5]);
  walk(game, white, 1, 0);
  tick(game, 8);
  assert.equal(game.pieces[red.id], null);
  assert.equal(game.pieces[white.id], white);
  assert.equal(game.pieces[blue.id], blue);
  const snapshot = game.snapshot();
  assert.equal(snapshot.positions[red.id], null);
  assert.equal(snapshot.positions[white.id][0], Math.round(white.x * 100));
  assert.equal(snapshot.revision, 8);
});

test('head-on collisions resolve both pieces together', () => {
  const { game, active: [white, blue] } = arrange([0, 'p', 5, 5], [2, 'p', 6, 5]);
  walk(game, white, 1, 0);
  walk(game, blue, -1, 0);
  tick(game, 3);
  assert.equal(game.pieces[white.id], null);
  assert.equal(game.pieces[blue.id], null);
});

test('a king capture knocks out that whole color and the last king wins', () => {
  const { game, active: [white, red, redPawn] } = arrange([0, 'k', 5, 5], [1, 'k', 6, 5], [1, 'p', 7, 6], [2, 'k', 10, 4]);
  walk(game, white, 1, 0);
  tick(game, 7);
  assert.equal(game.pieces[red.id], null);
  assert.equal(game.pieces[redPawn.id], null);
  assert.equal(game.eliminated[1], 'King captured');
  assert.equal(game.result, null);
  assert.equal(game.forfeit(2), true);
  assert.deepEqual(game.result, { winner: 0 });
  assert.equal(game.step(1 / 30), false);
});

test('a head-on collision between the final kings is a draw', () => {
  const { game, active: [white, blue] } = arrange([0, 'k', 5, 5], [2, 'k', 6, 5]);
  game.forfeit(1);
  walk(game, white, 1, 0);
  walk(game, blue, -1, 0);
  tick(game, 3);
  assert.deepEqual(game.result, { winner: null });
});
