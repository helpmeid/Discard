(() => {
  "use strict";

  const LEASE_MS = 90000;
  const GAMES = new Set([
    "block-mystery", "dead-zone", "block-blast", "meme-tower-defense",
    "rumble-rooftops", "oakhaven", "apex-collision", "shifting-worlds",
    "chess", "three-player-chess", "checkers", "connect-four", "uno"
  ]);
  const sessionKey = (hostId, gameId, sessionId) => `${hostId}:${gameId}:${sessionId}`;

  function validSession(session, hostId, now = Date.now()) {
    return !!session
      && session.hostId === hostId
      && /^dsc-[a-z0-9]{6,16}$/.test(hostId || "")
      && GAMES.has(session.gameId)
      && typeof session.hostName === "string" && session.hostName.length <= 32
      && !!session.hostName.trim()
      && typeof session.gameName === "string" && session.gameName.length <= 48
      && !!session.gameName.trim()
      && typeof session.sessionId === "string" && /^[A-Za-z0-9_-]{1,120}$/.test(session.sessionId)
      && typeof session.joinCode === "string" && /^[0-9]{5}$/.test(session.joinCode)
      && typeof session.status === "string" && ["hosting", "in-game"].includes(session.status)
      && Number.isFinite(session.timestamp) && session.timestamp <= now + 30000
      && Number.isFinite(session.expiresAt) && session.expiresAt > now
      && session.expiresAt <= now + LEASE_MS
      && session.expiresAt > session.timestamp
      && session.expiresAt - session.timestamp <= LEASE_MS;
  }

  class Registry {
    constructor() {
      this.sessions = new Map();
      this.stops = new Map();
    }

    receive(from, data, now = Date.now()) {
      if (data?.t === "friend-hosting-stop") {
        if (data.hostId !== from || !GAMES.has(data.gameId)
          || typeof data.sessionId !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(data.sessionId)
          || !Number.isFinite(data.timestamp) || data.timestamp > now + 30000
          || now - data.timestamp > LEASE_MS) return false;
        const key = sessionKey(from, data.gameId, data.sessionId);
        const stoppedAt = Math.max(this.stops.get(key) || 0, data.timestamp);
        this.stops.set(key, stoppedAt);
        if ((this.sessions.get(key)?.timestamp || 0) <= stoppedAt) this.sessions.delete(key);
        return true;
      }

      const session = {
        hostId: data?.hostId,
        hostName: typeof data?.hostName === "string" ? data.hostName.trim().slice(0, 32) : "",
        gameId: data?.gameId,
        gameName: data?.gameName,
        sessionId: data?.sessionId,
        joinCode: data?.joinCode,
        status: data?.status,
        timestamp: data?.timestamp,
        expiresAt: data?.expiresAt
      };
      if (!validSession(session, from, now)) return false;
      const key = sessionKey(from, session.gameId, session.sessionId);
      if (session.timestamp <= (this.stops.get(key) || 0)) return false;
      const previous = this.sessions.get(key);
      if (!previous || session.timestamp >= previous.timestamp) this.sessions.set(key, session);
      return true;
    }

    get(hostId, gameId, sessionId) {
      return this.sessions.get(sessionKey(hostId, gameId, sessionId));
    }

    clearHost(hostId) {
      for (const [key, session] of this.sessions) {
        if (session.hostId === hostId) this.sessions.delete(key);
      }
    }

    expire(now = Date.now(), isFriend = () => true) {
      for (const [key, session] of this.sessions) {
        if (session.expiresAt <= now || !isFriend(session.hostId)) this.sessions.delete(key);
      }
      for (const [key, timestamp] of this.stops) {
        if (now - timestamp > LEASE_MS) this.stops.delete(key);
      }
    }

    list(gameId, now = Date.now(), isFriend = () => true, isOnline = () => true) {
      return [...this.sessions.values()].filter(session =>
        session.gameId === gameId
        && validSession(session, session.hostId, now)
        && isFriend(session.hostId)
        && isOnline(session.hostId)
      );
    }
  }

  const api = { GAMES, LEASE_MS, Registry, validSession };
  if (typeof module === "object" && module.exports) module.exports = api;
  else window.DiscardFriendHosting = api;
})();
