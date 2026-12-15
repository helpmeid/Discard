"use strict";

// Uno: a peer-to-peer card game played from a chat. The host keeps the deck and every hand and validates each move;
// players only ever receive their own hand plus how many cards everyone else holds.
// Uses helpers from app.js and garlic.js (sendTo, connectTo, chatForSender, setAvatar, gameElement, gameButton, ...).

const unoModal = document.querySelector("#unoModal");
const unoCard = document.querySelector("#unoCard");
const unoMaxPlayers = 8;
const unoColors = ["r", "y", "g", "b"];
const unoColorNames = { r: "Red", y: "Yellow", g: "Green", b: "Blue" };
const unoCardPattern = /^(?:[rygb](?:[0-9]|s|r|d)|w[wd])$/;
const declinedUnoGames = new Set();
const unoStackModes = { off: "No stacking", same: "+2 on +2, +4 on +4 only", any: "+2 and +4 on each other (no skips or reverses)" };
const unoModePresets = {
  classic: { name: "Classic", stack: "any", strictWild4: false, drawUntil: true, jumpIn: false, hand: 7 },
  blitz: { name: "Blitz", stack: "off", strictWild4: false, drawUntil: false, jumpIn: true, hand: 5 },
  stack: { name: "Stack Attack", stack: "any", strictWild4: true, drawUntil: true, jumpIn: false, hand: 7 },
  marathon: { name: "Marathon", stack: "same", strictWild4: false, drawUntil: true, jumpIn: true, hand: 10 },
  speed: { name: "Speed Duel", stack: "off", strictWild4: true, drawUntil: false, jumpIn: true, hand: 5 }
};
const defaultUnoRules = { mode: "classic", ...unoModePresets.classic };
const cleanUnoRules = input => ({
  mode: input?.mode === "custom" || Object.hasOwn(unoModePresets, input?.mode) ? input.mode : "classic",
  stack: Object.hasOwn(unoStackModes, input?.stack) ? input.stack : "any",
  strictWild4: input?.strictWild4 === true,
  drawUntil: input?.drawUntil !== false,
  jumpIn: input?.jumpIn === true,
  hand: Number.isInteger(input?.hand) ? Math.min(Math.max(input.hand, 3), 10) : 7
});
let uno = null;
let unoPicking = null;
let unoLastRetry = 0;
let unoSeenHand = null;
let unoSeenCounts = {};
let unoNotice = "";
let unoNoticeTimer = null;
let unoJoinTimeout = null;
let unoScreen = "menu";
let unoSelectedMode = "classic";

function unoSetNotice(text) {
  unoNotice = text;
  window.clearTimeout(unoNoticeTimer);
  unoNoticeTimer = window.setTimeout(() => { unoNotice = ""; if (uno) renderUno(); }, 2000);
  renderUno();
}

function unoDeck() {
  const deck = [];
  unoColors.forEach(color => {
    deck.push(`${color}0`);
    for (let value = 1; value <= 9; value += 1) deck.push(`${color}${value}`, `${color}${value}`);
    ["s", "r", "d"].forEach(kind => deck.push(`${color}${kind}`, `${color}${kind}`));
  });
  for (let index = 0; index < 4; index += 1) deck.push("ww", "wd");
  return deck;
}

function unoShuffle(list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [list[index], list[other]] = [list[other], list[index]];
  }
  return list;
}

const unoSortKey = card => `${card[0] === "w" ? "z" : card[0]}${card[1] === "d" || card[1] === "s" || card[1] === "r" ? `x${card[1]}` : card[1]}`;
const unoSorted = hand => [...hand].sort((a, b) => unoSortKey(a).localeCompare(unoSortKey(b)));
const unoSymbol = card => (card === "wd" ? "+4" : card === "ww" ? "★" : ({ s: "⊘", r: "⇄", d: "+2" })[card[1]] || card[1]);
const unoName = id => (id === state.me.id ? "You" : viewPerson(id).displayName);
const unoHost = () => uno?.hostId === state.me.id;
const unoMyTurn = () => uno?.phase === "play" && uno.players[uno.turn] === state.me.id;

function unoSend(id, payload) {
  connectTo(id);
  return sendTo(id, payload);
}

function unoClose() {
  unoModal.classList.add("hidden");
  unoModal.classList.remove("fullscreen", "collapsed");
}

function unoEndLocal() {
  window.clearTimeout(unoJoinTimeout);
  if (uno?.hostId === state.me.id && uno.sessionId) window.discardJoinFriend?.stop("uno", uno.sessionId);
  uno = null;
  unoPicking = null;
  unoScreen = "menu";
  unoClose();
}

function unoChat() {
  return uno?.chatId ? state.chats.find(chat => chat.id === uno.chatId) : null;
}

function unoBroadcast(payload) {
  uno.players.filter(id => id !== state.me.id).forEach(id => unoSend(id, payload));
}

function unoKickPlayer(id) {
  if (!unoHost() || uno.phase !== "lobby" || id === uno.hostId || !uno.players.includes(id)) return;
  (uno.kicked ||= new Set()).add(id);
  unoSend(id, { t: "uno-unavailable", gameId: uno.id, reason: "The host removed you from the lobby." });
  uno.players = uno.players.filter(player => player !== id);
  unoBroadcast({ t: "uno-lobby", gameId: uno.id, players: uno.players, rules: uno.rules });
  renderUno();
}

function unoInviteMissing() {
  const chat = unoChat();
  if (!chat) return;
  chat.members.filter(id => id !== state.me.id && !uno.players.includes(id) && !uno.kicked?.has(id)).forEach(id => {
    unoSend(id, { t: "uno-invite", gameId: uno.id, chatId: chat.id });
  });
}

const unoMakeCode = () => Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)]).join("");

function unoHostLobby(mode = "classic") {
  if (uno) {
    unoModal.classList.remove("hidden");
    renderUno();
    return;
  }
  uno = {
    id: randomId(16), chatId: null, code: unoMakeCode(), sessionId: `uno-${randomId(12)}`,
    hostId: state.me.id, players: [state.me.id], phase: "lobby",
    rules: cleanUnoRules({ mode: unoModePresets[mode] ? mode : "classic", ...unoModePresets[mode] || unoModePresets.classic }), roundWins: {}
  };
  window.discardJoinFriend?.host("uno", "Uno", uno.sessionId, uno.code, "hosting");
  unoModal.classList.remove("hidden");
  renderUno();
}

function unoJoinLobby(code) {
  code = String(code || "").trim().toUpperCase();
  if (!/^[A-Z]{5}$/.test(code)) return false;
  if (uno) {
    unoModal.classList.remove("hidden");
    renderUno();
    return true;
  }
  uno = { id: "", chatId: null, code, hostId: null, players: [], phase: "joining", rules: cleanUnoRules(defaultUnoRules) };
  unoModal.classList.remove("hidden");
  renderUno();
  Object.keys(state.friends || {}).forEach(id => unoSend(id, { t: "uno-code-lookup", code }));
  window.clearTimeout(unoJoinTimeout);
  unoJoinTimeout = window.setTimeout(() => {
    if (uno?.phase === "joining") {
      uno.message = `No host found for lobby ${uno.code}.`;
      uno.phase = "ended";
      renderUno();
    }
  }, 12000);
  return true;
}

function startUnoInvite(chat, mode = "classic") {
  if (uno) {
    unoModal.classList.remove("hidden");
    renderUno();
    return;
  }
  const preset = unoModePresets[mode] || unoModePresets.classic;
  uno = { id: randomId(16), chatId: chat.id, hostId: state.me.id, players: [state.me.id], phase: "lobby", rules: cleanUnoRules({ mode: unoModePresets[mode] ? mode : "classic", ...preset }) };
  unoInviteMissing();
  unoModal.classList.remove("hidden");
  renderUno();
}

window.launchUnoFromExperimental = () => {
  unoScreen = "menu";
  unoModal.classList.remove("hidden");
  renderUno();
};
window.joinUnoFromExperimental = code => unoJoinLobby(code);

window.launchUnoChatFromExperimental = (mode = "classic") => {
  if (uno) {
    unoModal.classList.remove("hidden");
    renderUno();
    return;
  }
  const chat = state?.chats.find(item => item.isGroup && (item.members?.length || 0) > 1)
    || state?.chats.find(item => item.members?.some(id => id !== state.me.id));
  if (!chat) {
    unoSetNotice("Open or create a chat before launching Uno.");
    unoModal.classList.remove("hidden");
    unoCard.replaceChildren(unoHeader("Chat required"), gameElement("div", "game-body game-center", "Open or create a direct or group chat, then return to Experimental games and choose Uno."));
    return;
  }
  startUnoInvite(chat, mode);
};

function unoLeave() {
  if (!uno) return unoClose();
  if (uno.hostId === state.me.id && uno.sessionId) window.discardJoinFriend?.stop("uno", uno.sessionId);
  const active = uno.phase === "play";
  if (active && !confirm(unoHost() ? "Leave Uno? This ends the game for everyone." : "Leave Uno? You will drop out of the game.")) return;
  if (unoHost()) unoBroadcast({ t: "uno-end", gameId: uno.id });
  else if (uno.phase === "invited") declinedUnoGames.add(uno.id);
  else unoSend(uno.hostId, { t: "uno-leave", gameId: uno.id });
  unoEndLocal();
}

// ---- host game logic ----

const unoDrawKind = card => (card === "wd" ? "wd" : card[0] !== "w" && card[1] === "d" ? "d" : null);

function unoPlayable(card, hand) {
  const rules = uno.rules || defaultUnoRules;
  if (uno.pending) {
    const kind = unoDrawKind(card);
    return Boolean(kind) && (rules.stack === "any" || (rules.stack === "same" && kind === uno.pendingKind));
  }
  if (card === "wd") return !rules.strictWild4 || !hand.some(other => other[0] === uno.color);
  if (card[0] === "w") return true;
  return card[0] === uno.color || (uno.top[0] !== "w" && card[1] === uno.top[1]);
}

function unoCanJumpIn(player, card) {
  return Boolean(uno.rules?.jumpIn) && !uno.pending && card === uno.top && card[0] !== "w" && uno.hands?.[player]?.includes(card);
}

function unoTake(count) {
  const taken = [];
  while (taken.length < count) {
    if (!uno.pile.length) {
      const rest = uno.discard.splice(0, uno.discard.length - 1);
      if (!rest.length) break;
      uno.pile = unoShuffle(rest);
    }
    taken.push(uno.pile.pop());
  }
  return taken;
}

function unoAdvance(steps = 1) {
  const count = uno.players.length;
  uno.turn = (((uno.turn + uno.dir * steps) % count) + count) % count;
  uno.drew = null;
}

function unoStartGame() {
  if (!unoHost() || !["lobby", "finished"].includes(uno.phase) || uno.players.length < 2) return;
  if (uno.sessionId) window.discardJoinFriend?.host("uno", "Uno", uno.sessionId, uno.code, "in-game");
  uno.pile = unoShuffle(unoDeck());
  uno.hands = {};
  uno.pending = 0;
  uno.pendingKind = null;
  uno.called = new Set();
  uno.roundWins = uno.roundWins || Object.fromEntries(uno.players.map(id => [id, 0]));
  uno.players.forEach(id => { uno.hands[id] = unoTake(uno.rules.hand); });
  // The first face-up card must be a plain number so the opening turn has no special effect.
  let first = unoTake(1)[0];
  while (!/^[rygb][0-9]$/.test(first)) {
    uno.pile.unshift(first);
    first = unoTake(1)[0];
  }
  uno.discard = [first];
  uno.top = first;
  uno.color = first[0];
  uno.dir = 1;
  uno.turn = 0;
  uno.drew = null;
  uno.winner = null;
  uno.phase = "play";
  uno.msg = "Game started.";
  unoPublish();
}

// Sends each player their own view and refreshes the host's.
function unoPublish() {
  uno.counts = Object.fromEntries(uno.players.map(id => [id, uno.hands[id].length]));
  uno.hand = uno.hands[state.me.id] || [];
  uno.pileCount = uno.pile.length;
  uno.players.filter(id => id !== state.me.id).forEach(id => unoSend(id, {
    t: "uno-state", gameId: uno.id, phase: uno.phase, players: uno.players, counts: uno.counts, hand: uno.hands[id], rules: uno.rules,
    called: [...uno.called].filter(calledId => uno.players.includes(calledId)), roundWins: uno.roundWins,
    pending: uno.pending, pendingKind: uno.pendingKind,
    top: uno.top, color: uno.color, dir: uno.dir, turn: uno.turn, pileCount: uno.pile.length, drew: uno.players[uno.turn] === id ? uno.drew : null, winner: uno.winner, msg: uno.msg
  }));
  renderUno();
}

function unoHostPlay(player, card, color) {
  if (uno.phase !== "play") return;
  const hand = uno.hands[player];
  if (!hand) return;
  const index = hand.indexOf(card);
  if (index < 0) return;
  if (uno.players[uno.turn] !== player) {
    // Jump-in: an identical card (same color and value) may be played out of turn.
    if (!unoCanJumpIn(player, card)) return;
    uno.turn = uno.players.indexOf(player);
    uno.drew = null;
  } else if ((uno.drew && uno.drew !== card) || !unoPlayable(card, hand)) return;
  if (card[0] === "w" && !unoColors.includes(color)) return;
  hand.splice(index, 1);
  uno.discard.push(card);
  uno.top = card;
  uno.color = card[0] === "w" ? color : card[0];
  const who = unoName(player);
  let msg = `${who} played ${card[0] === "w" ? `a wild (${unoColorNames[uno.color]})` : `${unoColorNames[card[0]]} ${unoSymbol(card)}`}.`;
  if (!hand.length) {
    uno.phase = "finished";
    uno.winner = player;
    uno.roundWins[player] = (uno.roundWins[player] || 0) + 1;
    uno.msg = `${who} won the round! 🎉`;
    unoPublish();
    return;
  }
  if (hand.length === 1) {
    uno.called.delete(player);
    msg += ` ${who} has UNO! Call it or challenge another player.`;
  } else {
    uno.called.delete(player);
  }
  const next = () => uno.players[(((uno.turn + uno.dir) % uno.players.length) + uno.players.length) % uno.players.length];
  if (card[1] === "r" && card[0] !== "w") {
    uno.dir *= -1;
    // With two players a reverse works like a skip.
    if (uno.players.length === 2) {
      unoAdvance(2);
    } else {
      unoAdvance();
    }
  } else if (card[1] === "s") {
    msg += ` ${unoName(next())} is skipped.`;
    unoAdvance(2);
  } else if (unoDrawKind(card)) {
    const victim = next();
    const count = card === "wd" ? 4 : 2;
    uno.pending += count;
    uno.pendingKind = unoDrawKind(card);
    msg += uno.rules.stack === "off"
      ? ` ${unoName(victim)} must press draw and take ${uno.pending}.`
      : ` ${unoName(victim)} must stack a +2/+4 or draw ${uno.pending}.`;
    unoAdvance();
  } else {
    unoAdvance();
  }
  uno.msg = msg;
  unoPublish();
}

function unoHostDraw(player) {
  if (uno.phase !== "play" || uno.players[uno.turn] !== player || uno.drew) return;
  const who = unoName(player);
  if (uno.pending) {
    const count = uno.pending;
    uno.hands[player].push(...unoTake(count));
    uno.pending = 0;
    uno.pendingKind = null;
    uno.msg = `${who} drew ${count} cards and is skipped.`;
    unoAdvance();
    unoPublish();
    return;
  }
  let drawn = 0;
  let playable = null;
  do {
    const [card] = unoTake(1);
    if (!card) break;
    drawn += 1;
    uno.hands[player].push(card);
    if (unoPlayable(card, uno.hands[player])) playable = card;
  } while (!playable && uno.rules.drawUntil);
  const cards = `${drawn} card${drawn === 1 ? "" : "s"}`;
  if (playable) {
    uno.drew = playable;
    uno.msg = `${who} drew ${cards}.`;
  } else {
    uno.msg = drawn ? `${who} drew ${cards} and passes.` : `${who} could not draw and passes.`;
    unoAdvance();
  }
  unoPublish();
}

function unoHostPass(player) {
  if (uno.phase !== "play" || uno.players[uno.turn] !== player || !uno.drew || uno.pending) return;
  uno.msg = `${unoName(player)} passes.`;
  unoAdvance();
  unoPublish();
}

function unoHostCall(player) {
  if (uno.phase !== "play" || uno.hands[player]?.length !== 1) return;
  uno.called.add(player);
  uno.msg = `${unoName(player)} called UNO!`;
  unoPublish();
}

function unoHostChallenge(player, target) {
  if (uno.phase !== "play" || !uno.players.includes(target) || uno.hands[target]?.length !== 1) return;
  if (uno.called.has(target)) {
    uno.hands[player].push(...unoTake(2));
    uno.msg = `${unoName(player)} challenged ${unoName(target)}, but UNO was called. Two-card penalty!`;
  } else {
    uno.hands[target].push(...unoTake(2));
    uno.msg = `${unoName(target)} forgot to call UNO. Two-card penalty!`;
  }
  unoPublish();
}

function unoHandleLeave(from) {
  if (!unoHost() || !uno.players.includes(from)) return;
  if (uno.phase === "lobby") {
    uno.players = uno.players.filter(id => id !== from);
    unoBroadcast({ t: "uno-lobby", gameId: uno.id, players: uno.players, rules: uno.rules });
    renderUno();
    return;
  }
  if (uno.phase !== "play") return;
  const index = uno.players.indexOf(from);
  const wasTurn = index === uno.turn;
  uno.pile.unshift(...uno.hands[from]);
  delete uno.hands[from];
  uno.players.splice(index, 1);
  if (uno.players.length < 2) {
    uno.phase = "finished";
    uno.winner = uno.players[0];
    uno.msg = "Everyone else left, so the last player wins.";
    unoPublish();
    return;
  }
  if (index < uno.turn) uno.turn -= 1;
  if (uno.dir === -1 && wasTurn) uno.turn -= 1;
  uno.turn = ((uno.turn % uno.players.length) + uno.players.length) % uno.players.length;
  uno.drew = null;
  uno.msg = `${unoName(from)} left the game.`;
  unoPublish();
}

// ---- networking ----

const cleanUnoPlayers = players => (Array.isArray(players) && players.length <= unoMaxPlayers
  ? [...new Set(players.filter(id => idPattern.test(id)))]
  : null);

function unoHandle(from, data) {
  switch (data.t) {
    case "uno-code-lookup": {
      if (!state.friends[from]) return true;
      if (uno?.hostId === state.me.id && uno.phase === "lobby" && uno.code === data.code) {
        unoSend(from, { t: "uno-code-found", code: uno.code, gameId: uno.id, hostId: state.me.id, sessionId: uno.sessionId });
      }
      return true;
    }
    case "uno-code-found": {
      if (!state.friends[from] || uno?.phase !== "joining" || uno.code !== data.code || typeof data.gameId !== "string" || typeof data.hostId !== "string" || data.hostId !== from) return true;
      uno.id = data.gameId;
      uno.hostId = data.hostId;
      uno.sessionId = data.sessionId;
      window.clearTimeout(unoJoinTimeout);
      uno.phase = "lobby";
      uno.players = [state.me.id];
      unoSend(data.hostId, { t: "uno-code-join", code: data.code, gameId: data.gameId });
      renderUno();
      return true;
    }
    case "uno-code-join": {
      if (!uno || !unoHost() || uno.phase !== "lobby" || data.code !== uno.code || !state.friends[from]) return true;
      if (uno.kicked?.has(from)) {
        unoSend(from, { t: "uno-unavailable", gameId: uno.id, reason: "The host removed you from the lobby." });
        return true;
      }
      if (!uno.players.includes(from)) {
        if (uno.players.length >= unoMaxPlayers) {
          unoSend(from, { t: "uno-unavailable", gameId: uno.id, reason: "This game is full." });
          return true;
        }
        uno.players.push(from);
      }
      unoBroadcast({ t: "uno-lobby", gameId: uno.id, players: uno.players, rules: uno.rules });
      renderUno();
      return true;
    }
    case "uno-invite": {
      const chat = chatForSender(from, data.chatId);
      if (!chat || (!chat.isGroup && !state.friends[from]) || !safeIdPattern.test(data.gameId || "")) return true;
      if (declinedUnoGames.has(data.gameId)) return true;
      if (uno) {
        declinedUnoGames.add(data.gameId);
        return true;
      }
      uno = { id: data.gameId, chatId: chat.id, hostId: from, players: [], phase: "invited" };
      unoModal.classList.remove("hidden");
      renderUno();
      return true;
    }
    case "uno-join": {
      if (!uno || !unoHost() || uno.id !== data.gameId) return true;
      if (uno.kicked?.has(from)) {
        unoSend(from, { t: "uno-unavailable", gameId: uno.id, reason: "The host removed you from the lobby." });
        return true;
      }
      if (uno.phase !== "lobby") {
        unoSend(from, { t: "uno-unavailable", gameId: uno.id, reason: "That game has already started." });
        return true;
      }
      if (!unoChat()?.members.includes(from) && uno.chatId) return true;
      if (!uno.players.includes(from)) {
        if (uno.players.length >= unoMaxPlayers) {
          unoSend(from, { t: "uno-unavailable", gameId: uno.id, reason: "This game is full." });
          return true;
        }
        uno.players.push(from);
        renderUno();
      }
      unoBroadcast({ t: "uno-lobby", gameId: uno.id, players: uno.players, rules: uno.rules });
      return true;
    }
    case "uno-leave":
      if (uno && unoHost() && uno.id === data.gameId) unoHandleLeave(from);
      return true;
    case "uno-unavailable":
      if (uno?.hostId === from && uno.id === data.gameId && uno.phase === "lobby") {
        uno.phase = "ended";
        uno.message = typeof data.reason === "string" ? data.reason.slice(0, 100) : "This game is unavailable.";
        renderUno();
      }
      return true;
    case "uno-lobby": {
      if (!uno || uno.hostId !== from || uno.id !== data.gameId || uno.phase !== "lobby") return true;
      const players = cleanUnoPlayers(data.players);
      if (!players || !players.includes(state.me.id) || !players.includes(from)) return true;
      uno.players = players;
      uno.rules = cleanUnoRules(data.rules);
      uno.confirmed = true;
      renderUno();
      return true;
    }
    case "uno-state": {
      if (!uno || uno.hostId !== from || uno.id !== data.gameId || !["lobby", "play", "finished"].includes(uno.phase)) return true;
      const players = cleanUnoPlayers(data.players);
      if (!players || !players.includes(state.me.id) || !["play", "finished"].includes(data.phase)) return true;
      const hand = Array.isArray(data.hand) && data.hand.length <= 108 && data.hand.every(card => unoCardPattern.test(card)) ? data.hand : null;
      const counts = data.counts && typeof data.counts === "object" ? Object.fromEntries(players.map(id => [id, Number.isInteger(data.counts[id]) ? Math.min(Math.max(data.counts[id], 0), 108) : 0])) : null;
      if (!hand || !counts || !unoCardPattern.test(data.top) || !unoColors.includes(data.color) || !Number.isInteger(data.turn)
        || data.turn < 0 || data.turn >= players.length || ![1, -1].includes(data.dir)) return true;
      const roundWins = data.roundWins && typeof data.roundWins === "object"
        ? Object.fromEntries(players.map(id => [id, Number.isInteger(data.roundWins[id]) ? Math.max(data.roundWins[id], 0) : 0]))
        : null;
      Object.assign(uno, {
        players, hand, counts, called: new Set(Array.isArray(data.called) ? data.called.filter(id => players.includes(id)) : []), roundWins,
        phase: data.phase, top: data.top, color: data.color, dir: data.dir, turn: data.turn,
        rules: cleanUnoRules(data.rules),
        pileCount: Number.isInteger(data.pileCount) ? Math.min(Math.max(data.pileCount, 0), 108) : 0,
        pending: Number.isInteger(data.pending) ? Math.min(Math.max(data.pending, 0), 200) : 0,
        pendingKind: ["d", "wd"].includes(data.pendingKind) ? data.pendingKind : null,
        drew: typeof data.drew === "string" && unoCardPattern.test(data.drew) ? data.drew : null,
        winner: players.includes(data.winner) ? data.winner : null,
        msg: typeof data.msg === "string" ? data.msg.slice(0, 120) : "", confirmed: true
      });
      unoPicking = null;
      renderUno();
      return true;
    }
    case "uno-play":
      if (uno && unoHost() && uno.id === data.gameId && typeof data.card === "string" && unoCardPattern.test(data.card)) unoHostPlay(from, data.card, data.color);
      return true;
    case "uno-draw":
      if (uno && unoHost() && uno.id === data.gameId) unoHostDraw(from);
      return true;
    case "uno-pass":
      if (uno && unoHost() && uno.id === data.gameId) unoHostPass(from);
      return true;
    case "uno-call":
      if (uno && unoHost() && uno.id === data.gameId) unoHostCall(from);
      return true;
    case "uno-challenge":
      if (uno && unoHost() && uno.id === data.gameId && typeof data.target === "string") unoHostChallenge(from, data.target);
      return true;
    case "uno-end":
      if (uno && uno.hostId === from && uno.id === data.gameId) {
        const endedId = uno.id;
        uno.phase = "ended";
        uno.message = "The host ended the game.";
        renderUno();
        window.setTimeout(() => { if (uno?.id === endedId && uno.phase === "ended") unoEndLocal(); }, 3000);
      }
      return true;
    default:
      return false;
  }
}

// ---- actions from the local player ----

function unoPlayCard(card, color) {
  unoPicking = null;
  if (unoHost()) unoHostPlay(state.me.id, card, color);
  else unoSend(uno.hostId, { t: "uno-play", gameId: uno.id, card, color });
}

function unoDrawCard() {
  if (unoHost()) unoHostDraw(state.me.id);
  else unoSend(uno.hostId, { t: "uno-draw", gameId: uno.id });
}

function unoPass() {
  if (unoHost()) unoHostPass(state.me.id);
  else unoSend(uno.hostId, { t: "uno-pass", gameId: uno.id });
}

function unoCall() {
  if (unoHost()) unoHostCall(state.me.id);
  else unoSend(uno.hostId, { t: "uno-call", gameId: uno.id });
}

function unoChallenge(target) {
  if (unoHost()) unoHostChallenge(state.me.id, target);
  else unoSend(uno.hostId, { t: "uno-challenge", gameId: uno.id, target });
}

// ---- rendering ----

function unoCardElement(card, onClick, disabled) {
  const element = gameElement(onClick ? "button" : "div", `uno-card uno-${card[0]}`);
  element.textContent = unoSymbol(card);
  element.setAttribute("aria-label", card[0] === "w" ? `Wild ${unoSymbol(card)}` : `${unoColorNames[card[0]]} ${unoSymbol(card)}`);
  if (onClick) {
    element.type = "button";
    element.disabled = Boolean(disabled);
    element.addEventListener("click", onClick);
  }
  return element;
}

const unoLogo = className => {
  const image = gameElement("img", className);
  image.src = "uno-logo.png";
  image.alt = "Uno";
  return image;
};

function unoHeader(subtitle) {
  const head = gameElement("div", "game-head uno-head");
  const titles = gameElement("div");
  titles.style.flex = "1";
  titles.append(gameElement("h3", "game-head-title", "Uno"), gameElement("div", "game-head-sub", subtitle));
  head.append(unoLogo("uno-logo-small"), titles, gameFullscreenButton(unoModal));
  return head;
}

function unoPlayerChips(parent, withCounts) {
  const row = gameElement("div", "game-players");
  uno.players.forEach((id, index) => {
    const chip = gameElement("span", `game-chip${withCounts && uno.phase === "play" && index === uno.turn ? " uno-turn" : ""}`);
    const avatar = gameElement("span", "avatar");
    const person = id === state.me.id ? myProfile() : viewPerson(id);
    setAvatar(avatar, person.displayName, person.avatar);
    const count = withCounts && uno.counts ? ` · ${uno.counts[id] ?? 0} 🂠` : "";
    if (withCounts && uno.counts && id !== state.me.id && (uno.counts[id] ?? 0) > (unoSeenCounts[id] ?? Infinity)) chip.classList.add("uno-chip-draw");
    chip.append(avatar, gameElement("span", "", `${unoName(id)}${id === uno.hostId ? " 👑" : ""}${count}`));
    if (!withCounts && uno.phase === "lobby" && unoHost() && id !== uno.hostId) {
      const kick = gameButton("Kick", () => unoKickPlayer(id));
      kick.setAttribute("aria-label", `Remove ${unoName(id)} from the lobby`);
      chip.append(kick);
    }
    row.append(chip);
  });
  parent.append(row);
}

function unoInviteView() {
  const body = gameElement("div", "game-body game-center");
  body.append(unoLogo("uno-logo-big"), gameElement("p", "game-text", `${unoName(uno.hostId)} invited you to play Uno!`),
    gameElement("p", "game-hint", "Match the top card by color or number. First to empty their hand wins."));
  const actions = gameElement("div", "game-actions");
  actions.append(gameButton("Join game", () => {
    uno.phase = "lobby";
    uno.players = [uno.hostId, state.me.id];
    unoSend(uno.hostId, uno.chatId
      ? { t: "uno-join", gameId: uno.id }
      : { t: "uno-code-join", code: uno.code, gameId: uno.id });
    renderUno();
  }, "profile-btn primary"), gameButton("Decline", () => {
    declinedUnoGames.add(uno.id);
    unoEndLocal();
  }));
  body.append(actions);
  return body;
}

function unoRulesView(host) {
  const box = gameElement("div", "game-settings");
  box.append(gameElement("div", "game-step-label", "House rules"));
  const change = patch => {
    uno.rules = cleanUnoRules({ ...uno.rules, ...patch, mode: "custom" });
    unoBroadcast({ t: "uno-lobby", gameId: uno.id, players: uno.players, rules: uno.rules });
    renderUno();
  };
  if (!host) {
    const rules = uno.rules || defaultUnoRules;
    const modeName = unoModePresets[rules.mode]?.name || "Custom";
    [`Mode: ${modeName}`, `Stacking: ${unoStackModes[rules.stack]}`, `Wild +4: ${rules.strictWild4 ? "only if you have no card of the current color" : "play any time"}`,
      `Drawing: ${rules.drawUntil ? "keep drawing until you can play" : "draw one card"}`, `Jump-in: ${rules.jumpIn ? "play an identical card out of turn" : "off"}`, `Starting hand: ${rules.hand} cards`]
      .forEach(line => box.append(gameElement("p", "game-hint", line)));
    return box;
  }
  const row = (label, control) => {
    const wrap = gameElement("label", "party-setting-row");
    wrap.append(gameElement("span", "", label), control);
    box.append(wrap);
  };
  const mode = gameElement("select", "game-number");
  Object.entries(unoModePresets).forEach(([value, preset]) => {
    const option = gameElement("option", "", preset.name);
    option.value = value;
    mode.append(option);
  });
  if (uno.rules.mode === "custom") {
    const custom = gameElement("option", "", "Custom rules");
    custom.value = "custom";
    custom.disabled = true;
    mode.append(custom);
  }
  mode.value = uno.rules.mode || "classic";
  mode.addEventListener("change", () => {
    uno.rules = cleanUnoRules({ mode: mode.value, ...unoModePresets[mode.value] });
    unoBroadcast({ t: "uno-lobby", gameId: uno.id, players: uno.players, rules: uno.rules });
    renderUno();
  });
  row("Game mode", mode);

  const stack = gameElement("select", "game-number");
  Object.entries(unoStackModes).forEach(([value, text]) => {
    const option = gameElement("option", "", text);
    option.value = value;
    stack.append(option);
  });
  stack.value = uno.rules.stack;
  stack.addEventListener("change", () => change({ stack: stack.value }));
  row("Stack +2 / +4", stack);
  const check = (key, label) => {
    const input = gameElement("input");
    input.type = "checkbox";
    input.checked = uno.rules[key];
    input.addEventListener("change", () => change({ [key]: input.checked }));
    row(label, input);
  };
  check("strictWild4", "Wild +4 only if no card of the current color");
  check("drawUntil", "Draw until you can play");
  check("jumpIn", "Jump in with identical cards");
  const hand = gameElement("input", "game-number");
  hand.type = "number";
  hand.min = "3";
  hand.max = "10";
  hand.value = String(uno.rules.hand);
  hand.setAttribute("aria-label", "Starting hand size");
  hand.addEventListener("change", () => change({ hand: Number(hand.value) || 7 }));
  row("Starting hand", hand);
  return box;
}

function unoLobbyView() {
  const body = gameElement("div", "game-body game-center");
  const host = unoHost();
  const modeName = unoModePresets[uno.rules?.mode]?.name || "Custom rules";
  body.append(unoLogo("uno-logo-big"), gameElement("span", "uno-mode-badge", modeName));
  if (host && uno.code) {
    body.append(gameElement("p", "uno-lobby-code", `Lobby code: ${uno.code}`));
    const copyCode = gameButton("Copy lobby code", () => {
      navigator.clipboard?.writeText(uno.code).then(() => unoSetNotice("Lobby code copied."));
    }, "profile-btn uno-copy-code");
    body.append(copyCode);
  }
  body.append(gameElement("p", "game-text", host ? "Invite friends or share the lobby code" : "Waiting for the host to start"),
    gameElement("p", "game-hint", "Play a card that matches the top card's color or number. Special cards skip, reverse, or make others draw. 2 to 8 players."));
  unoPlayerChips(body, false);
  body.append(unoRulesView(host));
  if (!host && !uno.confirmed) body.append(gameElement("p", "game-hint", "Connecting to the host…"));
  const actions = gameElement("div", "game-actions");
  if (host) {
    const start = gameButton("Start game", unoStartGame, "profile-btn primary");
    start.disabled = uno.players.length < 2;
    actions.append(start);
  }
  actions.append(gameButton(host ? "Cancel game" : "Leave", unoLeave));
  body.append(actions);
  return body;
}

function unoPlayView() {
  const body = gameElement("div", "game-body game-center uno-body");
  const finished = uno.phase === "finished";
  const mine = unoMyTurn();
  const board = gameElement("div", "uno-board");
  const arena = gameElement("div", "uno-arena");
  board.append(arena);
  const seatSpots = {};
  const seat = (id, area, spot) => {
    const wrap = gameElement("div", `uno-seat uno-seat-${area}${uno.phase === "play" && uno.players[uno.turn] === id ? " uno-turn" : ""}`);
    const avatar = gameElement("span", "avatar");
    const person = id === state.me.id ? myProfile() : viewPerson(id);
    setAvatar(avatar, person.displayName, person.avatar);
    const count = uno.counts?.[id] ?? 0;
    const roundWins = uno.roundWins?.[id] || 0;
    const chip = gameElement("div", "uno-seat-chip");
    if (id !== state.me.id && count > (unoSeenCounts[id] ?? Infinity)) chip.classList.add("uno-chip-draw");
    chip.append(avatar, gameElement("span", "", `${unoName(id)}${id === uno.hostId ? " 👑" : ""}${roundWins ? ` · ${roundWins} win${roundWins === 1 ? "" : "s"}` : ""}${uno.called?.has(id) ? " · UNO!" : ""}`));
    wrap.append(chip);
    if (id !== state.me.id) {
      const backs = gameElement("div", "uno-backs");
      const shown = Math.min(count, 5);
      for (let index = 0; index < shown; index += 1) {
        const back = gameElement("span", "uno-back");
        back.style.setProperty("--fan", `${(index - (shown - 1) / 2) * 7}deg`);
        backs.append(back);
      }
      wrap.append(backs, gameElement("small", "", `${count} card${count === 1 ? "" : "s"}`));
    }
    if (spot) {
      wrap.style.left = `${spot.x}%`;
      wrap.style.top = `${spot.y}%`;
      seatSpots[id] = spot;
      arena.append(wrap);
    } else board.append(wrap);
    return wrap;
  };
  // Seats run clockwise from you: the next player sits on your left, the last on your right.
  const myIndex = Math.max(0, uno.players.indexOf(state.me.id));
  const others = uno.players.map((_, offset) => uno.players[(myIndex + offset + 1) % uno.players.length]).filter(id => id !== state.me.id);
  // Opponents are spread in an arc around the middle, starting on your left and going over the top.
  others.forEach((id, index) => {
    const angle = Math.PI - ((index + 1) * Math.PI) / (others.length + 1);
    seat(id, others.length > 3 ? "circle small" : "circle", { x: 50 + 40 * Math.cos(angle), y: 54 - 38 * Math.sin(angle) });
  });
  const center = gameElement("div", "uno-center");
  const ring = gameElement("div", `uno-ring uno-ring-${uno.color}${uno.dir === 1 ? "" : " rev"}`);
  ring.append(gameElement("span", "uno-orbit", "➤"), gameElement("span", "uno-orbit o2", "➤"), gameElement("span", "uno-orbit o3", "➤"));
  const pile = gameElement("span", "uno-pile");
  pile.title = `${uno.pileCount ?? 0} cards left in the draw pile`;
  pile.append(gameElement("span", "uno-back"), gameElement("span", "uno-back"), gameElement("small", "", String(uno.pileCount ?? 0)));
  center.append(gameElement("span", `uno-swirl uno-ring-${uno.color}${uno.dir === 1 ? "" : " rev"}`));
  const topCard = unoCardElement(uno.top);
  topCard.classList.add("uno-top");
  topCard.style.setProperty("--tilt", `${(uno.top.charCodeAt(0) + uno.top.charCodeAt(1)) % 14 - 7}deg`);
  center.append(ring, pile, topCard, gameElement("span", `uno-swatch uno-${uno.color}`, unoColorNames[uno.color]));
  arena.append(center);
  others.forEach(id => {
    const gained = (uno.counts?.[id] ?? 0) - (unoSeenCounts[id] ?? Infinity);
    for (let index = 0; index < Math.min(gained, 6); index += 1) {
      const fly = gameElement("span", "uno-back uno-fly");
      fly.style.setProperty("--x1", `${seatSpots[id].x}%`);
      fly.style.setProperty("--y1", `${seatSpots[id].y}%`);
      fly.style.animationDelay = `${index * 0.15}s`;
      arena.append(fly);
    }
  });
  const meSeat = seat(state.me.id, "me");
  body.append(board);
  meSeat.append(gameElement("p", "uno-msg", uno.msg || ""));
  if (finished) {
    meSeat.append(gameElement("p", "uno-turntext", uno.winner === state.me.id ? "🎉 You won!" : `${unoName(uno.winner)} won!`));
  } else {
    const turnName = uno.players[uno.turn];
    meSeat.append(gameElement("p", "uno-turntext", mine ? (uno.drew ? "You drew a playable card. Play it or pass." : "Your turn") : `${unoName(turnName)}'s turn`));
  }
  const hand = gameElement("div", "uno-hand");
  const fresh = {};
  const before = unoSeenHand;
  if (before) {
    const had = {};
    before.forEach(card => { had[card] = (had[card] || 0) + 1; });
    uno.hand.forEach(card => {
      if (had[card] > 0) had[card] -= 1;
      else fresh[card] = (fresh[card] || 0) + 1;
    });
  }
  let delay = 0;
  unoSorted(uno.hand).forEach(card => {
    const jump = !finished && !mine && uno.rules?.jumpIn && !uno.pending && card === uno.top && card[0] !== "w";
    const element = unoCardElement(card, () => {
      if (finished) return;
      const legal = jump || (mine && unoPlayable(card, uno.hand) && (!uno.drew || uno.drew === card));
      if (!legal) {
        unoSetNotice(mine ? (uno.drew ? "You can only play the card you drew." : "You can't play that card.") : "It's not your turn.");
        return;
      }
      if (card[0] === "w") {
        unoPicking = card;
        renderUno();
      } else {
        unoPlayCard(card);
      }
    }, finished);
    if (fresh[card] > 0) {
      fresh[card] -= 1;
      element.classList.add("uno-drawn");
      element.style.animationDelay = `${delay * 0.12}s`;
      delay += 1;
    }
    hand.append(element);
  });
  meSeat.append(hand);
  if (!finished && uno.hand?.length === 1 && !uno.called?.has(state.me.id)) {
    meSeat.append(gameButton("Call UNO!", unoCall, "profile-btn primary uno-call-button"));
  }
  if (!finished) {
    uno.players.filter(id => id !== state.me.id && (uno.counts?.[id] || 0) === 1).forEach(id => {
      meSeat.append(gameButton(`Challenge ${unoName(id)}`, () => unoChallenge(id), "profile-btn uno-challenge-button"));
    });
  }
  if (unoNotice) meSeat.append(gameElement("p", "uno-notice", unoNotice));
  if (unoPicking && mine) {
    const picker = gameElement("div", "game-actions");
    picker.append(gameElement("span", "game-hint", "Choose a color:"));
    unoColors.forEach(color => {
      const choice = gameElement("button", `uno-card uno-pick uno-${color}`, unoColorNames[color]);
      choice.type = "button";
      choice.addEventListener("click", () => unoPlayCard(unoPicking, color));
      picker.append(choice);
    });
    picker.append(gameButton("Cancel", () => { unoPicking = null; renderUno(); }));
    meSeat.append(picker);
  }
  const actions = gameElement("div", "game-actions");
  if (!finished) {
    const draw = gameButton(uno.pending ? `Draw ${uno.pending} cards` : "Draw a card", unoDrawCard, `profile-btn primary${mine && uno.pending ? " uno-must" : ""}`);
    draw.disabled = !mine || Boolean(uno.drew);
    const pass = gameButton("Pass", unoPass);
    pass.disabled = !mine || !uno.drew || Boolean(uno.pending);
    actions.append(draw, pass);
  }
  if (finished && unoHost() && uno.players.length >= 2) actions.append(gameButton("Play again", unoStartGame, "profile-btn primary"));
  actions.append(gameButton(finished ? "Close" : "Leave game", finished ? () => { if (unoHost()) unoBroadcast({ t: "uno-end", gameId: uno.id }); unoEndLocal(); } : unoLeave));
  meSeat.append(actions);
  return body;
}

function unoMenuView() {
  const body = gameElement("div", "game-body uno-menu-view game-center");
  body.append(unoLogo("uno-logo-big"));
  body.append(gameElement("p", "uno-menu-eyebrow", "DISCARD CARD ROOM"));
  body.append(gameElement("h2", "uno-menu-title", "Ready to play Uno?"));
  body.append(gameElement("p", "game-hint", "Choose a game mode, host a room, or join friends with a five-letter code."));
  const actions = gameElement("div", "uno-menu-actions");
  actions.append(gameButton("Choose a game mode", () => { unoScreen = "modes"; renderUno(); }, "uno-menu-primary"),
    gameButton("Host or join", () => { unoScreen = "hostjoin"; renderUno(); }, "uno-menu-secondary"),
    gameButton("Close", unoEndLocal, "uno-menu-secondary"));
  body.append(actions);
  return body;
}

function unoModesView() {
  const body = gameElement("div", "game-body uno-modes-view game-center");
  body.append(gameElement("p", "uno-menu-eyebrow", "UNO GAME MODES"));
  body.append(gameElement("h2", "uno-menu-title", "Choose how you play"));
  const grid = gameElement("div", "uno-mode-grid");
  Object.entries(unoModePresets).forEach(([key, preset]) => {
    const button = gameElement("button", `uno-mode-card${unoSelectedMode === key ? " selected" : ""}`);
    button.type = "button";
    const details = {
      classic: ["Balanced", "7-card hand · normal stacking"],
      blitz: ["Fast", "5-card hand · jump-ins · quick draws"],
      stack: ["Chaotic", "Cross-stack +2 and +4 cards"],
      marathon: ["Long-form", "10-card hand · jump-ins"],
      speed: ["No waiting", "5 cards · strict wild rules"]
    }[key];
    button.append(gameElement("strong", "", preset.name), gameElement("span", "uno-mode-kicker", details[0]), gameElement("small", "", details[1]));
    button.addEventListener("click", () => { unoSelectedMode = key; unoScreen = "hostjoin"; renderUno(); });
    grid.append(button);
  });
  body.append(grid);
  body.append(gameButton("Back", () => { unoScreen = "menu"; renderUno(); }, "uno-menu-secondary"));
  return body;
}

function unoHostJoinView() {
  const body = gameElement("div", "game-body uno-hostjoin-view game-center");
  body.append(gameElement("p", "uno-menu-eyebrow", unoModePresets[unoSelectedMode]?.name || "Uno"));
  body.append(gameElement("h2", "uno-menu-title", "Multiplayer lobby"));
  body.append(gameElement("p", "game-hint", "Host a private room or enter a friend’s five-letter code."));
  const host = gameButton("Host room", () => { unoHostLobby(unoSelectedMode); }, "uno-menu-primary uno-host-button");
  body.append(host);
  body.append(gameElement("p", "uno-or-divider", "OR JOIN"));
  const form = gameElement("form", "uno-code-form");
  const input = gameElement("input", "uno-code-input");
  input.maxLength = 5;
  input.placeholder = "ABCDE";
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Five-letter Uno lobby code");
  const join = gameElement("button", "uno-menu-primary", "Join room");
  join.type = "submit";
  form.append(input, join);
  form.onsubmit = event => {
    event.preventDefault();
    if (!unoJoinLobby(input.value.toUpperCase())) {
      unoSetNotice("Enter a five-letter lobby code.");
    }
  };
  window.discardJoinFriend?.attachInput({ gameId: "uno", gameName: "Uno", input, join: session => unoJoinLobby(session.joinCode) });
  body.append(form);
  body.append(gameButton("Back", () => { unoScreen = "modes"; renderUno(); }, "uno-menu-secondary"));
  return body;
}

function renderUno() {
  autoFullscreenOnStart(unoModal, uno);
  if (!uno && unoScreen === "menu") {
    unoModal.classList.remove("hidden");
    unoCard.replaceChildren(unoHeader("Main menu"), unoMenuView());
    return;
  }
  if (!uno && unoScreen === "modes") {
    unoModal.classList.remove("hidden");
    unoCard.replaceChildren(unoHeader("Choose a mode"), unoModesView());
    return;
  }
  if (!uno && unoScreen === "hostjoin") {
    unoModal.classList.remove("hidden");
    unoCard.replaceChildren(unoHeader("Multiplayer"), unoHostJoinView());
    return;
  }
  if (!uno) return unoClose();
  const modeName = unoModePresets[uno.rules?.mode]?.name || "Custom rules";
  const subtitle = ({
    invited: "Card game", joining: `Joining ${uno.code || "lobby"}`, lobby: `${modeName} · Lobby · ${uno.players.length} / ${unoMaxPlayers} players`, play: `${modeName} · Match the top card`,
    finished: `${modeName} · Game over`, ended: "Game ended"
  })[uno.phase] || "Card game";
  let body;
  if (uno.phase === "joining") {
    body = gameElement("div", "game-body game-center");
    body.append(unoLogo("uno-logo-big"), gameElement("p", "game-text", `Looking for lobby ${uno.code}…`), gameElement("p", "game-hint", "Make sure the host added you as a friend."));
    const actions = gameElement("div", "game-actions");
    actions.append(gameButton("Cancel", unoEndLocal));
    body.append(actions);
  }
  else if (uno.phase === "invited") body = unoInviteView();
  else if (uno.phase === "lobby") body = unoLobbyView();
  else if (uno.phase === "ended") {
    body = gameElement("div", "game-body game-center");
    body.append(gameElement("p", "game-text", uno.message || "This game has ended."));
    const actions = gameElement("div", "game-actions");
    actions.append(gameButton("Close", unoEndLocal));
    body.append(actions);
  } else body = unoPlayView();
  unoCard.replaceChildren(unoHeader(subtitle), body);
  if (uno.phase === "play" || uno.phase === "finished") {
    unoSeenHand = [...(uno.hand || [])];
    unoSeenCounts = { ...(uno.counts || {}) };
  } else {
    unoSeenHand = null;
    unoSeenCounts = {};
  }
}

setupGameWindow(unoModal, unoCard, "discard-game-corner");

window.setInterval(() => {
  if (!state || !uno) return;
  const now = Date.now();
  if (now - unoLastRetry < 3000) return;
  if (uno.phase === "joining") {
    unoLastRetry = now;
    Object.keys(state.friends || {}).forEach(id => unoSend(id, { t: "uno-code-lookup", code: uno.code }));
  }
  if (!unoHost()) {
    if (uno.phase === "lobby" && !uno.confirmed) {
      unoLastRetry = now;
      unoSend(uno.hostId, uno.chatId
        ? { t: "uno-join", gameId: uno.id }
        : { t: "uno-code-join", code: uno.code, gameId: uno.id });
    }
    return;
  }
  if (uno.phase === "lobby") {
    unoLastRetry = now;
    unoInviteMissing();
  }
}, 1000);
