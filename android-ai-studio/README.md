# Shreyas Squad — AI Studio native Android
This is the supplied AI Studio Kotlin/Compose project, aligned with the HRMS web/backend.
Open this directory in Android Studio or import it into AI Studio. The original
android/ project is retained for reference; this is the recommended source for
the uploaded app's application ID. Keep the app's existing upload signing key.
SDK 37, Gradle 9.3.1 and the versions in gradle/libs.versions.toml are required.
AI Studio signing config is retained; for local debug, supply your local debug
keystore (not committed), or use Android Studio's default debug signing.
No Gemini API key, Firebase service account or database credentials are needed.
No APK generated. Native build/device validation requires Android SDK and Gradle
dependencies, which are unavailable in the current development environment.
See ../docs/SHREYAS-SQUAD-API.txt (including section 21).
