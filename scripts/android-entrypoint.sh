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

# Apply Barnameh adaptive launcher icon, app name, and Android 13+ notification permissions
chmod +x /app/scripts/apply-android-branding.sh
/app/scripts/apply-android-branding.sh /app/android

echo "==> 4/5 Compiling Android APK via Gradle..."
cd /app/android
./gradlew assembleDebug --no-daemon

echo "==> 5/5 Copying APK to /output/barnameh-debug.apk..."
mkdir -p /output
cp /app/android/app/build/outputs/apk/debug/app-debug.apk /output/barnameh-debug.apk
ls -lh /output/barnameh-debug.apk
echo "✅ Done! Installable APK ready at dist-apk/barnameh-debug.apk"
