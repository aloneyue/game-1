# 玄衡界

一个文字修仙游戏。纯前端，没有后端，没有数据库，存档在本机 localStorage 里。

现在的形态：`js/` 里 14 个文件约 483 KB，用 `tools/build_single.mjs` 打成一个 520 KB 的单文件 HTML，再用 `android/` 那个壳工程封成 APK。整局从十六岁炼气一层走到金丹圆满，大概十五到二十分钟。

故事设定在玄衡界·沧澜洲·霁川域，天衡历四百一十七年，灵潮在退。

## 长什么样

十张游戏内截图，从开局到筑基：

| | | |
|---|---|---|
| ![开始页](screenshots/flow_01_开始页.png) | ![抽卡](screenshots/flow_03_抽卡.png) | ![开局](screenshots/flow_05_开局.png) |
| ![打坐](screenshots/flow_06_打坐中.png) | ![事件](screenshots/flow_08_事件.png) | ![地图](screenshots/flow_09_地图.png) |
| ![背包](screenshots/flow_11_背包.png) | ![功法](screenshots/flow_12_功法.png) | ![装备](screenshots/flow_13_装备.png) |
| ![筑基](screenshots/flow_14_筑基.png) | | |

更多截图在 screenshots/ 目录下。


## 怎么跑起来

**最快的一条**：双击 `index.html`。不需要服务器，不需要装依赖，不需要联网。

**打成单文件**（要发给别人的时候）：

```powershell
node tools\build_single.mjs
```

产出 `dist/玄衡界.html`，520 KB，可以直接用微信发出去，收的人存下来用浏览器打开就能玩。

加 `--debug` 会额外产出一个带调试面板的 `dist/玄衡界_调试版.html`。

**打 APK**：

```powershell
node tools\build_single.mjs
powershell -ExecutionPolicy Bypass -File android\build_apk.ps1
```

产物 `玄衡界.apk`。这条路要求机器上有一套 Android 工具链（JDK 17 + Gradle 8.9 + SDK 34），细节见 [构建与发布流程](docs/构建与发布流程.md)。

依赖只有 Node 一个，版本 20.11 以上就够（几个检查脚本里用了 `import.meta.dirname`）。没有任何 npm 包，没有 `package.json`，不需要 `npm install`。

## 目录

```
index.html          入口。13 个 script 标签的顺序就是模块加载顺序，不能乱
js/
  data.js           境界表、地点表、功法表、丹药表、材料表、参数、NPC
  data-equip.js     64 件装备 + 13 张套装表
  data-events.js    54 张事件卡
  data-历练.js      13 张历练卡
  data-宗门.js      太明宗
  data-委托.js      宗门委托 4 类 + 个人委托 4 类
  state.js          状态的唯一容器，所有写入走这里
  规则.js            派生值，只读不写：战力、打坐收益、稳定度、战斗判定
  事件.js            筛卡、加权抽取、结算
  行动.js            玩家能做的事，一旬一旬结算
  存档.js            唯一碰 localStorage 的地方，三槽 + 版本迁移
  界面.js            状态到 DOM，点击到调用
  主.js              唯一知道"什么时候该干什么"的地方
  debug.js          调试面板，只在调试版里加载
css/
  base.css         1646 行，主要样式
  mobile.css       断点内的小屏调整
  theme.css        配色与山水背景
  debug.css        调试面板样式，只在调试版内联
tools/             构建脚本 + 28 个检查脚本
android/           安卓壳工程（WebView + 一个 Activity）
dist/              构建产物，不进仓库
pwa/               PWA 产物，不进仓库
docs/              文档
```

模块依赖是单向的：`data → state → 规则 → 事件/行动 → 界面 → 主`。`存档.js` 独立，只认状态对象。`主.js` 是唯一做调度的，其他文件都只回答自己那一个问题。

## 文档

| 文件 | 讲什么 |
|---|---|
| [技术实现说明](docs/技术实现说明.md) | 架构、状态容器、存档、渲染、数值公式、构建链路、调试、踩过的坑。最厚的一份 |
| [玩法与数值设计](docs/玩法与数值设计.md) | 十八段境界、灵根、功法、装备、经济、地图、战斗、宗门委托、事件池 |
| [构建与发布流程](docs/构建与发布流程.md) | 从改完代码到出 zip 的完整步骤、工具链版本、常见报错 |
| [CHANGELOG](docs/CHANGELOG.md) | 每一版改了什么，精确到函数和行数，含遗留问题 |
| [玄衡界改版规范](docs/玄衡界改版规范.md) | 数值依据，对应设定集的章节 |
| [世界设定-霁川域](docs/世界设定-霁川域.md) | 地理、势力、历史 |
| [故事大纲](docs/故事大纲.md) | 主线与结局分支 |
| [状态容器规格](docs/状态容器规格.md) | `state.js` 的字段约定 |
| [README-手机安装](docs/README-手机安装.md) | 给玩家看的安装说明 |

## 改东西之前值得知道的三件事

**1. 数据改了要同步检查脚本里的断言。** `tools/检查.mjs` 里有一批写死的数量断言（"地点 20 个""事件卡 54 张"），`tools/玄衡界检查.mjs` 里有一批写死的数值断言（存档版本、开局稳定度）。改数据表会让它们变红，这是设计如此——那些断言拦过真问题。改完同步改断言就行。

**2. 存档字段名不要改，只能加。** `state.js` 里叫 `修为`，界面上显示"道行"；这种"内部一个名外面一个名"的映射到处都是。改名会让所有老存档读不出来，而 `存档.js` 的迁移链只做"缺什么补什么"，不做重命名。

**3. 单文件不是实时更新的。** 改了 `js/` 之后 `dist/玄衡界.html` 还是旧的。任何依赖单文件的步骤（打 APK、发文件）都必须在 `build_single.mjs` 之后。

## 出包前

```powershell
node tools\检查.mjs
node tools\玄衡界检查.mjs
node tools\冒烟.mjs
```

三个都 exit 0 再往下走。全部脚本的清单和已知的偶发失败见 [构建与发布流程](docs/构建与发布流程.md) 第八节。

## 许可

非商业使用。可以拿去做个人玩、学习、改，不能上架收费、不能挂广告、不能塞进商业产品。
完整条款见 [LICENSE](LICENSE)，想商用单独找我谈。
