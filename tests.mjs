import test from "node:test";
import assert from "node:assert/strict";
import {
  normalize,
  saveContact,
  remaining,
  duration,
  message,
  distance,
} from "./src/core.ts";
const p = { latitude: 17, longitude: 78, time: 10, address: "test" },
  person = {
    name: "A",
    phone: "9876543210",
    relation: "Family",
    priority: 1,
    id: "1",
  };
test("Indian and international normalization", () => {
  for (const n of ["09876543210", "+91 98765-43210", "919876543210"])
    assert.equal(normalize(n), "+919876543210");
  assert.equal(normalize("+447700900111"), "+447700900111");
});
test("invalid contacts", () => {
  for (const n of ["112", "+911234567890", "1234567890", ""])
    assert.throws(() => normalize(n));
});
test("duplicate after normalization", () =>
  assert.throws(() =>
    saveContact(saveContact([], person), {
      ...person,
      id: "2",
      phone: "+91 9876543210",
    }),
  ));
test("maximum five and edit priority", () => {
  let a = [];
  for (let i = 0; i < 5; i++)
    a = saveContact(a, {
      ...person,
      id: String(i),
      phone: String(9000000000 + i),
    });
  assert.throws(() => saveContact(a, { ...person, id: "6" }));
  assert.equal(saveContact(a, { ...a[4], priority: 1 })[0].id, a[4].id);
});
test("fallback message", () =>
  assert.match(message("a", 1), /Location unavailable/));
test("recorded GPS and live link", () => {
  const m = message("a", 1, p, "https://share.example");
  for (const s of ["?q=17,78", "Fix recorded", "https://share.example", "test"])
    assert.ok(m.includes(s));
});
test("restored deadline and expiry", () => {
  assert.equal(remaining(5001, 4000), 2);
  assert.equal(remaining(5001, 6000), 0);
});
test("custom timer validation", () => {
  assert.equal(duration("5"), 300000);
  for (const m of ["0", "1.1", "-1", "1441"]) assert.throws(() => duration(m));
});
test("distance in metres", () => {
  assert.equal(distance(p, 17, 78), 0);
  assert.ok(Math.abs(distance(p, 18, 78) - 111195) < 2);
});
