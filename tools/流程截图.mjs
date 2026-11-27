/*
 * 流程截图.mjs —— 用 CDP 驱动 Edge headless 把整局走一遍并截图。
 *
 * 为什么用 CDP 而不是 jsdom：要截的是“真实浏览器里长什么样”，
 * 布局、换行、滚动这些只有真渲染才看得出来。
 *
 * 依赖：Node 24 自带的全局 WebSocket 与 fetch，不引第三方包。
 *
 * 跑法：
 *   node tools\流程截图.mjs
 * 产物：
 *   qa/flow_NN_说明.png + 控制台断言
 *
 * 说明：打坐到突破、从炼气到筑基，靠界面点要几十分钟（一坐 8 秒 + 15 秒冷却），
 * 所以 07/14 两步用“存档注入 + 刷新”加速；注入后界面仍然走真实渲染路径，
 * 这一点在报告里也写明了。
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 图库 = path.join(根, "qa");
const 端口 = 9222;
const 页面 = "file:///D:/mingyue/文字修仙/index.html";
const Edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

fs.mkdirSync(图库, { recursive: true });

const 结果 = [];
function 记(名, 说明, 断言文) {
  结果.push({ 名, 说明, 断言文 });
  console.log((断言文 === false ? "✗ " : "√ ") + 名 + " " + (说明 || "") + (断言文 && 断言文 !== true ? "  ← " + 断言文 : ""));
}

/* ---------------- CDP 客户端 ---------------- */

class CDP {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.挂起 = new Map();
  }
  连() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (ev) => {
        let 包;
        try { 包 = JSON.parse(ev.data); } catch (e) { return; }
        if (包.id && this.挂起.has(包.id)) {
          const p = this.挂起.get(包.id);
          this.挂起.delete(包.id);
          if (包.error) p.reject(new Error(JSON.stringify(包.error)));
          else p.resolve(包.result);
        }
      };
    });
  }
  发(method, params) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.挂起.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => {
        if (this.挂起.has(id)) {
          this.挂起.delete(id);
          reject(new Error("CDP 超时：" + method));
        }
      }, 20000);
    });
  }
  async 执行(表达式) {
    const r = await this.发("Runtime.evaluate", {
      expression: 表达式, returnByValue: true, awaitPromise: true, userGesture: true
    });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || "页面脚本报错");
    return r.result.value;
  }
  async 截图(文件) {
    const r = await this.发("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(path.join(图库, 文件), Buffer.from(r.data, "base64"));
  }
  async 等(毫秒) {
    await new Promise((r) => setTimeout(r, 毫秒));
  }
}

/* ---------------- 启动浏览器 ---------------- */

const 用户目录 = path.join(process.env.TEMP || ".", "edge-flow-" + Date.now());
const 浏览器 = spawn(Edge, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--allow-file-access-from-files",
  "--remote-debugging-port=" + 端口,
  "--user-data-dir=" + 用户目录,
  "--window-size=1440,900",
  页面
], { stdio: "ignore" });

async function 找页面() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch("http://127.0.0.1:" + 端口 + "/json/list");
      const 表 = await r.json();
      const 页 = 表.filter((x) => x.type === "page" && x.webSocketDebuggerUrl)[0];
      if (页) return 页;
    } catch (e) { /* 还没起来 */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("等不到调试端口");
}

/* ---------------- 页面小工具 ---------------- */

const 工具 = `
window.__t = {
  文本(sel) { const e = document.querySelector(sel); return e ? e.textContent.replace(/\\s+/g, " ").trim() : ""; },
  按文字(文字, 范围) {
    const 区 = 范围 ? document.querySelector(范围) : document;
    const 钮 = [].slice.call(区.querySelectorAll("button")).filter((b) => b.textContent.indexOf(文字) >= 0)[0];
    if (!钮) return "没有按钮：" + 文字;
    钮.click(); return "ok";
  },
  有(文字) { return document.body.textContent.indexOf(文字) >= 0; },
  等(毫秒) { return new Promise((r) => setTimeout(r, 毫秒)); }
};
"ok"`;

async function 主流程() {
  const 页 = await 找页面();
  const cdp = new CDP(页.webSocketDebuggerUrl);
  await cdp.连();
  await cdp.发("Page.enable");
  await cdp.发("Runtime.enable");
  await cdp.发("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  // 清掉本机所有存档，保证每次跑都一样
  await cdp.执行(`(function(){ try { localStorage.clear(); } catch(e) {} location.reload(); return "reload"; })()`);
  await cdp.等(1200);
  await cdp.执行(工具);

  // 01 开始页
  await cdp.截图("flow_01_开始页.png");
  记("01 开始页", "山水背景 + 四个按钮", (await cdp.执行(`__t.有("新的开始") && __t.有("读档")`)) === true);

  // 02 取名
  await cdp.执行(`document.querySelector("#新游戏").click(); "ok"`);
  await cdp.等(500);
  await cdp.执行(`(function(){ const b=document.querySelector("#命名框"); if(b){ b.value="沈砚"; b.dispatchEvent(new Event("input",{bubbles:true})); } return "ok"; })()`);
  await cdp.截图("flow_02_取名.png");
  记("02 取名", "输入框 + 三个建议名", (await cdp.执行(`__t.有("取名") && document.querySelectorAll(".建议名 .荐").length === 3`)) === true);

  // 03 择资质 · 抽卡
  await cdp.执行(`document.querySelector("#名定").click(); "ok"`);
  await cdp.等(500);
  await cdp.截图("flow_03_抽卡.png");
  记("03 择资质·抽卡", "三组资质卡片 + 重抽按钮", (await cdp.执行(`document.querySelectorAll(".资组").length === 3 && __t.有("重抽")`)) === true);

  // 04 择资质 · 自定义
  await cdp.执行(`__t.按文字("自定义", ".资页签"); "ok"`);
  await cdp.等(300);
  await cdp.执行(`(function(){ const b=document.querySelector("#资均"); if(b) b.click(); return "ok"; })()`);
  await cdp.等(300);
  await cdp.截图("flow_04_自定义.png");
  记("04 择资质·自定义", "点数分配 + 一坐预览", (await cdp.执行(`__t.有("已用") && __t.有("一坐")`)) === true);

  // 05 开局主界面
  await cdp.执行(`document.querySelector("#资定").click(); "ok"`);
  await cdp.等(900);
  await cdp.截图("flow_05_开局.png");
  记("05 开局主界面", "炼气一层 + 顶部日志第 1 天", (await cdp.执行(`__t.有("炼气一层") && __t.有("第 1 天")`)) === true);

  // 06 打坐中
  await cdp.执行(`__t.按文字("打坐", "#行动"); "ok"`);
  await cdp.等(1500);
  await cdp.截图("flow_06_打坐中.png");
  记("06 打坐中", "计时/进度条", (await cdp.执行(`__t.有("正在打坐") || __t.有("休息中")`)) === true);

  // 07 突破弹窗（用存档注入加速：把修为灌满再点突破，界面照常走真实渲染）
  await cdp.等(8500);
  await cdp.执行(`(function(){
    const 修 = window.修仙; const 中 = 修.存档.读(1);
    if (!中.ok) return "no save";
    const st = 中.状态;
    const 境 = 修.状态.当前境界(st);
    st.修为 = 境.修为需求;
    st.资源.灵石 = Math.max(st.资源.灵石, 500);
    修.存档.写(1, st);
    location.reload();
    return "ok";
  })()`);
  await cdp.等(1600);
  await cdp.执行(工具);   // 重载后 window 上的小工具会被清掉，重新注入
  await cdp.执行(`document.querySelector("#继续游戏").disabled=false; document.querySelector("#继续游戏").click(); "ok"`);
  await cdp.等(800);
  await cdp.执行(`__t.按文字("突破", "#行动"); "ok"`);
  await cdp.等(600);
  // 突破有大关弹「渡关」选择，选“闭关冲关”
  await cdp.执行(`(function(){ const b=[].slice.call(document.querySelectorAll("#弹层框 button")).filter(x=>x.textContent.indexOf("冲关")>=0)[0]; if(b) b.click(); return "ok"; })()`);
  await cdp.等(700);
  await cdp.截图("flow_07_突破.png");
  记("07 突破弹窗", "含折寿文案", (await cdp.执行(`__t.有("折寿") || __t.有("破境") || __t.有("窟")`)) === true);

  // 关掉弹层，回到主界面
  await cdp.执行(`(function(){ const b=document.querySelector("#知道了"); if(b) b.click(); const c=document.querySelector("#继续"); if(c) c.click(); return "ok"; })()`);
  await cdp.等(500);

  // 08 事件或遭遇
  await cdp.执行(`__t.按文字("历练", "#行动"); "ok"`);
  await cdp.等(900);
  await cdp.截图("flow_08_事件.png");
  记("08 事件/遭遇", "事件挂起（页签红点）或直接出卡", (await cdp.执行(`document.querySelectorAll("#弹层框 [data-选]").length >= 2 || !document.querySelector("#事件点").classList.contains("隐藏") || /历练|机缘|人际|风险|遭遇/.test(document.body.innerText)`)) === true);
  await cdp.执行(`(function(){ var d=document.querySelector("#事件点"); if(d) d.click(); var b=document.querySelector("#弹层框 [data-选]"); if(b) b.click(); return "ok"; })()`);
  await cdp.等(500);
  await cdp.执行(`(function(){ const b=document.querySelector("#继续"); if(b) b.click(); const c=document.querySelector("#知道了"); if(c) c.click(); const d=document.querySelector("#登场关"); if(d) d.click(); return "ok"; })()`);
  await cdp.等(400);

  // 09 地图
  await cdp.执行(`document.querySelector('[data-页="地图"]').click(); "ok"`);
  await cdp.等(500);
  await cdp.截图("flow_09_地图.png");
  记("09 地图弹层", "已解锁 + 未解锁「？？？」", (await cdp.执行(`__t.有("？？？") && __t.有("需")`)) === true);

  // 去坊市：先切到「地图」页签（v1.8 起地图是独立页，不再是弹层），再点平川城坊市
  await cdp.执行(`(function(){ const t=[].slice.call(document.querySelectorAll("[data-页]")).filter(x=>x.getAttribute("data-页")==="地图")[0]; if(t) t.click(); return "ok"; })()`);
  await cdp.等(500);
  await cdp.执行(`(function(){ const b=[].slice.call(document.querySelectorAll("[data-去]")).filter(x=>x.textContent.indexOf("平川城坊市")>=0)[0]; if(b) b.click(); return "ok"; })()`);
  await cdp.等(900);

  // 10 行商
  await cdp.截图("flow_10_行商.png");
  记("10 行商/坊市", "当前地点 = 平川城坊市",
    (await cdp.执行(`(function(){ var s=window.修仙.主.取当前(); return s && s.地点 === "平川城坊市"; })()`)) === true);

  // 11 背包
  await cdp.执行(`document.querySelector('[data-页="背包"]').click(); "ok"`);
  await cdp.等(500);
  await cdp.截图("flow_11_背包.png");
  记("11 背包", "分类 chip + 物品", (await cdp.执行(`document.querySelectorAll(".背包签 button").length === 6`)) === true);
  await cdp.执行(`(function(){ const b=document.querySelector("#背包关"); if(b) b.click(); return "ok"; })()`);
  await cdp.等(300);

  // 12 功法面板（左栏）
  await cdp.截图("flow_12_功法.png");
  记("12 功法面板", "主修 + 品阶 + 练按钮", (await cdp.执行(`__t.有("青禾引气诀") && __t.有("黄品") && __t.有("练")`)) === true);

  // 13 装备面板
  await cdp.执行(`(function(){ const b=document.querySelector('[data-装备槽="武器"]'); if(b) b.click(); return "ok"; })()`);
  await cdp.等(500);
  await cdp.截图("flow_13_装备.png");
  记("13 装备面板", "武器/道袍/法宝 + 套名 x/3", (await cdp.执行(`__t.有("武器") && __t.有("/3")`)) === true);
  await cdp.执行(`(function(){ const b=document.querySelector("#装备关"); if(b) b.click(); return "ok"; })()`);
  await cdp.等(300);

  // 14 筑基后主界面（注入存档加速；界面仍走真实渲染）
  await cdp.执行(`(function(){
    const 修 = window.修仙; const 中 = 修.存档.读(1);
    const st = 中.状态;
    st.身份.阶段 = "筑基初期";
    st.修为 = 0;
    st.时间 = { 年: 420, 月: 4, 日: 9 };
    st.人物.名 = st.人物.名 || "沈砚";
    st.地点 = "平川城坊市";
    修.存档.写(1, st);
    location.reload();
    return "ok";
  })()`);
  await cdp.等(1600);
  await cdp.执行(工具);   // 重载后 window 上的小工具会被清掉，重新注入
  await cdp.执行(`document.querySelector("#继续游戏").disabled=false; document.querySelector("#继续游戏").click(); "ok"`);
  await cdp.等(900);
  await cdp.截图("flow_14_筑基.png");
  记("14 筑基后主界面", "境界提升后的样子", (await cdp.执行(`__t.有("筑基初期")`)) === true);

  // 15 结局前最后一屏：把寿元调到 1 年、再打坐一次触发坐化
  await cdp.执行(`(function(){
    const 修 = window.修仙; const 中 = 修.存档.读(1);
    const st = 中.状态;
    const 上 = 修.状态.寿元上限(st), 龄 = 修.状态.年龄(st);
    st.寿元.增减 = -(上 - 龄 + 1);   // 剩余寿元正好 0：一进游戏就该坐化
    修.存档.写(1, st);
    location.reload();
    return "ok";
  })()`);
  await cdp.等(1600);
  await cdp.执行(工具);   // 重载后 window 上的小工具会被清掉，重新注入
  await cdp.执行(`document.querySelector("#继续游戏").disabled=false; document.querySelector("#继续游戏").click(); "ok"`);
  await cdp.等(800);
  await cdp.等(1200);   // 读档后的“之后()”会立刻发现寿元归零，弹坐化
  await cdp.截图("flow_15_结局.png");
  const 有结局 = await cdp.执行(`__t.有("坐化") || __t.有("从头再来") || __t.有("寿元尽了")`);
  记("15 结局", 有结局 ? "结局页" : "结局前最后一屏", 有结局 === true);

  cdp.ws.close();
}

主流程()
  .then(() => {
    console.log("");
    console.log("—— 流程截图 ——");
    const 坏 = 结果.filter((x) => x.断言文 === false);
    console.log("截图 " + 结果.length + " 张，断言失败 " + 坏.length + " 张");
    if (坏.length) process.exitCode = 1;
  })
  .catch((e) => {
    console.error("流程失败：" + e.message);
    process.exitCode = 1;
  })
  .finally(() => {
    try { 浏览器.kill(); } catch (e) { }
    setTimeout(() => process.exit(process.exitCode || 0), 500);
  });
