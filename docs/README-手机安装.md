# 玄衡界 · 装到手机上玩

两条路，先看你要哪条：

| 你想要的 | 拿这个 | 一分钟能搞定吗 |
|---|---|---|
| 桌面有个图标、全屏玩 | `玄衡界_v1.2兼容版.zip` → 解压 → 装里面的 apk | 能 |
| 不想装任何东西 | 把 `dist\玄衡界.html` 发到手机，用浏览器打开 | 能 |

现在**已经有打好的 APK**（不用再自己编译）：`玄衡界.apk`，versionCode 3 / versionName 1.2，最低 **Android 5.0（API 21）**。

---

## 一、装 APK（推荐，Android 5.0 以上）

**拿哪个文件**：`玄衡界_v1.2兼容版.zip`（约 184 KB）。解开里面是三个东西：

- `玄衡界_v1.2.apk` —— 安装包本体（约 267 KB）
- `玄衡界.html` —— 单文件网页版（约 216 KB，不想装 App 就用浏览器打开）
- `安装说明.txt` —— 同样的话，手机上看得方便

**步骤**

1. 把 zip 发到手机：微信「文件传输助手」发给自己、QQ、邮件、数据线都行。
2. 在手机上**解压**（微信里直接点 apk 常常提示「不支持的文件类型」，解压到文件管理里更稳）。
3. 点 `玄衡界_v1.2.apk` → 安装。
4. 提示「未知来源应用」时**允许一次**：
   - 小米：先关掉「纯净模式」，再到「设置 → 应用设置 → 授权管理 → 安装未知应用」给文件管理器授权
   - 华为：先关「增强防护」（设置 → 系统和更新 → 纯净模式）
   - OPPO / vivo / 其他：设置里搜「安装未知应用」，给文件管理器或微信授权
5. 桌面出现 **玄衡界** 图标（墨绿底「衡」字），点开就玩，**不需要联网**。

**覆盖安装**：装过 v1.0 / v1.1 的，直接装 v1.2 就行，**不用先卸载**——同一个 debug 签名，系统允许覆盖。
（存档也不会丢，存在 WebView 的 localStorage 里，换包不影响。）

> 提示「解析包错误」= 手机系统低于 Android 5.0，或者文件没传完整（重下一遍）。

**装不上 / 还是打不开**：用手机浏览器打开 `dist\玄衡界.html`，功能完全一样，存档也在本地。

---

## 二、不想装：浏览器直接玩（单文件版）

产物：`dist\玄衡界.html`（约 216 KB，一个文件装下全部代码，无外部依赖）

1. 把这个 html 发到手机（微信/QQ/邮件/U 盘都行）。
2. 手机上点开 → 选「用浏览器打开」，推荐 Chrome / 夸克 / 三星浏览器；微信内置浏览器也能玩。
3. 想留个快捷方式：浏览器菜单里「添加到主屏幕」，效果接近 App（但地址栏还在，除非用第三节的 PWA）。

> 存档存在**这个浏览器**本地（`localStorage`，键 `文字修仙·存档`）。
> 注意：用 `file://` 打开时，每个**目录**是独立存储——把 html 挪到别的文件夹，看起来就像"存档没了"。
> 换浏览器、清缓存也会丢，见第六节。

---

## 三、PWA（全屏、离线、像真 App）

产物：`pwa\` 整个目录（`index.html` + `sw.js` + `manifest.webmanifest` + 三张图标）

效果：桌面多一个图标，点开**全屏运行、没有地址栏**，断网也能玩。

**前提**：PWA 必须通过 `http://` 或 `https://` 访问才允许安装，**直接双击 `file://` 没有安装入口**。

### 同一个 Wi-Fi，用这台电脑当服务器（最快验证）

1. 项目目录下起一个静态服务器（本机已装 Python）：

   ```
   py -m http.server 8123
   ```

2. 查电脑局域网 IP：

   ```
   ipconfig | findstr IPv4
   ```

   形如 `192.168.1.23`。
3. 手机连同一个 Wi-Fi，浏览器打开 `http://192.168.1.23:8123/pwa/`
4. Chrome 菜单 →「添加到主屏幕」/「安装应用」；华为浏览器叫「添加到桌面」。
5. 装好后电脑上的服务器可以关掉，手机仍能离线打开（第一次访问已缓存）。
6. 防火墙拦了 8123 的话，用管理员 PowerShell 放行一次：

   ```
   netsh advfirewall firewall add rule name="XHJ-8123" dir=in action=allow protocol=TCP localport=8123
   ```

### 想长期用 / 发给别人

把 `pwa\` 整个目录拖到任意免费静态托管（GitHub Pages、Cloudflare Pages、Netlify），
拿到 `https://…` 地址后手机打开就能「添加到主屏幕」，换手机也能重装。

---

## 四、自己重新打 APK（开发侧）

工具链在这台机器上已经齐了，不用装：

| 组件 | 位置 |
|---|---|
| JDK 17 | `D:\android-toolchain\jdk-17.0.2` |
| Gradle 8.9 | `D:\android-toolchain\gradle-8.9` |
| Android SDK | `D:\android-toolchain\sdk`（platforms;android-34、build-tools;34.0.0） |
| Node（不在 PATH） | `C:\Users\Administrator\nodejs\node.exe` |

改完 `js\` 或 `css\` 之后，**两步**（在游戏目录 `D:\mingyue\文字修仙` 下）：

```powershell
& 'C:\Users\Administrator\nodejs\node.exe' tools\build_single.mjs   # 1) 生成 dist\玄衡界.html（并刷 pwa\）
powershell -ExecutionPolicy Bypass -File android\build_apk.ps1      # 2) 烤入 + 编译 + 复制回 玄衡界.apk
```

`build_apk.ps1` 做四件事：

1. 没有 `dist\玄衡界.html` 就先调 `tools\build_single.mjs` 生成（已有则直接用，想强制刷新就删掉 dist 再跑）
2. 把 `android\` 同步到 `D:\android-build\xuanheng`（**必须**：Gradle/AGP 拒绝含非 ASCII 字符的路径，`文字修仙` 四个字就会触发报错）
3. 复制最新 `dist\玄衡界.html` 到 `assets\www\index.html`，并检查里面没有残留 `src="js/`、`href="css/` 外链
4. `gradle assembleDebug` 编译，把产物复制回 `D:\mingyue\文字修仙\玄衡界.apk`

**打包源是 `dist\玄衡界.html`（单文件版），不是 `pwa\index.html`。** 打完可以自己验一句：`assets\www\index.html` 和 `dist\玄衡界.html` 的 md5 应当一致。

**要不要改版本号**：在 `android\app\build.gradle` 里改 `versionCode` / `versionName`（当前 3 / "1.2"）；
`minSdk 21`、`targetSdk 34` 也在同一个文件。改完重新打包，覆盖安装才认得是新版本。

---

## 五、v1.2 修了什么

v1.0 在老机型上「点图标就闪退」，v1.1 是加了诊断的过渡版，v1.2 是三处一起修：

1. **去掉 `WindowInsetsController` 的引用**
   Android 11（API 30）才有的类被写进代码后，即使加了版本判断，老系统在**类校验阶段**也会去解析这个引用，
   直接抛 `NoClassDefFoundError` —— 崩在 `onCreate` 里、崩得比任何日志都早，所以 v1.0 在老机器上是"点开就没了"。
   现在老系统走旧的状态栏写法，新系统也不用这个类。
2. **最低版本下调到 Android 5.0（minSdk 21）**
   真正的门槛其实是系统自带的 WebView 版本，不是系统版本号；minSdk 23 白白挡掉了一批能跑的机器。
3. **启动全程 try/catch + 中文错误页**
   任何异常都不再让进程死掉，而是渲染一屏可直接截图的中文信息：**机型、系统版本、WebView 版本、堆栈**，
   还给一个「重试」按钮。WebView 内核缺失时，会直接提示你改用浏览器打开 html。

---

## 六、打不开的时候怎么取证

v1.2 起不再闪退白屏，而是出错误页。**把错误页那一屏整屏截图**发过来就行，上面有：

- 机型（厂商 + 型号）
- 系统版本（Android 版本 + API 号）
- 应用版本
- WebView 版本（Android 8.0 以上才有这一行，5–7 上是空的，不影响判断）
- 异常堆栈

有这几样就能判断是内核太老、还是壳子的问题。截图比口述有用得多。

---

## 七、存档与备份

- 存档键名：`文字修仙·存档`，存在**本机浏览器 / WebView 的 localStorage**，不上传任何服务器。
- 会丢的情况：清浏览器数据、清 App 数据、换浏览器、换域名（`file://` 下每个目录是独立存储）、系统清理工具。
- 想带走：游戏里点「存档」后，用电脑打开同一份 html，在控制台执行
  `localStorage.getItem('文字修仙·存档')`，把 JSON 复制出来另存。

---

## 八、已知限制

| 场景 | 说明 |
|---|---|
| 微信内置浏览器 | 能玩；「添加到主屏幕」多半不可用，想装桌面请用 Chrome / 系统浏览器 |
| iOS Safari | 能玩；有「添加到主屏幕」，没有 SW 之外的安装提示，图标取 `apple-touch-icon` |
| `file://` 直接打开 | 能玩、能存档；但**不能**装成 PWA（浏览器安全限制），且换目录等于换存档 |
| 切到后台 / 关掉 App | 后台挂机按 **1 分钟 = 10 旬**累积；关掉再开是离线，**5 旬/分钟**（再打五折），单次最多补 120 旬（= 12 分钟现实） |
| 屏幕适配 | 390px 窄屏已验证：无横向滚动、按钮 ≥44px、日志独立滚动 |
| APK 签名 | debug 签名（`CN=Android Debug`），自用/小范围分发没问题；要长期分发请换正式 keystore，见 `android\README-APK.md` 第五节 |
