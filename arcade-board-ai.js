(() => {
  "use strict";

  function choose(position, depth, milliseconds = 120) {
    const deadline = performance.now() + milliseconds;
    const candidates = position.moves();
    if (!candidates.length) return null;
    let best = candidates[0];
    let expired = false;

    function search(remaining, alpha, beta) {
      if (performance.now() >= deadline) expired = true;
      if (expired) return 0;
      const terminal = position.result();
      if (terminal !== null) return terminal * (100000 + remaining);
      if (!remaining) return position.score();
      const moves = position.moves();
      if (!moves.length) return position.stuck() * (100000 + remaining);
      const max = position.computerTurn();
      let value = max ? -Infinity : Infinity;
      for (const move of moves) {
        position.push(move);
        const next = search(remaining - 1, alpha, beta);
        position.pop();
        if (expired) break;
        if (max) {
          value = Math.max(value, next);
          alpha = Math.max(alpha, value);
        } else {
          value = Math.min(value, next);
          beta = Math.min(beta, value);
        }
        if (alpha >= beta) break;
      }
      return value;
    }

    for (let horizon = 1; horizon <= depth && !expired; horizon++) {
      let score = -Infinity;
      let nextBest = best;
      const ordered = [best, ...candidates.filter(move => move !== best)];
      for (const move of ordered) {
        position.push(move);
        const value = search(horizon - 1, score, Infinity);
        position.pop();
        if (expired) break;
        if (value > score) {
          score = value;
          nextBest = move;
        }
      }
      if (!expired) best = nextBest;
      if (score >= 100000) break;
    }
    return best;
  }

  const order = [3, 2, 4, 1, 5, 0, 6];
  const windows = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      if (r + 3 * dr >= 6 || c + 3 * dc < 0 || c + 3 * dc >= 7) continue;
      windows.push([0, 1, 2, 3].map(i => (r + i * dr) * 7 + c + i * dc));
    }
  }

  function four(slots) {
    const board = slots.slice();
    const history = [];
    let turn = 2;
    function evaluate(terminal) {
      let score = 0;
      for (const line of windows) {
        let red = 0, yellow = 0;
        for (const i of line) {
          red += board[i] === 1;
          yellow += board[i] === 2;
        }
        if (terminal && (red === 4 || yellow === 4)) return yellow === 4 ? 1 : -1;
        if (!terminal && !red) score += [0, 2, 13, 72][yellow] || 0;
        if (!terminal && !yellow) score -= [0, 2, 15, 80][red] || 0;
      }
      if (terminal) return board.every(Boolean) ? 0 : null;
      for (let i = 3; i < 42; i += 7) score += board[i] === 2 ? 5 : board[i] === 1 ? -5 : 0;
      return score;
    }
    return choose({
      moves: () => order.filter(c => !board[c]),
      push(col) {
        let i = 35 + col;
        while (board[i]) i -= 7;
        board[i] = turn;
        history.push(i);
        turn = 3 - turn;
      },
      pop() { board[history.pop()] = 0; turn = 3 - turn; },
      computerTurn: () => turn === 2,
      result: () => evaluate(true),
      score: () => evaluate(false),
      stuck: () => 0
    }, 6);
  }

  function checkers(position, turn, forced, movesFor, playMove) {
    const history = [];
    const board = position.slice();
    return choose({
      moves: () => movesFor(board, turn, forced).sort((a,b) => (b.jumped >= 0 ? 10 : 0) - (a.jumped >= 0 ? 10 : 0)),
      push(move) {
        history.push({ before: board[move.from], taken: board[move.jumped], move, turn, forced });
        const next = playMove(board, turn, move);
        turn = next.turn;
        forced = next.forced;
      },
      pop() {
        const original = history.pop();
        board[original.move.from] = original.before;
        board[original.move.to] = 0;
        if (original.move.jumped >= 0) board[original.move.jumped] = original.taken;
        turn = original.turn;
        forced = original.forced;
      },
      computerTurn: () => turn === -1,
      result: () => null,
      stuck: () => turn === -1 ? -1 : 1,
      score() {
        return board.reduce((score, piece, i) => {
          if (!piece) return score;
          const row = i >> 3, col = i % 8;
          const advance = piece < 0 ? row : 7 - row;
          const center = col >= 2 && col <= 5 && row >= 2 && row <= 5;
          const value = Math.abs(piece) === 2 ? 195 : 100 + advance * 8 + (advance === 0 ? 8 : 0);
          return score - Math.sign(piece) * (value + (center ? 12 : 0));
        }, 0);
      }
    }, 9, 450);
  }

  window.DiscardBoardAI = { choose, four, checkers };
})();
