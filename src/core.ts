export type Person = {
  id: string;
  name: string;
  phone: string;
  relation: string;
  priority: number;
  created: number;
};
export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  time: number;
  address: string;
};
export function normalize(input: string) {
  const n = input.replace(/[\s()\-]/g, "");
  const i = n.replace(/^(?:0|\+?91)(?=\d{10}$)/, "");
  if (/^[6-9]\d{9}$/.test(i)) return "+91" + i;
  if (!n.startsWith("+91") && /^\+[1-9]\d{7,14}$/.test(n)) return n;
  throw Error("Enter an Indian mobile or include + and country code.");
}
export function saveContact(list: Person[], p: Person) {
  const phone = normalize(p.phone),
    rest = list.filter((x) => x.id !== p.id);
  if (!p.name.trim() || !p.relation.trim())
    throw Error("Enter name and relationship.");
  if (rest.length >= 5 || rest.some((x) => x.phone === phone))
    throw Error("Duplicate number or five contacts already saved.");
  rest.splice(p.priority - 1, 0, { ...p, phone });
  return rest.map((x, i) => ({ ...x, priority: i + 1 }));
}
export const link = (p: Fix) =>
  "https://maps.google.com/?q=" + p.latitude + "," + p.longitude;
export const describe = (p?: Fix | null) =>
  p
    ? [p.address, link(p), "Fix recorded " + new Date(p.time).toLocaleString()]
        .filter(Boolean)
        .join("\n")
    : "Location unavailable";
export const message = (
  name: string,
  time: number,
  p?: Fix | null,
  live = "",
) =>
  [
    "EMERGENCY ALERT - SafeHer",
    "I need immediate assistance. Please contact me or send help.",
    name,
    new Date(time).toLocaleString(),
    describe(p),
    live,
  ]
    .filter(Boolean)
    .join("\n");
export const remaining = (end: number, now: number) =>
  Math.max(0, Math.ceil((end - now) / 1000));
export function duration(s: string) {
  if (!/^\d+$/.test(s) || +s < 1 || +s > 1440)
    throw Error("Choose 1 to 1440 minutes.");
  return +s * 60000;
}
export const distance = (p: Fix, a: number, b: number) => {
  const r = Math.PI / 180;
  return (
    12742000 *
    Math.asin(
      Math.sqrt(
        Math.sin(((a - p.latitude) * r) / 2) ** 2 +
          Math.cos(a * r) *
            Math.cos(p.latitude * r) *
            Math.sin(((b - p.longitude) * r) / 2) ** 2,
      ),
    )
  );
};
