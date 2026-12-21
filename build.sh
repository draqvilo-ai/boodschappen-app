#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
node test_prices.js
APP_URL=https://appassets.androidplatform.net
mkdir -p assets
curl -fsSL --retry 2 https://registry.npmjs.org/@zxing/library/-/library-0.21.3.tgz -o zxing.tgz
tar -xzf zxing.tgz package/umd/index.min.js
cp package/umd/index.min.js assets/scanner.js
curl -fsSL https://www.apache.org/licenses/LICENSE-2.0.txt -o assets/LICENSE-ZXing.txt
cp app.js index.html manifest.json styles.css assets/
sed -i 's|<script src="/app.js"|<script src="/scanner.js" defer></script><script src="/app.js"|' assets/index.html
npm install --ignore-scripts --no-save playwright-core@1.55.0
node test_ui.cjs
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
mkdir -p classes dex
echo "package nl.budgetkoning.app; final class Config { static final String URL=\"$APP_URL/\"; }" > Config.java
javac -source 8 -target 8 -classpath "$sdk" -d classes MainActivity.java Config.java
d8 --lib "$sdk" --min-api 26 --output dex classes/nl/budgetkoning/app/*.class
mkdir -p res/drawable
cp crown.xml res/drawable/
aapt2 compile --dir res -o compiled.zip
aapt2 link compiled.zip -A assets -I "$sdk" --manifest AndroidManifest.xml -o base.apk
(cd dex && zip ../base.apk classes.dex)
zipalign -f 4 base.apk aligned.apk
keytool -genkeypair -alias test -keystore test.jks -storepass android -keypass android -keyalg RSA -validity 365 -dname CN=Budgetkoning
apksigner sign --ks test.jks --ks-pass pass:android --out Budgetkoning.apk aligned.apk
apksigner verify --verbose Budgetkoning.apk
