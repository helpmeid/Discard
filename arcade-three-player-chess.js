((root) => {
  "use strict";

  const WIDTH = 12;
  const HEIGHT = 10;
  const COLORS = Object.freeze(["White", "Red", "Blue"]);
  const RADIUS = 0.33;
  const SPEED = 3.4;
  const MAX_STEP = 0.05;
  const backRank = "rnbqkbnr";
  const homes = [
    { x: 2, y: 9, right: [1, 0], forward: [0, -1] },
    { x: 0, y: 0, right: [0, 1], forward: [1, 0] },
    { x: 11, y: 7, right: [0, -1], forward: [-1, 0] }
  ];

  function isSquare(square) {
    if (!Number.isInteger(square) || square < 0 || square >= WIDTH * HEIGHT) return false;
    const file = square % WIDTH;
    return square < WIDTH * 8 || (file >= 2 && file < 10);
  }

  function inBounds(x, y) {
    return x >= RADIUS && x <= WIDTH - RADIUS && y >= RADIUS && y <= HEIGHT - RADIUS &&
      (y <= 8 - RADIUS || (x >= 2 + RADIUS && x <= 10 - RADIUS));
  }

  function touching(x, y, other) {
    const dx = x - other.x;
    const dy = y - other.y;
    return dx * dx + dy * dy < (2 * RADIUS) ** 2;
  }

  class ThreePlayerChess {
    constructor() {
      this.pieces = [];
      this.controls = COLORS.map(() => null);
      this.eliminated = COLORS.map(() => null);
      this.result = null;
      this.revision = 0;
      for (const [color, { x, y, right: [rx, ry], forward: [fx, fy] }] of homes.entries()) {
        for (let file = 0; file < backRank.length; file++) {
          const center = { x: x + file * rx + 0.5, y: y + file * ry + 0.5 };
          this.pieces.push({ id: this.pieces.length, color, type: backRank[file], ...center });
          this.pieces.push({ id: this.pieces.length, color, type: "p", x: center.x + fx, y: center.y + fy });
        }
      }
    }

    setControl(color, control) {
      if (this.result || this.eliminated[color] !== null) return false;
      if (control === null) {
        this.controls[color] = null;
        return true;
      }
      const { id, dx, dy } = control ?? {};
      if (!Number.isInteger(id) || this.pieces[id]?.color !== color ||
          ![-1, 0, 1].includes(dx) || ![-1, 0, 1].includes(dy)) return false;
      this.controls[color] = dx || dy ? { id, dx, dy } : null;
      return true;
    }

    planMovement(control, distance) {
      const { id, dx, dy } = control;
      const piece = this.pieces[id];
      if (!piece) return null;
      const step = distance / Math.hypot(dx, dy);
      const canStand = (x, y) => inBounds(x, y) && !this.pieces.some(other =>
        other && other !== piece && other.color === piece.color && touching(x, y, other));
      const nextX = piece.x + dx * step;
      const nextY = piece.y + dy * step;
      let x = piece.x;
      let y = piece.y;
      if (canStand(nextX, nextY)) {
        x = nextX;
        y = nextY;
      } else if (dx && dy) {
        if (canStand(nextX, y)) x = nextX;
        if (canStand(x, nextY)) y = nextY;
      }
      return x === piece.x && y === piece.y ? null : { piece, x, y };
    }

    step(seconds) {
      if (this.result || !Number.isFinite(seconds) || seconds <= 0) return false;
      const distance = SPEED * Math.min(seconds, MAX_STEP);
      const movements = new Map();
      for (const control of this.controls) {
        if (!control) continue;
        const walk = this.planMovement(control, distance);
        if (walk) movements.set(control.id, walk);
      }
      if (!movements.size) return false;

      const captures = new Set();
      for (const { piece, x, y } of movements.values()) {
        for (const enemy of this.pieces) {
          if (!enemy || enemy.color === piece.color) continue;
          const closing = (x - piece.x) * (enemy.x - piece.x) + (y - piece.y) * (enemy.y - piece.y);
          if (closing > 0 && touching(x, y, movements.get(enemy.id) ?? enemy)) captures.add(enemy.id);
        }
      }
      for (const { piece, x, y } of movements.values()) {
        piece.x = x;
        piece.y = y;
      }
      // Resolve every contact from the same positions, so head-on pieces can both be captured.
      for (const id of captures) {
        const piece = this.pieces[id];
        if (!piece) continue;
        if (piece.type === "k") this.eliminate(piece.color, "King captured");
        else {
          this.pieces[id] = null;
          if (this.controls[piece.color]?.id === id) this.controls[piece.color] = null;
        }
      }
      if (captures.size) this.checkWinner();
      this.revision++;
      return true;
    }

    eliminate(color, reason) {
      this.eliminated[color] = reason;
      this.controls[color] = null;
      this.pieces.forEach((piece, id) => {
        if (piece?.color === color) this.pieces[id] = null;
      });
    }

    checkWinner() {
      const remaining = this.eliminated.flatMap((reason, color) => reason ? [] : [color]);
      if (remaining.length <= 1) this.result = { winner: remaining[0] ?? null };
    }

    forfeit(color) {
      if (this.result || this.eliminated[color] !== null) return false;
      this.eliminate(color, "Left match");
      this.checkWinner();
      this.revision++;
      return true;
    }

    snapshot() {
      return {
        revision: this.revision,
        positions: this.pieces.map(piece => piece && [Math.round(piece.x * 100), Math.round(piece.y * 100)]),
        eliminated: this.eliminated.slice(),
        result: this.result
      };
    }
  }

  const api = { ThreePlayerChess, COLORS, WIDTH, HEIGHT, isSquare };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DiscardThreePlayerChess = api;
})(globalThis);
