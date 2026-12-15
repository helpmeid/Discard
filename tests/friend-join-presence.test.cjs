const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { Registry, validSession, LEASE_MS } = require("../friend-join-presence.js");

const appSource = fs.readFileSync(require.resolve("../app.js"), "utf8");
const HOST = "dsc-friend01";
const OTHER = "dsc-friend02";

function extractAppFunction(name) {
  const match = appSource.match(new RegExp(`^function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?^\\}`, "m"));
  assert.ok(match, `Expected app.js to define ${name}`);
  return match[0];
}

function createPickerTimerContext(sessions = new Map()) {
  const panel = { isConnected: true, remove() { this.isConnected = false; } };
  const picker = { gameId: "chess", panel, emptyTimer: 0 };
  const context = {
    openFriendHostingPicker: picker,
    friendHostingSessions: sessions,
    activeFriendHostingSession: session => session.active,
    window: {
      setTimeout(callback, delay) {
        context.timeoutCallback = callback;
        context.timeoutDelay = delay;
        return 17;
      },
      clearTimeout(timer) { context.clearedTimer = timer; }
    }
  };
  context.refreshFriendHostingPicker = () => { context.refreshed = true; };
  vm.runInNewContext(`
    ${extractAppFunction("closeFriendHostingPicker")}
    ${extractAppFunction("dismissEmptyFriendHostingPicker")}
    globalThis.closePicker = closeFriendHostingPicker;
    globalThis.dismissPicker = dismissEmptyFriendHostingPicker;
  `, context);
  return { context, picker, panel };
}

function announcement(overrides = {}, now = 100000) {
  return {
    hostId: HOST,
    hostName: "Alex",
    gameId: "chess",
    gameName: "Chess",
    sessionId: "chess-123",
    joinCode: "ABCD12",
    status: "hosting",
    timestamp: now,
    expiresAt: now + LEASE_MS,
    ...overrides
  };
}

test("validates the authenticated host and bounded active lease", () => {
  const session = announcement();
  assert.equal(validSession(session, HOST, session.timestamp), true);
  assert.equal(validSession(session, OTHER, session.timestamp), false);
  assert.equal(validSession({ ...session, expiresAt: session.timestamp + LEASE_MS + 1 }, HOST, session.timestamp), false);
  assert.equal(validSession({ ...session, joinCode: "bad code" }, HOST, session.timestamp), false);
  assert.equal(validSession({ ...session, gameId: "unknown-game" }, HOST, session.timestamp), false);
});

test("deduplicates sessions and ignores announcements older than a stop", () => {
  const registry = new Registry();
  const first = announcement();
  assert.equal(registry.receive(HOST, first, first.timestamp), true);
  assert.equal(registry.receive(HOST, { ...first, hostName: "Updated" }, first.timestamp), true);
  assert.equal(registry.get(HOST, "chess", "chess-123").hostName, "Updated");

  assert.equal(registry.receive(HOST, {
    t: "friend-hosting-stop",
    hostId: HOST,
    gameId: "chess",
    sessionId: "chess-123",
    timestamp: first.timestamp + 10
  }, first.timestamp + 10), true);
  assert.equal(registry.receive(HOST, {
    t: "friend-hosting-stop",
    hostId: HOST,
    gameId: "chess",
    sessionId: "chess-123",
    timestamp: first.timestamp + 5
  }, first.timestamp + 10), true);
  assert.equal(registry.get(HOST, "chess", "chess-123"), undefined);
  assert.equal(registry.receive(HOST, announcement({
    timestamp: first.timestamp + 7,
    expiresAt: first.timestamp + 7 + LEASE_MS
  }, first.timestamp), first.timestamp + 10), false);
});

test("filters to the selected game, accepted friends, online hosts, and unexpired sessions", () => {
  const registry = new Registry();
  const now = 100000;
  const chess = announcement({}, now);
  registry.receive(HOST, chess, now);
  registry.receive(OTHER, announcement({
    hostId: OTHER,
    gameId: "checkers",
    gameName: "Checkers",
    sessionId: "checkers-234"
  }, now), now);

  assert.deepEqual(registry.list("chess", now, id => id === HOST, id => id === HOST), [chess]);
  assert.deepEqual(registry.list("checkers", now, () => true, () => true).map(x => x.hostId), [OTHER]);
  assert.deepEqual(registry.list("chess", now + LEASE_MS, () => true, () => true), []);
});

test("expires stale sessions and removes entries when friendship ends", () => {
  const registry = new Registry();
  const now = 100000;
  registry.receive(HOST, announcement({}, now), now);
  registry.receive(OTHER, announcement({
    hostId: OTHER,
    sessionId: "other-session"
  }, now), now);

  registry.expire(now + 1, id => id === OTHER);
  assert.equal(registry.get(HOST, "chess", "chess-123"), undefined);
  assert.equal(registry.get(OTHER, "chess", "other-session")?.hostId, OTHER);
});

test("closes an empty friend picker after five seconds, unless a host appears", () => {
  const { context, picker, panel } = createPickerTimerContext();
  context.dismissPicker(picker);
  assert.equal(context.timeoutDelay, 5000);
  context.timeoutCallback();
  assert.equal(panel.isConnected, false);
  assert.equal(context.openFriendHostingPicker, null);

  const available = { gameId: "chess", active: true };
  const withHost = createPickerTimerContext(new Map([["active", available]]));
  withHost.context.dismissPicker(withHost.picker);
  withHost.context.timeoutCallback();
  assert.equal(withHost.panel.isConnected, true);
  assert.equal(withHost.context.openFriendHostingPicker, withHost.picker);
  assert.equal(withHost.context.refreshed, true);
});

test("manually closing a friend picker cancels its pending auto-close", () => {
  const { context, picker, panel } = createPickerTimerContext();
  context.dismissPicker(picker);
  context.closePicker(picker);
  assert.equal(context.clearedTimer, 17);
  assert.equal(panel.isConnected, false);
  assert.equal(context.openFriendHostingPicker, null);
});

test("friend details show live ping and ignore stale P2P measurements", () => {
  const now = 100000;
  const friend = { id: HOST, game: "Chess" };
  const entry = { conn: { open: true }, lastSeen: now - 250, pingMs: 42 };
  const context = {
    conns: new Map([[HOST, entry]]),
    onlineWindow: 35000,
    isOnline: () => true,
    serverMode: true,
    serverPresence: new Map([[HOST, true]]),
    friendGame: () => "Chess"
  };
  vm.runInNewContext(`
    ${extractAppFunction("friendConnectionDetails")}
    globalThis.getFriendDetails = friendConnectionDetails;
  `, context);

  const live = context.getFriendDetails(friend, now);
  assert.equal(live.online, true);
  assert.equal(live.p2pConnected, true);
  assert.equal(live.pingMs, 42);
  assert.equal(live.activity, "Chess");
  assert.equal(live.serverPresence, "Online");

  entry.lastSeen = now - 40000;
  const stale = context.getFriendDetails(friend, now);
  assert.equal(stale.online, true);
  assert.equal(stale.p2pConnected, false);
  assert.equal(stale.pingMs, null);
});
