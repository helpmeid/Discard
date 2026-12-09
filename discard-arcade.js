(() => {
  "use strict";

  const puzzles = [["1100","1332","1332","1332"],["1100","1002","1332","1332"],["1102","1112","3322","3322"],["21110","24113","24313","24333","24443"],["30221","32221","32222","33244","33244"],["11000","11100","11222","22233","44443"],["111220","311122","333222","354444","354444","554444"],["000122","031122","033322","333322","333452","333555"],["022222","022112","224111","224335","224455","255555"],["0000111","0000111","0021111","3321111","3335146","3335166","5555166"],["2222000","2222122","2222222","2235444","2235444","6665444","6666444"],["0233311","2233311","2233331","3333344","3333544","3663544","6663344"]];
  const titles = {
    chess: "Chess", checkers: "Checkers", four: "Connect 4",
    cat: "Cat Courtyards", toss: "Brick Toss"
  };
  const dialog = document.querySelector("#discardArcade");
  const title = dialog.querySelector("h2");
  const rules = dialog.querySelector(".arcade-rules");
  const status = dialog.querySelector(".arcade-status");
  const play = dialog.querySelector(".arcade-play");
  const actions = dialog.querySelector(".arcade-actions");
  const reset = dialog.querySelector(".arcade-reset");
  const hub = document.querySelector("#gamesHub");
  let start, stop, launcher;

  function button(label, action, className = "") {
    const node = document.createElement("button");
    node.type = "button";
    node.className = className || "arcade-button";
    node.textContent = label;
    node.onclick = action;
    return node;
  }

  function grid(columns, className, label) {
    const board = document.createElement("div");
    board.className = "arcade-grid " + className;
    board.style.setProperty("--columns", columns);
    board.setAttribute("role", "group");
    board.setAttribute("aria-label", label);
    play.replaceChildren(board);
    return board;
  }

  function cell(board, label, action, style, value = "", selected = false) {
    const node = button(value, action, "arcade-cell " + style);
    node.setAttribute("aria-label", label);
    if (selected) node.setAttribute("aria-pressed", "true");
    board.append(node);
    return node;
  }

  function begin() {
    stop?.();
    stop = null;
    actions.replaceChildren();
    play.replaceChildren();
    status.textContent = "";
    start();
  }

  hub.addEventListener("click", event => {
    const trigger = event.target.closest("button[data-arcade]");
    if (!trigger || dialog.open) return;
    const game = trigger.dataset.arcade;
    start = games[game];
    launcher = trigger;
    title.textContent = titles[game];
    hub.classList.add("hidden");
    dialog.showModal();
    begin();
  });
  reset.onclick = begin;
  dialog.querySelector(".arcade-exit").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    stop?.();
    stop = null;
    play.replaceChildren();
    actions.replaceChildren();
    hub.classList.remove("hidden");
    launcher?.focus();
  });
  for (const eventName of ["keydown", "keyup"]) {
    dialog.addEventListener(eventName, event => {
      event.stopPropagation();
    });
  }

  function connectFour() {
    rules.textContent = "Choose a column. Get four in a row to win.";
    const slots = Array(42).fill(0);
    const player = ["", "Red", "Yellow"];
    let turn = 1;
    let result = "";
    let winning = [];

    function drop(col) {
      if (result) return;
      let row = 5;
      while (row >= 0 && slots[row * 7 + col]) row--;
      if (row < 0) return;
      slots[row * 7 + col] = turn;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const line = [row * 7 + col];
        for (const direction of [-1, 1]) {
          let r = row + dr * direction;
          let c = col + dc * direction;
          while (r >= 0 && r < 6 && c >= 0 && c < 7 && slots[r * 7 + c] === turn) {
            line.push(r * 7 + c);
            r += dr * direction;
            c += dc * direction;
          }
        }
        if (line.length >= 4) {
          winning = line;
          result = player[turn] + " wins!";
          break;
        }
      }
      if (!result && slots.every(Boolean)) result = "Draw. The board is full.";
      turn = 3 - turn;
      draw(col);
    }

    function draw(focusColumn) {
      status.textContent = result || player[turn] + " to move";
      const board = grid(7, "arcade-four", "Connect 4 board");
      for (let col = 0; col < 7; col++) {
        const node = cell(board, "Drop in column " + (col + 1), () => drop(col), "arcade-column", "↓");
        node.disabled = Boolean(result || slots[col]);
      }
      slots.forEach((value, index) => {
        const node = cell(board, player[value] || "Empty", () => drop(index % 7),
          "arcade-slot player-" + value + (winning.includes(index) ? " arcade-win" : ""));
        node.tabIndex = -1;
      });
      if (focusColumn !== undefined) board.children[focusColumn].focus();
    }
    draw();
  }

  function chess() {
    rules.textContent = "Select a piece, then choose a highlighted square. White goes first.";
    const game = new window.DiscardChess();
    const pieces = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
    const names = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
    const side = color => color === "w" ? "White" : "Black";
    let selected = null;
    let promotion = null;

    function move(option) {
      game.move(option);
      selected = promotion = null;
      actions.replaceChildren();
      draw(option.to);
    }

    function draw(focusSquare) {
      const moving = side(game.turn());
      status.textContent = game.in_checkmate() ? side(game.turn() === "w" ? "b" : "w") + " wins by checkmate."
        : game.in_stalemate() ? "Draw by stalemate."
        : game.in_draw() ? "Draw."
        : promotion ? moving + ": choose a promotion."
        : moving + " to move" + (game.in_check() ? " · Check" : "");
      const board = grid(8, "arcade-chess", "Chessboard, white at the bottom");
      const legal = selected ? game.moves({ square: selected, verbose: true }) : [];
      const position = game.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const square = "abcdefgh"[c] + (8 - r);
          const piece = position[r][c];
          const options = legal.filter(item => item.to === square);
          const label = square + (piece ? ", " + side(piece.color) + " " + names[piece.type] : ", empty");
          const node = cell(board, label, () => {
            if (game.game_over() || promotion) return;
            if (options.length > 1) {
              promotion = options;
              draw(square);
              actions.replaceChildren(...promotion.map(option =>
                button(names[option.promotion], () => move(option))));
              actions.firstElementChild.focus();
            } else if (options.length) move(options[0]);
            else {
              selected = piece?.color === game.turn() && selected !== square ? square : null;
              draw(square);
            }
          }, ((r + c) % 2 ? "arcade-dark " : "arcade-light ") +
            (options.length ? "arcade-target " : "") + (piece?.color === "w" ? "arcade-white" : "arcade-black"),
          piece ? pieces[piece.type] : "", selected === square);
          if (square === focusSquare) node.focus();
        }
      }
    }
    draw();
  }

  function checkers() {
    rules.textContent = "Red goes first. Jumps are required. Reach the far edge to crown a king.";
    const position = Array.from({ length: 64 }, (_, i) => {
      const row = Math.floor(i / 8);
      if ((row + i % 8) % 2 === 0) return 0;
      return row < 3 ? -1 : row > 4 ? 1 : 0;
    });
    let turn = 1;
    let selected = -1;
    let forced = -1;
    let quietMoves = 0;
    const previous = new Map();
    const team = value => value > 0 ? "Red" : "Black";

    function movesFrom(index) {
      const piece = position[index];
      if (Math.sign(piece) !== turn) return [];
      const row = index >> 3;
      const col = index % 8;
      const moves = [];
      for (const dr of Math.abs(piece) === 2 ? [-1, 1] : [-turn]) {
        for (const dc of [-1, 1]) {
          const r = row + dr;
          const c = col + dc;
          if (r < 0 || r > 7 || c < 0 || c > 7) continue;
          const adjacent = r * 8 + c;
          if (!position[adjacent]) {
            moves.push({ from: index, to: adjacent, jumped: -1 });
          } else if (Math.sign(position[adjacent]) === -turn) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && !position[rr * 8 + cc]) {
              moves.push({ from: index, to: rr * 8 + cc, jumped: adjacent });
            }
          }
        }
      }
      return moves;
    }

    function draw(focusIndex) {
      let moves = forced < 0 ? position.flatMap((_, i) => movesFrom(i)) : movesFrom(forced);
      const captures = moves.filter(move => move.jumped >= 0);
      if (captures.length) moves = captures;
      const repetitions = previous.get(turn + ":" + position.join(",")) || 0;
      const over = !moves.length || quietMoves >= 80 || repetitions >= 3;
      status.textContent = !moves.length ? team(-turn) + " wins!"
        : over ? "Draw." : team(turn) + " to move" + (captures.length ? " · Jump required" : "");
      const board = grid(8, "arcade-checkers", "Checkers board");
      position.forEach((piece, i) => {
        const dark = ((i >> 3) + i % 8) % 2;
        const option = moves.find(move => move.from === selected && move.to === i);
        const node = cell(board,
          "abcdefgh"[i % 8] + (8 - (i >> 3)) + (piece ? ", " + team(piece) + (Math.abs(piece) === 2 ? " king" : " checker") : ", empty"),
          () => {
            if (over) return;
            if (option) {
              const movingPiece = position[option.from];
              position[i] = movingPiece;
              position[option.from] = 0;
              if (option.jumped >= 0) position[option.jumped] = 0;
              const crowned = Math.abs(movingPiece) === 1 && (i >> 3) === (turn === 1 ? 0 : 7);
              if (crowned) position[i] = turn * 2;
              if (!crowned && option.jumped >= 0 && movesFrom(i).some(move => move.jumped >= 0)) {
                forced = selected = i;
              } else {
                quietMoves = option.jumped >= 0 || Math.abs(movingPiece) === 1 ? 0 : quietMoves + 1;
                turn = -turn;
                forced = selected = -1;
                const key = turn + ":" + position.join(",");
                previous.set(key, (previous.get(key) || 0) + 1);
              }
            } else if (forced < 0) {
              selected = i !== selected && moves.some(move => move.from === i) ? i : -1;
            }
            draw(i);
          }, (dark ? "arcade-dark" : "arcade-light") + (option ? " arcade-target" : ""), "", selected === i);
        if (piece) {
          const disc = document.createElement("span");
          disc.className = piece > 0 ? "arcade-red-disc" : "arcade-black-disc";
          disc.textContent = Math.abs(piece) === 2 ? "★" : "";
          disc.setAttribute("aria-hidden", "true");
          node.append(disc);
        }
        if (!dark) node.disabled = true;
        if (i === focusIndex) node.focus();
      });
    }
    draw();
  }

  let catLevel = 0;
  try {
    const saved = Number(localStorage.getItem("discard-cat-courtyards-level"));
    if (Number.isInteger(saved) && puzzles[saved]) catLevel = saved;
  } catch {}

  function catCourtyards() {
    rules.textContent = "Place one cat in each color, row, and column. Cats need space on all eight sides. Use Mark to rule out a square.";
    const regions = puzzles[catLevel].join("");
    const size = puzzles[catLevel].length;
    const tiles = Array(regions.length).fill(0);
    const colors = ["Lilac", "Mint", "Peach", "Sky", "Rose", "Lemon", "Teal"];
    let mark = false;
    const markButton = button("Place cats", () => {
      mark = !mark;
      markButton.textContent = mark ? "Mark squares" : "Place cats";
      markButton.setAttribute("aria-pressed", String(mark));
    });
    markButton.setAttribute("aria-pressed", "false");
    const changePuzzle = index => {
      catLevel = (index + puzzles.length) % puzzles.length;
      try { localStorage.setItem("discard-cat-courtyards-level", String(catLevel)); } catch {}
      begin();
    };
    const next = button("Next puzzle", () => changePuzzle(catLevel + 1));
    actions.append(button("Previous puzzle", () => changePuzzle(catLevel - 1)), markButton, next);
    function draw(focusIndex) {
      const cats = tiles.flatMap((tile, i) => tile === 1 ? [i] : []);
      const conflicts = new Set();
      for (const [number, i] of cats.entries()) {
        for (const j of cats.slice(number + 1)) {
          const dr = Math.abs(Math.floor(i / size) - Math.floor(j / size));
          const dc = Math.abs(i % size - j % size);
          if (!dr || !dc || (dr === 1 && dc === 1) || regions[i] === regions[j]) {
            conflicts.add(i);
            conflicts.add(j);
          }
        }
      }
      const won = cats.length === size && !conflicts.size;
      status.textContent = "Puzzle " + (catLevel + 1) + " of " + puzzles.length + " · " +
        (won ? "Solved!" : cats.length + "/" + size + " cats" + (conflicts.size ? " · Cats overlap" : ""));
      const board = grid(size, "arcade-cats", "Cat Courtyards puzzle");
      tiles.forEach((tile, i) => {
        const region = Number(regions[i]);
        const node = cell(board,
          "Row " + (Math.floor(i / size) + 1) + ", column " + (i % size + 1) + ", " + colors[region] +
            (tile === 1 ? " cat" : tile === 2 ? " marked" : " empty"),
          () => {
            if (won) return;
            const value = mark ? 2 : 1;
            tiles[i] = tiles[i] === value ? 0 : value;
            draw(i);
          }, "region-" + region + (conflicts.has(i) ? " arcade-conflict" : ""),
          tile === 1 ? "🐈" : tile === 2 ? "×" : "");
        if (i === focusIndex) node.focus();
      });
    }
    draw();
  }

  function brickToss() {
    rules.textContent = "Drag back from the orange block and release. Knock the blocky targets off their platforms in six throws.";
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 400;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Brick Toss. Arrow keys adjust aim. Space launches.");
    play.append(canvas);
    const ctx = canvas.getContext("2d");
    const source = { x: 108, y: 285 };
    const platforms = [
      { x: 380, width: 84, y: 305 }, { x: 490, width: 83, y: 242 }, { x: 606, width: 83, y: 182 }
    ];
    const targets = platforms.flatMap((platform, i) => [0, 1].map(j => ({
      x: platform.x + 25 + 33 * j, y: platform.y - 17, vx: 0, vy: 0, hit: false,
      color: ["#baff66", "#6affeb", "#f9a7ff"][i]
    })));
    let ball, drag, raf, previousTime;
    let shots = 6;
    let score = 0;
    let aim = { x: 49, y: 333 };
    let heldPointer = null;
    const fire = button("Throw", () => shoot(aim));
    actions.append(
      button("Aim higher", () => steer(0, 8)), button("Aim lower", () => steer(0, -8)),
      button("Less power", () => steer(8, 0)), button("More power", () => steer(-8, 0)), fire
    );
    function steer(dx, dy) {
      aim = { x: Math.max(4, Math.min(98, aim.x + dx)), y: Math.max(294, Math.min(391, aim.y + dy)) };
    }
    function shoot(point) {
      if (ball || !shots || score === targets.length) return;
      const dx = source.x - point.x;
      const dy = source.y - point.y;
      const length = Math.hypot(dx, dy);
      if (length < 8) return;
      const scale = Math.min(6.4, 790 / length);
      ball = { ...source, vx: dx * scale, vy: dy * scale, age: 0 };
      shots--;
      report();
    }
    function report() {
      const won = score === targets.length;
      status.textContent = score + "/" + targets.length + " targets · " + shots + " throws left" +
        (won ? " · All clear!" : !shots && !ball ? " · Round over" : "");
      fire.disabled = Boolean(ball) || !shots || won;
    }
    function pointer(event) {
      const box = canvas.getBoundingClientRect();
      return { x: (event.clientX - box.left) * canvas.width / box.width,
        y: (event.clientY - box.top) * canvas.height / box.height };
    }
    canvas.onpointerdown = event => {
      if (ball || !shots || score === targets.length || heldPointer !== null) return;
      const point = pointer(event);
      if (Math.hypot(point.x - source.x, point.y - source.y) > 35) return;
      heldPointer = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      drag = point;
    };
    canvas.onpointermove = event => { if (event.pointerId === heldPointer) drag = pointer(event); };
    canvas.onpointerup = event => {
      if (event.pointerId !== heldPointer) return;
      heldPointer = null;
      drag = null;
      shoot(pointer(event));
    };
    canvas.onlostpointercapture = () => { drag = null; heldPointer = null; };
    canvas.onkeydown = event => {
      switch (event.key) {
        case "ArrowUp": steer(0, 8); break;
        case "ArrowDown": steer(0, -8); break;
        case "ArrowLeft": steer(-8, 0); break;
        case "ArrowRight": steer(8, 0); break;
        case " ": case "Enter": shoot(aim); break;
        default: return;
      }
      event.preventDefault();
    };

    function frame(time) {
      const dt = Math.min(0.025, (time - (previousTime || time)) / 1000);
      previousTime = time;
      if (ball) {
        ball.age += dt;
        ball.vy += 510 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        for (const target of targets) {
          if (!target.hit && Math.abs(ball.x - target.x) < 25 && Math.abs(ball.y - target.y) < 25) {
            target.hit = true;
            target.vx = ball.vx * 0.6;
            target.vy = -125;
            ball.vx *= 0.82;
            score++;
            report();
          }
        }
        if (ball.x < -50 || ball.x > 770 || ball.y > 430 || ball.age > 4) {
          ball = null;
          report();
        }
      }
      ctx.fillStyle = "#17294d";
      ctx.fillRect(0, 0, 720, 400);
      ctx.fillStyle = "#263d68";
      for (let x = 0; x < 720; x += 54) {
        const height = 35 + (x * 7 % 110);
        ctx.fillRect(x, 398 - height, 47, height);
      }
      function block(x, y, width, height, color) {
        ctx.fillStyle = "#101c35";
        ctx.fillRect(x + 5, y + 5, width, height);
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width, height);
        ctx.fillStyle = "#ffffff48";
        ctx.fillRect(x, y, width, 4);
      }
      block(55, 299, 105, 15, "#826bfa");
      for (const platform of platforms) block(platform.x, platform.y, platform.width, 14, "#826bfa");
      for (const target of targets) {
        if (target.hit) {
          target.vy += 540 * dt;
          target.x += target.vx * dt;
          target.y += target.vy * dt;
        }
        if (target.y < 430) {
          block(target.x - 14, target.y - 15, 28, 29, target.color);
          ctx.fillStyle = "#142039";
          ctx.fillRect(target.x - 8, target.y - 5, 4, 5);
          ctx.fillRect(target.x + 4, target.y - 5, 4, 5);
        }
      }
      if (!ball && shots && score < targets.length) {
        const point = drag || aim;
        const dx = source.x - point.x;
        const dy = source.y - point.y;
        const length = Math.hypot(dx, dy);
        if (length >= 8) {
          const scale = Math.min(6.4, 790 / length);
          ctx.fillStyle = "#ffe0a8";
          for (let i = 1; i <= 8; i++) {
            const t = i * 0.09;
            ctx.fillRect(source.x + dx * scale * t, source.y + dy * scale * t + 255 * t * t, 3, 3);
          }
        }
        block(source.x - 12, source.y - 12, 24, 24, "#ffad4b");
      } else if (ball) block(ball.x - 12, ball.y - 12, 24, 24, "#ffad4b");
      raf = requestAnimationFrame(frame);
    }
    report();
    raf = requestAnimationFrame(frame);
    stop = () => cancelAnimationFrame(raf);
  }

  const games = { chess, checkers, four: connectFour, cat: catCourtyards, toss: brickToss };
})();
