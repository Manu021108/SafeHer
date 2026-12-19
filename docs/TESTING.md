# Verification ledger

## Results from this workspace

Node 22.19 ran nine pure logic tests and four handler tests. All 13 passed. The latter execute functions/index.js with a simulated Firestore store and request objects. They do not exercise deployed Firebase, network authentication, native modules or Firestore rules. The core passed a strict TypeScript check. App TSX parsing and backend syntax were checked separately.

npm install returned ENOTFOUND for registry.npmjs.org. Offline installation lacked required packages. Full type checking lacked expo/tsconfig.base. Expo Doctor and lint could not start offline. EAS preview failed at api.expo.dev DNS resolution. No SDK, Gradle or ADB was available on PATH. No signed APK, physical-device results or running screenshots exist from this run.

| Automated area | Evidence |
|---|---|
| Phone format, invalid input, duplicate normalization, cap and priority | 4 passed |
| No fix and timestamped location with live URL | 2 passed |
| Timer restoration, expiry, custom bounds and distance | 3 passed |
| Authentication and stale fixes, latest-only responses, scoped revocation, expiry | 4 passed with simulated services |

## Acceptance tests still required

All rows below are pending. Use disposable accounts, synthetic profiles and consenting recipients. Never place a real emergency call or send a distress message during testing.

| Case | Procedure and expected result |
|---|---|
| 01 | Register, verify email, sign in and restart. Profile persists. |
| 02 | Enter a wrong password. No private dashboard opens. |
| 03 | Import, edit, reprioritize and delete a contact. Reopen offline to confirm removal. |
| 04 | Activate SOS with a test recipient. A single active incident appears. Discard draft. |
| 05 | Cancel before deadline. No composer appears. History shows Cancelled. |
| 06 | Deny GPS on clean install. Alert draft can proceed without coordinates. |
| 07 | Switch GPS off. Check for a timestamped earlier fix or unavailable text. |
| 08 | Disconnect data. Check cached contacts and pending history. Reconnect and inspect Firestore. |
| 09 | Remove all contacts. Check manual share and dialer options without calling. |
| 10 | Inspect draft in Android Messages. Verify recipients, name, timestamp and link. |
| 11 | Discard draft. No delivery claim should appear. |
| 12 | Open a private link on another device. Revoke online and recheck. Repeat after 30 minutes. |
| 13 | Set a one-minute timer, extend, cancel, repeat and allow expiry. Verify missed check-in. |
| 14 | Resolve SOS and filter by date. Delete the record and verify remote removal. |
| 15 | Restart during a timer. Remaining time should follow the original deadline. |
| 16 | Deny notifications. Confirm in-app warning and no automatic escalation. |
| 17 | Log out, sign back in, sync and delete. Confirm Auth and Firestore removal. |
| 18 | Verify APK certificate, install on Android and start without Metro. |
| 19 | Grant background access, start sharing and minimize. Inspect notification, updates, stop, offline revocation and battery restrictions. |
| 20 | In Firestore Rules Playground try unauthenticated and unrelated UID reads and writes at users/A, its contacts, incidents and nested locationUpdates. All must fail. A may read its data but cannot directly write tracking sessions. |
| 21 | Check dark theme, screen reader, larger fonts, simulated call, siren stop, GPS accuracy, search timeout and empty results. |

After installation capture onboarding, Home, consent prompt, redacted map, countdown, discarded composer status, timer and history. Hide all coordinates, names, phone numbers and tokens before publication. Record model, OS, build SHA, permissions and time for each result.
