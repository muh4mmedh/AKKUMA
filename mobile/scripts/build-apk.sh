#!/usr/bin/env bash
# Build a signed debug APK for one of the mobile apps.
#   mobile/scripts/build-apk.sh gridcraft     # or: wordcraft
# Needs: Android SDK (build-tools 35, platform 35), NDK 27, cargo-ndk, Rust android targets.
# ABIS defaults to "arm64-v8a x86_64" (real phones + emulators).
set -euo pipefail
APP="${1:?usage: build-apk.sh gridcraft|wordcraft}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
CRATE="$HERE/$APP-android"
[ -d "$CRATE" ] || { echo "no such app: $APP" >&2; exit 1; }
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
export ANDROID_NDK_HOME="${ANDROID_NDK_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* | sort -V | tail -1)}"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
PLATFORM="$(ls -d "$ANDROID_HOME"/platforms/android-* | sort -V | tail -1)"
ABIS="${ABIS:-arm64-v8a x86_64}"
OUT="$HERE/dist"; WORK="$CRATE/target/apk"
rm -rf "$WORK"; mkdir -p "$WORK/lib" "$OUT"

cd "$CRATE"
args=(); for a in $ABIS; do args+=(-t "$a"); done
cargo ndk "${args[@]}" -P 26 -o "$WORK/lib" build --release --lib

"$BT/aapt2" compile --dir "$CRATE/android/res" -o "$WORK/res.zip"
"$BT/aapt2" link -o "$WORK/base.apk" -I "$PLATFORM/android.jar" \
  --manifest "$CRATE/android/AndroidManifest.xml" "$WORK/res.zip" --auto-add-overlay
(cd "$WORK" && zip -qr base.apk lib)
"$BT/zipalign" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"

KS="${KEYSTORE:-$HERE/debug.keystore}"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --out "$OUT/$APP-mobile.apk" "$WORK/aligned.apk"
"$BT/apksigner" verify "$OUT/$APP-mobile.apk"
ls -lh "$OUT/$APP-mobile.apk"
