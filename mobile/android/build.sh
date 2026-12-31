#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Build Scottish Mines for Android: cd mobile/android && nix-shell sdk.nix --run ./build.sh
# Makes build/ScottishMines.apk, signed with release.keystore.
# Keep release.keystore and its password file safe (they are not in git):
# phones only accept updates signed with the same key.
set -euo pipefail
cd "$(dirname "$0")"
BT=$ANDROID_HOME/build-tools/35.0.0
JAR=$ANDROID_HOME/platforms/android-35/android.jar
VERSION_NAME=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' ../../windows/app/package.json)
VERSION_CODE=$(echo "$VERSION_NAME" | awk -F. '{print $1*10000+$2*100+$3}')
rm -rf build && mkdir -p build/gen build/classes build/dex build/assets build/lib
cp -rL ../../www build/assets/www
../../tools/get_voices.sh android build/get
mv build/get/voices build/assets/voices
cp ../../LICENSE ../../VOICES.md build/assets/
for abi in arm64-v8a armeabi-v7a x86_64; do cp -r build/get/engine/jni/$abi build/lib/; done
# Nothing may be missing.
for f in www/index.html www/app.js www/voice.js www/keep.js www/scene.js voices/narrator/voice.onnx voices/man/voice.onnx voices/espeak-ng-data/en_dict; do [ -s "build/assets/$f" ] || { echo "MISSING: $f"; exit 1; }; done
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml --java build/gen -A build/assets -0 .onnx \
  --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  -o build/unsigned.apk build/res.zip
javac -nowarn --release 8 -encoding UTF-8 -classpath "$JAR:build/get/engine/classes.jar:build/get/engine/kotlin-stdlib.jar" \
  -d build/classes $(find src build/gen -name '*.java')
# The voice engine is called from its own native code, so nothing in it may be renamed or left out.
"$BT/d8" --release --min-api 26 --lib "$JAR" --output build/dex \
  $(find build/classes -name '*.class') build/get/engine/classes.jar build/get/engine/kotlin-stdlib.jar
(cd build/dex && zip -q ../unsigned.apk classes*.dex)
(cd build && zip -qr unsigned.apk lib)
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
if [ ! -f release.keystore ]; then
  PASS=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')
  (umask 077; echo "$PASS" > release.keystore.password)
  keytool -genkeypair -keystore release.keystore -storepass:file release.keystore.password -keypass:file release.keystore.password \
    -alias thistlekeep -keyalg RSA -keysize 3072 -validity 10000 \
    -dname "CN=Scottish Mines" >/dev/null 2>&1
  chmod 600 release.keystore
fi
"$BT/apksigner" sign --ks release.keystore --ks-key-alias thistlekeep \
  --ks-pass file:release.keystore.password --out build/ScottishMines.apk build/aligned.apk
"$BT/apksigner" verify build/ScottishMines.apk
ls -l build/ScottishMines.apk
