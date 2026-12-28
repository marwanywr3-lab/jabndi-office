#!/bin/bash
# Builds and signs the APK. build.sh <out.apk> [debug]
set -e
cd "$(dirname "$0")"; OUT=$(readlink -f "$1"); W=$(mktemp -d); AJ=/usr/lib/android-sdk/platforms/android-23/android.jar
mkdir -p $W/gen $W/cls $W/assets; cp -r www $W/assets/
aapt package -f -m -J $W/gen -M AndroidManifest.xml -S res -I $AJ ${2:+--debug-mode}
javac -nowarn -source 8 -target 8 -bootclasspath $AJ -d $W/cls $(find java $W/gen -name '*.java') 2>&1 | grep -vE "warning|Note|Picked|^$" || true
[ -f $W/cls/com/marwanbarbood/jabndi/hanko/MainActivity.class ]
dalvik-exchange --dex --min-sdk-version=26 --output=$W/classes.dex $W/cls 2>&1 | grep -v Picked || true
aapt package -f -M AndroidManifest.xml -S res -A $W/assets -I $AJ -F $W/raw.apk ${2:+--debug-mode} -0 wasm
(cd $W && zip -qj raw.apk classes.dex); zipalign -f -p 4 $W/raw.apk $W/al.apk
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS" --min-sdk-version 26 --out "$OUT" $W/al.apk 2>&1 | grep -v Picked || true
apksigner verify --min-sdk-version 26 "$OUT" 2>&1 | grep -v Picked || true
ls -la "$OUT"
