const test = require('node:test');
const assert = require('node:assert/strict');
const { ThreePlayerChess, WIDTH, HEIGHT, isSquare } = require('../arcade-three-player-chess.js');

const square = name => (HEIGHT - Number(name.slice(1))) * WIDTH + name.charCodeAt(0) - 97;
const move = (game, from, to, promotion) => game.move({ from: square(from), to: square(to), promotion });

function position(entries) {
  const game = new ThreePlayerChess();
  game.position.fill(null);
  game.castling.fill(0);
  game.repetitions.clear();
  for (const [name, color, type] of entries) game.position[square(name)] = { color, type };
  return game;
}

test('three complete sets can move in any order, including consecutive moves', () => {
  const game = new ThreePlayerChess();
  assert.equal(game.position.filter((_, index) => isSquare(index)).length, 112);
  for (const color of [0, 1, 2]) {
    const pieces = game.position.filter(piece => piece?.color === color);
    assert.equal(pieces.map(piece => piece.type).sort().join(''), 'bbknnppppppppqrr');
    assert.equal(game.inCheck(color), false);
  }
  assert.equal(move(game, 'c1', 'a1'), false);
  assert.equal(move(game, 'k7', 'i7'), true);
  assert.equal(move(game, 'i7', 'h7'), true);
  assert.equal(move(game, 'b9', 'd9'), true);
  assert.equal(move(game, 'c2', 'c4'), true);
});

test('an online seat can move only its own pieces', () => {
  const game = new ThreePlayerChess();
  const redPawn = { from: square('b9'), to: square('d9') };
  assert.equal(game.move(redPawn, 2), false);
  assert.equal(game.move(redPawn, 1), true);
});

test('castling moves both pieces and requires a safe transit square', () => {
  const entries = [['g1', 0, 'k'], ['j1', 0, 'r'], ['a4', 1, 'k'], ['l7', 2, 'k']];
  const game = position(entries);
  game.castling[0] = 2;
  assert.equal(move(game, 'g1', 'i1'), true);
  assert.equal(game.position[square('i1')].type, 'k');
  assert.equal(game.position[square('h1')].type, 'r');
  assert.equal(game.position[square('j1')], null);
  assert.equal(game.castling[0], 0);

  const unsafe = position([...entries, ['h8', 2, 'r']]);
  unsafe.castling[0] = 2;
  assert.equal(unsafe.inCheck(0), false);
  assert.equal(move(unsafe, 'g1', 'i1'), false);
});

test('en passant stays available until the pawn owner moves again', () => {
  const entries = [['g1', 0, 'k'], ['b5', 0, 'p'], ['a3', 1, 'k'], ['b6', 1, 'p'], ['l8', 2, 'k']];
  const game = position(entries);
  assert.equal(move(game, 'b6', 'd6'), true);
  assert.equal(move(game, 'l8', 'l9'), true);
  assert.equal(move(game, 'l9', 'l8'), true);
  assert.equal(move(game, 'b5', 'c6'), true);
  assert.equal(game.position[square('d6')], null);

  const expired = position(entries);
  assert.equal(move(expired, 'b6', 'd6'), true);
  assert.equal(move(expired, 'a3', 'a4'), true);
  assert.equal(move(expired, 'b5', 'c6'), false);
});

test('each pawn direction requires a promotion choice at its far edge', () => {
  const kings = [['g1', 0, 'k'], ['a3', 1, 'k'], ['l8', 2, 'k']];
  for (const [color, from, to] of [[0, 'g9', 'g10'], [1, 'k6', 'l6'], [2, 'b6', 'a6']]) {
    const game = position([...kings, [from, color, 'p']]);
    assert.equal(move(game, from, to), false);
    assert.equal(move(game, from, to, 'k'), false);
    assert.equal(move(game, from, to, 'n'), true);
    assert.deepEqual(game.position[square(to)], { color, type: 'n' });
  }
});

test('checkmate removes that set immediately and the last active player wins', () => {
  const game = position([
    ['c1', 0, 'k'], ['e1', 0, 'b'], ['a4', 1, 'k'],
    ['e2', 1, 'r'], ['c3', 1, 'r'], ['d3', 1, 'r'], ['l7', 2, 'k']
  ]);
  assert.equal(game.inCheck(0), true);
  assert.ok(game.legalMoves(square('e1')).length);
  assert.equal(move(game, 'e2', 'c2'), true);
  assert.equal(game.eliminated[0], 'Checkmated');
  assert.equal(game.position.some(piece => piece?.color === 0), false);
  assert.equal(game.result, null);
  assert.equal(game.forfeit(2), true);
  assert.deepEqual(game.result, { winner: 1 });
});

test('the other players can keep moving while one color is stalemated', () => {
  const game = position([['c1', 0, 'k'], ['a4', 1, 'k'], ['d3', 1, 'q'], ['l7', 2, 'k']]);
  assert.equal(game.inCheck(0), false);
  assert.deepEqual(game.legalMoves(square('c1')), []);
  assert.equal(move(game, 'l7', 'l8'), true);
  assert.equal(game.result, null);
  assert.equal(move(game, 'd3', 'f5'), true);
  assert.ok(game.legalMoves(square('c1')).length);
});

test('a position repeated three times is a draw without a turn order', () => {
  const game = position([['g1', 0, 'k'], ['g3', 0, 'p'], ['a4', 1, 'k'], ['l7', 2, 'k']]);
  game.updateResult();
  const cycle = [['g1', 'h1'], ['h1', 'g1']];
  for (const [from, to] of [...cycle, ...cycle]) assert.equal(move(game, from, to), true);
  assert.deepEqual(game.result, { draw: 'threefold repetition' });
});
