const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const vm = require("node:vm");
const { Room } = require("../block-mystery-net.js");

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
