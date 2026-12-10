(function (root) {
  'use strict';

  const ROOM_PREFIX = 'discard-block-mystery-v1-';
  const codePattern = /^[A-Z]{5}$/;
  const packet = (connection, value, transient=false) => {
    if (!connection?.open || (transient && connection.dataChannel?.bufferedAmount > 8192)) return false;
    try { connection.send(value); return true; } catch { return false; }
  };

  class Room {
    constructor({code, host, config, Peer, onState, onMessage, onJoin, onLeave, onError}) {
      if (!codePattern.test(code)) throw new Error('Enter exactly five letters.');
      if (!Peer) throw new Error('Multiplayer signaling is unavailable.');
      Object.assign(this,{code,host,onState,onMessage,onJoin,onLeave,onError});
      this.connections = new Map();
      this.ready = false;
      this.closed = false;
      this.attempts=0;
      this.retryTimer=null;
      this.peer = host ? new Peer(ROOM_PREFIX+code,{config}) : new Peer({config});
      this.timer = setTimeout(()=>this.fail('The lobby could not be reached. Check the code and your connection.'),45000);
      this.peer.on('open',()=>{
        if (this.closed) return;
        if (host) {
          clearTimeout(this.timer);
          this.ready = true;
          this.onState();
        } else this.joinHost();
      });
      this.peer.on('connection',connection=>{
        if (!this.host || connection.metadata?.game !== 'block-mystery' || connection.metadata?.version !== 1 || this.connections.size >= 16) {
          connection.close();
          return;
        }
        this.attach(connection);
      });
      this.peer.on('disconnected',()=>{
        if(!this.closed) {
          try { this.peer.reconnect(); } catch { this.fail('Lost the lobby signaling connection.'); }
        }
      });
      this.peer.on('error',error=>{
        if (this.closed) return;
        if (error.type==='peer-unavailable' && !this.host && !this.ready) this.retryJoin();
        else if (error.type==='peer-unavailable') return;
        else if (error.type==='unavailable-id') this.fail('That code is already in use.',true);
        else if (!this.ready) this.fail('Could not connect to the multiplayer service.');
        else if (this.peer.destroyed) this.fail('Multiplayer connection ended.');
      });
    }

    joinHost() {
      if(this.closed||this.host||this.ready||!this.peer.open)return;
      if([...this.connections.values()].some(e=>e.connection.open))return;
      this.attempts++;
      try{this.attach(this.peer.connect(ROOM_PREFIX+this.code,{reliable:true,serialization:'json',metadata:{game:'block-mystery',version:1}}));}catch{this.retryJoin();}
    }
    retryJoin(){
      if(this.closed||this.host||this.ready||this.retryTimer)return;
      this.retryTimer=setTimeout(()=>{this.retryTimer=null;if(this.closed||this.ready)return;for(const [id,e] of this.connections){if(!e.connection.open){this.connections.delete(id);try{e.connection.close()}catch{}}}this.joinHost();},Math.min(5000,1000*this.attempts+500));
    }

    attach(connection) {
      if (this.closed || this.connections.has(connection.peer)) { connection.close(); return; }
      const id = connection.peer;
      const entry = {connection, joined:false, seen:Date.now(), packets:0};
      this.connections.set(id,entry);
      connection.on('open',()=>{
        if (this.closed) return;
        if(!this.host) {
          this.onJoin(id);
          entry.joinRetry=setInterval(()=>{if(this.closed || this.ready || !connection.open){clearInterval(entry.joinRetry);return;} this.onJoin(id);},1500);
        }
      });
      connection.on('data',data=>{
        if (this.closed || this.connections.get(id)!==entry || !data || typeof data !== 'object' || typeof data.type !== 'string') return;
        const now=Date.now();
        if (!entry.window || now-entry.window>=1000) { entry.window=now; entry.packets=0; }
        if (++entry.packets>85) return;
        entry.seen=now;
        this.onMessage(id,data);
      });
      const gone=()=>{
        if (this.connections.get(id)!==entry) return;
        clearInterval(entry.joinRetry);
        this.connections.delete(id);
        if(this.closed) return;
        if(this.host) this.onLeave(id);
        else if(!this.ready)this.retryJoin();
        else this.fail('The connection to the host ended.');
      };
      connection.on('close',gone);
      connection.on('error',gone);
      setTimeout(()=>{if(!this.closed&&this.connections.get(id)===entry&&!connection.open){gone();try{connection.close()}catch{}}},10000);
    }

    accept() {
      this.ready = true;
      for(const entry of this.connections.values()) clearInterval(entry.joinRetry);
      clearTimeout(this.timer);
      this.onState();
    }

    send(id,data,transient) { return packet(this.connections.get(id)?.connection,data,transient); }

    expire() {
      const now=Date.now();
      for (const [id,entry] of this.connections) {
        if (now-entry.seen < (!entry.connection.open || (this.host ? !entry.joined : !this.ready) ? 45000 : 35000)) continue;
        clearInterval(entry.joinRetry);
        entry.connection.close();
        if (this.connections.get(id)!==entry) continue;
        this.connections.delete(id);
        if (this.host) this.onLeave(id);
        else this.fail('The host stopped responding.');
      }
    }

    fail(message, collision=false) {
      if (this.closed) return;
      this.close();
      this.onError(message,collision);
    }

    close() {
      if (this.closed) return;
      this.closed=true;
      clearTimeout(this.retryTimer);
      clearTimeout(this.timer);
      for(const entry of this.connections.values()) clearInterval(entry.joinRetry);
      this.peer.destroy();
      this.connections.clear();
    }
  }

  const api = {Room, codePattern};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.BlockMysteryNet=api;
})(globalThis);
