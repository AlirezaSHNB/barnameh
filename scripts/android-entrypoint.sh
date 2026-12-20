#!/usr/bin/env bash
set -euo pipefail

export CI=true
export CAPACITOR_TELEMETRY=off

echo "==> 1/5 Running unit tests..."
npm run test

echo "==> 2/5 Building web bundle..."
npm run build

echo "==> 3/5 Preparing Capacitor Android project..."
npx cap telemetry off || true
if [ ! -d "/app/android" ]; then
  npx cap add android
fi
npx cap sync android

# Ensure Android 13+ notification permissions & Persian app name are present
MANIFEST="/app/android/app/src/main/AndroidManifest.xml"
if ! grep -q "POST_NOTIFICATIONS" "$MANIFEST"; then
  sed -i 's|<application|<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />\n    <application|' "$MANIFEST"
fi

STRINGS="/app/android/app/src/main/res/values/strings.xml"
if [ -f "$STRINGS" ]; then
  sed -i 's|<string name="app_name">.*</string>|<string name="app_name">برنامه</string>|' "$STRINGS"
  sed -i 's|<string name="title_activity_main">.*</string>|<string name="title_activity_main">برنامه</string>|' "$STRINGS"
fi

echo "==> 4/5 Compiling Android APK via Gradle..."
cd /app/android
./gradlew assembleDebug --no-daemon

echo "==> 5/5 Copying APK to /output/barnameh-debug.apk..."
mkdir -p /output
cp /app/android/app/build/outputs/apk/debug/app-debug.apk /output/barnameh-debug.apk
ls -lh /output/barnameh-debug.apk
echo "✅ Done! Installable APK ready at dist-apk/barnameh-debug.apk"
