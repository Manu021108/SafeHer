import * as Secure from "expo-secure-store";
import { initializeApp } from "firebase/app";
import { initializeAuth, type Persistence } from "firebase/auth";
import * as firebaseAuth from "firebase/auth";
const { getReactNativePersistence } = firebaseAuth as typeof firebaseAuth & {
  getReactNativePersistence: (storage: {
    getItem: (s: string) => Promise<string | null>;
    setItem: (s: string, v: string) => Promise<void>;
    removeItem: (s: string) => Promise<void>;
  }) => Persistence;
};
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { create } from "zustand";
import { randomUUID } from "expo-crypto";
import type { Person, Fix } from "./core";
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
const app =
  config.apiKey && config.projectId && config.appId
    ? initializeApp(config)
    : null;
const key = (s: string) => "auth." + s.replace(/[^\w.-]/g, "_");
export const auth = app
  ? initializeAuth(app, {
      persistence: getReactNativePersistence({
        getItem: (s) => Secure.getItemAsync(key(s)),
        setItem: (s, v) => Secure.setItemAsync(key(s), v),
        removeItem: (s) => Secure.deleteItemAsync(key(s)),
      }),
    })
  : null;
const db = app ? getFirestore(app) : null;
export const session = app
  ? httpsCallable(getFunctions(app), "session", { timeout: 3500 })
  : null;
export type Event = {
  id: string;
  time: number;
  point: Fix | null;
  contacts: string[];
  actions: string[];
  status: "Active" | "Resolved" | "Cancelled";
  ended?: number;
};
export const initial = () => ({
  name: "",
  phone: "",
  prefs: { dark: false, vibrate: true, loud: false, live: false, delay: 5 },
  contacts: [] as Person[],
  events: [] as Event[],
  timer: 0,
  timerInfo: { startedAt: 0, updatedAt: 0, status: "Idle" },
  notice: "",
  dirty: [] as string[],
  updated: 0,
});
type Data = ReturnType<typeof initial>;
export const useData = create<{ uid: string; d: Data; sync: string }>(() => ({
  uid: "",
  d: initial(),
  sync: "",
}));
const state = useData.getState,
  set = useData.setState;
let writes = Promise.resolve(),
  running = false;
const cache = (uid: string, d: Data) =>
  (writes = writes
    .then(() => Secure.setItemAsync("data." + uid, JSON.stringify(d)))
    .catch(() => {
      set({ sync: "Device save failed" });
    }));
export async function enter(uid: string, name = "", phone = "") {
  const raw = await Secure.getItemAsync("data." + uid);
  const d: Data = raw ? JSON.parse(raw) : { ...initial(), name, phone };
  if (!raw && !name && db && uid !== "local") {
    const user = doc(db, "users", uid);
    const [profile, c, e, t] = await Promise.all([
      getDoc(user),
      getDocs(collection(user, "emergencyContacts")),
      getDocs(collection(user, "incidents")),
      getDoc(doc(user, "safetyTimers", "current")),
    ]);
    Object.assign(d, profile.data(), {
      contacts: c.docs
        .map((x) => x.data())
        .sort((a, b) => a.priority - b.priority),
      events: e.docs.map((x) => x.data()).sort((a, b) => b.time - a.time),
      timer: t.data()?.timer || 0,
      timerInfo: t.data()?.timerInfo || d.timerInfo,
    });
  }
  set({ uid, d, sync: uid === "local" ? "Device only" : "Cached" });
  if (uid === "local") await Secure.setItemAsync("local.active", "yes");
  if (!raw && name) change({ name, phone });
  else {
    await cache(uid, d);
    void flush();
  }
}
export function change(p: Partial<Data>, deleted: string[] = []) {
  const { uid, d } = state();
  if (!uid) return;
  const next = {
    ...d,
    ...p,
    updated: Date.now(),
    dirty:
      uid === "local"
        ? []
        : [
            ...new Set([
              ...d.dirty,
              ...deleted,
              ...(p.events || [])
                .filter((e) => !d.events.includes(e))
                .map((e) => "save:" + e.id),
              "profile",
            ]),
          ],
  };
  set({ d: next });
  void cache(uid, next);
  void flush();
}
export async function flush() {
  const { uid, d } = state();
  if (!db || running || !uid || uid === "local" || !d.dirty.length) return;
  running = true;
  set({ sync: "Sync pending" });
  try {
    const b = writeBatch(db),
      u = doc(db, "users", uid),
      { name, phone, prefs, updated } = d;
    b.set(u, {
      name,
      phone,
      prefs,
      updated,
      syncedAt: serverTimestamp(),
      email: auth?.currentUser?.email || "",
    });
    b.set(doc(u, "safetyTimers", "current"), {
      timer: d.timer,
      timerInfo: d.timerInfo,
    });
    for (const path of d.dirty)
      if (path !== "profile" && !path.startsWith("save:"))
        b.delete(doc(u, path));
    for (const c of d.contacts) b.set(doc(u, "emergencyContacts", c.id), c);
    for (const e of d.events.filter((e) => d.dirty.includes("save:" + e.id)))
      b.set(doc(u, "incidents", e.id), e);
    await b.commit();
    if (state().uid === uid && state().d === d) {
      const clean = { ...d, dirty: [] };
      set({ d: clean, sync: "Synced" });
      await cache(uid, clean);
    }
  } catch {
    set({ sync: "Offline or sync failed" });
  } finally {
    running = false;
    if (state().d !== d) void flush();
  }
}
export function log(id: string, line: string, patch: Partial<Event> = {}) {
  change({
    events: state().d.events.map((e) =>
      e.id === id
        ? {
            ...e,
            ...patch,
            actions: [
              ...e.actions,
              new Date().toLocaleTimeString() + " · " + line,
            ],
          }
        : e,
    ),
  });
}
export async function leave(erase = false) {
  const { uid } = state();
  if (erase && uid !== "local" && (running || state().d.dirty.length))
    throw Error("Wait for cloud sync before erasing.");
  await writes;
  if (erase) {
    if (uid !== "local") await session!({ action: "erase" });
    await Secure.deleteItemAsync("data." + uid);
  }
  await Secure.deleteItemAsync("local.active");
  if (auth) await auth.signOut();
  set({ uid: "", d: initial(), sync: "" });
}
export const id = randomUUID;
