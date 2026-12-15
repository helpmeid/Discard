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
      this.kicked = new Set();
      this.closingConnections = new Set();
      this.ready = false;
      this.closed = false;
      this.peer = host ? new Peer(ROOM_PREFIX+code,{config}) : new Peer({config});
      this.timer = setTimeout(()=>this.fail('The lobby could not be reached. Check the code and your connection.'),45000);
      this.peer.on('open',()=>{
        if (this.closed) return;
        if (host) {
          clearTimeout(this.timer);
          this.ready = true;
          this.onState();
        } else this.attach(this.peer.connect(ROOM_PREFIX+code,{reliable:true, serialization:'json',metadata:{game:'block-mystery',version:1}}));
      });
      this.peer.on('connection',connection=>{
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
        if(!this.host||connection.metadata?.game!=='block-mystery'||connection.metadata?.version!==1||this.connections.size>=11){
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
        if (error.type==='peer-unavailable') this.fail('No Block Mystery lobby has that code.');
        else if (error.type==='unavailable-id') this.fail('That code is already in use.',true);
        else if (!this.ready) this.fail('Could not connect to the multiplayer service.');
        else if (this.peer.destroyed) this.fail('Multiplayer connection ended.');
      });
    }

    attach(connection) {
      if (this.closed || this.connections.has(connection.peer)) { connection.close(); return; }
      const id = connection.peer;
      const entry = {connection, joined:false, seen:Date.now(), packets:0};
      this.connections.set(id,entry);
      connection.on('open',()=>{
        if (this.closed) return;
        if(!this.host) {
          entry.joinAttempts=0;
          this.onJoin(id);
          this.scheduleJoinRetry(entry,id,connection);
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
        clearTimeout(entry.joinRetry);
        entry.joinRetry=null;
        this.connections.delete(id);
        if(this.closed) return;
        if(this.host) this.onLeave(id);
        else this.fail('The connection to the host ended.');
      };
      connection.on('close',gone);
      connection.on('error',gone);
    }

    scheduleJoinRetry(entry,id,connection) {
      if(this.closed || this.ready || !connection.open || entry.joinRetry) return;
      const delays=[1200,2400,4800,5000];
      const delay=delays[Math.min(entry.joinAttempts,delays.length-1)];
      entry.joinRetry=setTimeout(()=>{
        entry.joinRetry=null;
        if(this.closed || this.ready || !connection.open || this.connections.get(id)!==entry) return;
        entry.joinAttempts++;
        this.onJoin(id);
        this.scheduleJoinRetry(entry,id,connection);
      },delay);
    }

    accept() {
      this.ready = true;
      for(const entry of this.connections.values()) { clearTimeout(entry.joinRetry); entry.joinRetry=null; }
      clearTimeout(this.timer);
      this.onState();
    }

    send(id,data,transient) { return packet(this.connections.get(id)?.connection,data,transient); }

    kick(id) {
      if (!this.host || this.closed) return false;
      const entry=this.connections.get(id);
      if (!entry?.joined) return false;
      this.kicked.add(id);
      this.connections.delete(id);
      clearTimeout(entry.joinRetry);
      entry.joinRetry=null;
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
        clearTimeout(entry.joinRetry);
        entry.joinRetry=null;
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
        clearTimeout(entry.joinRetry);
        entry.joinRetry=null;
      }
      for(const connection of this.closingConnections)connection.close();
      this.closingConnections.clear();
      this.peer.destroy();
      this.connections.clear();
    }
  }

  const api = {Room, codePattern};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.BlockMysteryNet=api;
})(globalThis);
