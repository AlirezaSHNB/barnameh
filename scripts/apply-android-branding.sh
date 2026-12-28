#!/usr/bin/env bash
set -euo pipefail

ANDROID_DIR="${1:-android}"
RES_DIR="$ANDROID_DIR/app/src/main/res"
MANIFEST="$ANDROID_DIR/app/src/main/AndroidManifest.xml"
STRINGS="$RES_DIR/values/strings.xml"

echo "==> Applying Barnameh branding & adaptive launcher icon to $ANDROID_DIR..."

# 1. Android 13+ notification permissions
if [ -f "$MANIFEST" ] && ! grep -q "POST_NOTIFICATIONS" "$MANIFEST"; then
  sed -i 's|<application|<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />\n    <application|' "$MANIFEST"
fi

# 2. App display name -> Barnameh
if [ -f "$STRINGS" ]; then
  sed -i 's|<string name="app_name">.*</string>|<string name="app_name">Barnameh</string>|' "$STRINGS"
  sed -i 's|<string name="title_activity_main">.*</string>|<string name="title_activity_main">Barnameh</string>|' "$STRINGS"
fi

# 3. Remove Capacitor default foreground/background vector overrides if present
rm -f "$RES_DIR/drawable-v24/ic_launcher_foreground.xml"
rm -f "$RES_DIR/drawable/ic_launcher_foreground.xml"
rm -f "$RES_DIR/drawable/ic_launcher_background.xml"
rm -f "$RES_DIR/mipmap-anydpi-v26/ic_launcher.xml"
rm -f "$RES_DIR/mipmap-anydpi-v26/ic_launcher_round.xml"

mkdir -p "$RES_DIR/drawable" "$RES_DIR/mipmap-anydpi-v26"

# 4. Crisp ocean-to-cyan gradient background drawable
cat > "$RES_DIR/drawable/ic_launcher_background.xml" <<'EOF'
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:type="linear"
        android:angle="315"
        android:startColor="#0F172A"
        android:centerColor="#1D4ED8"
        android:endColor="#06B6D4" />
</shape>
EOF

# 5. Minimal geometric Barnameh "B" foreground vector (centered inside 108dp adaptive safe zone)
cat > "$RES_DIR/drawable/ic_launcher_foreground.xml" <<'EOF'
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:translateX="19"
        android:translateY="19"
        android:scaleX="0.1367"
        android:scaleY="0.1367">
        <path
            android:pathData="M174,140 V372 M174,140 H266 C312,140 342,166 342,204 C342,238 318,256 286,260 C326,266 354,288 354,326 C354,358 324,372 274,372 H174"
            android:strokeColor="#FFFFFF"
            android:strokeWidth="42"
            android:strokeLineCap="round"
            android:strokeLineJoin="round" />
        <path
            android:pathData="M174,234 A22,22 0 1,1 173.99,234 Z"
            android:fillColor="#67E8F9" />
    </group>
</vector>
EOF

# 6. Adaptive launcher icon XMLs (with Android 13+ monochrome support)
cat > "$RES_DIR/mipmap-anydpi-v26/ic_launcher.xml" <<'EOF'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
EOF

cp "$RES_DIR/mipmap-anydpi-v26/ic_launcher.xml" "$RES_DIR/mipmap-anydpi-v26/ic_launcher_round.xml"
echo "✅ Barnameh Android icon & app name applied."
