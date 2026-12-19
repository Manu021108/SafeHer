const test = require("node:test"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto"),
  vm = require("node:vm"),
  fs = require("node:fs");
function harness() {
  const data = new Map(),
    ref = (path) => ({
      path,
      collection: (key) => ref(path + "/" + key),
      doc: (key) => ref(path + "/" + key),
      get: async () => ({ data: () => data.get(path) }),
      set: async (val) => data.set(path, { ...data.get(path), ...val }),
    });
  const db = {
    collection: ref,
    doc: ref,
    runTransaction: (fn) =>
      fn({
        get: (r) => r.get(),
        set: (r, x) => r.set(x),
        update: (r, x) => r.set(x),
      }),
  };
  const api = {};
  vm.runInNewContext(fs.readFileSync("functions/index.js", "utf8"), {
    exports: api,
    require: (n) =>
      n === "node:crypto"
        ? crypto
        : n === "firebase-admin"
          ? { initializeApp() {}, firestore: () => db }
          : { onRequest: (f) => f, onCall: (f) => f, HttpsError: Error },
  });
  const uid = "demo",
    id = crypto.randomUUID(),
    path = "users/" + uid + "/trackingSessions/" + id;
  const call = (action, time = Date.now(), owner = uid) =>
    api.session({
      auth: owner ? { uid: owner } : null,
      data: { action, id, point: { latitude: 1, longitude: 2, time } },
    });
  async function read(token) {
    let value;
    await api.latest(
      { method: "POST", body: { uid, id, token } },
      { set() {}, sendStatus: (n) => (value = n), json: (x) => (value = x) },
    );
    return value;
  }
  return { call, read, record: () => data.get(path) };
}
test("session requires sign-in and fresh coordinates", async () => {
  const h = harness();
  await assert.rejects(h.call("start", Date.now(), null));
  await assert.rejects(h.call("start", 0));
});
test("recipient receives only latest position, invalid tokens fail", async () => {
  const h = harness();
  const { token } = await h.call("start");
  const time = Date.now() + 21000;
  await h.call("update", time);
  const r = await h.read(token);
  assert.deepEqual(Object.keys(r).sort(), ["expires", "point"]);
  assert.equal(r.point.time, time);
  assert.equal(await h.read("a".repeat(64)), 404);
  assert.equal(await h.read(null), 400);
});
test("another user cannot stop original session, owner can", async () => {
  const h = harness(),
    { token } = await h.call("start");
  await h.call("stop", 0, "other");
  assert.ok((await h.read(token)).point);
  await h.call("stop");
  assert.equal(await h.read(token), 404);
  await assert.rejects(h.call("update"));
});
test("expiry enforced on both reads and writes", async () => {
  const h = harness(),
    { token } = await h.call("start");
  h.record().expires = 0;
  assert.equal(await h.read(token), 404);
  await assert.rejects(h.call("update"));
});
