# 景区漫游

每款游戏仍由 `games/<id>/index.html` 和 `meta.json` 独立运行。这里只存放构建时内联的共用源码和浏览器测试。

## 修改画面

- 在游戏 HTML 中编辑地标模型、步行区域、各站取景、实景数据和坐标换算。保留 `SCENIC` 和 `GAME UI` 标记内的生成内容。
- 桂林的全景模式直接在漫游场景上转动相机。它将市区和兴坪压缩为一条可乘筏的水路，不含实地测绘数据。调整河岸时，模型、导览图、碰撞共用 `bank`。新增景点要同步调整印记点、到站方向和全景环视中心。
- 南京中山陵的游线止于祭堂门前。按[中山陵园管理局景区介绍](https://zschina.nanjing.gov.cn/fjms/jqjd/zsljq/)保留 392 级石阶和十个平台，参考[石阶段数和平台陈设](https://zh.wikipedia.org/wiki/中山陵#石阶)与[《吕彦直与南京中山陵》](https://m.thepaper.cn/newsDetail_forward_28204567)设计分段、券洞与檐口。平路长度、高差和山林经过艺术处理。调整 `flights` 或 `landings` 时同时检查 `ascent`、`ground`、站点机位、导览图和全景蓝点。碑亭北面有栏杆，导游需绕行。
- 哈尔滨冰雪大世界参考[园区主题景观](https://27th.hrbicesnow.com/post/index/26)和[第 28 届开园报道](https://www.ctnews.com.cn/chanye/content/2026-12/17/content_195709.html)，选取冰帆、钻石海舞台等八景。游线、建筑间距和乘坐时间做了压缩，极光为艺术处理。冰面倒影复用场景和摩天轮，`spinAngle` 同步轮缘、座舱与乘客视角。`chute` 决定七条冰道的高度和相机轨迹。调整滑梯时同步检查 `ground`、`rideNearby` 和 `endRide`，保证下车后仍能步行到下一站。
- 在 `places.cjs` 中调整三个封面机位。`guidebook.json` 的 weather 指定气象，secret 是隐藏取景站的零基序号，reward 为解锁后的第四机位。自动旅拍每站只留首张，删除后可重拍。手动相册单独保存。参数依次是景名、相机 X、高度、Z、水平角、俯仰角、横向移动幅度。角度用弧度。鼓浪屿的八卦楼和日光岩高度以各自地面为基准。
- `canopy.js`、`leaf-texture.js` 和 `leaves.glsl` 共同生成枝叶。水景共用 `shore.js` 和 `water.glsl`，水色由 `sync.cjs` 分别设置。天空和光照在 `sky.glsl`、`light.glsl` 中。
- `render.js` 只裁剪静态三角形。修改投影时，渲染和裁剪必须使用同样的水平、垂直缩放系数。阴影、倒影、行人和船头的绘制顺序由各游戏保留。

## 修改玩法

威尼斯用[里亚托桥资料](https://www.veneziaunica.it/en/things-to-do-in-venice/monuments-and-theatres/rialto-bridge)、[圣马可广场资料](https://www.veneziaunica.it/en/things-to-do-in-venice/public-spaces/piazza-san-marco)和[安康圣母教堂资料](https://www.veneziaunica.it/en/things-to-do-in-venice/other-churches-of-venice/basilica-of-salute)设计地标。门廊铜马和半圆拱饰参考[圣马可大教堂立面](https://www.basilicasanmarco.it/en/sculpture/the-decoration-of-the-facades/)，摊位参考[威尼斯市集](https://www.veneziaunica.it/en/markets)。拱内装饰画使用本地绘制的简化图案。运河与码头按游线重排。岸线函数同时用于场景、步行边界、船只碰撞与全景导览。检查两座桥、两个码头的双向划船、后台暂停和靠岸后的续游。

南靖土楼按[漳州地方志](https://zz.fjdsfzw.org.cn/2024-04-10/content_139667.html)和[福建省住建厅的田螺坑介绍](https://zjt.fujian.gov.cn/xxgk/gzdt/bmdt/202606/t20260622_7166441.htm)布置五座楼与梯田。楼距、门向和高程为游戏调整。夯土体验参考[夹墙板夯筑](https://www.ccdi.gov.cn/special/jtsj/jt_jtsj/201708/t20170822_105116.html)。门联为游戏原创，左右首字按从右到左的顺序组成楼名。变更楼体时检查入口净宽、回廊视角和下楼位置。调整山林后从观景台向村内回望，检查树冠是否挡住五座楼。

`guidebook.json` 存放游览手册和景区配置。`walk.js` 处理暂停与断点续游，`move.js` 处理输入和集印，`routes.cjs` 选择各景区使用的寻路方式。增删或重排景点时注意存档中的印记按站点序号保存，保留既有最佳成绩的键名。照片以 JPEG 存在本机，每个景区最多六张。

喀什古城依据[高台民居与土陶](https://www.kstq.gov.cn/kashi/lyjd/201302/2bb8eff29b494b5f9f4bd9eedad21a52.shtml)及[古城巴扎](https://www.kashi.gov.cn/ksdqxzgs/c106706/202307/0214ae0bd8a24a32b43af8eb0ea32233.shtml)设计。街区与高台按游览节奏重排。调试时从东门点「去做土陶」，抵达后点「动手拉坯」，在陶身不同高度横向拖动，换釉色和花纹，烧制后存入相册。作品占用一张手动照片。检查离开作坊时位置和印记、刷新后的作品、相册满时的提示以及高台阶梯的双向通行。

修改共用源码后运行 `node scripts/scenic/sync.cjs`。检查差异，按仓库规则给改动的游戏各递增一次版本号，然后运行仓库发布前检查。

## 专项验证

浏览器测试使用与 `scripts/check-game.cjs` 相同的 Playwright 和 Chrome 环境。

```sh
node scripts/scenic/sync.cjs --check
node scripts/check-scenic-routes.cjs
node scripts/check-scenic.cjs
node scripts/scenic/walk-check.cjs
node scripts/scenic/ride-check.cjs
node scripts/scenic/render-check.cjs
node scripts/scenic/render-check.cjs --no-multi
```

渲染测试在同一 WebGL 上下文中逐像素比较开关裁剪的画面。顶点统计只取每款游戏的三个基准机位，另外的封面和变焦检查不计入节省比例。帧率需在目标设备上另测。
