#!/usr/bin/env bash
set -euo pipefail

# One-command repeatable build for Barnameh Android APK inside Docker
cd "$(dirname "$0")"
mkdir -p dist-apk

echo "Building Barnameh Android APK inside Docker..."
docker compose --profile android build android-builder
docker compose --profile android run --rm android-builder

echo ""
echo "APK is ready at: $(pwd)/dist-apk/barnameh-debug.apk"
