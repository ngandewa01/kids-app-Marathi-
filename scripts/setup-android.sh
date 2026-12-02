#!/usr/bin/env bash
# Installs the Android SDK for building the apps in android/. Safe to run again: anything
# already installed is skipped. Run from the repo root:  bash scripts/setup-android.sh
#
# Needs dl.google.com in the environment's allowed hosts (Google's SDK host).
# Accepting the Android SDK license is part of this script; read it before running.
set -euo pipefail

SDK_ROOT="${ANDROID_HOME:-/opt/android-sdk}"
CMDLINE_ZIP="commandlinetools-linux-9862592_latest.zip"   # keep in step with Google's current tools
PLATFORM="android-36"                                       # matches compileSdk in android/app
BUILD_TOOLS="36.0.0"
EXTRA_PACKAGES=("platform-tools")

SDKMANAGER="$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager"

echo "Android SDK root: $SDK_ROOT"
mkdir -p "$SDK_ROOT"

if [ ! -x "$SDKMANAGER" ]; then
  echo "Downloading Android command-line tools..."
  tmp="$(mktemp -d)"
  curl -fsSL --retry 3 -o "$tmp/tools.zip" "https://dl.google.com/android/repository/$CMDLINE_ZIP"
  unzip -q "$tmp/tools.zip" -d "$tmp/unzipped"
  mkdir -p "$SDK_ROOT/cmdline-tools"
  rm -rf "$SDK_ROOT/cmdline-tools/latest"
  mv "$tmp/unzipped/cmdline-tools" "$SDK_ROOT/cmdline-tools/latest"
  rm -rf "$tmp"
fi

echo "Accepting SDK licenses..."
yes | "$SDKMANAGER" --sdk_root="$SDK_ROOT" --licenses > /dev/null 2>&1 || true

echo "Installing packages..."
"$SDKMANAGER" --sdk_root="$SDK_ROOT" "${EXTRA_PACKAGES[@]}" "platforms;$PLATFORM" "build-tools;$BUILD_TOOLS"

echo
echo "Done. To build from a shell, set:"
echo "  export ANDROID_HOME=$SDK_ROOT"
