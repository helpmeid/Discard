const test = require('node:test');
const assert = require('node:assert/strict');
const { ThreePlayerChess, WIDTH, HEIGHT, isSquare } = require('../arcade-three-player-chess.js');

const square = name => (HEIGHT - Number(name.slice(1))) * WIDTH + name.charCodeAt(0) - 97;
const move = (game, from, to, promotion) => game.move({ from: square(from), to: square(to), promotion });

function position(turn, entries) {
  const game = new ThreePlayerChess();
  game.position.fill(null);
  game.castling.fill(0);
  game.repetitions.clear();
  game.turn = turn;
  for (const [name, color, type] of entries) game.position[square(name)] = { color, type };
  return game;
}

test('three complete sets line up on three sides and take distinct turns', () => {
  const game = new ThreePlayerChess();
  assert.equal(game.position.filter((_, index) => isSquare(index)).length, 112);
  for (const color of [0, 1, 2]) {
    const pieces = game.position.filter(piece => piece?.color === color);
    assert.equal(pieces.map(piece => piece.type).sort().join(''), 'bbknnppppppppqrr');
    assert.equal(game.inCheck(color), false);
  }
  assert.equal(move(game, 'b9', 'd9'), false);
  assert.equal(move(game, 'c1', 'a1'), false);
  assert.equal(move(game, 'c2', 'c4'), true);
  assert.equal(game.turn, 1);
  assert.equal(move(game, 'b9', 'd9'), true);
  assert.equal(game.turn, 2);
  assert.equal(move(game, 'k7', 'i7'), true);
  assert.equal(game.turn, 0);
});

test('castling moves both pieces and requires a safe transit square', () => {
  const entries = [['g1', 0, 'k'], ['j1', 0, 'r'], ['a4', 1, 'k'], ['l7', 2, 'k']];
  const game = position(0, entries);
  game.castling[0] = 2;
  assert.equal(move(game, 'g1', 'i1'), true);
  assert.equal(game.position[square('i1')].type, 'k');
  assert.equal(game.position[square('h1')].type, 'r');
  assert.equal(game.position[square('j1')], null);
  assert.equal(game.castling[0], 0);

  const unsafe = position(0, [...entries, ['h8', 2, 'r']]);
  unsafe.castling[0] = 2;
  assert.equal(unsafe.inCheck(0), false);
  assert.equal(move(unsafe, 'g1', 'i1'), false);
});

test('en passant lasts through the second opponent and expires on the pawn owner’s turn', () => {
  const entries = [['g1', 0, 'k'], ['b5', 0, 'p'], ['a3', 1, 'k'], ['b6', 1, 'p'], ['l8', 2, 'k']];
  const game = position(1, entries);
  assert.equal(move(game, 'b6', 'd6'), true);
  assert.equal(move(game, 'l8', 'l9'), true);
  assert.equal(move(game, 'b5', 'c6'), true);
  assert.equal(game.position[square('d6')], null);

  const expired = position(1, entries);
  for (const [from, to] of [['b6', 'd6'], ['l8', 'l9'], ['g1', 'g2'], ['a3', 'a4'], ['l9', 'l8']]) {
    assert.equal(move(expired, from, to), true, `${from} to ${to}`);
  }
  assert.equal(move(expired, 'b5', 'c6'), false);
});

test('each pawn direction requires a promotion choice at its far edge', () => {
  const kings = [['g1', 0, 'k'], ['a3', 1, 'k'], ['l8', 2, 'k']];
  for (const [color, from, to] of [[0, 'g9', 'g10'], [1, 'k6', 'l6'], [2, 'b6', 'a6']]) {
    const game = position(color, [...kings, [from, color, 'p']]);
    assert.equal(move(game, from, to), false);
    assert.equal(move(game, from, to, 'k'), false);
    assert.equal(move(game, from, to, 'n'), true);
    assert.deepEqual(game.position[square(to)], { color, type: 'n' });
  }
});

test('checkmate removes just that set and forfeiting leaves the last active player as winner', () => {
  const game = position(2, [
    ['c1', 0, 'k'], ['e1', 0, 'b'], ['a4', 1, 'k'],
    ['c2', 1, 'r'], ['c3', 1, 'r'], ['d3', 1, 'r'], ['l7', 2, 'k']
  ]);
  assert.equal(game.inCheck(0), true);
  assert.equal(move(game, 'l7', 'k8'), true);
  assert.equal(game.eliminated[0], 'Checkmated');
  assert.equal(game.position.some(piece => piece?.color === 0), false);
  assert.equal(game.turn, 1);
  assert.equal(game.result, null);
  assert.equal(game.forfeit(2), true);
  assert.deepEqual(game.result, { winner: 1 });
});

test('a position repeated three times with the same seat to move is a draw', () => {
  const game = position(0, [['g1', 0, 'k'], ['g3', 0, 'p'], ['a4', 1, 'k'], ['l7', 2, 'k']]);
  game.updateTurn();
  const cycle = [['g1', 'h1'], ['a4', 'a5'], ['l7', 'l8'], ['h1', 'g1'], ['a5', 'a4'], ['l8', 'l7']];
  for (const [from, to] of [...cycle, ...cycle]) assert.equal(move(game, from, to), true);
  assert.deepEqual(game.result, { draw: 'threefold repetition' });
});
