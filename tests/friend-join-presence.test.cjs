const test = require("node:test");
const assert = require("node:assert/strict");
const { Registry, validSession, LEASE_MS } = require("../friend-join-presence.js");

const HOST = "dsc-friend01";
const OTHER = "dsc-friend02";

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
