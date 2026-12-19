const {
  onCall,
  onRequest,
  HttpsError,
} = require("firebase-functions/v2/https");
const admin = require("firebase-admin"),
  crypto = require("node:crypto");
admin.initializeApp();
const db = admin.firestore(),
  hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
exports.session = onCall(async ({ auth, data }) => {
  if (!auth) throw new HttpsError("unauthenticated", "Login required");
  const user = db.collection("users").doc(auth.uid);
  if (data.action === "erase") {
    if (Date.now() / 1000 - auth.token.auth_time > 300)
      throw new HttpsError("failed-precondition", "Sign in again first");
    await db.recursiveDelete(user);
    await admin.auth().deleteUser(auth.uid);
    return true;
  }
  if (!/^[a-f0-9-]{36}$/.test(data.id))
    throw new HttpsError("invalid-argument", "Invalid session");
  const ref = user.collection("trackingSessions").doc(data.id);
  if (data.action === "stop") {
    await ref.set(
      { stopped: true, endedAt: Date.now(), purgeAt: new Date() },
      { merge: true },
    );
    return true;
  }
  const { latitude, longitude, time } = data.point || {};
  if (
    ![latitude, longitude, time].every(Number.isFinite) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    Math.abs(Date.now() - time) > 120000
  )
    throw new HttpsError("invalid-argument", "Fresh fix required");
  const point = { latitude, longitude, time };
  return db.runTransaction(async (t) => {
    const old = (await t.get(ref)).data();
    if (data.action === "start" && !old) {
      const token = crypto.randomBytes(32).toString("hex"),
        expires = Date.now() + 1800000;
      t.set(ref, {
        digest: hash(token),
        point,
        expires,
        purgeAt: new Date(expires),
        stopped: false,
        startedAt: Date.now(),
        incidentId:
          typeof data.incidentId === "string" ? data.incidentId : null,
      });
      return { token, expires };
    }
    if (
      data.action !== "update" ||
      !old ||
      old.stopped ||
      old.expires <= Date.now()
    )
      throw new HttpsError("failed-precondition", "Inactive");
    if (time > old.point.time + 10000) {
      t.update(ref, { point });
      t.set(ref.collection("locationUpdates").doc(String(time)), {
        ...point,
        purgeAt: new Date(old.expires),
      });
    }
    return true;
  });
});
exports.latest = onRequest(async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const { uid, id, token } = req.body || {};
  if (
    req.method !== "POST" ||
    ![uid, id, token].every((x) => typeof x === "string") ||
    !/^\w[\w-]{0,127}$/.test(uid) ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !/^[a-f0-9]{64}$/.test(token)
  )
    return res.sendStatus(400);
  const s = (
    await db.doc("users/" + uid + "/trackingSessions/" + id).get()
  ).data();
  if (!s || s.stopped || s.expires <= Date.now() || s.digest !== hash(token))
    return res.sendStatus(404);
  res.json({ point: s.point, expires: s.expires });
});
