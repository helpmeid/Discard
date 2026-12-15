(function (root) {
  'use strict';

  const ROOM_PREFIX = 'discard-block-mystery-v1-';
  const codePattern = /^[A-Z]{5}$/;
  const ATTEMPT_TIMEOUT_MS = 10000;
  const MAX_ATTEMPTS = 6;
  const retryDelay = attempts => Math.min(5000, 500 * 2 ** (attempts - 1));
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
      this.kicked = new Set();
      this.closingConnections = new Set();
      this.ready = false;
      this.closed = false;
      this.Peer=Peer;
      this.config=config;
      this.attempts=0;
      this.timer=null;
      this.retryTimer=null;
      this.startPeer();
    }

    startPeer() {
      if (this.closed) return;
      this.attempts++;
      let currentPeer;
      try {
        currentPeer=this.peer=this.host
          ? new this.Peer(ROOM_PREFIX+this.code,{config:this.config})
          : new this.Peer({config:this.config});
      } catch {
        this.retry('Could not start the multiplayer service.');
        return;
      }
      this.timer=setTimeout(()=>{
        if(!this.closed&&currentPeer===this.peer)this.retry('The lobby signaling service timed out.');
      },ATTEMPT_TIMEOUT_MS);
      currentPeer.on('open',()=>{
        if(this.closed||currentPeer!==this.peer)return;
        clearTimeout(this.timer);
        this.timer=null;
        if(this.host){
          this.attempts=0;
          this.ready=true;
          this.onState();
          return;
        }
        this.timer=setTimeout(()=>{
          if(!this.closed&&currentPeer===this.peer&&!this.ready)this.retry('The host did not respond. Retrying this code failed.');
        },ATTEMPT_TIMEOUT_MS);
        try {
          this.attach(currentPeer.connect(ROOM_PREFIX+this.code,{reliable:true,serialization:'json',metadata:{game:'block-mystery',version:1}}),currentPeer);
        } catch { this.retry('Could not reach that lobby. Retrying this code failed.'); }
      });
      currentPeer.on('connection',connection=>{
        if(this.host&&this.kicked.has(connection.peer)){
          this.closingConnections.add(connection);
          connection.on('close',()=>this.closingConnections.delete(connection));
          const reject=()=>{
            if(this.closed){this.closingConnections.delete(connection);connection.close();return;}
            packet(connection,{type:'kicked'});
            setTimeout(()=>{this.closingConnections.delete(connection);connection.close();},100);
          };
          if(connection.open)reject();
          else connection.on('open',reject);
          return;
        }
        if(!this.host||connection.metadata?.game!=='block-mystery'||connection.metadata?.version!==1||this.connections.size>=16){
          connection.close();
          return;
        }
        this.attach(connection,currentPeer);
      });
      currentPeer.on('disconnected',()=>{
        if(this.closed||currentPeer!==this.peer)return;
        try{currentPeer.reconnect();}
        catch{this.retry('Lost the lobby signaling connection. Retrying this code failed.');return;}
        clearTimeout(this.timer);
        this.timer=setTimeout(()=>{
          if(!this.closed&&currentPeer===this.peer&&currentPeer.disconnected)this.retry('Lobby signaling did not reconnect.');
        },ATTEMPT_TIMEOUT_MS);
      });
      currentPeer.on('error',error=>{
        if(this.closed||currentPeer!==this.peer)return;
        if(error.type==='peer-unavailable')this.retry('No Block Mystery lobby has that code. Retrying failed.');
        else if(error.type==='unavailable-id')this.retry('That code is already in use. Retrying failed.',true);
        else if(!this.ready||currentPeer.destroyed)this.retry('Could not connect to the multiplayer service.');
      });
    }

    retry(message,collision=false) {
      if(this.closed)return;
      clearTimeout(this.timer);
      clearTimeout(this.retryTimer);
      this.timer=null;
      const entries=[...this.connections.values()];
      this.connections.clear();
      for(const entry of entries){
        clearInterval(entry.joinRetry);
        clearTimeout(entry.openTimer);
        try{entry.connection.close();}catch{}
      }
      const currentPeer=this.peer;
      this.peer=null;
      this.ready=false;
      try{currentPeer?.destroy();}catch{}
      if(this.attempts>=MAX_ATTEMPTS){this.fail(message,collision);return;}
      this.retryTimer=setTimeout(()=>{
        this.retryTimer=null;
        this.startPeer();
      },retryDelay(this.attempts));
    }

    attach(connection,currentPeer=this.peer) {
      if (this.closed || this.connections.has(connection.peer)) { connection.close(); return; }
      const id = connection.peer;
      const entry = {connection, joined:false, seen:Date.now(), packets:0,opened:false};
      this.connections.set(id,entry);
      entry.openTimer=setTimeout(()=>{
        if(this.connections.get(id)!==entry||entry.opened)return;
        if(this.host){
          this.connections.delete(id);
          try{connection.close();}catch{}
          this.onLeave(id);
        }else this.retry('The direct connection timed out. Retrying this code failed.');
      },ATTEMPT_TIMEOUT_MS);
      connection.on('open',()=>{
        if(this.closed||currentPeer!==this.peer||this.connections.get(id)!==entry)return;
        entry.opened=true;
        clearTimeout(entry.openTimer);
        if(!this.host){
          clearTimeout(this.timer);
          this.timer=setTimeout(()=>{
            if(!this.closed&&this.connections.get(id)===entry&&!this.ready)this.retry('The host did not accept the lobby. Retrying this code failed.');
          },ATTEMPT_TIMEOUT_MS);
        }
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
        clearTimeout(entry.openTimer);
        this.connections.delete(id);
        if(this.closed) return;
        if(this.host) this.onLeave(id);
        else if(!this.ready)this.retry('The connection to the host ended. Retrying this code failed.');
        else this.fail('The connection to the host ended.');
      };
      connection.on('close',gone);
      connection.on('error',gone);
    }

    accept() {
      this.ready = true;
      this.attempts=0;
      for(const entry of this.connections.values()) clearInterval(entry.joinRetry);
      clearTimeout(this.timer);
      this.timer=null;
      this.onState();
    }

    send(id,data,transient) { return packet(this.connections.get(id)?.connection,data,transient); }

    kick(id) {
      if (!this.host || this.closed) return false;
      const entry=this.connections.get(id);
      if (!entry?.joined) return false;
      this.kicked.add(id);
      this.connections.delete(id);
      clearInterval(entry.joinRetry);
      clearTimeout(entry.openTimer);
      packet(entry.connection,{type:'kicked'});
      this.closingConnections.add(entry.connection);
      setTimeout(()=>{this.closingConnections.delete(entry.connection);entry.connection.close();},100);
      this.onLeave(id);
      return true;
    }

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
      clearTimeout(this.timer);
      clearTimeout(this.retryTimer);
      for(const entry of this.connections.values()){
        clearInterval(entry.joinRetry);
        clearTimeout(entry.openTimer);
      }
      for(const connection of this.closingConnections)connection.close();
      this.closingConnections.clear();
      this.peer?.destroy();
      this.connections.clear();
    }
  }

  const api = {Room, codePattern};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.BlockMysteryNet=api;
})(globalThis);
