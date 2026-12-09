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
  const lobby = dialog.querySelector(".arcade-lobby");
  const modes = dialog.querySelector(".arcade-modes");
  const boardGames = { chess: ["White", "Black"], checkers: ["Red", "Black"], four: ["Red", "Yellow"] };
  let start, stop, launcher, selectedGame, match, ruleset;

  function leaveMatch() {
    const previous = match;
    match = ruleset = null;
    clearTimeout(previous?.ackTimer);
    previous?.room?.leave();
  }

  function showModes(message = "") {
    leaveMatch();
    modes.hidden = true;
    reset.hidden = true;
    lobby.replaceChildren();
    actions.replaceChildren();
    play.replaceChildren();
    rules.textContent = "Host a lobby and share the five-letter code, or join a friend's lobby.";
    status.textContent = message;
    const input = document.createElement("input");
    input.placeholder = "ABCDE";
    input.maxLength = 5;
    input.autocomplete = "off";
    input.autocapitalize = "characters";
    input.setAttribute("aria-label", "Five-letter join code");
    const join = code => {
      if (!/^[A-Z]{5}$/.test(code)) {
        status.textContent = "Enter a five-letter join code.";
        input.focus();
      } else connect(false, code);
    };
    const form = document.createElement("form");
    form.className = "arcade-code-form";
    const submit = button("Join lobby", null);
    submit.type = "submit";
    form.append(input, submit);
    form.onsubmit = event => {
      event.preventDefault();
      join(input.value.trim().toUpperCase());
    };
    lobby.append(button("Host online", () => connect(true, window.DeadZoneNet.createJoinCode())),
      button("Play on this device", () => {
        lobby.replaceChildren();
        modes.hidden = false;
        reset.hidden = false;
        begin();
      }), form);
  }

  function connect(host, code) {
    const session = { host, role: host ? 0 : 1, round: 0, ply: 0, pending: false };
    match = session;
    rules.textContent = "A two-player online match.";
    status.textContent = host ? "Opening lobby…" : "Joining " + code + "…";
    modes.hidden = false;
    lobby.replaceChildren();
    const codeLabel = document.createElement("strong");
    codeLabel.textContent = "Code " + code;
    const copy = button("Copy code", async () => {
      try {
        await navigator.clipboard.writeText(code);
        copy.textContent = "Copied!";
      } catch {
        copy.textContent = "Code: " + code;
      }
    });
    lobby.append(codeLabel, copy);
    const fail = message => {
      if (match === session) showModes(message);
    };
    const send = message => {
      if (session.room.send(message)) return true;
      fail("Your move could not be sent. Open or join a new lobby.");
      return false;
    };
    const startRound = round => {
      session.round = round;
      session.ply = 0;
      session.pending = false;
      clearTimeout(session.ackTimer);
      reset.hidden = !host;
      reset.textContent = "Restart match";
      codeLabel.textContent = "Code " + code + " · You are " + boardGames[selectedGame][session.role];
      begin();
    };
    const advance = move => {
      if (!ruleset.apply(move)) return false;
      session.ply++;
      return true;
    };
    session.restart = () => {
      const round = session.round + 1;
      if (send({ type: "round", round })) startRound(round);
    };
    session.submit = move => {
      if (!canAct()) return;
      if (host) {
        const ply = session.ply;
        if (advance(move)) send({ type: "accepted", round: session.round, ply, move });
      } else {
        session.pending = true;
        if (send({ type: "move", round: session.round, ply: session.ply, move })) {
          session.ackTimer = setTimeout(() => fail("The host stopped responding."), 15000);
        }
      }
    };

    try {
      session.room = window.makeDiscardBoardLobby({
        game: selectedGame, code, host,
        ready: () => { if (match === session) status.textContent = "Share the code. Waiting for a player…"; },
        joined: () => {
          if (match !== session) return;
          if (host) session.restart();
          else if (!session.round) {
            status.textContent = "Connected. Waiting for the host…";
            session.ackTimer = setTimeout(() => fail("The host did not start the match."), 12000);
          }
        },
        failed: fail,
        received: message => {
          if (match !== session) return;
          if (message.type === "left") return fail("The other player left the lobby.");
          if (message.type === "rejected") return fail("That lobby is full or is hosting a different game.");
          if (!host && message.type === "round" && message.round === session.round + 1) {
            startRound(message.round);
            return;
          }
          if (!ruleset || message.round !== session.round || message.ply !== session.ply) return;
          if (host && message.type === "move") {
            const accepted = ruleset.turn() === 1 && advance(message.move);
            send({ type: accepted ? "accepted" : "illegal", round: session.round, ply: message.ply,
              ...(accepted ? { move: message.move } : {}) });
          } else if (!host && message.type === "accepted") {
            clearTimeout(session.ackTimer);
            session.pending = false;
            if (!advance(message.move)) fail("The boards lost sync. Open or join a new lobby.");
          } else if (!host && message.type === "illegal") {
            clearTimeout(session.ackTimer);
            session.pending = false;
            status.textContent = "That move was rejected. Try again.";
          }
        }
      });
    } catch {
      fail("Online play is unavailable. Check your connection and try again.");
    }
  }

  function canAct() {
    return !match || (!match.pending && ruleset?.turn() === match.role);
  }

  function submit(move) {
    if (match) match.submit(move);
    else ruleset.apply(move);
  }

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
    const game = selectedGame = trigger.dataset.arcade;
    start = games[game];
    launcher = trigger;
    title.textContent = titles[game];
    hub.classList.add("hidden");
    dialog.showModal();
    reset.textContent = "Restart";
    if (boardGames[game]) showModes();
    else {
      reset.hidden = game === "toss";
      modes.hidden = true;
      begin();
    }
  });
  reset.onclick = () => match ? match.restart() : begin();
  modes.onclick = () => {
    reset.textContent = "Restart";
    showModes();
  };
  dialog.querySelector(".arcade-exit").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    leaveMatch();
    lobby.replaceChildren();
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
      if (result || !Number.isInteger(col) || col < 0 || col >= 7) return false;
      let row = 5;
      while (row >= 0 && slots[row * 7 + col]) row--;
      if (row < 0) return false;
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
      return true;
    }
    ruleset = { apply: drop, turn: () => turn - 1 };

    function draw(focusColumn) {
      status.textContent = result || player[turn] + " to move";
      const board = grid(7, "arcade-four", "Connect 4 board");
      for (let col = 0; col < 7; col++) {
        const node = cell(board, "Drop in column " + (col + 1), () => { if (canAct()) submit(col); }, "arcade-column", "↓");
        node.disabled = Boolean(result || slots[col] || (match && ruleset.turn() !== match.role));
      }
      slots.forEach((value, index) => {
        const node = cell(board, player[value] || "Empty", () => { if (canAct()) submit(index % 7); },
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
      if (!option || typeof option.from !== "string" || typeof option.to !== "string" ||
          !/^[a-h][1-8]$/.test(option.from) || !/^[a-h][1-8]$/.test(option.to) ||
          game.game_over()) return false;
      const choice = game.moves({ square: option.from, verbose: true })
        .find(item => item.to === option.to && item.promotion === option.promotion);
      if (!choice || !game.move(choice)) return false;
      selected = promotion = null;
      actions.replaceChildren();
      draw(choice.to);
      return true;
    }
    ruleset = { apply: move, turn: () => game.turn() === "w" ? 0 : 1 };
    function choose(option) {
      submit({ from: option.from, to: option.to, promotion: option.promotion });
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
            if (!canAct() || game.game_over() || promotion) return;
            if (options.length > 1) {
              promotion = options;
              draw(square);
              actions.replaceChildren(...promotion.map(option =>
                button(names[option.promotion], () => choose(option))));
              actions.firstElementChild.focus();
            } else if (options.length) choose(options[0]);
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

    function legalMoves() {
      const moves = forced < 0 ? position.flatMap((_, i) => movesFrom(i)) : movesFrom(forced);
      const captures = moves.filter(move => move.jumped >= 0);
      return captures.length ? captures : moves;
    }

    function isDraw() {
      return quietMoves >= 80 || (previous.get(turn + ":" + position.join(",")) || 0) >= 3;
    }

    function apply(move) {
      if (!move || isDraw()) return false;
      const option = legalMoves().find(candidate => candidate.from === move.from && candidate.to === move.to);
      if (!option) return false;
      const i = option.to;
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
      draw(i);
      return true;
    }
    ruleset = { apply, turn: () => turn === 1 ? 0 : 1 };

    function draw(focusIndex) {
      const moves = legalMoves();
      const over = !moves.length || isDraw();
      status.textContent = !moves.length ? team(-turn) + " wins!"
        : over ? "Draw." : team(turn) + " to move" + (moves[0].jumped >= 0 ? " · Jump required" : "");
      const board = grid(8, "arcade-checkers", "Checkers board");
      position.forEach((piece, i) => {
        const dark = ((i >> 3) + i % 8) % 2;
        const option = moves.find(move => move.from === selected && move.to === i);
        const node = cell(board,
          "abcdefgh"[i % 8] + (8 - (i >> 3)) + (piece ? ", " + team(piece) + (Math.abs(piece) === 2 ? " king" : " checker") : ", empty"),
          () => {
            if (over || !canAct()) return;
            if (option) submit({ from: option.from, to: option.to });
            else if (forced < 0) {
              selected = i !== selected && moves.some(move => move.from === i) ? i : -1;
              draw(i);
            }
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
    rules.textContent = "Find one hidden cat per color. Cats never share a row or column, and no two cats touch, even diagonally.";
    const regions = puzzles[catLevel].join("");
    const size = puzzles[catLevel].length;
    const tiles = Array(regions.length).fill(0);
    const colors = ["Lilac", "Mint", "Peach", "Sky", "Rose", "Lemon", "Teal"];
    const solution = new Set();
    function locate(row, columns, usedRegions, lastColumn) {
      if (row === size) return true;
      for (let col = 0; col < size; col++) {
        const index = row * size + col;
        const region = 1 << Number(regions[index]);
        const column = 1 << col;
        if ((columns & column) || (usedRegions & region) || Math.abs(lastColumn - col) <= 1) continue;
        if (locate(row + 1, columns | column, usedRegions | region, col)) {
          solution.add(index);
          return true;
        }
      }
      return false;
    }
    locate(0, 0, 0, -3);
    let mark = false;
    let misses = 0;
    let found = 0;
    const markButton = button("Search mode", () => {
      mark = !mark;
      markButton.textContent = mark ? "Mark mode" : "Search mode";
      markButton.setAttribute("aria-pressed", String(mark));
    });
    markButton.setAttribute("aria-pressed", "false");
    function changePuzzle(index) {
      catLevel = (index + puzzles.length) % puzzles.length;
      try { localStorage.setItem("discard-cat-courtyards-level", String(catLevel)); } catch {}
      begin();
    }
    actions.append(button("Previous puzzle", () => changePuzzle(catLevel - 1)), markButton,
      button("Next puzzle", () => changePuzzle(catLevel + 1)));

    function draw(focusIndex) {
      const won = found === size;
      const lost = misses >= 3;
      status.textContent = "Puzzle " + (catLevel + 1) + "/" + puzzles.length + " · " +
        found + "/" + size + " cats · " + (won ? "Solved!" : lost ? "Out of guesses. Restart to try again." :
          (3 - misses) + " guesses left" + (focusIndex !== undefined && tiles[focusIndex] === 3 ? " · No cat there" : ""));
      const board = grid(size, "arcade-cats", "Cat Courtyards puzzle");
      tiles.forEach((tile, i) => {
        const region = Number(regions[i]);
        const node = cell(board,
          "Row " + (Math.floor(i / size) + 1) + ", column " + (i % size + 1) + ", " + colors[region] +
            (tile === 1 ? ", cat found" : tile === 2 ? ", marked" : tile === 3 ? ", no cat" : ", hidden"),
          () => {
            if (won || lost || tile === 1 || tile === 3) return;
            if (mark) tiles[i] = tile === 2 ? 0 : 2;
            else if (solution.has(i)) {
              tiles[i] = 1;
              found++;
            } else {
              tiles[i] = 3;
              misses++;
            }
            draw(i);
          }, "region-" + region + (tile === 3 ? " arcade-conflict" : ""),
          tile === 1 ? "🐈" : tile === 2 ? "×" : tile === 3 ? "·" : "");
        if (i === focusIndex) node.focus();
      });
    }
    draw();
  }

  function brickToss() {
    stop = window.openDiscardBrickToss({
      play, actions, status, rules, button,
      profile: window.blockMysteryDiscard.id || "guest"
    });
  }

  const games = { chess, checkers, four: connectFour, cat: catCourtyards, toss: brickToss };
})();
