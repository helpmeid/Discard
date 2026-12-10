const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "supabase-migration.js"), "utf8");

function createHarness({ uploadError = null, registerError = null } = {}) {
  const values = new Map();
  const calls = [];
  const user = { id: "server-user-id" };
  const client = {
    auth: {
      getUser: async () => ({ data: { user }, error: null }),
      signInWithPassword: async credentials => { calls.push(["signIn", credentials]); return { error: null }; },
      signUp: async credentials => { calls.push(["signUp", credentials]); return { data: { session: null }, error: null }; },
      signOut: async () => ({ error: null })
    },
    storage: {
      from: bucket => ({
        upload: async (filePath, file, options) => {
          calls.push(["upload", bucket, filePath, file, options]);
          return { error: uploadError };
        },
        download: async filePath => {
          calls.push(["download", bucket, filePath]);
          return { data: new Blob(["backup"]), error: null };
        }
      })
    },
    from: table => ({
      select: columns => ({
        eq: (column, value) => ({
          maybeSingle: async () => {
            calls.push(["select", table, columns, column, value]);
            return { data: { backup_path: `${user.id}/dsc-abc123/account-v1.json` }, error: null };
          }
        })
      })
    }),
    rpc: async (name, args) => {
      calls.push(["rpc", name, args]);
      return { error: registerError };
    }
  };
  const context = {
    Blob,
    URL,
    Error,
    atob,
    localStorage: {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => values.set(key, value)
    },
    window: {
      supabase: {
        createClient: (url, anonKey) => {
          calls.push(["createClient", url, anonKey]);
          return client;
        }
      }
    }
  };
  vm.runInNewContext(source, context);
  return { api: context.window.discardSupabaseMigration, values, calls };
}

test("requires valid HTTPS Supabase configuration before creating a client", async () => {
  const { api, values, calls } = createHarness();
  values.set("discard-supabase-config", JSON.stringify({ url: "http://example.com", anonKey: "public-key" }));
  await assert.rejects(api.signIn("user@example.com", "password"), /must use HTTPS/);
  assert.equal(calls.length, 0);
});

test("refuses a Supabase service-role key in the browser", async () => {
  const { api, values, calls } = createHarness();
  values.set("discard-supabase-config", JSON.stringify({ url: "https://project.supabase.co", anonKey: "sb_secret_do_not_use_in_browser" }));
  await assert.rejects(api.signIn("user@example.com", "password"), /service-role secret cannot be used in the browser/);
  assert.equal(calls.length, 0);
});

test("rejects a project URL containing a path", async () => {
  const { api, values, calls } = createHarness();
  values.set("discard-supabase-config", JSON.stringify({ url: "https://project.supabase.co/rest/v1", anonKey: "publishable-key" }));
  await assert.rejects(api.signIn("user@example.com", "password"), /without a path/);
  assert.equal(calls.length, 0);
});

test("uploads the complete backup privately before registering the legacy identity", async () => {
  const { api, values, calls } = createHarness();
  values.set("discard-supabase-config", JSON.stringify({ url: "https://project.supabase.co", anonKey: "publishable-key" }));
  const backup = {
    format: "discard-backup",
    version: 1,
    meta: { me: { id: "dsc-abc123", username: "Player_1", displayName: "Player" } },
    chats: [{ id: "chat1", messages: [{ id: "message1", text: "preserved" }] }]
  };

  await api.migrate(backup);

  const upload = calls.find(call => call[0] === "upload");
  assert.equal(upload[1], "discard-account-migrations");
  assert.equal(upload[2], "server-user-id/dsc-abc123/account-v1.json");
  assert.equal(upload[4].upsert, true);
  assert.equal(upload[4].contentType, "application/json");
  const uploadedBackup = JSON.parse(await upload[3].text());
  assert.equal(uploadedBackup.chats[0].messages[0].text, "preserved");
  const registration = calls.find(call => call[0] === "rpc");
  assert.equal(registration[1], "register_discard_account_migration");
  assert.deepEqual({ ...registration[2] }, {
    p_legacy_id: "dsc-abc123",
    p_username: "Player_1",
    p_display_name: "Player",
    p_backup_path: "server-user-id/dsc-abc123/account-v1.json",
    p_version: 1
  });
  assert.equal(backup.chats[0].messages[0].text, "preserved");
  assert.equal(values.get("discard-supabase-config").includes("password"), false);
});

test("downloads only the backup path linked to the signed-in server account", async () => {
  const { api, values, calls } = createHarness();
  values.set("discard-supabase-config", JSON.stringify({ url: "https://project.supabase.co", anonKey: "publishable-key" }));

  await api.downloadBackup();

  assert.deepEqual(calls.find(call => call[0] === "select"), [
    "select",
    "discard_account_migrations",
    "backup_path",
    "user_id",
    "server-user-id"
  ]);
  assert.deepEqual(calls.find(call => call[0] === "download"), [
    "download",
    "discard-account-migrations",
    "server-user-id/dsc-abc123/account-v1.json"
  ]);
});

test("does not register an account if the private backup upload fails", async () => {
  const { api, values, calls } = createHarness({ uploadError: { message: "storage unavailable" } });
  values.set("discard-supabase-config", JSON.stringify({ url: "https://project.supabase.co", anonKey: "publishable-key" }));

  await assert.rejects(api.migrate({
    format: "discard-backup",
    version: 1,
    meta: { me: { id: "dsc-abc123", username: "Player_1" } },
    chats: []
  }), /Could not upload the account backup/);
  assert.equal(calls.some(call => call[0] === "rpc"), false);
});

test("reports a partial registration failure without pretending migration completed", async () => {
  const { api, values } = createHarness({ registerError: { message: "username already linked" } });
  values.set("discard-supabase-config", JSON.stringify({ url: "https://project.supabase.co", anonKey: "publishable-key" }));

  await assert.rejects(api.migrate({
    format: "discard-backup",
    version: 1,
    meta: { me: { id: "dsc-abc123", username: "Player_1" } },
    chats: []
  }), /backup uploaded, but server registration failed/);
});
