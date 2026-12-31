#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p app/src/main/res/drawable-nodpi
if [ -f ../src/assets/logos/shreyas_squad_logo.png ]; then cp ../src/assets/logos/shreyas_squad_logo.png app/src/main/res/drawable-nodpi/squad_wordmark.png; fi
SDK="${ANDROID_HOME:-/tmp/shreyas-sdk}"
BT="${ANDROID_BUILD_TOOLS:-$SDK/build-tools/android-15}"
if [ ! -x "$BT/aapt2" ]; then BT="$SDK/build-tools/35.0.0"; fi
JAR="$SDK/platforms/android-35/android.jar"
KL="${KOTLIN_LIB_DIR:-/tmp/gradle-8.9/lib}"
KSTD="$KL/kotlin-stdlib-1.9.23.jar"
B=standalone-build
rm -rf "$B"
mkdir -p "$B"/{gen,java,kotlin,dex}
"$BT/aapt2" compile --dir app/src/main/res -o "$B/resources.zip"
"$BT/aapt2" link -I "$JAR" --manifest app/src/main/AndroidManifest.xml --java "$B/gen" --min-sdk-version 29 --target-sdk-version 35 -o "$B/resources.apk" "$B/resources.zip"
python3 - "$B" <<'PYR'
import re, pathlib, sys
base=pathlib.Path(sys.argv[1])
src=(base/'gen/com/shreyasgroup/squad/R.java').read_text()
out=['package com.shreyasgroup.squad','object R {']
for group, body in re.findall(r'public static final class (\w+) \{(.*?)\}',src,re.S):
    out.append('object '+group+' {')
    for name,value in re.findall(r'public static final int (\w+)=(0x[0-9a-fA-F]+);',body): out.append('const val '+name+' = '+value)
    out.append('}')
out.append('}')
(base/'gen/R.kt').write_text('\n'.join(out))
PYR
java -cp "$KL/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -jvm-target 1.8 -classpath "$JAR:$KSTD" -d "$B/kotlin" $(find app/src/main/java -name '*.kt') "$B/gen/R.kt"
(cd "$B/kotlin" && zip -qr ../classes.jar .)
"$BT/d8" --release --min-api 29 --lib "$JAR" --output "$B/dex" "$B/classes.jar" "$KSTD"
cp "$B/resources.apk" "$B/unsigned.apk"
(cd "$B/dex" && zip -q -j ../unsigned.apk classes*.dex)
"$BT/zipalign" -f -p 4 "$B/unsigned.apk" "$B/aligned.apk"
KEY="${TEST_KEYSTORE:-$HOME/.android/shreyas-squad-test.keystore}"
mkdir -p "$(dirname "$KEY")"
if [ ! -f "$KEY" ]; then keytool -genkeypair -keystore "$KEY" -storepass android -keypass android -alias shreyas-test -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Shreyas Squad Test,O=Shreyas Group,C=IN"; fi
"$BT/apksigner" sign --ks "$KEY" --ks-pass pass:android --key-pass pass:android --ks-key-alias shreyas-test --out "$B/Shreyas-Squad-Test.apk" "$B/aligned.apk"
"$BT/apksigner" verify --verbose --print-certs "$B/Shreyas-Squad-Test.apk"
"$BT/zipalign" -c -v 4 "$B/Shreyas-Squad-Test.apk" | tail -3
"$BT/aapt2" dump badging "$B/Shreyas-Squad-Test.apk" | head -15
