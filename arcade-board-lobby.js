(() => {
  "use strict";

  const ATTEMPT_TIMEOUT_MS = 10000;
  const MAX_ATTEMPTS = 6;
  const retryDelay = attempts => Math.min(5000, 500 * 2 ** (attempts - 1));

  window.makeDiscardBoardLobby = ({ game, code, host, ready, joined, received, failed }) => {
    const peerId = "discard-board-v1-" + code;
    const config = discardPeerConfig();
    let peer = null;
    let connection = null;
    let closed = false;
    let attempts = 0;
    let generation = 0;
    let timeout = null;
    let retryTimer = null;
    let readySent = false;

    function clearAttempt() {
      clearTimeout(timeout);
      clearTimeout(retryTimer);
      timeout = retryTimer = null;
      const channel = connection;
      const currentPeer = peer;
      connection = peer = null;
      try { channel?.close(); } catch {}
      try { currentPeer?.destroy(); } catch {}
    }

    function close() {
      if (closed) return;
      closed = true;
      generation++;
      clearAttempt();
    }

    function fail(message) {
      if (closed) return;
      close();
      failed(message);
    }

    function retry(message) {
      if (closed) return;
      generation++;
      clearTimeout(timeout);
      timeout = null;
      const channel = connection;
      const currentPeer = peer;
      connection = peer = null;
      try { channel?.close(); } catch {}
      try { currentPeer?.destroy(); } catch {}
      if (attempts >= MAX_ATTEMPTS) {
        closed = true;
        failed(message);
        return;
      }
      retryTimer = setTimeout(() => {
        retryTimer = null;
        start();
      }, retryDelay(attempts));
    }

    function attach(channel, currentPeer, currentGeneration) {
      if (closed || currentPeer !== peer || currentGeneration !== generation) {
        channel.close();
        return;
      }
      connection = channel;
      let opened = false;
      timeout = setTimeout(() => {
        if (closed || connection !== channel || opened) return;
        if (host) {
          connection = null;
          try { channel.close(); } catch {}
        } else retry("Could not establish a direct connection. Retrying failed.");
      }, ATTEMPT_TIMEOUT_MS);
      channel.on("open", () => {
        if (closed || currentPeer !== peer || currentGeneration !== generation) return;
        opened = true;
        clearTimeout(timeout);
        timeout = null;
        attempts = 0;
        joined();
      });
      channel.on("data", payload => {
        if (!closed && connection === channel && payload && typeof payload === "object") received(payload);
      });
      channel.on("close", () => {
        if (closed || connection !== channel) return;
        connection = null;
        if (!opened && !host) retry("The direct connection stopped. Retrying failed.");
        else fail("The other player left the lobby.");
      });
      channel.on("error", () => {
        if (closed || connection !== channel) return;
        connection = null;
        if (!opened && !host) retry("The direct connection failed. Retrying failed.");
        else fail("The connection to the other player stopped.");
      });
    }

    function start() {
      if (closed) return;
      attempts++;
      const currentGeneration = ++generation;
      let currentPeer;
      try { currentPeer = host ? new Peer(peerId, { config }) : new Peer({ config }); }
      catch { retry("Could not start the multiplayer service."); return; }
      peer = currentPeer;
      timeout = setTimeout(() => {
        if (!closed && currentPeer === peer && currentGeneration === generation) {
          retry("The multiplayer service did not respond. Retrying failed.");
        }
      }, ATTEMPT_TIMEOUT_MS);
      currentPeer.on("open", () => {
        if (closed || currentPeer !== peer || currentGeneration !== generation) return;
        clearTimeout(timeout);
        timeout = null;
        if (host) {
          attempts = 0;
          if (!readySent) {
            readySent = true;
            ready();
          }
        } else {
          try {
            attach(currentPeer.connect(peerId, {
              reliable: true,
              serialization: "json",
              metadata: { game }
            }), currentPeer, currentGeneration);
          } catch { retry("Could not reach the lobby. Retrying failed."); }
        }
      });
      currentPeer.on("connection", channel => {
        if (closed || !host || connection || channel.metadata?.game !== game) {
          channel.on("open", () => {
            channel.send({ type: "rejected" });
            setTimeout(() => channel.close(), 300);
          });
          return;
        }
        attach(channel, currentPeer, currentGeneration);
      });
      currentPeer.on("disconnected", () => {
        if (closed || currentPeer !== peer) return;
        try { currentPeer.reconnect(); }
        catch { retry("Lost the lobby signaling connection. Retrying failed."); return; }
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          if (!closed && currentPeer === peer && currentPeer.disconnected) {
            retry("Lost the lobby signaling connection. Retrying failed.");
          }
        }, ATTEMPT_TIMEOUT_MS);
      });
      currentPeer.on("error", error => {
        if (closed || currentPeer !== peer) return;
        retry(error.type === "peer-unavailable"
          ? "No open lobby has that code. Retrying failed."
          : error.type === "unavailable-id"
            ? "That code is already in use. Retrying failed."
            : "Could not connect to the lobby service. Retrying failed.");
      });
    }

    function send(payload) {
      if (!closed && connection?.open) {
        try { connection.send(payload); return true; } catch {}
      }
      return false;
    }

    start();
    return {
      send,
      close,
      leave() {
        if (send({ type: "left" })) retryTimer = setTimeout(close, 150);
        else close();
      }
    };
  };
})();
