# Shreyas Squad — Android test app

Employee portal: https://hrms.shreyasops.com/employee
Application ID: com.shreyasgroup.squad
Android 10+ (API 29), target API 35; version 2.0-test.

## What it does
Native Kotlin Activity with Android WebView. Loads the live HTTPS employee portal, reuses server session cookies and web storage (session expiration remains server-controlled), retains no separate employee passwords, allows secure portal camera access on permission, offers native file selection and camera capture for capture-enabled image inputs, handles same-origin downloads and up to 20 MB blob downloads, responds to connectivity loss with a retry screen, and handles native Back navigation. Screenshots and recent-app previews are blocked to protect HR records. Downloaded files can be found in Downloads/Shreyas Squad; camera captures may appear in Pictures/Shreyas Squad.

No server, GitHub, database or HRMS records were changed. The existing publicly served Shreyas Squad wordmark is reused.

## Build
Open the folder in Android Studio with SDK 35 and JDK 17, then select assembleDebug. The Gradle build configuration is provided; dependency resolution was unavailable during the work.

The alternative `build-standalone.sh` compiles resources with AAPT2, Kotlin with Kotlin 1.9.23 (bundled in Gradle 8.9), dexes via D8, zipaligns and signs with apksigner. Requires Android SDK platform 35, build-tools 35, Gradle 8.9's lib folder, Java, Python 3, zip and keytool. Set ANDROID_HOME, ANDROID_BUILD_TOOLS, KOTLIN_LIB_DIR and TEST_KEYSTORE to appropriate local paths. This is a test signing configuration; retain your own signing key for future releases. The test private signing key is not included.

## Device test checklist
Use a test employee account, not a real payroll record for any write tests.
1. Install the APK on Android 10+ and open the app.
2. Confirm the branded splash, employee login page and portrait layout.
3. Sign in, close and reopen; verify login remains when the server session is valid. Sign out and confirm the session is terminated.
4. Open a payslip or document and verify the downloaded content and filename.
5. Use any photo/file upload field, grant camera permission when requested, and confirm upload with a test file only.
6. Toggle airplane mode, check the no-internet screen, reconnect and retry.
7. Confirm Android Back navigates through web history (when present), and prompts on exit.
8. Confirm external links do not load in the internal WebView.
9. Verify behavior on both older and current Android versions.

Device/emulator and authenticated scenarios have not been run in the build environment.

## 2.0 test release
This build uses a dark branded splash, the same Android package and test signing key, and identifies itself as ShreyasSquad/2.0-test in the user agent. It loads the live Hostinger portal, so the web dashboard and employee UI changes require deploying the companion web release first. FCM, biometric lock and encrypted messaging are not included.

## 2.1 test build

The test build additionally uses Android system biometric/device credentials (if a secure screen lock exists) on launch and after a minute in background. Use `assembleStandaloneDebug` for a dependency-free push-disabled variant. Use `assembleFirebaseDebug` for optional FCM; provide Gradle properties `SQUAD_FIREBASE_APPLICATION_ID`, `SQUAD_FIREBASE_API_KEY`, `SQUAD_FIREBASE_PROJECT_ID`, `SQUAD_FIREBASE_SENDER_ID` from the Firebase Android app configuration, never private server credentials. Configure the server FCM service account separately. The Firebase variant and actual delivery require real device testing. The native wrapper requires the corresponding server release for web features.

## 2.2
Version code 4, native hardware acceleration explicitly enabled, smoother first paint and touch vibration support. 60/90/120 Hz timing remains managed by Android/system WebView. Web UI ships from the server, so deploy the 2.2 web release to see the layout changes. No performance claims are made without physical-device testing.

## 3.0 native Android test release
The employee app no longer instantiates a WebView. It uses Kotlin and Android SDK native Views, native dialogs, scroll containers, hardware acceleration, platform image/video/PDF APIs, the system camera and document picker. Native Views were chosen for this verified standalone build to avoid introducing an untested dependency stack. A future Jetpack Compose migration remains possible without changing the APIs.
- All employee operations use the existing HTTPS /api/employee endpoints with the server's existing employee session cookie, CSRF header and origin. The app never connects directly to MySQL, contains no database credentials, and does not change server schemas.
- The opaque session token is encrypted using Android Keystore AES-GCM. No employee passwords or HR record snapshots are saved to preferences. Employee data is in memory only; temporary document/video previews are private app-cache files and are removed after use/startup. Exports are user-directed through the system document picker.
- App refreshes in foreground, with no speculative/offline writes. Native image decoding uses background workers and a size-bounded memory cache. No background sync or offline HR data store is included in this build.
- Home, directory (search/grid/list/filter/sort), Connect (existing server chat, not E2EE), Feed (media uploads, video, reactions, comments), Life (requests, matching, polls, rides, recommendations), notifications, profile, documents/assets, payslips, insurance, bank requests, leave, reimbursements and team requests use existing employee APIs. PDF payslip is a native summary, not an identical replica of the dashboard print template. Document PDF preview shows the first page; download provides the original file.
- Optional Firebase source flavor is included; Firebase project configuration, delivery and Android device QA are required. Standalone APK has no background FCM delivery. Secure messaging/calls require a configured external secure communication service. Pin/archive and notification read markers are local to this device. No Signal-like encryption, presence, or calling implementation is claimed.
- Test version 3.0-native-test / code 5; existing package and same test signing key as 2.2 if available. Physical Android device tests and measured performance are required before production rollout.

## 3.1 Compose test
The shell, photo hero, notification stack and Feed use Jetpack Compose. Existing
Directory, Connect, Life and HR services are hosted as native Android Views
inside the Compose shell for compatibility; they do not use a WebView.
The existing employee authentication and API origin are unchanged. No SQL
migration is required; the backend stores new inbox receipts/follow lists/poll
metadata in the existing separate Squad snapshot using its compare-and-swap
write path. Deploy the PR's backend before testing cross-device notifications.

Run `gradle :app:assembleStandaloneDebug` from this directory using JDK 17,
Gradle 8.9 and Android SDK 35. The PR workflow builds and uploads a
debug-signed APK; a CI-generated debug key is different from the prior
locally signed APK unless explicitly configured. Do not uninstall an existing
app without understanding that its device-local session/preferences will be lost.
Firebase background delivery requires the existing Firebase flavor configuration.
