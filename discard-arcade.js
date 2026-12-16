(() => {
  "use strict";

  const titles = {
    chess: "Chess", "three-player-chess": "3-Player Chess", checkers: "Checkers", four: "Connect 4",
    cat: "Cat Courtyards", toss: "Brick Toss"
  };
  const threeChess = window.DiscardThreePlayerChess;
  const boardGames = {
    chess: ["White", "Black"], "three-player-chess": threeChess.COLORS,
    checkers: ["Red", "Black"], four: ["Red", "Yellow"]
  };
  const chessSymbols = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
  const chessNames = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
  const template = document.querySelector("#discardArcadeTemplate");
  const hub = document.querySelector("#gamesHub");
  const panels = new Map();

  function mount(game, launcher) {
    const dialog = template.content.firstElementChild.cloneNode(true);
    dialog.id = "discard-arcade-" + game;
    dialog.dataset.game = game;
    dialog.classList.add("hidden");
    dialog.setAttribute("aria-label", titles[game]);
    document.body.append(dialog);
    const title = dialog.querySelector("h2");
    const rules = dialog.querySelector(".arcade-rules");
    const status = dialog.querySelector(".arcade-status");
    const play = dialog.querySelector(".arcade-play");
    const actions = dialog.querySelector(".arcade-actions");
    const reset = dialog.querySelector(".arcade-reset");
    const lobby = dialog.querySelector(".arcade-lobby");
    const modes = dialog.querySelector(".arcade-modes");
    const colors = boardGames[game];
    const threePlayers = colors?.length === 3;
    const friendGameId = game === "four" ? "connect-four" : game;
    let start, stop, match, ruleset, computer = false, computerTimer;

    function leaveMatch() {
      const previous = match;
      if (previous?.host) window.discardJoinFriend?.stop(friendGameId, `${game}-${previous.code}`);
      match = ruleset = null;
      clearTimeout(previous?.ackTimer);
      previous?.room?.leave();
    }

    function showModes(message = "") {
      stop?.();
      stop = null;
      leaveMatch();
      computer = false;
      clearTimeout(computerTimer);
      modes.hidden = true;
      reset.hidden = true;
      lobby.replaceChildren();
      actions.replaceChildren();
      play.replaceChildren();
      rules.textContent = threePlayers ? "Steer chess pieces in real time. Host online for three players or play on this device."
        : "Play against the computer, share a five-digit lobby code, or take turns on this device.";
      status.textContent = message;
      const input = document.createElement("input");
      input.placeholder = "12345";
      input.maxLength = 5;
      input.autocomplete = "off";
      input.inputMode = "numeric";
      input.setAttribute("aria-label", "Five-digit join code");
      const join = code => {
        if (!/^[0-9]{5}$/.test(code)) {
          status.textContent = "Enter a five-digit join code.";
          input.focus();
        } else connect(false, code);
      };
      window.discardJoinFriend?.attachInput({
        gameId: friendGameId,
        gameName: titles[game],
        input,
        join: session => join(session.joinCode)
      });
      const form = document.createElement("form");
      form.className = "arcade-code-form";
      const submit = button("Join lobby", null);
      submit.type = "submit";
      form.append(input, submit);
      form.onsubmit = event => {
        event.preventDefault();
        join(input.value.trim());
      };
      function startLocal(withComputer) {
        computer = withComputer;
        lobby.replaceChildren();
        modes.hidden = false;
        reset.hidden = false;
        begin();
      }
      if (!threePlayers) lobby.append(button("Play computer", () => startLocal(true)));
      lobby.append(button("Host online", () => connect(true, window.DeadZoneNet.createJoinCode())),
        button("Play on this device", () => startLocal(false)), form);
    }

    function connect(host, code) {
      const session = { host, code, role: host ? 0 : 1, round: 0, ply: 0, pending: false };
      const guests = new Set();
      const sessionId = `${game}-${code}`;
      match = session;
      rules.textContent = threePlayers ? "Share one code with both players. The match starts when all three seats are filled."
        : "A two-player online match.";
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
      const send = (message, seat) => {
        if (session.room.send(message, seat)) return true;
        fail("The match lost its connection. Open or join a new lobby.");
        return false;
      };
      const broadcast = message => [...guests].every(seat => send(message, seat));
      if (threePlayers) {
        session.sendControl = control => send({ type: "control", round: session.round, control }, 0);
        session.sendState = state => {
          const update = { type: "state", round: session.round, state };
          for (const seat of guests) session.room.send(update, seat);
        };
      }
      const clearPending = () => {
        session.pending = false;
        clearTimeout(session.ackTimer);
      };
      const startRound = round => {
        session.round = round;
        session.ply = 0;
        clearPending();
        reset.hidden = !host;
        reset.textContent = "Restart match";
        codeLabel.textContent = "Code " + code + " · You are " + colors[session.role];
        begin();
      };
      const advance = move => {
        if (!ruleset.apply(move)) return false;
        session.ply++;
        return true;
      };
      const acceptMove = move => {
        const ply = session.ply;
        if (!advance(move)) return false;
        broadcast({ type: "accepted", round: session.round, ply, move });
        return true;
      };
      const showWaiting = count => { status.textContent = `${count} of 3 players joined. Waiting for ${3 - count} more…`; };
      const updateWaiting = () => {
        showWaiting(guests.size + 1);
        broadcast({ type: "waiting", count: guests.size + 1 });
      };
      session.restart = () => {
        if (guests.size !== colors.length - 1) return;
        const round = session.round + 1;
        if ([...guests].every(role => send({ type: "round", round, role }, role))) startRound(round);
      };
      session.submit = move => {
        if (!canAct()) return;
        if (host) {
          acceptMove(move);
        } else {
          session.pending = true;
          if (send({ type: "move", round: session.round, ply: session.ply, move })) {
            ruleset.refresh?.();
            session.ackTimer = setTimeout(() => fail("The host stopped responding."), 15000);
          }
        }
      };

      try {
        session.room = window.makeDiscardBoardLobby({
          game: threePlayers ? `${game}-v3` : game, code, host, players: colors.length,
          accepting: () => match === session && !session.round,
          ready: () => {
            if (match !== session || session.round) return;
            if (threePlayers) updateWaiting();
            else status.textContent = "Share the code. Waiting for a player…";
            window.discardJoinFriend?.host(friendGameId, titles[game], sessionId, code, "hosting");
          },
          joined: seat => {
            if (match !== session) return;
            if (host) {
              guests.add(seat);
              if (guests.size === colors.length - 1) {
                window.discardJoinFriend?.stop(friendGameId, sessionId);
                session.restart();
              } else {
                updateWaiting();
              }
            } else if (!session.round && !session.waiting) {
              status.textContent = "Connected. Waiting for the host…";
              if (!threePlayers) session.ackTimer = setTimeout(() => fail("The host did not start the match."), 12000);
            }
          },
          left: threePlayers ? seat => {
            if (match !== session) return;
            guests.delete(seat);
            if (!session.round) {
              updateWaiting();
              return;
            }
            reset.hidden = true;
            ruleset.forfeit(seat);
          } : null,
          failed: fail,
          received: (message, seat) => {
            if (match !== session) return;
            if (!host) {
              if (message.type === "rejected") {
                return fail(threePlayers ? "That lobby is full, is hosting another game, or uses a different Discard version."
                  : "That lobby is full or is hosting a different game.");
              }
              if (threePlayers && !session.round && message.type === "waiting" && message.count === 2) {
                session.waiting = true;
                showWaiting(message.count);
                return;
              }
              if (message.type === "round" && message.round === session.round + 1) {
                if (threePlayers) {
                  if (message.role !== 1 && message.role !== 2) return fail("The host did not assign a valid color.");
                  session.role = message.role;
                }
                startRound(message.round);
                return;
              }
            }
            if (!ruleset || message.round !== session.round) return;
            if (threePlayers) {
              if (host && guests.has(seat) && message.type === "control") ruleset.control(seat, message.control);
              if (!host && message.type === "state") ruleset.receiveState(message.state);
              return;
            }
            if (message.ply !== session.ply) return;
            if (host && guests.has(seat) && message.type === "move") {
              if (ruleset.turn() === seat && acceptMove(message.move)) return;
              send({ type: "illegal", round: session.round, ply: session.ply }, seat);
            } else if (!host) {
              if (message.type === "accepted") {
                clearPending();
                if (!advance(message.move)) fail("The boards lost sync. Open or join a new lobby.");
              } else if (message.type === "illegal") {
                clearPending();
                ruleset.refresh?.();
                status.textContent = "That move was rejected. Try again.";
              }
            }
          }
        });
      } catch {
        fail("Online play is unavailable. Check your connection and try again.");
      }
    }

    function canAct() {
      if (!match) return !computer || ruleset?.turn() === 0;
      return !match.pending && ruleset?.turn() === match.role;
    }

    function submit(move) {
      if (match) match.submit(move);
      else if (ruleset.apply(move)) queueComputer();
    }

    function queueComputer() {
      clearTimeout(computerTimer);
      if (!computer || ruleset.turn() !== 1 || ruleset.over()) return;
      const active = ruleset;
      computerTimer = setTimeout(() => {
        if (dialog.classList.contains("hidden") || ruleset !== active || !computer || active.turn() !== 1) return;
        const move = active.ai();
        if (move !== null && active.apply(move)) queueComputer();
      }, 220);
    }

    function turnLabel(name, turn) {
      return computer ? (turn === 1 ? "Computer (" + name + ") is thinking…" : "Your turn · " + name)
        : name + " to move";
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
      clearTimeout(computerTimer);
      stop?.();
      stop = null;
      actions.replaceChildren();
      play.replaceChildren();
      status.textContent = "";
      start();
    }

    function open() {
      if (dialog.classList.contains("hidden")) {
        start = games[game];
        title.textContent = titles[game];
        dialog.classList.remove("hidden");
        reset.textContent = "Restart";
        if (boardGames[game]) showModes();
        else {
          reset.hidden = game === "toss";
          modes.hidden = true;
          begin();
        }
      }
      hub.classList.add("hidden");
      window.discardBrowserTabs?.open("arcade-" + game);
    }

    function close() {
      leaveMatch();
      clearTimeout(computerTimer);
      computer = false;
      lobby.replaceChildren();
      stop?.();
      stop = null;
      play.replaceChildren();
      actions.replaceChildren();
      dialog.classList.add("hidden");
    }

    reset.onclick = () => match ? match.restart() : begin();
    modes.onclick = () => {
      reset.textContent = "Restart";
      showModes();
    };
    dialog.querySelector(".arcade-exit").onclick = () => {
      if (window.discardBrowserTabs) window.discardBrowserTabs.activate("discard");
      else close();
      hub.classList.remove("hidden");
      launcher.focus();
    };
    for (const eventName of ["keydown", "keyup"]) {
      dialog.addEventListener(eventName, event => {
        if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
      });
    }

    function connectFour() {
      rules.textContent = "Choose a column. Get four in a row to win.";
      const slots = Array(42).fill(0);
      const player = ["", "Red", "Yellow"];
      let turn = 1;
      let result = "";
      let winning = [];
      let lastDrop = -1;

      function drop(col) {
        if (result || !Number.isInteger(col) || col < 0 || col >= 7) return false;
        let row = 5;
        while (row >= 0 && slots[row * 7 + col]) row--;
        if (row < 0) return false;
        lastDrop = row * 7 + col;
        slots[lastDrop] = turn;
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
      ruleset = { apply: drop, turn: () => turn - 1,
        over: () => Boolean(result), ai: () => window.DiscardBoardAI.four(slots) };

      function draw(focusColumn) {
        status.textContent = result || turnLabel(player[turn], turn - 1);
        const board = grid(7, "arcade-four", "Connect 4 board");
        board.dataset.turn = player[turn].toLowerCase();
        const columns = [];
        for (let col = 0; col < 7; col++) {
          const node = cell(board, "Drop in column " + (col + 1), () => { if (canAct()) submit(col); }, "arcade-column", "↓");
          node.disabled = Boolean(result || slots[col] || !canAct());
          columns[col] = [node];
        }
        slots.forEach((value, index) => {
          const col = index % 7;
          const row = Math.floor(index / 7);
          const node = cell(board, "Column " + (col + 1) + ", row " + (row + 1) + ": " + (player[value] || "empty"),
            () => { if (canAct()) submit(col); },
            "arcade-slot player-" + value + (winning.includes(index) ? " arcade-win" : "") +
              (index === lastDrop ? " arcade-drop-new" : ""));
          node.tabIndex = -1;
          node.style.setProperty("--drop-rise", "-" + ((row + 1) * 86) + "%");
          columns[col].push(node);
        });
        columns.forEach(nodes => {
          if (nodes[0].disabled) return;
          let hovered = false;
          let focused = false;
          const preview = () => nodes.forEach(node => node.classList.toggle("arcade-column-preview", hovered || focused));
          for (const node of nodes) {
            node.onpointerenter = () => { hovered = true; preview(); };
            node.onpointerleave = () => { hovered = false; preview(); };
          }
          nodes[0].onfocus = () => { focused = true; preview(); };
          nodes[0].onblur = () => { focused = false; preview(); };
        });
        if (focusColumn !== undefined && canAct()) board.children[focusColumn].focus();
      }
      draw();
    }

    function chess() {
      rules.textContent = "Select a piece, then choose a highlighted square. White goes first.";
      const game = new window.DiscardChess();
      const pieces = chessSymbols;
      const names = chessNames;
      const side = color => color === "w" ? "White" : "Black";
      let selected = null;
      let promotion = null;
      let lastMove = null;
      let board = null;
      let animateMove = false;
      let premove = null, preselect = null, tactic = "";
      const myColor = () => match ? (match.role === 0 ? "w" : "b") : computer ? "w" : null;
      function forkTargets(square) {
        const p = game.get(square); if (!p) return [];
        const pos = game.board(), x = square.charCodeAt(0)-97, y = 8-Number(square[1]);
        const diagonal=[[1,1],[1,-1],[-1,1],[-1,-1]], straight=[[1,0],[-1,0],[0,1],[0,-1]];
        const dirs = {n:[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],b:diagonal,r:straight,q:[...diagonal,...straight],k:[...diagonal,...straight],p:[[1,p.color==="w"?-1:1],[-1,p.color==="w"?-1:1]]};
        const hits=[]; for(const [dx,dy] of dirs[p.type]||[]) for(let n=1;n<=(["b","r","q"].includes(p.type)?7:1);n++){const a=x+dx*n,b=y+dy*n;if(a<0||a>7||b<0||b>7)break;const t=pos[b][a];if(t){if(t.color!==p.color && t.type!=="p")hits.push(t.type);break;}}
        return hits;
      }

      function move(option) {
        if (!option || typeof option.from !== "string" || typeof option.to !== "string" ||
            !/^[a-h][1-8]$/.test(option.from) || !/^[a-h][1-8]$/.test(option.to) ||
            game.game_over()) return false;
        const choice = game.moves({ square: option.from, verbose: true })
          .find(item => item.to === option.to && item.promotion === option.promotion);
        if (!choice) return false;
        lastMove = game.move(choice);
        if (!lastMove) return false;
        selected = promotion = null;
        actions.replaceChildren();
        animateMove = true;
        const hits = forkTargets(lastMove.to);
        tactic = hits.length >= 2 ? "Fork threat · " + hits.map(t=>names[t]).join(" + ") : "";
        draw();
        if(premove && game.turn()===myColor()){
          const queued=premove; premove=preselect=null;
          setTimeout(()=>{if(ruleset.apply!==move || !canAct() || game.game_over())return; const legal=game.moves({square:queued.from,verbose:true}).find(m=>m.to===queued.to && (!m.promotion||m.promotion==="q")); if(legal)choose(legal);else draw();},100);
        }
        return true;
      }
      ruleset = { apply: move, turn: () => game.turn() === "w" ? 0 : 1,
        over: () => game.game_over(), ai: () => game.computerMove(window.DiscardBoardAI.choose) };
      function choose(option) {
        submit({ from: option.from, to: option.to, promotion: option.promotion });
      }

      function draw(focusSquare) {
        const moving = side(game.turn());
        status.textContent = game.in_checkmate() ? side(game.turn() === "w" ? "b" : "w") + " wins by checkmate."
          : game.in_stalemate() ? "Draw by stalemate."
          : game.in_draw() ? "Draw."
          : promotion ? moving + ": choose a promotion."
          : turnLabel(moving, ruleset.turn()) + (game.in_check() ? " · Check" : "");
        if(tactic) status.textContent += " · "+tactic;
        if(premove) status.textContent += " · Premove "+premove.from+" → "+premove.to;
        const flipped = match?.role === 1;
        if (!board) board = grid(8, "arcade-chess", "Chessboard, " + (flipped ? "black" : "white") + " at the bottom");
        const scroll = dialog.scrollTop;
        const activeSquare = document.activeElement?.dataset.square;
        const fragment = document.createDocumentFragment();
        const legal = selected ? game.moves({ square: selected, verbose: true }) : [];
        const position = game.board();
        for (let displayRow = 0; displayRow < 8; displayRow++) {
          for (let displayCol = 0; displayCol < 8; displayCol++) {
            const r = flipped ? 7 - displayRow : displayRow;
            const c = flipped ? 7 - displayCol : displayCol;
            const square = "abcdefgh"[c] + (8 - r);
            const piece = position[r][c];
            const options = legal.filter(item => item.to === square);
            const label = square + (piece ? ", " + side(piece.color) + " " + names[piece.type] : ", empty");
            const node = cell(fragment, label, () => {
              if (game.game_over() || promotion) return;
              if(!canAct()){
                if(!myColor() || game.turn()===myColor())return;
                if(piece?.color===myColor()){preselect=preselect===square?null:square;premove=null;}
                else if(preselect){premove={from:preselect,to:square};preselect=null;}
                else premove=null;
                draw(square);return;
              }
              if (options.length > 1) {
                promotion = options;
                draw(square);
                actions.replaceChildren(...promotion.map(option =>
                  button(names[option.promotion], () => choose(option))));
                actions.firstElementChild.focus({preventScroll:true});
              } else if (options.length) choose(options[0]);
              else {
                selected = piece?.color === game.turn() && selected !== square ? square : null;
                draw(square);
              }
            }, ((r + c) % 2 ? "arcade-dark " : "arcade-light ") +
              (options.length ? "arcade-target " : "") + (premove?.from===square||premove?.to===square||preselect===square?"chess-premove ":"") +
              (lastMove?.from === square || lastMove?.to === square ? "arcade-last-move " : "") +
              (piece?.type === "k" && piece.color === game.turn() && game.in_check() ? "arcade-in-check " : "") +
              (piece?.color === "w" ? "arcade-white" : "arcade-black"),
            "", selected === square);
            node.dataset.square = square;
            if (piece) {
              const symbol = document.createElement("span");
              symbol.className = "arcade-chess-piece" + (animateMove && lastMove?.to === square ? " arcade-piece-arrive" : "");
              symbol.textContent = pieces[piece.type] + "\uFE0E";
              symbol.setAttribute("aria-hidden", "true");
              node.append(symbol);
              if (animateMove && lastMove?.to === square && lastMove.captured) node.classList.add("arcade-capture");
            }
            if (displayCol === 0) node.dataset.rank = square[1];
            if (displayRow === 7) node.dataset.file = square[0];
            
          }
        }
        board.replaceChildren(fragment);
        if (animateMove && lastMove) {
          const from = board.querySelector('[data-square="'+lastMove.from+'"]');
          const to = board.querySelector('[data-square="'+lastMove.to+'"]');
          const piece = to?.querySelector(".arcade-chess-piece");
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (from && to && piece && !reduced && piece.animate) {
            const a=from.getBoundingClientRect(), b=to.getBoundingClientRect();
            piece.classList.remove("arcade-piece-arrive");
            to.style.zIndex="4";
            const motion=piece.animate([{transform:"translate("+(a.x-b.x)+"px,"+(a.y-b.y)+"px) scale(1.12)",filter:"drop-shadow(0 0 9px #ffe2a0)"},{transform:"translate(0,0) scale(1)",filter:"drop-shadow(0 2px 2px #0008)"}],{duration:280,easing:"cubic-bezier(.2,.75,.2,1)"});
            motion.onfinish=()=>{to.style.zIndex="";};
            if(lastMove.captured){
              for(let k=0;k<8;k++){
                const spark=document.createElement("i");spark.className="chess-spark";
                spark.style.setProperty("--sx",Math.cos(k*Math.PI/4)*32+"px");
                spark.style.setProperty("--sy",Math.sin(k*Math.PI/4)*32+"px");
                to.append(spark);setTimeout(()=>spark.remove(),650);
              }
            }
          }
          if(game.in_check() || game.in_checkmate() || lastMove.captured || lastMove.promotion || tactic){
            const banner=document.createElement("div");
            banner.className="chess-cinematic-banner"+(game.in_checkmate()?" chess-finale":"");
            banner.textContent=game.in_checkmate()?"CHECKMATE · "+side(game.turn()==="w"?"b":"w")+" wins":game.in_check()?"CHECK":lastMove.promotion?"PROMOTION":tactic?tactic:"CAPTURE · "+names[lastMove.captured];
            banner.setAttribute("aria-hidden","true");
            board.append(banner);setTimeout(()=>banner.remove(),game.in_checkmate()?2600:1100);
          }
        }
        board.classList.toggle("chess-danger",game.in_check());
        board.classList.toggle("chess-finished",game.in_checkmate());
        const focus = focusSquare || activeSquare;
        if (focus) board.querySelector(`[data-square="${focus}"]`)?.focus({preventScroll:true});
        dialog.scrollTop = scroll;
        animateMove = false;
      }
      draw();
    }

    function threePlayerChess() {
      rules.textContent = "Select a piece. Hold WASD, the arrow keys, or the on-screen arrows to walk. Walk into an enemy piece to capture it. Protect your king.";
      const { ThreePlayerChess, WIDTH, HEIGHT, isSquare } = threeChess;
      const engine = new ThreePlayerChess();
      const session = match;
      const remote = session && !session.host;
      const seat = session?.role ?? 0;
      const columns = seat === 0 ? WIDTH : HEIGHT;
      const rows = seat === 0 ? HEIGHT : WIDTH;
      const board = grid(columns, "arcade-three-chess", `3-player chessboard, ${colors[seat]} at the bottom`);
      board.style.setProperty("--rows", rows);

      function displayPosition(x, y) {
        if (seat === 1) return [y, WIDTH - x];
        if (seat === 2) return [HEIGHT - y, x];
        return [x, y];
      }

      const roster = document.createElement("ul");
      roster.className = "three-chess-roster";
      roster.setAttribute("aria-label", "Players");
      const badges = colors.map((color, index) => {
        const badge = document.createElement("li");
        badge.dataset.color = index;
        badge.toggleAttribute("data-you", Boolean(session && index === seat));
        roster.append(badge);
        return badge;
      });
      play.prepend(roster);

      for (let square = 0; square < WIDTH * HEIGHT; square++) {
        if (!isSquare(square)) continue;
        const [x, y] = displayPosition(square % WIDTH + 0.5, Math.floor(square / WIDTH) + 0.5);
        const tile = document.createElement("div");
        tile.className = (Math.floor(x) + Math.floor(y)) % 2 ? "arcade-dark" : "arcade-light";
        tile.style.gridArea = `${Math.ceil(y)} / ${Math.ceil(x)}`;
        tile.setAttribute("aria-hidden", "true");
        board.append(tile);
      }

      let state = engine.snapshot();
      let selected = null;
      const pressed = new Map();
      const remoteInput = new Map();
      let lastControlSent = 0;
      let lastStateSent = 0;
      const pieces = engine.pieces.map(({ id, color, type }) => {
        const node = button(chessSymbols[type] + "\uFE0E", () => selectPiece(id), "three-chess-piece");
        node.dataset.piece = id;
        node.dataset.color = color;
        node.setAttribute("aria-label", `${colors[color]} ${chessNames[type]}`);
        if (session && color !== seat) {
          node.tabIndex = -1;
          node.setAttribute("aria-disabled", "true");
        }
        board.append(node);
        return { node, color, type, x: null, y: null };
      });

      function sendControl(control) {
        if (remote) {
          lastControlSent = performance.now();
          session.sendControl(control);
        } else if (selected !== null) {
          engine.setControl(pieces[selected].color, control);
        }
      }

      function steer() {
        if (selected === null) return;
        let dx = 0;
        let dy = 0;
        for (const [x, y] of pressed.values()) {
          dx += x;
          dy += y;
        }
        dx = Math.sign(dx);
        dy = Math.sign(dy);
        if (seat === 1) [dx, dy] = [-dy, dx];
        if (seat === 2) [dx, dy] = [dy, -dx];
        sendControl(dx || dy ? { id: selected, dx, dy } : null);
      }

      function press(key, direction) {
        if (selected === null || pressed.has(key)) return;
        pressed.set(key, direction);
        steer();
      }

      function release(key) {
        if (pressed.delete(key)) steer();
      }

      function releaseAll() {
        if (!pressed.size) return;
        pressed.clear();
        steer();
      }

      function selectPiece(id) {
        const piece = pieces[id];
        if (!state.positions[id] || state.result || (session && piece.color !== seat)) return;
        if (selected !== null && pressed.size) sendControl(null);
        selected = selected === id ? null : id;
        if (selected === null) pressed.clear();
        else {
          pieces[selected].node.focus({ preventScroll: true });
          if (pressed.size) steer();
        }
        draw();
      }

      const directions = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
      const keyDirections = { w: "up", a: "left", s: "down", d: "right", arrowup: "up", arrowleft: "left", arrowdown: "down", arrowright: "right" };
      const pad = document.createElement("div");
      pad.className = "three-chess-dpad";
      pad.setAttribute("role", "group");
      pad.setAttribute("aria-label", "Walk controls");
      const arrows = Object.entries({ up: "↑", left: "←", down: "↓", right: "→" }).map(([name, arrow]) => {
        const node = button(arrow, null);
        node.dataset.direction = name;
        node.setAttribute("aria-label", `Walk ${name}`);
        node.onpointerdown = event => {
          event.preventDefault();
          node.setPointerCapture(event.pointerId);
          press(event.pointerId, directions[name]);
        };
        node.onpointerup = node.onpointercancel = node.onlostpointercapture = event => release(event.pointerId);
        node.onkeydown = event => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          press(name, directions[name]);
        };
        node.onkeyup = event => {
          if (event.key === " " || event.key === "Enter") release(name);
        };
        node.onblur = () => release(name);
        pad.append(node);
        return node;
      });
      play.append(pad);

      function onKeyDown(event) {
        const key = event.key.toLowerCase();
        const direction = directions[keyDirections[key]];
        if (!direction || selected === null || event.ctrlKey || event.altKey || event.metaKey) return;
        event.preventDefault();
        press(key, direction);
      }

      function onKeyUp(event) {
        release(event.key.toLowerCase());
      }

      function onFocusOut(event) {
        if (!dialog.contains(event.relatedTarget)) releaseAll();
      }

      function onVisibilityChange() {
        if (document.hidden) releaseAll();
      }

      function draw() {
        const { positions, eliminated, result } = state;
        if (selected !== null && (!positions[selected] || result)) {
          selected = null;
          pressed.clear();
        }
        let message = "Select a piece to control.";
        if (selected !== null) {
          const { color, type } = pieces[selected];
          message = `Controlling ${colors[color]} ${chessNames[type]}`;
        }
        if (session && eliminated[seat]) message = "Watch the remaining players.";
        if (result) message = result.winner === null ? "Draw" : `${colors[result.winner]} wins!`;
        if (status.textContent !== message) status.textContent = message;
        badges.forEach((badge, color) => {
          const reason = eliminated[color];
          const label = reason ? `${colors[color]} · ${reason}` : colors[color];
          if (badge.textContent !== label) badge.textContent = label;
          badge.toggleAttribute("data-out", Boolean(reason));
        });
        for (const [id, piece] of pieces.entries()) {
          const position = positions[id];
          piece.node.hidden = position === null;
          if (!position) continue;
          const [x, y] = position;
          if (x !== piece.x || y !== piece.y) {
            const [screenX, screenY] = displayPosition(x / 100, y / 100);
            piece.node.style.transform = `translate3d(${(screenX - 0.5) * 100}%, ${(screenY - 0.5) * 100}%, 0)`;
            piece.x = x;
            piece.y = y;
          }
          const active = String(id === selected);
          if (piece.node.getAttribute("aria-pressed") !== active) piece.node.setAttribute("aria-pressed", active);
        }
        for (const arrow of arrows) arrow.disabled = selected === null;
      }

      function publish() {
        lastStateSent = performance.now();
        session?.sendState(state);
      }

      ruleset = {
        control(color, input) {
          if (!engine.setControl(color, input)) return;
          if (input === null) remoteInput.delete(color);
          else remoteInput.set(color, performance.now());
        },
        receiveState(next) {
          if (!next || !Number.isSafeInteger(next.revision) || next.revision <= state.revision ||
            next.eliminated?.length !== colors.length || !Array.isArray(next.positions) || next.positions.length !== pieces.length ||
            next.positions.some(position => position !== null &&
              (!Array.isArray(position) || position.length !== 2 || !position.every(Number.isInteger)))) return;
          state = next;
          draw();
        },
        forfeit(color) {
          if (!engine.forfeit(color)) return;
          remoteInput.delete(color);
          state = engine.snapshot();
          draw();
          publish();
        }
      };

      let lastTick = performance.now();
      const timer = setInterval(() => {
        const now = performance.now();
        const elapsed = (now - lastTick) / 1000;
        lastTick = now;
        if (dialog.classList.contains("db-away")) releaseAll();
        if (remote) {
          if (pressed.size && now - lastControlSent >= 180) steer();
          return;
        }
        for (const [color, time] of remoteInput) {
          if (now - time < 750) continue;
          engine.setControl(color, null);
          remoteInput.delete(color);
        }
        const changed = engine.step(elapsed);
        if (changed) {
          state = engine.snapshot();
          draw();
        }
        if (session && (changed || now - lastStateSent >= 1000)) publish();
      }, 1000 / 30);

      dialog.addEventListener("keydown", onKeyDown);
      dialog.addEventListener("keyup", onKeyUp);
      dialog.addEventListener("focusout", onFocusOut);
      window.addEventListener("blur", releaseAll);
      document.addEventListener("visibilitychange", onVisibilityChange);
      stop = () => {
        clearInterval(timer);
        dialog.removeEventListener("keydown", onKeyDown);
        dialog.removeEventListener("keyup", onKeyUp);
        dialog.removeEventListener("focusout", onFocusOut);
        window.removeEventListener("blur", releaseAll);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      };
      draw();
    }

    function checkers() {
      rules.textContent = "Red goes first. Captures are optional. Reach the far edge to crown a king.";
      const position = Array.from({ length: 64 }, (_, i) => {
        const row = Math.floor(i / 8);
        if ((row + i % 8) % 2 === 0) return 0;
        return row < 3 ? -1 : row > 4 ? 1 : 0;
      });
      let turn = 1;
      let selected = -1;
      let forced = -1;
      let quietMoves = 0;
      let lastJump = null;
      const previous = new Map();
      const team = value => value > 0 ? "Red" : "Black";

      function movesFrom(index, position, turn) {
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

      function legalMoves(position, turn, forced) {
        const moves = forced < 0 ? position.flatMap((_, i) => movesFrom(i, position, turn)) : movesFrom(forced, position, turn);
        const captures = moves.filter(move => move.jumped >= 0);
        return forced >= 0 ? captures : moves;
      }

      function isDraw() {
        return quietMoves >= 80 || (previous.get(turn + ":" + position.join(",")) || 0) >= 3;
      }

      function playMove(board, side, option) {
        const i = option.to;
        const movingPiece = board[option.from];
        board[i] = movingPiece;
        board[option.from] = 0;
        if (option.jumped >= 0) board[option.jumped] = 0;
        const crowned = Math.abs(movingPiece) === 1 && (i >> 3) === (side === 1 ? 0 : 7);
        if (crowned) board[i] = side * 2;
        if (!crowned && option.jumped >= 0 && movesFrom(i, board, side).some(move => move.jumped >= 0)) {
          return { turn: side, forced: i };
        }
        return { turn: -side, forced: -1 };
      }

      function apply(move) {
        if (!move || isDraw()) return false;
        const option = legalMoves(position, turn, forced).find(candidate => candidate.from === move.from && candidate.to === move.to);
        if (!option) return false;
        const movingPiece = position[option.from];
        ({ turn, forced } = playMove(position, turn, option));
        selected = forced;
        if (forced < 0) {
          quietMoves = option.jumped >= 0 || Math.abs(movingPiece) === 1 ? 0 : quietMoves + 1;
          const key = turn + ":" + position.join(",");
          previous.set(key, (previous.get(key) || 0) + 1);
        }
        lastJump = option;
        draw(option.to);
        return true;
      }
      ruleset = { apply, turn: () => turn === 1 ? 0 : 1,
        over: () => isDraw() || !legalMoves(position, turn, forced).length,
        ai: () => window.DiscardBoardAI.checkers(position, turn, forced, legalMoves, playMove) };

      function draw(focusIndex) {
        const moves = legalMoves(position, turn, forced);
        const over = !moves.length || isDraw();
        status.textContent = !moves.length ? team(-turn) + " wins!"
          : over ? "Draw." : turnLabel(team(turn), ruleset.turn()) + (forced >= 0 ? " · Continue jump" : moves.some(m => m.jumped >= 0) ? " · Capture available" : "");
        const flipped = match?.role === 1;
        const board = grid(8, "arcade-checkers", "Checkers board, " + (flipped ? "black" : "red") + " at the bottom");
        for (let display = 0; display < position.length; display++) {
          const i = flipped ? 63 - display : display;
          const piece = position[i];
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
            }, (dark ? "arcade-dark" : "arcade-light") + (option ? " arcade-target" : "") +
              (lastJump?.from === i || lastJump?.to === i ? " arcade-last-move" : "") + (lastJump?.to === i ? " checker-arrive" : "") + (lastJump?.jumped === i ? " checker-capture" : "") +
              (!over && canAct() && moves.some(move => move.from === i) ? " arcade-movable" : ""), "", selected === i);
          if (piece) {
            const disc = document.createElement("span");
            disc.className = piece > 0 ? "arcade-red-disc" : "arcade-black-disc";
            disc.textContent = Math.abs(piece) === 2 ? "♛" : "";
            disc.setAttribute("aria-hidden", "true");
            node.append(disc);
          }
          if (!dark) node.disabled = true;
          if (i === focusIndex && canAct()) node.focus();
        }
      }
      draw();
    }

    const catProgressKey = "discard-cat-courtyards-generated-v1";
    const catCache = new Map();
    let catLevel = 1;
    let unlockedCatLevel = 1;
    try {
      const progress = JSON.parse(localStorage.getItem(catProgressKey) || "{}");
      if (Number.isSafeInteger(progress.unlocked) && progress.unlocked > 0) unlockedCatLevel = progress.unlocked;
      if (Number.isSafeInteger(progress.level) && progress.level > 0 && progress.level <= unlockedCatLevel) catLevel = progress.level;
    } catch {}

    function catCourtyards() {
      rules.textContent = "One cat per color, row, and column. Cats can’t touch, even diagonally. Tap once to mark or clear an X, tap twice to guess, or drag to mark multiple squares.";
      let puzzle = catCache.get(catLevel);
      if (!puzzle) {
        puzzle = window.generateDiscardCatPuzzle(catLevel);
        if (catCache.size >= 4) catCache.delete(catCache.keys().next().value);
        catCache.set(catLevel, puzzle);
      }
      const { regions, size, cats } = puzzle;
      const solution = new Set(cats);
      const tiles = Array(regions.length).fill(0);
      const colors = ["Lilac", "Mint", "Peach", "Sky", "Rose", "Lemon", "Teal", "Slate", "Tan", "Chartreuse"];
      let lives = 3;
      let found = 0;
      let lastTap = null;
      let drag = null;
      const finished = () => !lives || found === size;
      const board = grid(size, "arcade-cats", "Level " + catLevel + ", " + size + " by " + size + " Cat Courtyards board");
      const header = document.createElement("div");
      header.className = "cat-hud";
      const level = document.createElement("strong");
      level.textContent = "Level " + catLevel;
      const hearts = document.createElement("span");
      hearts.className = "cat-hearts";
      const remaining = document.createElement("span");
      remaining.className = "cat-found-count";
      const levelDetails = document.createElement("div");
      levelDetails.className = "cat-level";
      const sizeLabel = document.createElement("span");
      sizeLabel.textContent = size + " × " + size + " board";
      levelDetails.append(level, sizeLabel);
      const stats = document.createElement("div");
      stats.className = "cat-stats";
      stats.append(remaining, hearts);
      header.append(levelDetails, stats);
      const frame = document.createElement("div");
      frame.className = "cat-frame";
      play.append(header, frame);
      frame.append(board);
      play.dataset.catResult = "";
      board.setAttribute("aria-describedby", "arcade-cat-instructions");
      rules.id = "arcade-cat-instructions";
      const saveProgress = () => {
        try { localStorage.setItem(catProgressKey, JSON.stringify({ level: catLevel, unlocked: unlockedCatLevel })); } catch {}
      };
      function changeLevel(direction) {
        const next = catLevel + direction;
        if (next < 1 || next > unlockedCatLevel) return;
        catLevel = next;
        saveProgress();
        begin();
      }
      const previous = button("Previous level", () => changeLevel(-1));
      previous.disabled = catLevel === 1;
      const next = button("Next level", () => changeLevel(1));
      const markNeighbors = button("Mark ruled-out squares", () => {
        if (finished()) return;
        const confirmed = cats.filter(index => tiles[index] === 2);
        for (let index = 0; index < tiles.length; index++) {
          const row = Math.floor(index / size), col = index % size;
          if (confirmed.some(cat => {
            const dy = Math.abs(row - Math.floor(cat / size)), dx = Math.abs(col - cat % size);
            return !dy || !dx || (dy <= 1 && dx <= 1) || regions[cat] === regions[index];
          })) mark(index);
        }
        lastTap = null;
      });
      markNeighbors.disabled = true;
      actions.append(previous, markNeighbors, next);
      const squares = tiles.map((_, index) => {
        const square = cell(board, "", event => {
          // Physical mouse/touch input is handled by the board. Keyboard activation uses the same tap rules.
          if (event.detail === 0) tap(index);
        }, "region-" + regions[index]);
        square.dataset.catTile = String(index);
        if (index % size && regions[index - 1] !== regions[index]) square.classList.add("cat-edge-left");
        if (index >= size && regions[index - size] !== regions[index]) square.classList.add("cat-edge-top");
        return square;
      });

      function report(message = "") {
        status.textContent = found === size ? "Solved! Next level unlocked." :
          !lives ? "Out of lives. Restart this level to try again." :
          message === "No cat there" ? "No cat there · " + lives + (lives === 1 ? " life left" : " lives left") : message;
        next.disabled = catLevel >= unlockedCatLevel;
        markNeighbors.disabled = !found || finished();
        hearts.textContent = "♥".repeat(lives) + "♡".repeat(3 - lives);
        hearts.setAttribute("aria-label", lives + " lives");
        remaining.textContent = found + " / " + size + " cats";
      hearts.dataset.lives = String(lives);
        play.dataset.catResult = found === size ? "won" : !lives ? "lost" : "";
      }
      function celebrate() {
        const confetti = document.createElement("div");
        confetti.className = "cat-confetti";
        confetti.setAttribute("aria-hidden", "true");
        for (let i = 0; i < 14; i++) {
          const piece = document.createElement("span");
          piece.style.setProperty("--left", (i * 37 % 100) + "%");
          piece.style.setProperty("--delay", (i * 47 % 450) + "ms");
          piece.style.setProperty("--hue", String(i * 67 % 360));
          confetti.append(piece);
        }
        frame.append(confetti);
      }
      function renderTile(index) {
        const square = squares[index];
        const tile = tiles[index];
        square.textContent = tile === 1 || tile === 3 ? "×" : "";
        if (tile === 2) {
          const kitten = document.createElement("span");
          kitten.className = "cat-kitten";
          kitten.setAttribute("aria-hidden", "true");
          kitten.style.setProperty("--fur", ["#ffcb80", "#fff4dd", "#d6c2f0", "#e19c72"][index % 4]);
          const face = document.createElement("span");
          face.className = "cat-face";
          const shine = document.createElement("span");
          shine.className = "cat-spark";
          shine.textContent = "✦";
          kitten.append(face);
          square.append(kitten, shine);
        }
        square.classList.toggle("cat-marked", tile === 1);
        square.classList.toggle("cat-revealed", tile === 2);
        square.classList.toggle("arcade-conflict", tile === 3);
        square.setAttribute("aria-label", "Row " + (Math.floor(index / size) + 1) + ", column " +
          (index % size + 1) + ", " + colors[regions[index]] +
          [", hidden", ", marked", ", cat found", ", checked, no cat"][tile]);
      }
      function mark(index) {
        if (tiles[index] !== 0) return;
        tiles[index] = 1;
        renderTile(index);
      }
      function tap(index) {
        if (finished() || tiles[index] >= 2) {
          lastTap = null;
          return;
        }
        const now = performance.now();
        if (lastTap?.index === index && now - lastTap.time <= 380) {
          lastTap = null;
          if (solution.has(index)) {
            tiles[index] = 2;
            found++;
            if (found === size && catLevel === unlockedCatLevel) {
              unlockedCatLevel++;
              saveProgress();
            }
            report("Cat found!");
            if (found === size) celebrate();
          } else {
            tiles[index] = 3;
            lives--;
            report("No cat there");
          }
        } else {
          lastTap = { index, time: now };
          tiles[index] = tiles[index] === 1 ? 0 : 1;
          report();
        }
        renderTile(index);
      }

      function tileAt(node) {
        const square = node?.closest?.("[data-cat-tile]");
        return square && board.contains(square) ? Number(square.dataset.catTile) : -1;
      }
      function paintPath(from, to) {
        const x = from % size;
        const y = Math.floor(from / size);
        const dx = to % size - x;
        const dy = Math.floor(to / size) - y;
        const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
        for (let step = 0; step <= steps; step++) {
          mark(Math.round(y + dy * step / steps) * size + Math.round(x + dx * step / steps));
        }
      }
      function movePointer(event) {
        const index = tileAt(document.elementFromPoint(event.clientX, event.clientY));
        if (index < 0) return;
        if (!drag.painting && index !== drag.start) {
          drag.painting = true;
          lastTap = null;
        }
        if (drag.painting) paintPath(drag.last, index);
        drag.last = index;
      }
      board.onpointerdown = event => {
        if (finished() || drag || event.button !== 0) return;
        const index = tileAt(event.target);
        if (index < 0) return;
        event.preventDefault();
        drag = { pointer: event.pointerId, start: index, last: index, painting: false };
        board.setPointerCapture(event.pointerId);
        squares[index].focus({ preventScroll: true });
      };
      board.onpointermove = event => {
        if (drag?.pointer === event.pointerId) movePointer(event);
      };
      board.onpointerup = event => {
        if (drag?.pointer !== event.pointerId) return;
        movePointer(event);
        const index = tileAt(document.elementFromPoint(event.clientX, event.clientY));
        if (!drag.painting && index === drag.start) tap(index);
        drag = null;
      };
      board.onlostpointercapture = board.onpointercancel = event => {
        if (drag?.pointer === event.pointerId) {
          drag = null;
          lastTap = null;
        }
      };
      tiles.forEach((_, index) => renderTile(index));
      report();
    }

    function brickToss() {
      stop = window.openDiscardBrickToss({
        play, actions, status, rules, button,
        profile: window.blockMysteryDiscard.id || "guest"
      });
    }

    const games = { chess, "three-player-chess": threePlayerChess, checkers, four: connectFour, cat: catCourtyards, toss: brickToss };
    return { open, close };
  }

  // Each game has its own mounted state, so switching tabs doesn't create a new match.
  for (const launcher of hub.querySelectorAll("[data-arcade]")) {
    const game = launcher.dataset.arcade;
    const panel = mount(game, launcher);
    panels.set(game, panel);
    launcher.addEventListener("click", panel.open);
  }
  window.closeDiscardArcadeTab = tab => panels.get(tab.slice("arcade-".length))?.close();
})();

;(()=>{const s=document.createElement("style");s.textContent=`
.arcade-checkers{border:5px solid #b58b56;border-radius:12px;box-shadow:0 15px 35px #0008;overflow:hidden}
.arcade-checkers .arcade-light{background:linear-gradient(145deg,#f3dfbd,#c9ae86)!important}
.arcade-checkers .arcade-dark{background:linear-gradient(145deg,#52646c,#26343e)!important}
.arcade-checkers .arcade-red-disc,.arcade-checkers .arcade-black-disc{width:76%;aspect-ratio:1;height:auto;border-radius:50%;display:grid;place-items:center;font-size:clamp(12px,4vw,30px);color:#ffe2a1;border:3px solid #ffffff40;box-shadow:inset 0 0 0 4px #0003,inset 0 3px 5px #fff5,0 5px 0 #0008,0 8px 10px #0006}
.arcade-checkers .arcade-red-disc{background:radial-gradient(circle at 35% 25%,#ff8880,#b52238 70%,#721328)}
.arcade-checkers .arcade-black-disc{background:radial-gradient(circle at 35% 25%,#75818d,#252c35 70%,#111820)}
.arcade-checkers .arcade-target{box-shadow:inset 0 0 0 3px #72e6ac,inset 0 0 20px #72e6ac88}
.arcade-checkers .checker-arrive>span{animation:checkerLand .24s ease-out}
.arcade-checkers .checker-capture{animation:checkerFlash .4s ease-out}
@keyframes checkerLand{from{transform:scale(.7) translateY(-8px)}to{transform:scale(1) translateY(0)}}
@keyframes checkerFlash{from{background:#f9c66a}to{}}
@media(prefers-reduced-motion:reduce){.arcade-checkers .checker-arrive>span,.arcade-checkers .checker-capture{animation:none}}
`;document.head.append(s)})();
