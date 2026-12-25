# Muse 上架交接 · Canyon Runway 和口袋游戏

请从 GitHub 最新的 `main` 取源码，确认 `games/zipcanyon/meta.json` 是 v13。Muse 负责打包、准备后台草稿、完成平台预览，并在账号持有人确认声明后提交审核。CrazyGames 上架单款英文游戏，Google Play 先走安卓合集内测。

封面和试玩视频在本地 `.artifacts/crazygames/canyon-runway/media/`。若 Muse 在另一台机器操作，请从本地交付目录取得这五个文件。英文版构建可从 `main` 重建。

## 1. CrazyGames 英文版

1. 在仓库根目录执行 `node scripts/build-crazygames.cjs`。导出入口是 `.artifacts/crazygames/canyon-runway/game/index.html`，页面标题为 `Canyon Runway`，语言为 `en`。
2. 将导出的 `index.html` 压成 `canyon-runway-crazygames-v13.zip`。ZIP 根目录直接放 `index.html`。解压复核文件与已验证导出一致。
3. 在 CrazyGames 草稿中上传游戏 ZIP，并按对应位置上传下面五个素材。英文标题、简介和操作说明见 [CrazyGames 上传资料](crazygames-canyon-runway.md)。

| 文件 | 规格 |
| --- | --- |
| `cover-landscape.jpg` | 1920×1080 横图 |
| `cover-portrait.jpg` | 800×1200 竖图 |
| `cover-square.jpg` | 800×800 方图 |
| `preview-landscape.mp4` | 1920×1080 无声试玩 |
| `preview-portrait.mp4` | 1080×1620 无声试玩 |

发布前用 Chrome 打开解包后的英文 HTML，验收开始、Space 起跳、按住滑翔、暂停和重试。仓库有 `node scripts/check-crazygames.cjs` 可复跑 800×450 桌面 iframe 和手机触控检查。CrazyGames 门户的正式送审在 1 月 10 日恢复。Muse 可先准备草稿，待另一位试玩者完整试玩、账号持有人核对分发权后，再确认后台声明。 [提交后台](https://developer.crazygames.com/submit)

## 2. Google Play 合集内测包

Play Console 的 `com.game100.center` 已查到可用。创建表单已填「口袋游戏」，类别已选 Game，仍待账号持有人确认声明并创建。候选 App 版本为 `6.5`、`versionCode 49`，打包前与最新 App Release 和 Play Console 已用版本号核对。沿用 `play` flavor 和 API 36。Play 包内包含游戏100合集及《峡谷滑索》中文 v13。

Android 环境需要 JDK 17、Gradle Wrapper 和 Android SDK 36。本机已找到 SDK 路径 `E:\android-sdk`。在 `android/` 中运行：

```powershell
.\gradlew.bat bundlePlayRelease testPlayReleaseUnitTest -Pgame100.versionCode=49 -Pgame100.versionName=6.5
```

- AAB 原始输出在 `android/app/build/outputs/bundle/playRelease/app-play-release.aab`。签名通过后交付 `game100-play-6.5.aab`，一起附包名、版本号、目标 API、上传证书 SHA-256 和单测结果。
- 使用账号持有人确认的 Play 上传密钥通过项目已有签名参数配置。需要同包名跨官网 APK 和 Play 覆盖升级时，先由账号持有人核对现有发行 APK 的**应用签名**证书与 Play App Signing 的选择。密钥和密码通过本机安全配置输入。若上传密钥未就绪，产物标为 unsigned，并在交接中明确需要签名。 [Android 应用签名](https://developer.android.com/studio/publish/app-signing) · [仓库打包说明](ANDROID-BUILD-FOR-MUSE.md)
- 用 `bundletool validate` 校验 AAB，再检查 base manifest 的 `com.game100.center`、`targetSdkVersion=36` 和构建版本，确认商店包没有 `REQUEST_INSTALL_PACKAGES`。用 `jarsigner -verify` 核实上传签名。测试首启、离线启动内置游戏、排行榜和反馈入口、以及商店更新入口。 [Play 构建和发布流程](PUBLISHING.md)

账号持有人在 [Play Console](https://play.google.com/console/) 确认 **Game / Free**、默认语言和相关声明，点击 **Create app**。条目创建后，Muse 在 **Test and release → Internal testing** 上传签名 AAB，添加测试员并交付测试链接。正式提审前补齐商店图文、有效隐私政策、数据安全、年龄与内容分级，以及 Dashboard 要求的账号和测试事项。 [Google Play 提审说明](https://support.google.com/googleplay/android-developer/answer/9859455)

## 发布边界

打包结果放在交付目录。仓库根目录各游戏 ZIP 和 `manifest.json` 由现有 Actions 生成。工作区的 `android/` 工程、keystore 和 `build-apk.yml` 按现有仓库规则管理。正式提交和发布由各渠道后台负责人操作。
