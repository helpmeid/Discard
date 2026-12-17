(function () {
  "use strict";

  const configKey = "discard-supabase-config";
  const bucket = "discard-account-migrations";
  let client = null;
  let clientConfig = null;

  function isServiceRoleKey(key) {
    if (/^sb_secret_/i.test(key)) return true;
    const tokenPayload = key.split(".")[1];
    if (!tokenPayload) return false;
    try {
      const base64 = tokenPayload.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
      return JSON.parse(atob(padded)).role === "service_role";
    } catch {
      return false;
    }
  }

  function readConfig() {
    let config;
    try {
      config = JSON.parse(localStorage.getItem(configKey) || "null");
    } catch {
      throw new Error("Could not read the saved Supabase connection settings.");
    }
    if (!config || typeof config.url !== "string" || typeof config.anonKey !== "string") {
      throw new Error("Enter your Supabase project URL and publishable anon key first.");
    }
    let parsed;
    try {
      parsed = new URL(config.url);
    } catch {
      throw new Error("Enter a valid Supabase project URL.");
    }
    if (parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.username || parsed.password) {
      throw new Error("Enter only the Supabase project URL, without a path, query, or credentials.");
    }
    if (!["https:", "http:"].includes(parsed.protocol) || (parsed.protocol === "http:" && !["localhost", "127.0.0.1"].includes(parsed.hostname))) {
      throw new Error("Supabase must use HTTPS, except for a local development server.");
    }
    const anonKey = config.anonKey.trim();
    if (!anonKey) throw new Error("Enter your Supabase publishable anon key.");
    if (isServiceRoleKey(anonKey)) throw new Error("A service-role secret cannot be used in the browser. Enter the publishable anon key.");
    return { url: parsed.origin, anonKey };
  }

  function getClient() {
    const config = readConfig();
    if (!window.supabase?.createClient) throw new Error("The Supabase client library did not load. Check your connection and reload.");
    if (!client || config.url !== clientConfig?.url || config.anonKey !== clientConfig?.anonKey) {
      client = window.supabase.createClient(config.url, config.anonKey);
      clientConfig = config;
    }
    return client;
  }

  async function requireUser(supabase) {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw new Error(`Could not verify the server login: ${error.message}`);
    if (!data.user) throw new Error("Sign in to your server account first.");
    return data.user;
  }

  async function signUp(email, password) {
    const supabase = getClient();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw new Error(`Could not create the server login: ${error.message}`);
    if (!data.session) return { confirmed: false };
    return { confirmed: true };
  }

  async function signIn(email, password) {
    const supabase = getClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`Could not sign in: ${error.message}`);
    return true;
  }

  // Compact only the uploaded copy. Never mutate IndexedDB or the local export.
  function compactBackup(source) {
    const size = value => new Blob([JSON.stringify(value)]).size;
    const limit = 8 * 1024 * 1024;
    const copy = { ...source, meta: { ...source.meta }, chats: source.chats.map(chat => ({ ...chat, messages: (chat.messages || []).filter(message => !(Number(message.createdAt) < Date.now() - 14 * 86400000)).map(message => message.file && Number(message.createdAt) < Date.now() - 3600000 ? { ...message, file: null, text: message.text || "[File expired]" } : message) })) };
    if (size(copy) <= limit) return copy;
    // Saved GIFs are device-local and can dominate the backup.
    delete copy.meta.gifs;
    const entries = copy.chats.flatMap(chat => chat.messages.map((message, index) => ({ chat, index, message, bytes: size(message) + 1 })));
    entries.sort((a, b) => Number(a.message.createdAt || 0) - Number(b.message.createdAt || 0));
    let bytes = size(copy);
    const removed = new Map();
    for (const entry of entries) {
      if (bytes <= limit) break;
      if (!removed.has(entry.chat)) removed.set(entry.chat, new Set());
      removed.get(entry.chat).add(entry.index);
      bytes -= entry.bytes;
    }
    for (const [chat, indexes] of removed) chat.messages = chat.messages.filter((_, index) => !indexes.has(index));
    if (size(copy) > limit) throw new Error("Account metadata exceeds the compact migration limit. Your local data is unchanged.");
    return copy;
  }

  async function migrate(backup, progress = () => {}) {
    progress(5, "Verifying server login");
    const supabase = getClient();
    const user = await requireUser(supabase);
    if (backup?.format !== "discard-backup" || backup.version !== 1 || !backup.meta?.me?.id || !backup.meta?.me?.username) {
      throw new Error("The local account data is not a valid Discard backup.");
    }

    progress(15, "Preparing compact backup");
    backup = compactBackup(backup);
    const file = new Blob([JSON.stringify(backup)], { type: "application/json" });
    const filePath = `${user.id}/${backup.meta.me.id}/account-v1.json`;
    progress(30, "Uploading backup");
    const { error: uploadError } = await supabase.storage.from(bucket).upload(filePath, file, {
      contentType: "application/json",
      upsert: true
    });
    if (uploadError) throw new Error(`Could not upload the account backup: ${uploadError.message}`);

    progress(65, "Registering account");
    const { error: registerError } = await supabase.rpc("register_discard_account_migration", {
      p_legacy_id: backup.meta.me.id,
      p_username: backup.meta.me.username,
      p_display_name: backup.meta.me.displayName || backup.meta.me.username,
      p_backup_path: filePath,
      p_version: backup.version
    });
    if (registerError) throw new Error(`The backup uploaded, but server registration failed: ${registerError.message}. Retry the migration; your local account is unchanged.`);
    progress(80, "Migrating friends and messages");
    const { error: liveMigrationError } = await supabase.rpc("discard_migrate_local_account", {
      p_legacy_id: backup.meta.me.id,
      p_username: backup.meta.me.username,
      p_display_name: backup.meta.me.displayName || backup.meta.me.username,
      p_avatar: backup.meta.me.avatar || null,
      p_snapshot: backup
    });
    if (liveMigrationError) throw new Error(`The backup is safe on the server, but live data migration failed: ${liveMigrationError.message}. Retry the migration; your local account is unchanged.`);
    localStorage.setItem(`discard-server-account:${backup.meta.me.id}`, user.id);
    progress(100, "Migration complete");
    return true;
  }

  async function isLiveAccount(legacyId) {
    if (typeof legacyId !== "string") return false;
    const userId = localStorage.getItem(`discard-server-account:${legacyId}`);
    if (!userId) return false;
    const { data, error } = await getClient().auth.getSession();
    if (error) throw new Error(`Could not verify the server login: ${error.message}`);
    if (!data.session || data.session.user.id !== userId) throw new Error("Sign in to the server account linked to this local Discard profile.");
    return true;
  }

  const friendCache = new Map();
  async function liveFriends(legacyId) {
    if (!await isLiveAccount(legacyId)) throw new Error("Server account not linked.");
    const client = getClient();
    const {data: sessionData} = await client.auth.getSession();
    const uid = sessionData.session.user.id;
    const key = uid + ":" + legacyId;
    const cached = friendCache.get(key);
    if (cached && Date.now() < cached.until) return cached.promise;
    const promise = (async () => {
      const [local, links] = await Promise.all([
        client.from("discard_local_friend_identities").select("legacy_id,username,display_name,avatar").eq("owner_id",uid).eq("friend_candidate",true),
        client.from("discard_friendships").select("user_low,user_high").or("user_low.eq."+uid+",user_high.eq."+uid)
      ]);
      if(local.error || links.error) throw new Error((local.error || links.error).message);
      const ids = [...new Set(links.data.map(x=>x.user_low===uid?x.user_high:x.user_low))];
      const profiles = ids.length ? await client.from("discard_profiles").select("legacy_id,username,display_name,avatar").in("user_id",ids) : {data:[]};
      if(profiles.error) throw new Error(profiles.error.message);
      const result = new Map();
      for(const p of [...local.data,...profiles.data]) if(p.legacy_id!==legacyId) result.set(p.legacy_id,{id:p.legacy_id,username:p.username,displayName:p.display_name,avatar:p.avatar,online:false});
      return [...result.values()];
    })();
    friendCache.set(key,{until:Date.now()+10000,promise});
    return promise;
  }

  const snapshotCache = new Map();
  async function liveSnapshot(legacyId) {
    const supabase = getClient();
    if (!await isLiveAccount(legacyId)) throw new Error("Connect and migrate this local account before using server-backed chat.");
    const {data: sessionData} = await supabase.auth.getSession();
    const key = sessionData.session.user.id + ":" + legacyId;
    let entry = snapshotCache.get(key);
    if (!entry) { entry = {data:null, next:0, failures:0, pending:null}; snapshotCache.set(key,entry); }
    if (entry.pending) return entry.pending;
    if (Date.now() < entry.next) {
      if (entry.data) return entry.data;
      throw new Error("Server synchronization is temporarily backing off after a failed request.");
    }
    entry.pending = (async () => {
      try {
        const {data,error} = await supabase.rpc("discard_server_snapshot", {p_legacy_id:legacyId});
        if (error) throw new Error(error.message);
        entry.data=data; entry.failures=0; entry.next=Date.now()+1500;
        return data;
      } catch(error) {
        entry.failures++; entry.next=Date.now()+Math.min(60000,5000*2**Math.min(entry.failures-1,4));
        if(entry.data) return entry.data;
        throw error;
      } finally { entry.pending=null; }
    })();
    return entry.pending;
  }

  async function liveAction(legacyId, action, payload = {}) {
    const supabase = getClient();
    if (!await isLiveAccount(legacyId)) throw new Error("Connect and migrate this local account before using server-backed chat.");
    const { data, error } = await supabase.rpc("discard_server_action", {
      p_legacy_id: legacyId,
      p_action: action,
      p_payload: payload
    });
    if (error) throw new Error(`Could not complete server action: ${error.message}`);
    return data;
  }

  async function subscribeLive(legacyId, onChange, onError) {
    const supabase = getClient();
    if (!await isLiveAccount(legacyId)) throw new Error("Connect and migrate this local account before using server-backed chat.");
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Could not verify the server login: ${error.message}`);
    const session = data.session;
    if (!session) throw new Error("Sign in to the server account linked to this local Discard profile.");
    const userId = session.user.id;
    const channel = supabase.channel(`discard-live-${userId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "discard_notifications",
        filter: `user_id=eq.${userId}`
      }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_profiles" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_friend_requests" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_friendships" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_conversations" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_conversation_members" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_messages" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_message_reactions" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_message_attachments" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_read_state" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_presence" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_typing" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "discard_game_invites" }, onChange);
    channel.subscribe(status => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onError(new Error(`Server realtime connection failed: ${status}`));
    });
    return () => { void supabase.removeChannel(channel); };
  }

  async function sendMultiplayerPacket(legacyId, recipientLegacyId, payload) {
    const supabase = getClient();
    if (!await isLiveAccount(legacyId)) throw new Error("Connect and migrate this local account before using server multiplayer.");
    const { data, error } = await supabase.rpc("discard_send_multiplayer_packet", { p_recipient_legacy_id: recipientLegacyId, p_payload: payload });
    if (error) throw new Error(`Could not send multiplayer packet: ${error.message}`);
    return data;
  }
  async function pollMultiplayerPackets(legacyId) {
    const supabase = getClient();
    if (!await isLiveAccount(legacyId)) throw new Error("Connect and migrate this local account before using server multiplayer.");
    const { data, error } = await supabase.rpc("discard_poll_multiplayer_packets");
    if (error) throw new Error(`Could not receive multiplayer packets: ${error.message}`);
    return Array.isArray(data) ? data : [];
  }
  async function subscribeMultiplayerPackets(legacyId, onChange, onError) {
    const supabase = getClient();
    if (!await isLiveAccount(legacyId)) throw new Error("Connect and migrate this local account before using server multiplayer.");
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Could not verify the server login: ${error.message}`);
    if (!data.session) throw new Error("Sign in to the server account linked to this local Discard profile.");
    const userId = data.session.user.id;
    const channel = supabase.channel(`discard-multiplayer-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "discard_multiplayer_packets", filter: `recipient_id=eq.${userId}` }, onChange);
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Timed out subscribing to multiplayer updates.")), 12000);
      channel.subscribe(status => {
        if (status === "SUBSCRIBED") { clearTimeout(timeout); resolve(); }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { clearTimeout(timeout); const failure = new Error(`Multiplayer realtime subscription failed: ${status}`); onError?.(failure); reject(failure); }
      });
    });
    return () => { void supabase.removeChannel(channel); };
  }

  async function downloadBackup() {
    const supabase = getClient();
    const user = await requireUser(supabase);
    const { data: migration, error: migrationError } = await supabase
      .from("discard_account_migrations")
      .select("backup_path")
      .eq("user_id", user.id)
      .maybeSingle();
    if (migrationError) throw new Error(`Could not find the server migration: ${migrationError.message}`);
    if (!migration?.backup_path) throw new Error("No migrated Discard backup is linked to this server account.");
    const { data, error } = await supabase.storage.from(bucket).download(migration.backup_path);
    if (error) throw new Error(`Could not download a server backup: ${error.message}`);
    return data;
  }

  async function signOut(legacyId) {
    const { error } = await getClient().auth.signOut();
    if (error) throw new Error(`Could not sign out from the server: ${error.message}`);
    if (typeof legacyId === "string") localStorage.removeItem(`discard-server-account:${legacyId}`);
  }

  window.discardSupabaseMigration = {
    signUp, signIn, migrate, downloadBackup, signOut, isLiveAccount, liveFriends, liveSnapshot,
    liveAction, subscribeLive, sendMultiplayerPacket, pollMultiplayerPackets, subscribeMultiplayerPackets
  };
})();
