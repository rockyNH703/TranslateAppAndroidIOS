#!/usr/bin/env bash
# Builds the Android release APK inside WSL2 (Linux). On Windows, React Native's native build writes object paths longer
# than 260 characters, which fails without the admin-only LongPathsEnabled setting; Linux has no such limit.
#
# Self-contained: JDK, Node, Android SDK/NDK and Gradle caches live in $TOOLS_DIR (default /opt/translate-build); nothing
# is installed system-wide. Downloads are checksum-verified. The build uses a fresh clone of the committed code, so local
# files that are not in git (.env, notes, keys) never reach the build.
#
# From Windows:  wsl -d Ubuntu-24.04 -- bash /mnt/f/TranslateAppAndroidIOS/scripts/build-android-wsl.sh
# Options (environment): ARCHS (default all four ABIs), EXPO_PUBLIC_API_BASE_URL (gateway URL; unset = demo build),
#                        TOOLS_DIR, OUT_DIR.
# The APK is signed with the public debug keystore: for your own test devices only. Store builds: EAS (see README).
set -euo pipefail

REPO="${REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
TOOLS_DIR="${TOOLS_DIR:-/opt/translate-build}"
OUT_DIR="${OUT_DIR:-$REPO/build-output}"
ARCHS="${ARCHS:-armeabi-v7a,arm64-v8a,x86,x86_64}"
NODE_VERSION=24.19.0
JDK_MAJOR=17
ANDROID_PACKAGES=("platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1")

for tool in curl tar xz python3 git sha256sum sha1sum; do
  command -v "$tool" >/dev/null || { echo "Missing required command: $tool" >&2; exit 1; }
done

DL="$TOOLS_DIR/downloads"
SDK="$TOOLS_DIR/android-sdk"
mkdir -p "$DL" "$SDK" "$OUT_DIR"

# download <url> <file> <algorithm: sha256|sha1> <expected digest>
download() {
  local url="$1" file="$2" algo="$3" digest="$4"
  if [ ! -f "$DL/$file" ]; then
    curl -fL --retry 3 -o "$DL/$file.part" "$url"
    mv "$DL/$file.part" "$DL/$file"
  fi
  echo "$digest  $DL/$file" | "${algo}sum" -c - >/dev/null || { echo "Checksum mismatch: $file" >&2; rm -f "$DL/$file"; exit 1; }
}

# --- Node -------------------------------------------------------------------------------------------------------------
NODE_DIR="$TOOLS_DIR/node-v$NODE_VERSION-linux-x64"
if [ ! -x "$NODE_DIR/bin/node" ]; then
  node_file="node-v$NODE_VERSION-linux-x64.tar.xz"
  node_sum=$(curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" | awk -v f="$node_file" '$2 == f {print $1}')
  download "https://nodejs.org/dist/v$NODE_VERSION/$node_file" "$node_file" sha256 "$node_sum"
  tar -xJf "$DL/$node_file" -C "$TOOLS_DIR"
fi

# --- JDK (Eclipse Temurin) ----------------------------------------------------------------------------------------------
JDK_DIR="$TOOLS_DIR/jdk$JDK_MAJOR"
if [ ! -x "$JDK_DIR/bin/java" ]; then
  read -r jdk_url jdk_sum < <(curl -fsSL \
    "https://api.adoptium.net/v3/assets/latest/$JDK_MAJOR/hotspot?architecture=x64&image_type=jdk&os=linux&vendor=eclipse" |
    python3 -c 'import json,sys; p=json.load(sys.stdin)[0]["binary"]["package"]; print(p["link"], p["checksum"])')
  download "$jdk_url" "jdk$JDK_MAJOR.tar.gz" sha256 "$jdk_sum"
  mkdir -p "$JDK_DIR"
  tar -xzf "$DL/jdk$JDK_MAJOR.tar.gz" -C "$JDK_DIR" --strip-components=1
fi

# --- Android command-line tools, SDK packages -------------------------------------------------------------------------
SDKMANAGER="$SDK/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "$SDKMANAGER" ]; then
  read -r tools_url tools_sum < <(curl -fsSL "https://dl.google.com/android/repository/repository2-3.xml" | python3 -c '
import sys, xml.etree.ElementTree as ET
root = ET.parse(sys.stdin).getroot()
for pkg in root.iter("remotePackage"):
    if pkg.get("path") != "cmdline-tools;latest":
        continue
    for archive in pkg.iter("archive"):
        if archive.findtext("host-os") == "linux":
            complete = archive.find("complete")
            print("https://dl.google.com/android/repository/" + complete.findtext("url"), complete.findtext("checksum"))
            sys.exit(0)
sys.exit("cmdline-tools;latest for linux not found")')
  download "$tools_url" cmdline-tools.zip sha1 "$tools_sum"
  rm -rf "$SDK/cmdline-tools"
  mkdir -p "$SDK/cmdline-tools"
  python3 -m zipfile -e "$DL/cmdline-tools.zip" "$SDK/cmdline-tools"
  mv "$SDK/cmdline-tools/cmdline-tools" "$SDK/cmdline-tools/latest"
  chmod +x "$SDK/cmdline-tools/latest/bin/"*
fi

export JAVA_HOME="$JDK_DIR"
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK"
export GRADLE_USER_HOME="$TOOLS_DIR/gradle-home"
export npm_config_cache="$TOOLS_DIR/npm-cache"
export PATH="$NODE_DIR/bin:$JAVA_HOME/bin:$SDK/platform-tools:$PATH"

# Older tools need the licences accepted; newer ones say the option is no longer needed and exit before reading.
(yes 2>/dev/null | "$SDKMANAGER" --sdk_root="$SDK" --licenses >/dev/null 2>&1) || true
"$SDKMANAGER" --sdk_root="$SDK" --install "${ANDROID_PACKAGES[@]}"

# --- Build from a clean clone of the committed code -----------------------------------------------------------------------
APP="$TOOLS_DIR/work/app"
rm -rf "$APP"
git -c safe.directory='*' clone --quiet "$REPO" "$APP"
COMMIT=$(git -C "$APP" rev-parse --short HEAD)
cd "$APP"
npm ci --no-audit --no-fund
npx expo prebuild --platform android --clean --no-install
cd android
# Bounded parallelism: an unbounded native build exhausted the PC's memory (WSL shares it with Windows).
./gradlew assembleRelease --no-daemon --console=plain --max-workers="${GRADLE_WORKERS:-4}" \
  -PreactNativeArchitectures="$ARCHS"

VERSION=$(node -p 'require("../package.json").version')
APK="$OUT_DIR/translate-$VERSION-$COMMIT-release.apk"
cp app/build/outputs/apk/release/app-release.apk "$APK"
sha256sum "$APK" | tee "$APK.sha256"
echo "Built $APK"
