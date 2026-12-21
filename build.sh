#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
node test_prices.js
APP_URL=https://appassets.androidplatform.net
mkdir -p assets
cp app.js index.html manifest.json styles.css assets/
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
mkdir -p classes dex
echo "package nl.budgetkoning.app; final class Config { static final String URL=\"$APP_URL/\"; }" > Config.java
javac -source 8 -target 8 -classpath "$sdk" -d classes MainActivity.java Config.java
d8 --lib "$sdk" --min-api 26 --output dex classes/nl/budgetkoning/app/*.class
aapt2 link -A assets -I "$sdk" --manifest AndroidManifest.xml -o base.apk
(cd dex && zip ../base.apk classes.dex)
zipalign -f 4 base.apk aligned.apk
keytool -genkeypair -alias test -keystore test.jks -storepass android -keypass android -keyalg RSA -validity 365 -dname CN=Budgetkoning
apksigner sign --ks test.jks --ks-pass pass:android --out Budgetkoning.apk aligned.apk
apksigner verify --verbose Budgetkoning.apk
