(() => {
  "use strict";

  window.makeDiscardBoardLobby = ({ game, code, host, ready, joined, received, failed }) => {
    const peerId = "discard-board-v1-" + code;
    const config = discardPeerConfig();
    const peer = host ? new Peer(peerId, { config }) : new Peer({ config });
    let connection, closed = false, goodbye;
    let timeout = setTimeout(() => fail("Connection timed out. Check the code and try again."), 20000);
    const clear = () => clearTimeout(timeout);
    function close() {
      if (closed) return;
      closed = true;
      clear();
      clearTimeout(goodbye);
      peer.destroy();
    }
    function fail(message) {
      if (closed) return;
      close();
      failed(message);
    }
    function send(payload) {
      if (!closed && connection?.open) {
        try { connection.send(payload); return true; } catch {}
      }
      return false;
    }
    function attach(channel) {
      connection = channel;
      clear();
      timeout = setTimeout(() => fail("Could not establish a direct connection."), 20000);
      channel.on("open", () => {
        if (closed) return;
        clear();
        joined();
      });
      channel.on("data", payload => {
        if (!closed && connection === channel && payload && typeof payload === "object") received(payload);
      });
      channel.on("close", () => fail("The other player left the lobby."));
      channel.on("error", () => fail("The connection to the other player stopped."));
    }
    peer.on("open", () => {
      if (closed) return;
      if (host) {
        clear();
        ready();
      } else {
        attach(peer.connect(peerId, { reliable: true, serialization: "json", metadata: { game } }));
      }
    });
    peer.on("connection", channel => {
      if (closed || !host || connection || channel.metadata?.game !== game) {
        // Wait for the rejected channel to open so PeerJS can deliver the reason.
        channel.on("open", () => {
          channel.send({ type: "rejected" });
          setTimeout(() => channel.close(), 300);
        });
        return;
      }
      attach(channel);
    });
    peer.on("disconnected", () => {
      if (!closed) {
        try { peer.reconnect(); } catch { fail("Could not reconnect to the lobby service."); }
      }
    });
    peer.on("error", error => {
      if (error.type === "peer-unavailable") fail("No open lobby has that code.");
      else if (error.type === "unavailable-id") fail("That code is taken. Host again for a new one.");
      else if (!connection?.open) fail("Could not connect to the lobby service.");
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
