const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const vm = require("node:vm");
const { Room } = require("../block-mystery-net.js");
const appSource = fs.readFileSync(require.resolve("../app.js"), "utf8");

class FakeConnection extends EventEmitter {
  constructor() {
    super();
    this.peer = "remote-peer";
    this.open = false;
    this.sent = [];
    this.closed = false;
  }

  close() {
    this.closed = true;
    this.emit("close");
  }

  send(message) {
    this.sent.push(message);
  }
}

class FakePeer extends EventEmitter {
  static instances = [];

  constructor(idOrOptions) {
    super();
    this.hostId = typeof idOrOptions === "string" ? idOrOptions : null;
    this.destroyed = false;
    this.disconnected = false;
    FakePeer.instances.push(this);
  }

  connect(id) {
    this.targetId = id;
    this.connection = new FakeConnection();
    return this.connection;
  }

  destroy() {
    this.destroyed = true;
  }

  reconnect() {
    this.disconnected = false;
  }
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function makeAppPeerHarness() {
  let now = 0;
  let nextId = 0;
  const timers = new Map();
  const setTimeout = (fn, delay) => {
    const id = ++nextId;
    timers.set(id, { fn, at: now + delay, delay });
    return id;
  };
  const clearTimeout = id => timers.delete(id);
  const advance = ms => {
    const end = now + ms;
    while (true) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
    }
    now = end;
  };
  class FakeSignalingPeer extends EventEmitter {
    static instances = [];

    constructor(id) {
      super();
      this.id = id;
      this.open = false;
      this.disconnected = false;
      this.destroyed = false;
      this.reconnectCalls = 0;
      FakeSignalingPeer.instances.push(this);
    }

    reconnect() {
      this.reconnectCalls++;
      this.disconnected = false;
    }

    destroy() {
      this.destroyed = true;
    }
  }
  FakeSignalingPeer.instances = [];
  const fakeMath = Object.create(Math);
  fakeMath.random = () => 0.5;
  const context = {
    Peer: FakeSignalingPeer,
    navigator: { onLine: true },
    window: { setTimeout, clearTimeout },
    Math: fakeMath,
    setTimeout,
    clearTimeout,
    console
  };
  const match = appSource.match(/^function startPeer\(\) \{[\s\S]*?^\}/m);
  assert.ok(match, "Expected app.js to define startPeer");
  vm.runInNewContext(`
    let peer = null;
    let peerBlocked = false;
    let state = { me: { id: "local-profile" } };
    let currentUser = { id: "local-profile" };
    function setNet() {}
    function checkNetworkConnection() {}
    function connectAll() {}
    function attach() {}
    function discardPeerConfig() { return {}; }
    const discardCalls = { incoming() {} };
    ${match[0]}
    globalThis.api = {
      startPeer,
      getPeer: () => peer
    };
  `, context);
  return {
    api: context.api,
    Peer: FakeSignalingPeer,
    advance
  };
}

test("board lobby ends a closed connection without creating another peer", () => {
  FakePeer.instances = [];
  const context = {
    window: {},
    Peer: FakePeer,
    discardPeerConfig: () => ({}),
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../arcade-board-lobby.js"), "utf8"), context);
  let joined = false;
  let failure = "";
  const lobby = context.window.makeDiscardBoardLobby({
    game: "chess",
    code: "12345",
    host: false,
    ready() {},
    joined() { joined = true; },
    received() {},
    failed(message) { failure = message; }
  });

  const firstPeer = FakePeer.instances[0];
  firstPeer.emit("open");
  assert.equal(firstPeer.targetId, "discard-board-v1-12345");
  firstPeer.connection.emit("open");
  assert.equal(joined, true);
  firstPeer.connection.emit("close");
  assert.equal(failure, "The other player left the lobby.");
  assert.equal(firstPeer.destroyed, true);
  assert.equal(FakePeer.instances.length, 1);
});

test("board lobby reports an unavailable room instead of retrying", () => {
  FakePeer.instances = [];
  const context = {
    window: {},
    Peer: FakePeer,
    discardPeerConfig: () => ({}),
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../arcade-board-lobby.js"), "utf8"), context);
  let failure = "";
  const lobby = context.window.makeDiscardBoardLobby({
    game: "chess",
    code: "12345",
    host: false,
    ready() {},
    joined() {},
    received() {},
    failed(message) { failure = message; }
  });

  const peer = FakePeer.instances[0];
  peer.emit("error", { type: "peer-unavailable" });
  assert.equal(failure, "No open lobby has that code.");
  assert.equal(peer.destroyed, true);
  assert.equal(FakePeer.instances.length, 1);
  lobby.close();
});

test("three-player board lobby reserves two guest seats and releases a departing seat", () => {
  FakePeer.instances = [];
  const context = { window: {}, Peer: FakePeer, discardPeerConfig: () => ({}), setTimeout, clearTimeout };
  vm.runInNewContext(fs.readFileSync(require.resolve("../arcade-board-lobby.js"), "utf8"), context);
  const joined = [];
  const left = [];
  const received = [];
  const lobby = context.window.makeDiscardBoardLobby({
    game: "three-player-chess", code: "12345", host: true, players: 3,
    ready() {}, joined: seat => joined.push(seat), left: seat => left.push(seat),
    received: (message, seat) => received.push([message.type, seat]), failed: assert.fail
  });
  const peer = FakePeer.instances[0];
  peer.emit("open");
  function connect() {
    const connection = new FakeConnection();
    connection.metadata = { game: "three-player-chess" };
    peer.emit("connection", connection);
    connection.open = true;
    connection.emit("open");
    return connection;
  }
  const first = connect();
  const second = connect();
  const overflow = connect();
  assert.deepEqual(joined, [1, 2]);
  assert.equal(overflow.sent[0].type, "rejected");
  second.emit("data", { type: "move" });
  assert.deepEqual(received, [["move", 2]]);
  assert.equal(lobby.send({ type: "round" }, 2), true);
  assert.equal(first.sent.length, 0);
  assert.equal(second.sent[0].type, "round");
  first.emit("data", { type: "left" });
  assert.deepEqual(left, [1]);
  connect();
  assert.deepEqual(joined, [1, 2, 1]);
  assert.equal(peer.destroyed, false);
  lobby.close();
});

test("Block Mystery ends a closed connection without retrying", () => {
  FakePeer.instances = [];
  let failure = "";
  const room = new Room({
    code: "12345",
    host: false,
    config: {},
    Peer: FakePeer,
    onState() {},
    onMessage() {},
    onJoin() {},
    onLeave() {},
    onError(message) { failure = message; }
  });

  const firstPeer = FakePeer.instances[0];
  firstPeer.emit("open");
  assert.equal(firstPeer.targetId, "discard-block-mystery-v1-12345");
  firstPeer.connection.emit("close");
  assert.equal(failure, "The connection to the host ended.");
  assert.equal(firstPeer.destroyed, true);
  assert.equal(FakePeer.instances.length, 1);
});

test("Block Mystery retries the join handshake with backoff and stops after acceptance", async () => {
  FakePeer.instances = [];
  let joins = 0;
  const room = new Room({
    code: "12345",
    host: false,
    config: {},
    Peer: FakePeer,
    onState() {},
    onMessage() {},
    onJoin() { joins++; },
    onLeave() {},
    onError(message) { assert.fail(message); }
  });
  const peer = FakePeer.instances[0];
  peer.emit("open");
  peer.connection.open = true;
  peer.connection.emit("open");
  assert.equal(joins, 1, "the first join packet is sent immediately");
  const entry = room.connections.get("remote-peer");
  assert.ok(entry.joinRetry, "a bounded retry is scheduled");
  await delay(1300);
  assert.equal(joins, 2, "the first retry uses the short backoff");
  room.accept();
  assert.equal(entry.joinRetry, null, "acceptance clears the pending retry");
  await delay(2500);
  assert.equal(joins, 2, "an accepted room does not send duplicate join packets");
  room.close();
});

test("Block Mystery reports an unavailable room instead of retrying", () => {
  FakePeer.instances = [];
  let failure = "";
  const room = new Room({
    code: "12345",
    host: false,
    config: {},
    Peer: FakePeer,
    onState() {},
    onMessage() {},
    onJoin() {},
    onLeave() {},
    onError(message) { failure = message; }
  });

  const peer = FakePeer.instances[0];
  peer.emit("error", { type: "peer-unavailable" });
  assert.equal(failure, "No Block Mystery lobby has that code.");
  assert.equal(peer.destroyed, true);
  assert.equal(FakePeer.instances.length, 1);
  room.close();
});

test("app signaling reconnects in place three seconds after a disconnect", () => {
  const { api, Peer, advance } = makeAppPeerHarness();
  api.startPeer();
  const peer = Peer.instances[0];
  peer.open = true;
  peer.emit("open");
  peer.disconnected = true;
  peer.emit("disconnected");

  assert.equal(peer.reconnectCalls, 0);
  advance(2999);
  assert.equal(peer.reconnectCalls, 0);
  advance(1);
  assert.equal(peer.reconnectCalls, 1);
  assert.equal(api.getPeer(), peer);
});

test("app signaling has no startup timeout and restarts after network errors", () => {
  const { api, Peer, advance } = makeAppPeerHarness();
  api.startPeer();
  const peer = Peer.instances[0];

  advance(30000);
  assert.equal(peer.destroyed, false);
  peer.emit("error", { type: "network" });

  advance(5999);
  assert.equal(peer.destroyed, true);
  assert.equal(Peer.instances.length, 1);
  advance(1);
  assert.equal(Peer.instances.length, 2);
  assert.equal(api.getPeer(), Peer.instances[1]);
});

test("Block Mystery rejects a kicked player reconnecting to the same lobby", async () => {
  FakePeer.instances = [];
  let left = "";
  const room = new Room({
    code: "12345",
    host: true,
    config: {},
    Peer: FakePeer,
    onState() {},
    onMessage() {},
    onJoin() {},
    onLeave(id) { left = id; },
    onError(message) { assert.fail(message); }
  });

  const peer = FakePeer.instances[0];
  peer.emit("open");
  const connection = new FakeConnection();
  connection.open = true;
  connection.metadata = { game: "block-mystery", version: 1 };
  peer.emit("connection", connection);
  connection.emit("open");
  room.connections.get("remote-peer").joined = true;

  assert.equal(room.kick("remote-peer"), true);
  assert.equal(connection.sent[0].type, "kicked");
  assert.equal(left, "remote-peer");

  const reconnect = new FakeConnection();
  reconnect.open = true;
  reconnect.metadata = { game: "block-mystery", version: 1 };
  peer.emit("connection", reconnect);
  reconnect.emit("open");
  assert.equal(room.connections.has("remote-peer"), false);
  assert.equal(reconnect.sent[0].type, "kicked");
  await delay(120);
  assert.equal(connection.closed, true);
  assert.equal(reconnect.closed, true);
  room.close();
});
