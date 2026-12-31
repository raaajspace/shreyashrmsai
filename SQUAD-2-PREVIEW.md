# Shreyas Squad 2.0 — staged test release

## Deployment

Deploy this branch to a temporary Hostinger Node.js app and an isolated test MySQL database first. Do **not** upload only `dist`: the new API lives in the Node server. Build with `npm ci && npm run build`, start with `npm start` (Node 22.18+, recommended 24), and use the existing secure configuration with the staging HTTPS APP_URL. No production configuration or secrets belong in Git.

The additive `hrms_squad_app_state_v2` table is created lazily with the existing workspace key. It holds only new app content and interactions, is independently versioned with atomic compare-and-swap, and never writes the existing HRMS snapshot from app routes. The employee portal's existing profile/requests/payslips flows are unchanged. Keep DB_WORKSPACE_KEY, DATABASE_URL and MYSQL_TABLE unchanged for a reviewed deployment. Back up production prior to any release.

App Management is available to the owner and delegated admins with the new `app.manage` permission. Enable from Roles & Permissions. Set the version as a numeric value (e.g. 2.1) and the APK HTTPS URL. Remote content is rendered in the Android client when it loads the deployed portal.

## Implemented in preview

- Dark branded login, photo hero, personalised greeting, floating animated navigation, existing HRMS tabs, branded native splash.
- App Management: in-app announcements, banners, popups (targeting, start/expiry, recurrence), version/download/release notes/update prompt and posting permission.
- Directory: active employees only, permitted company email and existing WhatsApp fields, profile photos, search, grid/list, company/team/designation/sort and birthday/anniversary markers.
- Feed: text and single compressed image, 24-hour stories, likes, comments, server-saved bookmarks, edit/delete, reports, official pinned posts and moderation.
- Connect preview: opt-in by authorised App Management administrator; one-to-one server-stored text chat with polling, block, sender removal. The preview is **not end-to-end encrypted** and disabled by default. Do not use for sensitive communication or represent it as Signal.
- Life: colleague community requests and responses for blood donation, food, weekends, rides, help and events; close requests, surprise food choices and Google Maps discovery links. Blood requests are visible to authenticated members; do not post patient identifiers or personal medical records.

## Not implemented / release gates

- Firebase Cloud Messaging (background push and delivery receipts) requires a Firebase Android application, configuration and backend credentials. Current announcements are delivered when the app is connected.
- Vetted end-to-end encrypted messaging, group messaging, media/voice messages, calls, real-time socket infrastructure, typing/read receipts, biometric lock and multi-device encryption are not implemented. Do not turn on chat preview for actual confidential communications.
- Video and multi-image uploads, full social sharing and tagged posts, advanced Feed scheduling and media lifecycle are not implemented.
- Live restaurant/weekend recommendation data, verified donor opt-in/matching and structured ride/poll workflows require separate integrations. Current Life features are community request records and discovery links.
- App content is in a bounded JSON store (12 MB), appropriate only for a small preview. A scalable media/object storage service and normalized tables are needed for production. Image uploads limited to 1 MB. Admin records are not delivery audit logs.
- Full mobile-device, accessibility and performance QA, HRMS production regression tests, and approved imagery verification are required. No claims of frame rate or authentication persistence beyond existing server sessions.
- The new APK loads the live HTTPS portal; it shows the redesigned web UI only after the new server and frontend are deployed. Signatures are for test distribution, not Play Store release.

## 2.1 follow-up (supersedes the limitations above where noted)

- New `hrms_squad_media_v2` table stores authenticated image/video attachments separately from legacy HRMS data. Up to six attachments per post, 15 MB each, 500 MB workspace quota. No automatic deletion; review retention and storage before production.
- Feed reactions, replies, employee tags, carousels and scheduled official posts; Life donor opt-in and matching, poll voting, structured rides, and curated recommendations/favorites. Live Places search is optional; configure a restricted server `SQUAD_PLACES_API_KEY` and enable Text Search.
- Admin announcement background push uses FCM HTTP v1, optional `SQUAD_FCM_SERVICE_ACCOUNT_JSON` kept only in Hostinger environment. Delivery counts indicate provider acceptance/failure, not device read receipts. Android standalone build has no Firebase SDK; Firebase flavor requires public Android client identifiers (see android/README.md). Test delivery on real opted-in devices before rollout.
- Device authentication uses Android system biometric/credential prompt when a secure screen lock exists. Re-locks after 60 seconds in background. No custom PIN storage.
- `SQUAD_SECURE_CONNECT_URL` may point to an independently provisioned private Matrix/Element service. This is a link, not embedded encrypted messaging, account provisioning, or SSO. Group chat, encrypted media, calls and multi-device key management require configuring and testing that service. Existing unencrypted text preview remains disabled by default; do not enable it for confidential communication.
- No migration or deployment has been performed. Existing workspace records are not copied or reseeded. Review and validate with a separate staging MySQL database and a test account before production; provider-backed features require configuration and device testing.

## 2.2 design refresh
- Clean logo-based header, notifications with per-device seen badge, accessible hamburger drawer containing HRMS modules and sign-out. No employee identifiers in header.
- New original portrait-led home hero with gradients, personal greeting, profile upload unchanged. New Connect search, quick-start contacts, conversation previews, local unread badges and local pin/archive controls (swipe left to reveal), plus existing authenticated messages.
- Native hardware-accelerated WebView, draw-ready splash dismissal and optional short touch vibration. Lower-cost UI transitions, lazy image decoding and foreground polling with overlapping requests suppressed. Real-device frame pacing has not been benchmarked.
- Read markers and pin/archive settings are browser/device-local, not synchronized. No online presence, mute delivery or end-to-end encryption is implied; optional secure service remains separate.
- No database schema or server-side code changes in 2.2. Test standalone APK requires the updated hosted web build; optional Firebase flavor remains configuration-dependent.

## 3.0 native Android
New Kotlin platform-native employee UI replacing the WebView wrapper; the existing web dashboard and server continue unchanged. Uses authenticated employee endpoints directly, Android Keystore-backed session storage, foreground refresh, native media/document access and hardware-accelerated rendering. See android/README.md for scope, limits and testing. No database migrations or production writes are involved in this change.
