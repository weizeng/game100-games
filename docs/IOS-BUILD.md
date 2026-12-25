# 口袋街机 iOS 打包说明

iOS 工程在 `ios/`。它和 Android 一样，是一个原生大厅 + WKWebView 游戏容器：构建时把仓库 `games/` 全部打进 App，离线可玩；联网后可拉 `manifest.json` 下载新游戏，并走同一套 Supabase 排行榜。

## 环境

- macOS + Xcode 16 或更新
- 可选：`xcodegen`（`brew install xcodegen`）

本仓库的 `ios/Game100.xcodeproj` 可由 `xcodegen generate` 重新生成。

## 编译

```bash
cd ios
swift scripts/make-icon.swift Game100/Assets.xcassets/AppIcon.appiconset/AppIcon.png
xcodegen generate
xcodebuild -project Game100.xcodeproj -scheme Game100 -configuration Release \
  -destination 'generic/platform=iOS Simulator' \
  CODE_SIGNING_ALLOWED=NO build
```

一键产出 Simulator zip 与未签名 IPA：

```bash
zsh ios/scripts/build-ios.sh
```

产物在 `ios/build/dist/`：

- `game100-ios-simulator-6.4.zip`：模拟器 `.app`
- `game100-ios-unsigned-6.4.ipa`：真机未签名包

## 签名与上架

当前环境没有 Apple Developer 证书，所以只能打出模拟器包和未签名 IPA。要装到真机、TestFlight 或 App Store，需要：

1. 用 Apple Developer 账号在 Xcode 里打开 `ios/Game100.xcodeproj`
2. 给 target `Game100` 选 Team，打开 Automatically manage signing
3. Archive 后上传 App Store Connect

Bundle ID 默认 `com.game100.center`，版本号与 Android 对齐为 `6.4`（build 48）。

## 和 Android 的对应关系

| 能力 | iOS |
| --- | --- |
| 内置全部 `games/` | 是，作为 App 资源 `games/` |
| 大厅 / 搜索 / 分类 / 出品方 | 是，四 Tab 对齐 Android：发现 / 找游戏 / 专题 / 我的 |
| WKWebView 离线玩 | 是 |
| `window.NativeBridge` 震动、报分、退出 | 是 |
| 收藏、最近玩、本机最高分 | 是 |
| 全服排行榜 | 是（anon key） |
| 自更新 IPA | 否（iOS 不允许 App 自己装安装包） |
