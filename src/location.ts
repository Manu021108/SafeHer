import * as L from "expo-location";
import * as Task from "expo-task-manager";
import * as S from "expo-secure-store";
import { auth, session, id } from "./data";
import { distance, type Fix } from "./core";
const task = "safeher.position",
  key = "sharing",
  origin = process.env.EXPO_PUBLIC_TRACKING_ORIGIN;
export type Live = {
  uid: string;
  id: string;
  url: string;
  expires: number;
  bg: boolean;
  stop?: boolean;
};
export const current = async (): Promise<Live | null> =>
  JSON.parse((await S.getItemAsync(key)) || "null");
const persist = (s: Live) => S.setItemAsync(key, JSON.stringify(s));
export const fix = (l: L.LocationObject): Fix => ({
  latitude: l.coords.latitude,
  longitude: l.coords.longitude,
  accuracy: l.coords.accuracy,
  time: l.timestamp,
  address: "",
});
export async function locate(ask = true) {
  const permission = await (ask
    ? L.requestForegroundPermissionsAsync()
    : L.getForegroundPermissionsAsync());
  if (!permission.granted) return null;
  const old = await L.getLastKnownPositionAsync({ maxAge: 3600000 }).catch(
    () => null,
  );
  const l =
    (await Promise.race([
      L.getCurrentPositionAsync({
        accuracy: L.Accuracy.High,
        mayShowUserSettingsDialog: ask,
      }).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 5500)),
    ])) || old;
  if (!l) return null;
  const p = fix(l);
  const [a] = await Promise.race([
    L.reverseGeocodeAsync(p).catch(() => []),
    new Promise<[]>((r) => setTimeout(() => r([]), 1300)),
  ]);
  if (a)
    p.address = [a.street, a.district, a.city, a.region]
      .filter(Boolean)
      .join(", ");
  return p;
}
export async function stop() {
  const s = await current();
  if (s) await persist({ ...s, stop: true });
  if (s && (await L.hasStartedLocationUpdatesAsync(task)))
    await L.stopLocationUpdatesAsync(task);
  if (s && s.expires > Date.now()) await session!({ action: "stop", id: s.id });
  await S.deleteItemAsync(key);
}
export async function push(p: Fix) {
  const s = await current();
  if (!s) return;
  if (s.stop || Date.now() >= s.expires) return stop();
  await auth?.authStateReady();
  if (auth?.currentUser?.uid === s.uid)
    await session!({ action: "update", point: p, id: s.id });
}
Task.defineTask<{ locations: L.LocationObject[] }>(task, async ({ data }) => {
  const l = data?.locations?.at(-1);
  if (l) await push(fix(l)).catch(() => {});
});
export async function start(p: Fix, incidentId: string | null = null) {
  if (!session || !origin?.startsWith("https://") || !auth?.currentUser)
    throw Error("Sign in and configure Firebase Hosting for live sharing.");
  if (await current()) throw Error("Stop the existing session first.");
  const uid = auth.currentUser.uid,
    sid = id();
  const { token, expires } = (
    await session({ action: "start", incidentId, id: sid, point: p })
  ).data as { token: string; expires: number };
  const s = {
    uid,
    id: sid,
    url: origin.replace(/\/$/, "") + "/#" + uid + "." + sid + "." + token,
    expires,
    bg: false,
  };
  await persist(s);
  try {
    if ((await L.getBackgroundPermissionsAsync()).granted) {
      await L.startLocationUpdatesAsync(task, {
        accuracy: L.Accuracy.High,
        timeInterval: 20000,
        distanceInterval: 0,
        foregroundService: {
          notificationTitle: "SafeHer location sharing",
          notificationBody: "Open SafeHer to stop sharing",
          killServiceOnDestroy: true,
        },
      });
      s.bg = true;
      await persist(s);
    }
  } catch {}
  return s;
}
export type Place = {
  name: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  meters: number;
};
export async function nearby(
  p: Fix,
  kind: string,
  radius: number,
): Promise<Place[]> {
  const query =
    '[out:json][timeout:12];nwr["amenity"="' +
    kind +
    '"](around:' +
    radius +
    "," +
    p.latitude +
    "," +
    p.longitude +
    ");out center 60;";
  const abort = new AbortController();
  const limit = setTimeout(() => abort.abort(), 18000);
  const res = await fetch(
    "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query),
    { signal: abort.signal },
  ).finally(() => clearTimeout(limit));
  if (!res.ok) throw Error("Search unavailable");
  const { elements, remark } = await res.json();
  if (remark) throw Error(remark);
  return elements
    .map((x: any) => {
      const { lat, lon } = x.center || x,
        t = x.tags;
      return {
        latitude: lat,
        longitude: lon,
        name: t.name || kind,
        address: [t["addr:street"], t["addr:city"]].filter(Boolean).join(", "),
        phone: t.phone || t["contact:phone"] || "",
        meters: Math.round(distance(p, lat, lon)),
      };
    })
    .sort((a: Place, b: Place) => a.meters - b.meters);
}
