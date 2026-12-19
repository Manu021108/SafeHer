# SafeHer · Location-aware women safety and emergency assistance

B.Tech major project | Mobile Application Development

## Abstract

SafeHer brings a trusted-contact list, a cancellable distress message, location sharing and check-in reminders into one Android interface. The core design question is how to reduce the steps required to ask for help while keeping consent, location age and message status visible. The prototype can prepare a text without a network location lookup. An optional Firebase service gives recipients time-limited access to a recent position. The results establish selected logic properties only. No response-time improvement, delivery guarantee or safety outcome has been measured.

## Introduction and problem

A person travelling alone may need to switch between contacts, maps and messaging while explaining where they are. A map screenshot can become stale. A recipient might have no matching app. The existing workflow also makes it easy to confuse a drafted message with a delivered one. A useful design must preserve the person's decision to share, work with missing permissions and provide an exit from accidental activation.

## Literature and design rationale

The [2025 Informatics review](https://doi.org/10.3390/informatics12020045) compares cross-platform frameworks through market and developer trends. It informs the choice of a shared TypeScript interface. Framework adoption cannot establish the reliability of a particular Android foreground service. This project therefore separates portable calculations from the device tests for GPS, notifications and SMS. The [National Portal of India](https://www.india.gov.in/directory/helpline), [Ministry of Women and Child Development](https://www.wcd.gov.in/offerings/women--helpline--scheme) and [Srikakulam District Police](https://srikakulampolice.ap.gov.in/Emergency.html) inform the directory. Confirm regional coverage again before public deployment.

## Proposed system and objectives

1. Prepare an alert with a recorded fix or an explicit fallback. Keep the dialer available.
2. Support up to five ordered contacts, including recipients without SafeHer.
3. Restrict tracking to an authorized session and show the age of each fix.
4. Restore check-in deadlines and queue local incident changes during connectivity gaps.
5. Evaluate accidental cancellation, missing permissions and access control separately from happy paths.

## Requirements and implementation

A Windows development machine with Node 22, npm and internet access can request an EAS build. Local compilation additionally uses JDK 17, Android SDK and Gradle wrapper. Evaluation needs a GPS-capable Android phone, a compatible messaging app, a consenting test contact and a second browser. Cellular service is required for SMS transmission. Cloud features need Firebase and data access.

React Native renders the screens. Expo Router guards account and dashboard routes. Zustand holds current state. SecureStore persists account-scoped snapshots and authentication state. React Hook Form and Zod support authentication input. Expo Location, Task Manager and Notifications isolate Android operations. The JS Firebase SDK handles identity and owner writes. The Admin SDK performs privileged deletion and tracking operations. The SMS composer keeps the final decision with the user.

| Module | Implementation and boundary |
|---|---|
| Identity and profile | Email sign-in, verification, reset, settings, logout and deletion. Separate device-only access. |
| Dashboard and SOS | Connectivity indicator, countdown, cancellation, emergency log, dialer, manual sharing and native composer. |
| Contacts | Add, import, normalize, rank, edit, remove and prepare test SMS. |
| Position and tracking | GPS, reverse geocoding, map marker, manual link and optional 20-second update target. |
| Nearby and directory | Overpass categories, approximate straight-line distance, external directions and India dialer shortcuts. Community numbers are unverified. |
| Timer and tools | Absolute timestamp, local reminder, manual escalation, generated two-tone WAV, vibration, simulated call and offline tips. |
| History | Owner-scoped incident actions, coordinates, date and status filters, resolution and deletion. |

Non-functional requirements include consent, recoverability, readable status, low interaction cost and bounded tracking. Large caches, aggressive battery management and accessibility remain device evaluation topics.

## Architecture

```mermaid
flowchart TD
 A[Expo Router] --> B[Dashboard and state]
 B --> C[SecureStore]
 B --> D[Android services]
 B --> E[Firebase Auth and Firestore]
 B --> F[Callable functions]
 F --> E
 G[Recipient browser] --> H[Hosting latest endpoint]
 H --> E
 D --> I[Messages and dialer]
```

## Use cases

```mermaid
flowchart TD
 U[Phone owner] --> A([Manage trusted contacts])
 U --> B([Prepare or cancel SOS])
 U --> C([Schedule check-in])
 U --> D([Share or revoke location])
 B --> E([Review SMS])
 E --> R[Trusted recipient]
 R --> F([View latest fix])
 D --> F
```

## Data flow, level 0

```mermaid
flowchart TD
 U[Owner] -->|Consent and contact details| S[SafeHer]
 G[Android GPS] -->|Timestamped position| S
 S -->|Draft| M[SMS app]
 M -->|User sends| R[Recipient]
 S -->|Private updates| C[Firebase]
 R -->|Link token| C
 C -->|Latest authorized fix| R
```

## Data flow, level 1

```mermaid
flowchart TD
 A[Contact editor] -->|Validated numbers| B[(Device cache)]
 B --> C[Draft composer]
 D[Fix selector] --> C
 C -->|Action result| E[Incident log]
 E --> B
 B -->|Pending changes| F[(Owner documents)]
 D -->|Opt-in session| G[Session function]
 G --> H[(Tracking documents)]
 H --> I[Token check]
 I -->|Latest point| J[Browser]
```

## Firestore model

```mermaid
erDiagram
 USER ||--o{ CONTACT : orders
 USER ||--o{ INCIDENT : records
 USER ||--o| TIMER : configures
 USER ||--o{ SESSION : authorizes
 SESSION ||--o{ UPDATE : stores
 INCIDENT |o--o{ SESSION : starts
 USER { string uid PK
 string email
 string phone }
 CONTACT { string id PK
 int priority }
 INCIDENT { string id PK
 string status
 int time }
 SESSION { string id PK
 string digest
 int expires }
 UPDATE { int time PK
 float latitude
 float longitude }
 TIMER { int timer
 string status }
```

Document IDs carry owner and record identities. Under users/{uid}, emergencyContacts stores priority and creation time, incidents stores a point snapshot, contact IDs, actions and optional end time, and safetyTimers/current stores the latest deadline and timer metadata. trackingSessions stores the token digest and latest point. Its locationUpdates subcollection holds recent samples. Configure TTL as described in the [installation guide](../README.md). The browser link uses a URL fragment and a POST body. Never publish a tracking link in screenshots.

## SOS activity

```mermaid
flowchart TD
 A[Tap SOS] --> B{Cancelled in time?}
 B -->|Yes| C[Log cancellation]
 B -->|No| D[Save active incident]
 D --> E{Position available?}
 E -->|Yes| F[Include fix time]
 E -->|No| G[State unavailable]
 F --> H{Recipients?}
 G --> H
 H -->|Yes| I[Review SMS]
 H -->|No| J[Manual share or dialer]
 I --> K[Resolve or cancel]
 J --> K
 K --> L[Stop sharing and record outcome]
```

## Sequence

```mermaid
sequenceDiagram
 actor Owner
 participant App
 participant GPS
 participant Cloud
 participant Messages
 Owner->>App: Start SOS
 App->>GPS: Request permitted fix
 GPS-->>App: Position or unavailable
 opt Consent, recent fix and connectivity
 App->>Cloud: Start restricted session
 Cloud-->>App: Expiring recipient URL
 end
 App->>Messages: Prepare recipients and text
 Owner->>Messages: Send or discard
 Messages-->>App: Composer result
 Owner->>App: Resolve
 opt Existing session
 App->>Cloud: Revoke link
 end
```

## Methodology and progress

| Brief phases | Evidence and status |
|---|---|
| 1 | Manifest, icon, splash and profiles created. Installation blocked. |
| 2–4 | Theme, guarded navigation, identity and contact code written. Device verification pending. |
| 5–7 | GPS, SOS, search and recipient endpoint written. Backend handler tests passed with simulated storage. |
| 8–10 | Tools, history, offline persistence and error handling written. Native validation pending. |
| 11 | [Testing ledger](TESTING.md) records automated results and open cases. |
| 12 | EAS attempted. APK, installation and screenshots pending. |
| 13 | Report, diagrams, instructions and viva prepared. |

## Advantages, limitations and future work

The recipient can use a standard SMS app or browser. Offline preparation does not depend on Firebase. An explicit timestamp helps a recipient recognize an old position. However, Android may suspend work, notifications can be late and a user must submit the text. The siren respects system audio. Force-stop can interrupt tracking. Offline revocation cannot invalidate an already shared server link until reconnection or expiry. Anyone with a copied link can access it during its lifetime. Already viewed information cannot be withdrawn.

This MVP targets one primary phone per account. Cached documents are restored locally first. There is no multi-device conflict resolution. The secure snapshot is best suited to short histories. Test larger data volumes and migrate large histories to an encrypted transactional store. Future work includes backend abuse controls, App Check, emulator rule tests in CI, accessibility trials, monitored field evaluation, independently verified local service listings and opt-in server-side escalation with explicit delivery receipts.

## Viva questions

**Why use an absolute timer deadline?** Recomputing remaining time from the clock avoids depending on a continuously running JavaScript interval. Device clock changes are a limitation.

**How does the browser identify the recipient?** Possession of a random link grants access. This does not verify identity. The server checks its digest, expiry and stop state on every request.

**Why can the app report an unknown SMS result?** Android may return control without a delivery receipt. A composer result cannot establish recipient delivery.

**How would you evaluate location quality?** Record fix age, reported accuracy, time to first fix and measured error at known points. Test indoors and outdoors with permission and network changes.

**Why use a separate backend for tracking?** Clients can read only their own private records. A narrow server operation can expose one authorized fix without granting access to the complete history.

## Conclusion

The implementation separates emergency preparation, message submission and recipient access. Logic tests cover selected transitions and endpoint decisions. A signed device build and independent Android and cloud tests are still necessary to evaluate the complete workflow.
