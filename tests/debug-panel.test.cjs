const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const appSource = fs.readFileSync(require.resolve("../app.js"), "utf8");

function extractFunction(name) {
  const match = appSource.match(new RegExp(`^function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?^\\}`, "m"));
  assert.ok(match, `Expected app.js to define ${name}`);
  return match[0];
}

test("debug panel passcode accepts only the configured code", () => {
  const context = {};
  vm.runInNewContext(`
    ${extractFunction("isDebugPanelPasscode")}
    globalThis.checkPasscode = isDebugPanelPasscode;
  `, context);

  assert.equal(context.checkPasscode("1221"), true);
  assert.equal(context.checkPasscode("1222"), false);
  assert.equal(context.checkPasscode(" 1221"), false);
  assert.equal(context.checkPasscode(1221), false);
});

test("debug diagnostics describe connections without exposing join codes, secrets, or message content", () => {
  const hiddenJoinCode = "PRIVATE_JOIN_CODE";
  const hiddenKey = "PRIVATE_PUBLISHABLE_KEY";
  const hiddenMessage = "PRIVATE_MESSAGE_BODY";
  const friendId = "friend-user-identifier-12345";
  const now = Date.now();
  const context = {
    APP_VERSION: "8.3.1",
    currentUser: { id: "local-user-identifier-12345" },
    state: {
      friends: { [friendId]: {} },
      requests: [{}],
      chats: [{ messages: [{ text: hiddenMessage }] }]
    },
    serverMode: true,
    friendsLoadStatus: "ready",
    peerBlocked: false,
    networkProbeRunning: false,
    networkProbeOk: true,
    networkProbeTime: now - 1000,
    networkProbeLastError: null,
    networkStatusText: "Connected",
    networkStatusGood: true,
    peerLastError: null,
    peerLastErrorAt: 0,
    peer: {
      id: "local-user-identifier-12345",
      open: true,
      disconnected: false,
      destroyed: false,
      connections: {},
      socket: { _ws: { readyState: 1, url: "wss://peer.example.test/socket" } }
    },
    conns: new Map([[friendId, {
      conn: {
        open: true,
        type: "data",
        reliable: true,
        serialization: "json",
        dataChannel: { readyState: "open", bufferedAmount: 0 },
        peerConnection: {
          connectionState: "connected",
          iceConnectionState: "connected",
          iceGatheringState: "complete",
          signalingState: "stable"
        }
      },
      lastSeen: now - 500,
      pingMs: 42,
      verified: true
    }]]),
    lastAttempt: new Map([[friendId, now - 2000]]),
    serverPresence: new Map([[friendId, true]]),
    friendHostingSessions: new Map([
      ["friend", {
        hostId: friendId,
        gameId: "test-game",
        gameName: "Test Game",
        sessionId: "private-session-identifier",
        joinCode: hiddenJoinCode,
        status: "hosting",
        timestamp: now - 1000,
        expiresAt: now + 30000
      }],
      ["expired", {
        hostId: friendId,
        gameId: "test-game",
        gameName: "Expired Game",
        sessionId: "expired-session",
        joinCode: "EXPIRED",
        status: "hosting",
        timestamp: now - 60000,
        expiresAt: now - 1000
      }]
    ]),
    myHostingSessions: new Map(),
    serverRealtimeUnsubscribe() {},
    discardCalls: { diagnostics: () => ({ active: false }) },
    navigator: {
      onLine: true,
      userAgent: "Test browser",
      platform: "Test platform",
      language: "en",
      hardwareConcurrency: 8,
      deviceMemory: 4,
      connection: { type: "wifi", effectiveType: "4g", downlink: 20, rtt: 42, saveData: false }
    },
    document: {
      visibilityState: "visible",
      hasFocus: () => true,
      querySelector: () => ({ dataset: { discardPage: "home" } })
    },
    location: { href: "file:///discard/index.html" },
    URL,
    performance: {
      getEntriesByType: () => [{ name: `https://api.example.test/profile?key=${hiddenKey}`, transferSize: 120, initiatorType: "fetch" }]
    },
    localStorage: {
      getItem: () => JSON.stringify({ url: "https://supabase.example.test", anonKey: hiddenKey })
    },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1
  };
  vm.runInNewContext(`
    const onlineWindow = 35000;
    function isOnline() { return true; }
    ${extractFunction("debugMaskIdentifier")}
    ${extractFunction("summarizeNetworkResources")}
    ${extractFunction("friendHostingDiagnostics")}
    ${extractFunction("collectDebugSnapshot")}
    globalThis.snapshot = collectDebugSnapshot();
  `, context);

  const report = context.snapshot;
  assert.equal(report.application.version, "8.3.1");
  assert.notEqual(report.application.accountId, "local-user-identifier-12345");
  assert.equal(report.peerSignaling.open, true);
  assert.equal(report.p2p.connections[0].pingMs, 42);
  assert.equal(report.friendHosting.acceptedFriends.length, 1);
  assert.equal(report.internet.recentResourceOrigins.origins[0].origin, "https://api.example.test");
  const serialized = JSON.stringify(report);
  assert.ok(serialized.includes("[redacted]"));
  assert.ok(!serialized.includes(hiddenJoinCode));
  assert.ok(!serialized.includes(hiddenKey));
  assert.ok(!serialized.includes(hiddenMessage));
  assert.ok(!serialized.includes("private-session-identifier"));
  assert.ok(!serialized.includes("?key="));
});
