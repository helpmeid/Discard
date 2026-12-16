((root) => {
  "use strict";

  const WIDTH = 12;
  const HEIGHT = 10;
  const COLORS = Object.freeze(["White", "Red", "Blue"]);
  const backRank = "rnbqkbnr";
  const homes = [
    { x: 2, y: 9, right: [1, 0], forward: [0, -1] },
    { x: 0, y: 0, right: [0, 1], forward: [1, 0] },
    { x: 11, y: 7, right: [0, -1], forward: [-1, 0] }
  ];
  const diagonals = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const straight = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const compass = [...straight, ...diagonals];
  const knights = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const directions = { b: diagonals, r: straight, q: compass, k: compass, n: knights };

  function squareAt(x, y) {
    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return -1;
    if (y >= 8 && (x < 2 || x > 9)) return -1;
    return y * WIDTH + x;
  }

  function offset(square, dx, dy) {
    return squareAt(square % WIDTH + dx, Math.floor(square / WIDTH) + dy);
  }

  const isSquare = square => Number.isInteger(square) && square >= 0 && offset(square, 0, 0) !== -1;
  const homeRanks = homes.map(({ x, y, right: [dx, dy] }) =>
    Array.from({ length: 8 }, (_, file) => squareAt(x + file * dx, y + file * dy)));
  const pawnRanks = homes.map(({ forward }, color) => homeRanks[color].map(square => offset(square, ...forward)));

  function attacked(board, square, color) {
    for (const [dx, dy] of knights) {
      const piece = board[offset(square, dx, dy)];
      if (piece?.type === "n" && piece.color !== color) return true;
    }
    for (const [dx, dy] of compass) {
      const diagonal = dx !== 0 && dy !== 0;
      let target = offset(square, dx, dy);
      for (let distance = 1; target !== -1; distance++, target = offset(target, dx, dy)) {
        const piece = board[target];
        if (!piece) continue;
        if (piece.color === color) break;
        if (piece.type === "q" || piece.type === (diagonal ? "b" : "r")) return true;
        if (distance === 1) {
          if (piece.type === "k") return true;
          if (piece.type === "p" && diagonal) {
            const [fx, fy] = homes[piece.color].forward;
            if ((fx !== 0 && dx === -fx) || (fy !== 0 && dy === -fy)) return true;
          }
        }
        break;
      }
    }
    return false;
  }

  function movePieces(board, move) {
    const piece = board[move.from];
    board[move.from] = null;
    board[move.to] = move.promotion ? { color: piece.color, type: move.promotion } : piece;
    if (move.enPassant !== undefined) board[move.enPassant] = null;
    if (move.rookFrom !== undefined) {
      board[move.rookTo] = board[move.rookFrom];
      board[move.rookFrom] = null;
    }
  }

  class ThreePlayerChess {
    constructor() {
      this.position = Array(WIDTH * HEIGHT).fill(null);
      this.eliminated = COLORS.map(() => null);
      this.castling = COLORS.map(() => 3);
      this.enPassant = [];
      this.lastMove = null;
      this.result = null;
      this.repetitions = new Map();
      for (let color = 0; color < COLORS.length; color++) {
        homeRanks[color].forEach((square, file) => {
          this.position[square] = { color, type: backRank[file] };
          this.position[pawnRanks[color][file]] = { color, type: "p" };
        });
      }
      this.updateResult();
    }

    inCheck(color, board = this.position) {
      const king = board.findIndex(piece => piece?.color === color && piece.type === "k");
      return king !== -1 && attacked(board, king, color);
    }

    pawnMoves(from, color) {
      const { forward: [fx, fy], right: [rx, ry] } = homes[color];
      const moves = [];
      const add = (to, extra) => {
        const move = { from, to, ...extra };
        if (offset(to, fx, fy) === -1) {
          for (const promotion of "qrbn") moves.push({ ...move, promotion });
        } else {
          moves.push(move);
        }
      };
      const ahead = offset(from, fx, fy);
      if (ahead !== -1 && !this.position[ahead]) {
        add(ahead);
        const twoAhead = offset(ahead, fx, fy);
        if (pawnRanks[color].includes(from) && twoAhead !== -1 && !this.position[twoAhead]) {
          add(twoAhead, { passed: ahead });
        }
      }
      for (const side of [-1, 1]) {
        const to = offset(from, fx + side * rx, fy + side * ry);
        if (to === -1) continue;
        const target = this.position[to];
        if (target && target.color !== color && target.type !== "k") add(to);
        // A double step is available to both opponents until its owner moves again.
        if (!target) {
          const passing = this.enPassant.find(entry => entry.color !== color && entry.square === to);
          if (passing) add(to, { enPassant: passing.pawn });
        }
      }
      return moves;
    }

    castleMoves(from, color) {
      const rank = homeRanks[color];
      if (from !== rank[4] || !this.castling[color] || this.inCheck(color)) return [];
      const moves = [];
      for (const [rookFile, side, right] of [[0, -1, 1], [7, 1, 2]]) {
        if (!(this.castling[color] & right)) continue;
        const rook = this.position[rank[rookFile]];
        if (rook?.type !== "r" || rook.color !== color) continue;
        if (rank.slice(Math.min(4, rookFile) + 1, Math.max(4, rookFile)).some(square => this.position[square])) continue;
        const rookTo = rank[4 + side];
        const transit = this.position.slice();
        movePieces(transit, { from, to: rookTo });
        if (!this.inCheck(color, transit)) moves.push({ from, to: rank[4 + side * 2], rookFrom: rank[rookFile], rookTo });
      }
      return moves;
    }

    legalMoves(from) {
      const piece = this.position[from];
      if (this.result || !isSquare(from) || !piece || this.eliminated[piece.color]) return [];
      const { color, type } = piece;
      const moves = type === "p" ? this.pawnMoves(from, color) : [];
      for (const [dx, dy] of directions[type] || []) {
        let to = offset(from, dx, dy);
        while (to !== -1) {
          const target = this.position[to];
          if (target?.color === color || target?.type === "k") break;
          moves.push({ from, to });
          if (target || type === "k" || type === "n") break;
          to = offset(to, dx, dy);
        }
      }
      if (type === "k") moves.push(...this.castleMoves(from, color));
      return moves.filter(move => {
        const board = this.position.slice();
        movePieces(board, move);
        return !this.inCheck(color, board);
      });
    }

    move(option, seat) {
      if (!isSquare(option?.from) || !isSquare(option.to)) return false;
      const piece = this.position[option.from];
      if (!piece || (seat !== undefined && piece.color !== seat)) return false;
      const move = this.legalMoves(option.from).find(choice => choice.to === option.to && choice.promotion === option.promotion);
      if (!move) return false;
      const { from, to, passed } = move;
      const { color, type } = piece;
      const captured = move.enPassant ?? to;
      const victim = this.position[captured];
      if (type === "k") this.castling[color] = 0;
      if (type === "r") this.loseRookRight(color, from);
      if (victim?.type === "r") this.loseRookRight(victim.color, captured);
      this.enPassant = this.enPassant.filter(entry => entry.color !== color && entry.pawn !== captured);
      if (passed !== undefined) this.enPassant.unshift({ color, pawn: to, square: passed });
      movePieces(this.position, move);
      this.lastMove = move;
      this.updateResult();
      return true;
    }

    loseRookRight(color, square) {
      if (square === homeRanks[color][0]) this.castling[color] &= ~1;
      if (square === homeRanks[color][7]) this.castling[color] &= ~2;
    }

    eliminate(color, reason) {
      this.eliminated[color] = reason;
      this.position.forEach((piece, square) => {
        if (piece?.color === color) this.position[square] = null;
      });
      this.castling[color] = 0;
      this.enPassant = this.enPassant.filter(entry => entry.color !== color);
      this.repetitions.clear();
    }

    forfeit(color) {
      if (this.result || this.eliminated[color] !== null) return false;
      this.eliminate(color, "Left match");
      this.updateResult();
      return true;
    }

    updateResult() {
      let remaining = this.eliminated.flatMap((out, seat) => out ? [] : [seat]);
      while (remaining.length > 1) {
        const blocked = remaining.filter(color => !this.position.some((piece, square) =>
          piece?.color === color && this.legalMoves(square).length));
        const mated = blocked.filter(color => this.inCheck(color));
        if (!mated.length) {
          if (blocked.length === remaining.length) {
            this.result = { draw: "stalemate" };
            return;
          }
          break;
        }
        for (const color of mated) this.eliminate(color, "Checkmated");
        remaining = remaining.filter(color => !this.eliminated[color]);
      }
      if (remaining.length <= 1) {
        this.result = remaining.length ? { winner: remaining[0] } : { draw: "mutual checkmate" };
        return;
      }
      if (this.position.every(piece => !piece || piece.type === "k")) {
        this.result = { draw: "only kings remain" };
        return;
      }
      const position = this.position.map(piece => piece ? `${piece.color}${piece.type}` : "--").join("");
      const passing = this.enPassant.map(({ pawn, square }) => `${pawn}:${square}`).join(",");
      const key = `${position}/${this.castling.join("")}/${passing}`;
      const count = (this.repetitions.get(key) || 0) + 1;
      this.repetitions.set(key, count);
      if (count === 3) this.result = { draw: "threefold repetition" };
    }
  }

  const api = { ThreePlayerChess, COLORS, WIDTH, HEIGHT, isSquare };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DiscardThreePlayerChess = api;
})(globalThis);
