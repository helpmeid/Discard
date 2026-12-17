import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
const PORT = Number(process.env.PORT || 8787);
let USER_TOKENS = {};
try { USER_TOKENS = JSON.parse(process.env.DISCARD_RELAY_USERS || "{}"); } catch { throw new Error("DISCARD_RELAY_USERS must be valid JSON."); }
const clients = new Map(), queues = new Map(), rate = new Map();
const MAX_QUEUE = 250, MAX_PACKET_BYTES = 32768, MAX_AGE_MS = 5 * 60 * 1000;
const idOk = value => typeof value === "string" && /^dsc-[a-z0-9]{6,16}$/.test(value);
function tokenOk(userId, token) {
  const expected = USER_TOKENS[userId];
  if (typeof expected !== "string" || expected.length < 24 || typeof token !== "string" || token.length !== expected.length) return false;
  try { return timingSafeEqual(Buffer.from(token), Buffer.from(expected)); } catch { return false; }
}
function allowRate(id) {
  const now = Date.now(), entry = rate.get(id) || { start: now, count: 0 };
  if (now - entry.start > 1000) { entry.start = now; entry.count = 0; }
  entry.count++; rate.set(id, entry); return entry.count <= 45;
}
const age = item => Date.now() - item.createdAt;
function cleanQueue(id) {
  const list = (queues.get(id) || []).filter(item => age(item) < MAX_AGE_MS);
  if (list.length) queues.set(id, list); else queues.delete(id);
  return list;
}
function deliver(from, to, payload) {
  const packet = { from, payload, createdAt: Date.now() }, sockets = clients.get(to);
  let delivered = false;
  if (sockets?.size) {
    for (const socket of sockets) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "packet", from, payload }));
        delivered = true;
      }
    }
  }
  if (!delivered) {
    const list = cleanQueue(to);
    list.push(packet);
    queues.set(to, list.slice(-MAX_QUEUE));
  }
}
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type"); res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: true })); }
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (req.method === "GET" && url.pathname === "/api/poll") {
    const userId = url.searchParams.get("userId");
    if (!idOk(userId) || !tokenOk(userId, token)) { res.writeHead(401); return res.end("Unauthorized"); }
    const events = cleanQueue(userId).splice(0, MAX_QUEUE).map(({ from, payload }) => ({ from, senderId: from, payload }));
    queues.delete(userId); res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify({ events }));
  }
  if (req.method === "POST" && url.pathname === "/api/send") {
    let raw = ""; for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > MAX_PACKET_BYTES + 2048) { res.writeHead(413); return res.end("Packet too large"); } }
    let body; try { body = JSON.parse(raw); } catch { res.writeHead(400); return res.end("Invalid JSON"); }
    const { userId, recipientId, payload } = body || {};
    if (!idOk(userId) || !tokenOk(userId, token)) { res.writeHead(401); return res.end("Unauthorized"); }
    if (!idOk(recipientId) || recipientId === userId || !payload || typeof payload !== "object" || typeof payload.t !== "string" || Buffer.byteLength(JSON.stringify(payload)) > MAX_PACKET_BYTES) { res.writeHead(400); return res.end("Invalid packet"); }
    if (!allowRate(userId)) { res.writeHead(429); return res.end("Rate limit exceeded"); }
    deliver(userId, recipientId, payload); res.writeHead(202, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ accepted: true }));
  }
  res.writeHead(404); res.end("Not found");
});
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PACKET_BYTES + 2048 });
server.on("upgrade", (req, socket, head) => {
  if (new URL(req.url || "/", "http://localhost").pathname !== "/ws") { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req));
});
wss.on("connection", ws => {
  let userId = null; const authTimer = setTimeout(() => ws.close(1008, "Authenticate first"), 10000);
  ws.on("message", raw => {
    let data; try { data = JSON.parse(raw.toString()); } catch { ws.close(1007, "Invalid JSON"); return; }
    if (!userId) {
      if (data.type !== "auth" || !idOk(data.userId) || !tokenOk(data.userId, data.token)) { ws.close(1008, "Unauthorized"); return; }
      userId = data.userId; clearTimeout(authTimer);
      if (!clients.has(userId)) clients.set(userId, new Set()); clients.get(userId).add(ws);
      ws.send(JSON.stringify({ type: "ready" }));
      for (const packet of cleanQueue(userId).splice(0, MAX_QUEUE)) ws.send(JSON.stringify({ type: "packet", from: packet.from, payload: packet.payload }));
      queues.delete(userId); return;
    }
    if (data.type !== "send" || !idOk(data.to) || data.to === userId || !data.payload || typeof data.payload !== "object" || typeof data.payload.t !== "string" || Buffer.byteLength(JSON.stringify(data.payload)) > MAX_PACKET_BYTES) return;
    if (!allowRate(userId)) { ws.send(JSON.stringify({ type: "error", message: "Rate limit exceeded" })); return; }
    deliver(userId, data.to, data.payload);
  });
  ws.on("close", () => { clearTimeout(authTimer); if (userId) { const set = clients.get(userId); set?.delete(ws); if (!set?.size) clients.delete(userId); } });
});
server.listen(PORT, "0.0.0.0", () => console.log("Discard multiplayer relay listening on", PORT));
