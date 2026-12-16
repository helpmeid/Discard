(() => {
  "use strict";

  window.makeDiscardBoardLobby = ({ game, code, host, players = 2, accepting = () => true, ready, joined, left, received, failed }) => {
    const peerId = "discard-board-v1-" + code;
    const config = discardPeerConfig();
    const peer = host ? new Peer(peerId, { config }) : new Peer({ config });
    const connections = new Map();
    let closed = false, goodbye;
    const timeout = setTimeout(() => fail("Connection timed out. Check the code and try again."), 20000);
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timeout);
      clearTimeout(goodbye);
      for (const entry of connections.values()) clearTimeout(entry.timer);
      connections.clear();
      peer.destroy();
    }
    function fail(message) {
      if (closed) return;
      close();
      failed(message);
    }
    function send(payload, seat) {
      const entries = seat === undefined ? [...connections.values()].filter(entry => entry.channel.open)
        : [connections.get(seat)];
      if (closed || !entries.length) return false;
      try {
        return entries.every(entry => {
          if (!entry?.channel.open) return false;
          entry.channel.send(payload);
          return !closed;
        });
      } catch {
        return false;
      }
    }
    function attach(channel, seat) {
      const entry = { channel, joined: false, timer: setTimeout(() => depart("Could not establish a direct connection."), 20000) };
      connections.set(seat, entry);
      function depart(message) {
        if (closed || connections.get(seat) !== entry) return;
        clearTimeout(entry.timer);
        connections.delete(seat);
        channel.close();
        if (host && left) {
          if (entry.joined) left(seat);
        } else {
          fail(message);
        }
      }
      const leftMessage = host || players === 2 ? "The other player left the lobby." : "The host left the lobby.";
      channel.on("open", () => {
        if (closed || connections.get(seat) !== entry) return;
        clearTimeout(entry.timer);
        entry.joined = true;
        joined(seat);
      });
      channel.on("data", payload => {
        if (closed || connections.get(seat) !== entry || !payload || typeof payload !== "object") return;
        if (payload.type === "left") depart(leftMessage);
        else received(payload, seat);
      });
      channel.on("close", () => depart(leftMessage));
      channel.on("error", () => depart("The connection to the other player stopped."));
    }
    peer.on("open", () => {
      if (closed) return;
      clearTimeout(timeout);
      if (host) {
        ready();
      } else if (!connections.size) {
        attach(peer.connect(peerId, { reliable: true, serialization: "json", metadata: { game } }), 0);
      }
    });
    peer.on("connection", channel => {
      let seat = 1;
      while (connections.has(seat)) seat++;
      if (closed || !host || seat >= players || !accepting() || channel.metadata?.game !== game) {
        // Wait for the rejected channel to open so PeerJS can deliver the reason.
        channel.on("open", () => {
          channel.send({ type: "rejected" });
          setTimeout(() => channel.close(), 300);
        });
        return;
      }
      attach(channel, seat);
    });
    peer.on("disconnected", () => {
      if (!closed) {
        try { peer.reconnect(); } catch { fail("Could not reconnect to the lobby service."); }
      }
    });
    peer.on("error", error => {
      if (error.type === "peer-unavailable") fail("No open lobby has that code.");
      else if (error.type === "unavailable-id") fail("That code is taken. Host again for a new one.");
      else if (![...connections.values()].some(entry => entry.channel.open)) fail("Could not connect to the lobby service.");
    });
    return {
      send,
      close,
      leave() {
        if (send({ type: "left" })) goodbye = setTimeout(close, 150);
        else close();
      }
    };
  };
})();
