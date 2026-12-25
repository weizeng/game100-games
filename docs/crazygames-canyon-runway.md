# Canyon Runway · CrazyGames 交接

提交目标为 CrazyGames Basic Launch。源码是《峡谷滑索》v13，开发者后台对新开发者的送审暂停至 1 月 10 日，暂停期间可准备草稿。 [CrazyGames 开发者后台](https://developer.crazygames.com/games) · [上线流程](https://docs.crazygames.com/)

## Grok 打包，Muse 上传

| 用途 | 文件 |
| --- | --- |
| 游戏构建 | `canyon-runway-crazygames-v13.zip`，根目录是 `index.html` |
| 横封面 1920×1080 | `media/cover-landscape.jpg` |
| 竖封面 800×1200 | `media/cover-portrait.jpg` |
| 方封面 800×800 | `media/cover-square.jpg` |
| 横版无声实机预览 | `media/preview-landscape.mp4` |
| 竖版无声实机预览 | `media/preview-portrait.mp4` |

Grok 按打包任务单生成游戏 ZIP。Muse 在后台使用 ZIP、素材和下面的英文资料。首发选择英语，勾选支持桌面和移动端后，用平台 Preview 分别检查两端。Basic Launch 的导出版本无 SDK、广告、登录和外部资源，成绩与升级保存在浏览器本地。 [Grok 打包任务单](grok-packaging-handoff.md) · [游戏规格](https://docs.crazygames.com/requirements/gameplay/) · [素材规格](https://docs.crazygames.com/requirements/game-covers/)

## English listing

**Title**　Canyon Runway

**Short description**　Time your zipline jump, open your glider midair, and catch the next cable above the rapids.

**Description**

Ride high above the rapids and jump when your pulley reaches the green zone. Hold to open your glider, ride the updrafts, and catch the next line. Link perfect jumps to build a combo and collect gems along the way.

Cross 20 routes through green valleys, red-rock cliffs, and moonlit canyons, or see how far you can get in Endless. Spend the coins you earn in the workshop to upgrade your glider, grapple, safety line, or gem magnet.

**Controls**

- Desktop: Press Space or click in the green section to jump. Hold to glide, and release to fold the glider. Press P to pause.
- Mobile: Tap the playfield or jump button to jump. Hold to glide, then lift your finger to fold the glider.

## 提交前

1. 在预览里点一次 Play 进入第一关，确认跳跃、开伞、接索、暂停、重开和静音。桌面检查键盘和鼠标，移动端检查触控。
2. 按「Before you submit」的实际选项逐条核对。请一位非项目提交者完整试玩，账号持有人核对代码、美术和音效的分发权后再确认声明。
3. 送审后在台账记录后台条目、游戏版本和素材版本。进入 Basic Launch 后看开玩转化、游玩时长、次日留存和点击率。

## 已完成的本地检查

- Chrome 和 Edge 通过 800×450 iframe 的键盘检查，以及 360×640、390×844 的模拟触屏检查。Chrome 用浏览器输入完成第一关，验证了结算、下一关、商店升级、无尽结算、重开、静音和记录存档。
- 20 关分别使用实际物理更新模拟不同起跳时机和开伞时长，均找到通关路径。中文版通过仓库的两个手机尺寸检查。
- 三张封面尺寸已校验，两段试玩均为 15.5 秒且无音轨。CrazyGames 后台 Preview 和独立真人试玩待交接后执行。

## 本地重建

在仓库根目录执行 `node scripts/build-crazygames.cjs`，生成 `.artifacts/crazygames/canyon-runway/game/index.html`。运行 `node scripts/check-crazygames.cjs` 验收英文版，需要 Playwright，可用 `NODE_PATH` 指向已安装的模块，用 `CHROME_PATH` 指向 Chrome 或 Edge。只将生成的 `index.html` 压入上传 ZIP。App 使用原来的单文件游戏源码。
