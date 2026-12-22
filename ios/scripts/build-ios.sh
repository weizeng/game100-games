#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
IOS="$ROOT/ios"
OUT="$IOS/build"
DERIVED="$OUT/DerivedData"
DIST="$OUT/dist"

cd "$IOS"
swift scripts/make-icon.swift "$IOS/Game100/Assets.xcassets/AppIcon.appiconset/AppIcon.png"
xcodegen generate

mkdir -p "$DIST"

echo "==> 编译 iOS Simulator 版"
xcodebuild \
  -project Game100.xcodeproj \
  -scheme Game100 \
  -configuration Release \
  -destination "generic/platform=iOS Simulator" \
  -derivedDataPath "$DERIVED" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  build

SIM_APP="$(find "$DERIVED/Build/Products/Release-iphonesimulator" -name "Game100.app" -maxdepth 1 | head -1)"
if [[ -z "$SIM_APP" ]]; then
  echo "找不到 Simulator 产物" >&2
  exit 1
fi

SIM_ZIP="$DIST/game100-ios-simulator-6.4.zip"
rm -f "$SIM_ZIP"
ditto -c -k --keepParent "$SIM_APP" "$SIM_ZIP"
echo "Simulator 包：$SIM_ZIP"

echo "==> 编译未签名真机 .app / IPA"
xcodebuild \
  -project Game100.xcodeproj \
  -scheme Game100 \
  -configuration Release \
  -destination "generic/platform=iOS" \
  -derivedDataPath "$DERIVED" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  build

DEVICE_APP="$(find "$DERIVED/Build/Products/Release-iphoneos" -name "Game100.app" -maxdepth 1 | head -1)"
if [[ -z "$DEVICE_APP" ]]; then
  echo "找不到真机产物" >&2
  exit 1
fi

IPA_DIR="$OUT/ipa"
rm -rf "$IPA_DIR"
mkdir -p "$IPA_DIR/Payload"
cp -R "$DEVICE_APP" "$IPA_DIR/Payload/Game100.app"
IPA_PATH="$DIST/game100-ios-unsigned-6.4.ipa"
rm -f "$IPA_PATH"
(cd "$IPA_DIR" && ditto -c -k --keepParent Payload "$IPA_PATH")
echo "未签名 IPA：$IPA_PATH"
echo "说明：这台机器没有 Apple 开发者证书，IPA 不能直接装到未越狱 iPhone；Simulator 包可在本机模拟器运行。"
