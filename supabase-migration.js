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

  async function migrate(backup) {
    const supabase = getClient();
    const user = await requireUser(supabase);
    if (backup?.format !== "discard-backup" || backup.version !== 1 || !backup.meta?.me?.id || !backup.meta?.me?.username) {
      throw new Error("The local account data is not a valid Discard backup.");
    }

    const file = new Blob([JSON.stringify(backup)], { type: "application/json" });
    const filePath = `${user.id}/${backup.meta.me.id}/account-v1.json`;
    const { error: uploadError } = await supabase.storage.from(bucket).upload(filePath, file, {
      contentType: "application/json",
      upsert: true
    });
    if (uploadError) throw new Error(`Could not upload the account backup: ${uploadError.message}`);

    const { error: registerError } = await supabase.rpc("register_discard_account_migration", {
      p_legacy_id: backup.meta.me.id,
      p_username: backup.meta.me.username,
      p_display_name: backup.meta.me.displayName || backup.meta.me.username,
      p_backup_path: filePath,
      p_version: backup.version
    });
    if (registerError) throw new Error(`The backup uploaded, but server registration failed: ${registerError.message}. Retry the migration; your local account is unchanged.`);
    return true;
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

  async function signOut() {
    const { error } = await getClient().auth.signOut();
    if (error) throw new Error(`Could not sign out from the server: ${error.message}`);
  }

  window.discardSupabaseMigration = { signUp, signIn, migrate, downloadBackup, signOut };
})();
