#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Compose requires the Android Gradle plugin, compiler plugin and AAR resources.
# Use JDK 17 and Gradle 8.9 with Android SDK 35.
GRADLE="${GRADLE_BIN:-gradle}"
"$GRADLE" --no-daemon :app:assembleStandaloneDebug
APK=app/build/outputs/apk/standalone/debug/app-standalone-debug.apk
test -s "$APK"
printf 'APK: %s\n' "$APK"
