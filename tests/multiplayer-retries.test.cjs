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

async function waitFor(predicate) {
  for (let i = 0; i < 30; i++) {
    if (predicate()) return;
    await delay(20);
  }
  assert.fail("Timed out waiting for a retry");
}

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
  const functions = ["reconnectPeer", "restartPeerManually", "startPeer"]
    .map(name => {
      const match = appSource.match(new RegExp(`^function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?^\\}`, "m"));
      assert.ok(match, `Expected app.js to define ${name}`);
      return match[0];
    })
    .join("\n");
  vm.runInNewContext(`
    let peer = null;
    let peerBlocked = false;
    let state = { me: { id: "local-profile" } };
    let currentUser = { id: "local-profile" };
    let peerSignalingConnected = false;
    let peerReconnectAttempted = false;
    let peerStartupRetryTimer = 0;
    let peerStartupRetryUsed = false;
    function setNet() {}
    function checkNetworkConnection() {}
    function connectAll() {}
    function attach() {}
    function discardPeerConfig() { return {}; }
    const discardCalls = { incoming() {} };
    ${functions}
    globalThis.api = {
      startPeer,
      reconnectPeer,
      restartPeerManually,
      getPeer: () => peer,
      isSignalingConnected: () => peerSignalingConnected
    };
  `, context);
  return {
    api: context.api,
    Peer: FakeSignalingPeer,
    advance
  };
}

test("board lobby retries a closed connection with the same room code", async () => {
  FakePeer.instances = [];
  const context = {
    window: {},
    Peer: FakePeer,
    discardPeerConfig: () => ({}),
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../arcade-board-lobby.js"), "utf8"), context);
  const lobby = context.window.makeDiscardBoardLobby({
    game: "chess",
    code: "ABCDE",
    host: false,
    ready() {},
    joined() {},
    received() {},
    failed(message) { assert.fail(message); }
  });

  const firstPeer = FakePeer.instances[0];
  firstPeer.emit("open");
  assert.equal(firstPeer.targetId, "discard-board-v1-ABCDE");
  firstPeer.connection.emit("close");
  await waitFor(() => FakePeer.instances.length === 2);

  const secondPeer = FakePeer.instances[1];
  secondPeer.emit("open");
  assert.equal(secondPeer.targetId, "discard-board-v1-ABCDE");
  lobby.close();
});

test("board lobby waits before retrying a peer-unavailable response", async () => {
  FakePeer.instances = [];
  const context = {
    window: {},
    Peer: FakePeer,
    discardPeerConfig: () => ({}),
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../arcade-board-lobby.js"), "utf8"), context);
  const lobby = context.window.makeDiscardBoardLobby({
    game: "chess",
    code: "ABCDE",
    host: false,
    ready() {},
    joined() {},
    received() {},
    failed(message) { assert.fail(message); }
  });

  FakePeer.instances[0].emit("error", { type: "peer-unavailable" });
  assert.equal(FakePeer.instances.length, 1);
  await delay(200);
  assert.equal(FakePeer.instances.length, 1);
  await waitFor(() => FakePeer.instances.length === 2);
  lobby.close();
});

test("Block Mystery retries a closed connection with the same room code", async () => {
  FakePeer.instances = [];
  const room = new Room({
    code: "ABCDE",
    host: false,
    config: {},
    Peer: FakePeer,
    onState() {},
    onMessage() {},
    onJoin() {},
    onLeave() {},
    onError(message) { assert.fail(message); }
  });

  const firstPeer = FakePeer.instances[0];
  firstPeer.emit("open");
  assert.equal(firstPeer.targetId, "discard-block-mystery-v1-ABCDE");
  firstPeer.connection.emit("close");
  await waitFor(() => FakePeer.instances.length === 2);

  const secondPeer = FakePeer.instances[1];
  secondPeer.emit("open");
  assert.equal(secondPeer.targetId, "discard-block-mystery-v1-ABCDE");
  room.close();
});

test("Block Mystery waits before retrying a peer-unavailable response", async () => {
  FakePeer.instances = [];
  const room = new Room({
    code: "ABCDE",
    host: false,
    config: {},
    Peer: FakePeer,
    onState() {},
    onMessage() {},
    onJoin() {},
    onLeave() {},
    onError(message) { assert.fail(message); }
  });

  FakePeer.instances[0].emit("error", { type: "peer-unavailable" });
  assert.equal(FakePeer.instances.length, 1);
  await delay(200);
  assert.equal(FakePeer.instances.length, 1);
  await waitFor(() => FakePeer.instances.length === 2);
  room.close();
});

test("app signaling reconnects once in place per disconnect", () => {
  const { api, Peer, advance } = makeAppPeerHarness();
  api.startPeer();
  const peer = Peer.instances[0];
  peer.open = true;
  peer.emit("open");
  peer.disconnected = true;
  peer.emit("disconnected");

  assert.equal(peer.reconnectCalls, 1);
  assert.equal(peer.disconnected, false);
  peer.disconnected = true;
  peer.emit("disconnected");
  advance(30000);
  assert.equal(peer.reconnectCalls, 1);
  assert.equal(peer.destroyed, false);
  assert.equal(api.getPeer(), peer);
  assert.equal(api.isSignalingConnected(), false);
  peer.disconnected = false;
  peer.open = true;
  peer.emit("open");
  peer.disconnected = true;
  peer.emit("disconnected");
  assert.equal(peer.reconnectCalls, 2);
});

test("app signaling retries a stalled initial peer once and then stops", () => {
  const { api, Peer, advance } = makeAppPeerHarness();
  api.startPeer();
  const peer = Peer.instances[0];

  advance(29999);
  assert.equal(peer.destroyed, false);
  advance(1);
  assert.equal(peer.destroyed, true);
  assert.equal(Peer.instances.length, 2);
  const retryPeer = Peer.instances[1];
  advance(30000);
  assert.equal(retryPeer.destroyed, false);
  assert.equal(Peer.instances.length, 2);
  assert.equal(api.getPeer(), retryPeer);
});

test("manual Retry connections can recreate a stalled signaling peer", () => {
  const { api, Peer } = makeAppPeerHarness();
  api.startPeer();
  const previous = Peer.instances[0];

  api.restartPeerManually();

  assert.equal(previous.destroyed, true);
  assert.equal(Peer.instances.length, 2);
  assert.equal(api.getPeer(), Peer.instances[1]);
});

test("signaling errors wait for the bounded startup retry", () => {
  const { api, Peer, advance } = makeAppPeerHarness();
  api.startPeer();
  const peer = Peer.instances[0];
  peer.emit("error", { type: "network" });

  advance(29999);
  assert.equal(peer.destroyed, false);
  assert.equal(Peer.instances.length, 1);
  advance(1);
  assert.equal(peer.destroyed, true);
  assert.equal(Peer.instances.length, 2);
  assert.equal(api.getPeer(), Peer.instances[1]);
  assert.equal(api.isSignalingConnected(), false);
});

test("Block Mystery rejects a kicked player reconnecting to the same lobby", async () => {
  FakePeer.instances = [];
  let left = "";
  const room = new Room({
    code: "ABCDE",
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
