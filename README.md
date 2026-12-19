# SafeHer · Your Safety Companion

Android student-project source, version 1.0.0 (1), package **com.safeher.safetyapp**. No APK is included. Native behaviour remains unverified. Do not rely on this build in an emergency.

## Start on Windows

Use Node 22.19 or compatible Node 22, npm, Git and PowerShell. Extract to a short path such as C:\SafeHer to reduce Windows build path issues. From the directory containing package.json run

```powershell
Copy-Item .env.example .env
npm install
npx expo install --check
npx expo-doctor
npm run check
npx expo lint
npm test
npx expo export --platform android
```

Copy the template only on initial setup. Expo SDK 54 package ranges were selected from Expo's bundled version list. If Expo reports a mismatch, review and run `npx expo install --fix`, then repeat the checks. Keep the generated package-lock.json. The offline tests alone can run before installation using `node --experimental-strip-types --test tests.mjs backend.test.cjs`.

**Without keys** choose Get started → Use this device only. This mode is shared by anyone with access to the unlocked phone. It stores its own profile, contacts, incidents and timer. It cannot sync, create accounts or create live links. Use external Maps without a map key. Local records do not migrate to a cloud account. For physical device development, first install the development APK described below, then run `npx expo start --dev-client` on the same network. `npx expo start` starts the bundler. Expo Go cannot verify the background service.

## Firebase and map setup

1. Create an isolated [Firebase](https://console.firebase.google.com/) project. Register a **Web app** for the Firebase JS SDK. Copy apiKey, projectId and appId into the corresponding EXPO_PUBLIC_FIREBASE entries in .env. Do not use a service account in the client. Public build variables can be extracted from the app.
2. Enable Authentication → Sign-in method → Email/password. Configure the verification and password-reset email templates. Create the default Firestore database in production mode. Select a region appropriate to your users. Review firestore.rules before deploying. For Functions use a billing-enabled test project with budget alerts. The current functions target us-central1.
3. Install and deploy from the project root with your chosen project ID. These commands publish the rules, backend and tracking page to that project.

```powershell
npm --prefix functions install
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,functions,hosting --project YOUR_PROJECT_ID
```

4. Set EXPO_PUBLIC_TRACKING_ORIGIN to the deployed HTTPS Hosting origin, for example https://YOUR_PROJECT_ID.web.app without a path. Hosting rewrites /latest to the recipient endpoint. Set Firestore TTL policies for collection groups **trackingSessions** and **locationUpdates**, both on the timestamp field **purgeAt**. TTL is asynchronous. Server expiry and revocation are checked independently of cleanup. The owner can delete their entire account via the session function after recent login. Complete cloud sync first. Test this on a disposable account.
5. For an embedded map, enable Maps SDK for Android in Google Cloud, configure billing and create an Android-restricted key for com.safeher.safetyapp plus the SHA-1 of the signing certificate. Restrict it to Maps SDK for Android. Set ANDROID_MAPS_KEY. Register separate signing fingerprints for development and release. Rebuild after changes. Nearby data comes from [OpenStreetMap](https://www.openstreetmap.org/copyright) via Overpass. Search submits coordinates and category to that service. Do not load-test a public endpoint.
6. For remote builds set the same variables in the matching Expo project environment. Do not depend on an ignored .env file being uploaded. Never commit private keys, passwords or .env. Restart Metro after local changes.

## EAS Android builds

```powershell
npx eas-cli login
npx eas-cli init
npx eas-cli build:configure
npx eas-cli build --platform android --profile development
npx eas-cli build --platform android --profile preview
```

For dynamic app.config.js, if init cannot edit the config, use the project UUID from Expo dashboard → Project settings and set `$env:EAS_PROJECT_ID="your-uuid"` for the terminal and EAS_PROJECT_ID in .env and the remote environment. Rerun with `npx eas-cli init --id $env:EAS_PROJECT_ID`. Keep the supplied profiles. Choose Android and authorize management of the Android keystore when prompted. Retain the same key for updates. Development requires Metro. **Preview** requests a signed standalone APK. Download the APK from the completed build page, verify it and install it. Production requests an AAB for store distribution. Changes to native plugins require another build.

## Local Android Studio alternative

Install Android Studio, JDK 17, Android platform 36, platform tools, build tools and the NDK requested by Gradle. Set JAVA_HOME to the JDK. Set ANDROID_HOME to the SDK directory and add its platform-tools to PATH. Use a test device with USB debugging enabled.

```powershell
npx expo prebuild --platform android
cd android
.\gradlew.bat signingReport
```

Open the generated android directory in Android Studio. For a signed APK use Build → Generate Signed Bundle / APK → APK → app, select or create a protected keystore **outside the repository**, then select release. Back up the keystore and passwords securely. For terminal signing put SAFEHER_STORE_FILE (absolute path with forward slashes), SAFEHER_STORE_PASSWORD, SAFEHER_ALIAS and SAFEHER_KEY_PASSWORD in your user-level ~/.gradle/gradle.properties with owner-only access. In android/app/build.gradle add the following inside the existing android.signingConfigs block.

```groovy
release {
    storeFile file(SAFEHER_STORE_FILE)
    storePassword SAFEHER_STORE_PASSWORD
    keyAlias SAFEHER_ALIAS
    keyPassword SAFEHER_KEY_PASSWORD
}
```

In buildTypes.release set `signingConfig signingConfigs.release` in place of any debug signing entry. Recheck after regenerating the native project. Run from android

```powershell
.\gradlew.bat assembleRelease
adb devices
adb install -r .\app\build\outputs\apk\release\app-release.apk
```

On macOS/Linux use `./gradlew assembleRelease`. Inspect android/app/build/outputs/apk/release/ and adjust the filename if necessary. Use the SDK build-tools apksigner with `verify --print-certs` and compare the certificate with the intended signing key. To install a downloaded preview use `adb install -r path/to/safeher.apk`. Alternatively open the verified APK on the phone, temporarily allow installation for that source, then revoke that permission. Turn Metro off and cold-launch the preview to confirm standalone operation.

## Demonstration and evaluation

Use a consenting tester's phone only. Never dial emergency services during a demo. Add the tester under Contacts and use **Test SMS**. Cancel SOS before the countdown ends to show the cancellation record. For a complete composer test use an isolated test device, inspect the draft and discard it without sending. Open Map and compare the fix timestamp with device time. Start a one-minute check-in and reopen the app. With a disposable Firebase account, share a live link with a second browser, stop it and confirm the next refresh fails. Delete test records afterwards.

See [Project report](docs/REPORT.md) and [test ledger](docs/TESTING.md).
