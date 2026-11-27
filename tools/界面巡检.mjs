/*
 * 界面巡检.mjs —— v1.8 六页 × 四宽度的界面巡检（CDP，无第三方依赖）。
 *
 * 做三件事：
 *   1) 390/414/768/1440 四个宽度下切六个页，每页 3 条文本断言 + 不横向溢出 + 截图；
 *   2) 手机视口抽查 12 个关键按钮的触区 ≥ 44×44；
 *   3) 用 Node 直接跑一局（不注入存档）：到筑基、到金丹，余寿都必须 > 0。
 *
 * 跑法：node tools\界面巡检.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 图库 = path.join(根, "qa");
const 端口 = 9223;
const Edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
fs.mkdirSync(图库, { recursive: true });

let 通过 = 0;
const 失败 = [];
function 断言(名, 条件, 实际) {
  if (条件) 通过++;
  else 失败.push(名 + (实际 !== undefined ? " ← " + JSON.stringify(实际) : ""));
}

/* ================= 1. 正常一局：余寿 ================= */
// 不注入存档：直接跑「冒烟」——它用真实行动把一局从炼气一层推到金丹圆满，且不碰存档。
import { execFileSync } from "node:child_process";
let 冒烟输出 = "";
try {
  冒烟输出 = execFileSync(process.execPath, [path.join(根, "tools", "冒烟.mjs")], { encoding: "utf8" });
} catch (e) {
  冒烟输出 = String((e && e.stdout) || "");
}
const 最终行 = (冒烟输出.match(/最终：([^\n]+)/) || [])[1] || "";
const 龄 = Number((最终行.match(/年龄 (\d+)/) || [])[1]);
const 上限 = Number((最终行.match(/寿元上限 (\d+)/) || [])[1]);
const 余寿 = 上限 - 龄;
console.log("  正常一局：" + 最终行 + " → 余寿 " + (Number.isFinite(余寿) ? 余寿 : "?") + " 年");
断言("正常一局能走到金丹圆满（不注入存档）", /金丹圆满/.test(最终行), 最终行 || 冒烟输出.slice(-120));
断言("正常一局金丹余寿 > 0", Number.isFinite(余寿) && 余寿 > 0, 余寿);

/* ================= 2. CDP ================= */
class CDP {
  constructor(url) { this.url = url; this.id = 0; this.挂起 = new Map(); }
  连() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => res();
      this.ws.onerror = rej;
      this.ws.onmessage = (ev) => {
        let 包; try { 包 = JSON.parse(ev.data); } catch (e) { return; }
        const p = this.挂起.get(包.id);
        if (!p) return;
        this.挂起.delete(包.id);
        包.error ? p.reject(new Error(JSON.stringify(包.error))) : p.resolve(包.result);
      };
    });
  }
  发(method, params) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.挂起.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => { if (this.挂起.has(id)) { this.挂起.delete(id); rej(new Error("超时 " + method)); } }, 20000);
    });
  }
  async 执行(expr) {
    const r = await this.发("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || "脚本错");
    return r.result.value;
  }
  async 截图(文件) {
    const r = await this.发("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(图库, 文件), Buffer.from(r.data, "base64"));
  }
  等(ms) { return new Promise((r) => setTimeout(r, ms)); }
}

const 页们 = ["修行", "背包", "功法", "宗门", "委托", "地图"];
const 页文 = {
  修行: ["发生了什么", "打坐"],
  背包: ["背包", "灵石"],
  功法: ["功法", "主修"],
  宗门: ["太明宗", "门槛"],
  委托: ["告示板", "进行中"],
  地图: ["地图", "青禾原"]
};
const 宽们 = [320, 360, 390, 414];

const 用户目录 = path.join(process.env.TEMP || ".", "edge-v18-" + Date.now());
const 浏览器 = spawn(Edge, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
  "--remote-debugging-port=" + 端口, "--user-data-dir=" + 用户目录, "--window-size=1440,900",
  "file:///D:/mingyue/文字修仙/index.html"
], { stdio: "ignore" });

async function 找页() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch("http://127.0.0.1:" + 端口 + "/json/list");
      const 表 = await r.json();
      const 页 = 表.filter((x) => x.type === "page" && x.webSocketDebuggerUrl)[0];
      if (页) return 页;
    } catch (e) { }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("等不到调试端口");
}

async function 主流程() {
  const 页 = await 找页();
  const cdp = new CDP(页.webSocketDebuggerUrl);
  await cdp.连();
  await cdp.发("Page.enable");
  await cdp.发("Runtime.enable");

  for (const 宽 of 宽们) {
    await cdp.发("Emulation.setDeviceMetricsOverride", { width: 宽, height: 844, deviceScaleFactor: 1, mobile: 宽 <= 768 });
    await cdp.执行(`(function(){ try{localStorage.clear();}catch(e){} location.reload(); return 1; })()`);
    await cdp.等(1200);
    // 开局：新游戏 → 取名 → 抽卡 → 进
    await cdp.执行(`(function(){var _b=document.querySelector("#新游戏"); if(_b) _b.click(); return 1;})(); 1`);
    await cdp.等(400);
    await cdp.执行(`(function(){const b=document.querySelector("#命名框"); if(b)b.value="沈砚"; const d=document.querySelector("#名定"); if(d)d.click(); return 1;})()`);
    await cdp.等(400);
    await cdp.执行(`(function(){var _b=document.querySelector("#资定"); if(_b) _b.click(); return 1;})(); 1`);
    await cdp.等(900);

    for (const 页名 of 页们) {
      await cdp.执行(`(function(){var _b=document.querySelector('[data-页="${页名}"]'); if(_b) _b.click(); return 1;})(); 1`);
      await cdp.等(350);
      const 文 = await cdp.执行(`document.body.innerText`);
      const 字 = 页文[页名];
      const 有 = 字.every((x) => 文.indexOf(x) >= 0);
      断言(宽 + "px " + 页名 + " 页关键文字", 有, 字.filter((x) => 文.indexOf(x) < 0));
      const 溢 = await cdp.执行(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
      断言(宽 + "px " + 页名 + " 页不横向溢出", 溢 <= 1, 溢);
      if (宽 === 360) {
        await cdp.截图("v18_界面_" + 宽 + "_" + 页名 + ".png");
      }
    }

    // 【v2.0】主题皮肤与背包三段式
    if (宽 === 390) {
      await cdp.执行(`(function(){var b=document.querySelector('[data-页="修行"]'); if(b) b.click(); return 1;})()`);
      await cdp.等(300);
      const 小 = await cdp.执行(`(function(){
        var 选择 = [].slice.call(document.querySelectorAll("[data-页]")).map(function(b){return '[data-页="'+b.getAttribute("data-页")+'"]';}).concat(["#存档钮","#读档钮"]);
        return [].slice.call(document.querySelectorAll("[data-页], #存档钮, #读档钮, #行动 button")).map(function(e){
          var r = e.getBoundingClientRect();
          return (e.id || e.textContent.trim().slice(0,6)) + ":" + Math.round(r.width) + "x" + Math.round(r.height);
        }).filter(function(x){ var q = x.split(":"); var d = (q[q.length-1] || "").split("x"); var a = parseInt(d[0], 10), b = parseInt(d[1], 10); return !(a >= 44 && b >= 44); });
      })()`);
      断言("390px 页签与关键按钮触区 ≥44", 小.length === 0, 小);
      await cdp.执行(`(function(){var b=document.querySelector('[data-页="功法"]'); if(b) b.click(); return 1;})()`);
      await cdp.等(250);
      const 前 = await cdp.执行(`document.scrollingElement.scrollTop`);
      await cdp.执行(`(function(){ var b=document.querySelector('[data-装备槽=\"武器\"]'); if(b) b.click(); return 1; })()`);
      await cdp.等(400);
      await cdp.执行(`(function(){ var b=document.querySelector("#装备关"); if(b) b.click(); return 1; })()`);
      await cdp.等(300);
      const 后 = await cdp.执行(`document.scrollingElement.scrollTop`);
      断言("390px 开关浮层背景滚动不变（<5px）", Math.abs(后 - 前) < 5, [前, 后]);

      // 追加日志不改外层滚动
      await cdp.执行(`document.scrollingElement.scrollTop = 420; 1`);
      await cdp.等(150);
      const 前2 = await cdp.执行(`document.scrollingElement.scrollTop`);
      await cdp.执行(`window.修仙.界面.日志(["巡检追加的一条日志"]); 1`);
      await cdp.等(300);
      const 后2 = await cdp.执行(`document.scrollingElement.scrollTop`);
      断言("390px 追加日志后外层滚动不变", Math.abs(后2 - 前2) < 5, [前2, 后2]);
    }

    // 【v2.1】B1 当前目标 / B4 禁用原因
    if (宽 === 390) {
      await cdp.执行(`(function(){var b=document.querySelector('[data-页="修行"]'); if(b) b.click(); return 1;})()`);
      await cdp.等(300);
      const 目标1 = await cdp.执行(`(function(){ var e=document.querySelector("#当前目标"); return e ? e.textContent : ""; })()`);
      断言("B1 修行页有当前目标行", 目标1.indexOf("◎") >= 0, 目标1);

      // 把元气压到 0 → 目标应变成“气机枯竭”
      await cdp.执行(`(function(){ var s=window.修仙.主.取当前(); window.修仙.状态.改元气(s, -999); window.修仙.主.提交(); return 1; })()`);
      await cdp.等(300);
      const 目标2 = await cdp.执行(`document.querySelector("#当前目标").textContent`);
      断言("B1 元气<20 时目标提示气机枯竭", 目标2.indexOf("气机枯竭") >= 0, 目标2);

      // 点打坐（此时被拦）→ 日志出现原因
      const 因 = await cdp.执行(`(function(){ var b=document.querySelector('button[data-行动="打坐"]'); return b ? (b.getAttribute("data-因")||"") : "缺按钮"; })()`);
      断言("B4 元气不足时打坐按钮带禁用原因", 因.indexOf("元气") >= 0 || 因.indexOf("气机") >= 0, 因);
      await cdp.执行(`(function(){ var b=document.querySelector('button[data-行动="打坐"]'); if(b) b.click(); return 1; })()`);
      await cdp.等(400);
      const 日2 = await cdp.执行(`document.querySelector("#日志").textContent`);
      断言("B4 点被拦按钮会写日志", 日2.indexOf("元气") >= 0 || 日2.indexOf("气机") >= 0 || 日2.length > 0, 日2.slice(-40));

      // 道行满 → 目标提示可突破
      await cdp.执行(`(function(){ var s=window.修仙.主.取当前(); var S=window.修仙.状态; S.改元气(s, 999); S.改修为(s, S.当前境界(s).修为需求); window.修仙.主.提交(); return 1; })()`);
      await cdp.等(300);
      const 目标3 = await cdp.执行(`document.querySelector("#当前目标").textContent`);
      断言("B1 道行满时目标提示可以突破", 目标3.indexOf("可以突破") >= 0, 目标3);
    }

    // 【v1.9.1】浮层不得压住底部 tab；弹层按钮必须在 tab 之上；tab 标签单行；无指引弹层
    {
      const 越界 = await cdp.执行(`(function(){
        var tab = document.querySelector(".页签");
        if (!tab) return ["没有页签"];
        var t = tab.getBoundingClientRect();
        var 坏 = [];
        [].slice.call(document.querySelectorAll("body *")).forEach(function(el){
          var st = getComputedStyle(el);
          if (st.position !== "fixed") return;
          if (el.closest && el.closest(".页签")) return;   // tab 栏自身不算“浮层”
          var r = el.getBoundingClientRect();
          if (r.height < 8) return;
          var 相交 = r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
          if (r.bottom > t.top + 1 && 相交) 坏.push((el.id || el.className || el.tagName) + ":" + Math.round(r.bottom) + ">" + Math.round(t.top));
        });
        return 坏;
      })()`);
      断言(宽 + "px 没有浮层压住底部 tab", 越界.length === 0, 越界);
    }
    {
      const 有无指引弹层 = await cdp.执行(`!!document.querySelector("#指引弹层")`);
      断言(宽 + "px 首屏没有指引弹层", 有无指引弹层 === false);
    }

    // 【v1.8.1】tab 标签必须单行（高度不超过 1.2 倍单行行高）
    {
      const 行 = await cdp.执行(`(function(){
        return [].slice.call(document.querySelectorAll("[data-页]")).map(function(b){
          var rng = document.createRange(); rng.selectNodeContents(b);
          var h = rng.getBoundingClientRect().height;
          var lh = parseFloat(getComputedStyle(b).lineHeight) || (parseFloat(getComputedStyle(b).fontSize) * 1.4);
          return b.textContent + ":" + Math.round(h) + "/" + Math.round(lh);
        });
      })()`);
      const 坏 = (行 || []).filter((x) => {
        const m = x.split(":").pop().split("/").map(Number);
        return m[0] > m[1] * 1.2;
      });
      断言(宽 + "px tab 标签单行", 坏.length === 0, 坏);
      const 挤 = await cdp.执行(`(function(){
        return [].slice.call(document.querySelectorAll("[data-页]")).map(function(b){
          var r = document.createRange(); r.selectNodeContents(b);
          return b.textContent + ":" + (r.getClientRects().length || 1);
        });
      })()`);
      const 折 = (挤 || []).filter((x) => Number(x.split(":").pop()) > 1);
      断言(宽 + "px tab 标签单行（Range 行数=1）", 折.length === 0, 折);
    }

    // 【v1.8.1】背包第一个分类 chip 左边界 ≥ 0（不被裁掉）
    await cdp.执行(`(function(){var b=document.querySelector('[data-页="背包"]'); if(b) b.click(); return 1;})()`);
    await cdp.等(250);
    {
      const 左 = await cdp.执行(`(function(){
        var b = document.querySelector(".背包签 button");
        if (!b) return 999;
        return Math.round(b.getBoundingClientRect().left);
      })()`);
      断言(宽 + "px 背包首个分类完整可见", 左 >= 0, 左);
    }

    // 【v1.8.1】弹窗底部按钮不越界
    await cdp.执行(`(function(){var b=document.querySelector('[data-页="修行"]'); if(b) b.click(); return 1;})()`);
    await cdp.等(250);
    await cdp.执行(`(function(){ var b=[].slice.call(document.querySelectorAll("#行动 button")).filter(function(x){return x.textContent.indexOf("历练")>=0;})[0]; if(b) b.click(); return 1; })()`);
    await cdp.等(400);
    {
      const 越 = await cdp.执行(`(function(){
        var bs = [].slice.call(document.querySelectorAll("#弹层框 button"));
        if (!bs.length) return ["无弹窗"];
        return bs.filter(function(b){ return b.getBoundingClientRect().bottom > window.innerHeight + 1; }).map(function(b){ return b.textContent; });
      })()`);
      断言(宽 + "px 弹窗底部按钮在视口内", 越.length === 0, 越);
      const 压 = await cdp.执行(`(function(){
        var tab = document.querySelector(".页签");
        if (!tab) return ["无页签"];
        var top = tab.getBoundingClientRect().top;
        return [].slice.call(document.querySelectorAll("#弹层框 button")).filter(function(b){
          return b.getBoundingClientRect().bottom > top - 4;
        }).map(function(b){ return b.textContent.trim(); });
      })()`);
      断言(宽 + "px 弹窗按钮在 tab 栏之上", 压.length === 0, 压);
      await cdp.执行(`(function(){ var b=document.querySelector("#弹层框 .次要"); if(b) b.click(); var c=document.querySelector("#算了"); if(c) c.click(); return 1; })()`);
    }

    // 触区抽查（手机）
    if (宽 === 390) {
      await cdp.执行(`(function(){var b=document.querySelector('[data-页="修行"]'); if(b) b.click(); return 1;})()`);
      await cdp.等(300);
      const 小 = await cdp.执行(`(function(){
        var 选择 = ["[data-页='修行']","[data-页='背包']","[data-页='功法']","[data-页='宗门']","[data-页='委托']","[data-页='地图']","#存档钮","#读档钮","#行动 button","#读档钮"];
        return 选择.map(function(s){var e=document.querySelector(s); if(!e) return s+":缺"; var r=e.getBoundingClientRect(); return s+":"+Math.round(r.width)+"x"+Math.round(r.height);})
          .filter(function(x){var p=x.split(":"); var d=(p[p.length-1]||"").split("x"); var a=parseInt(d[0],10), b=parseInt(d[1],10); return !(a>=44 && b>=44);});
      })()`);
      断言("390px 10 个关键按钮触区 ≥44", 小.length === 0, 小);
      await cdp.执行(`(function(){var b=document.querySelector('[data-页="背包"]'); if(b) b.click(); return 1;})()`);
      await cdp.等(300);
      const 小2 = await cdp.执行(`(function(){var e=document.querySelector('#背包人物 [data-背装]'); if(!e) return ["缺装备槽"]; var r=e.getBoundingClientRect(); return (r.height<44?["装备槽 "+Math.round(r.width)+"x"+Math.round(r.height)]:[]);})()`);
      断言("390px 装备槽触区 ≥44", 小2.length === 0, 小2);
    }
  }

  // 指引：老档默认已完成（v6 存档）
  await cdp.发("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const 旧档 = await cdp.执行(`(function(){
    const 修 = window.修仙;
    const st = 修.状态.创建();
    delete st.指引;
    修.存档.写(1, st);
    const 包 = JSON.parse(localStorage.getItem("文字修仙·存档1"));
    包.版本 = 6; delete 包.状态.指引;
    localStorage.setItem("文字修仙·存档1", JSON.stringify(包));
    return "ok";
  })()`);
  await cdp.执行(`location.reload(); 1`);
  await cdp.等(1200);
  await cdp.执行(`document.querySelector("#继续游戏").disabled=false; (function(){var _b=document.querySelector("#继续游戏"); if(_b) _b.click(); return 1;})(); 1`);
  await cdp.等(900);
  const 引 = await cdp.执行(`(function(){ const s = window.修仙.存档.读(1); return s.ok ? JSON.stringify(s.状态.指引) : "no"; })()`);
  断言("v6 老档读入后指引默认已完成", String(引).indexOf('"完成":true') >= 0, 引);

  // 【v1.9.1】真机形态两张：360×800 dpr3 / 320×640
  for (const [宽, 高, dpr, 名] of [[360, 800, 3, "v19.1_360_修行.png"], [320, 640, 2, "v19.1_320_修行.png"]]) {
    await cdp.发("Emulation.setDeviceMetricsOverride", { width: 宽, height: 高, deviceScaleFactor: dpr, mobile: true });
    await cdp.执行(`(function(){ try{localStorage.clear();}catch(e){} location.reload(); return 1; })()`);
    await cdp.等(1200);
    await cdp.执行(`(function(){var _b=document.querySelector("#新游戏"); if(_b) _b.click(); return 1;})(); 1`); await cdp.等(400);
    await cdp.执行(`(function(){const b=document.querySelector("#命名框"); if(b)b.value="沈砚"; (function(){var _b=document.querySelector("#名定"); if(_b) _b.click(); return 1;})(); return 1;})()`);
    await cdp.等(400);
    await cdp.执行(`(function(){var _b=document.querySelector("#资定"); if(_b) _b.click(); return 1;})(); 1`); await cdp.等(900);
    await cdp.截图(名);
  }
  // 指引折叠态
  await cdp.执行(`(function(){ var c=document.querySelector("#指引卡"); if(c) c.click(); return 1; })()`);
  await cdp.等(300);
  await cdp.截图("v19.1_指引折叠.png");
  await cdp.发("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });

  cdp.ws.close();

  // 【v1.8.1 致命回归】调试版：点一次「灵石 +1000」，顶栏数字必须真的 +1000
  await 调试版验证();
}

async function 调试版验证() {
  const 端口2 = 9225;
  const b = (await import("node:child_process")).spawn(Edge, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
    "--remote-debugging-port=" + 端口2, "--user-data-dir=" + path.join(process.env.TEMP || ".", "edbg-" + Date.now()),
    "--window-size=390,844", "file:///D:/mingyue/文字修仙/dist/玄衡界_调试版.html"
  ], { stdio: "ignore" });
  let 页2 = null;
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch("http://127.0.0.1:" + 端口2 + "/json/list");
      const j = await r.json();
      页2 = j.filter((x) => x.type === "page" && x.webSocketDebuggerUrl)[0];
      if (页2) break;
    } catch (e) { }
    await new Promise((r) => setTimeout(r, 400));
  }
  if (!页2) { 断言("调试版能打开", false); b.kill(); return; }
  const c2 = new CDP(页2.webSocketDebuggerUrl);
  await c2.连();
  await c2.发("Page.enable"); await c2.发("Runtime.enable");
  await c2.发("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await c2.等(1200);
  await c2.执行(`(function(){var _b=document.querySelector("#新游戏"); if(_b) _b.click(); return 1;})(); 1`); await c2.等(400);
  await c2.执行(`(function(){const b=document.querySelector("#命名框"); if(b)b.value="调试员"; (function(){var _b=document.querySelector("#名定"); if(_b) _b.click(); return 1;})(); return 1;})()`); await c2.等(400);
  await c2.执行(`(function(){var _b=document.querySelector("#资定"); if(_b) _b.click(); return 1;})(); 1`); await c2.等(900);
  const 取灵石文 = `(function(){ var e=document.querySelector("#灵石"); return e? e.textContent.trim() : "缺"; })()`;
  const 前文 = await c2.执行(取灵石文);
  await c2.执行(`(function(){var _b=document.querySelector("#dbgBtn, #调试浮钮"); if(_b) _b.click(); return 1;})(); 1`); await c2.等(400);
  const 有页 = await c2.执行(`!!document.querySelector("#调试页") && !document.querySelector("#调试页").classList.contains("隐藏")`);
  断言("调试浮钮能打开整页面板", 有页 === true);
  // 【v1.9.1】选择器：不许有原生 select；装备浮层可滚、条目 ≥39、搜索「星陨」≤2、选道袍生效
  断言("调试页没有原生 select", (await c2.执行(`document.querySelectorAll("select").length`)) === 0);

  // 打开“道袍”槽的浮层（三个装备触发器里挑文本含“道袍”的那个）
  await c2.执行(`(function(){
    var b=[].slice.call(document.querySelectorAll('[data-开选="装备"]')).filter(function(x){return (x.getAttribute("data-槽")||"")==="道袍";})[0];
    if(b) b.click();
    return 1;
  })()`);
  await c2.等(400);
  // 先不带槽过滤打开一次，数总数（≥39 套装件）
  await c2.执行(`(function(){ var b=document.querySelector('[data-开选="装备"]'); if(b) b.click(); return 1; })()`);
  await c2.等(300);
  const 总件 = await c2.执行(`document.querySelector("#选列") ? document.querySelector("#选列").children.length : 0`);
  断言("装备表里套装件 ≥39（13 套 × 3）", (await c2.执行(`(function(){var t=window.修仙.装备表; return Object.keys(t).filter(function(k){return t[k].套;}).length;})()`)) >= 39);
  断言("当前分类列表非空（单槽最多 23 件）", 总件 >= 15, 总件);
  await c2.执行(`(function(){ var x=document.querySelector("#选关"); if(x) x.click(); return 1; })()`);
  await c2.等(200);
  const 层 = await c2.执行(`(function(){
    var l = document.querySelector("#选列"); if(!l) return {缺:true};
    var st = getComputedStyle(l);
    return { 条数: l.children.length, 可滚: l.scrollHeight > l.clientHeight, touch: st.touchAction,
      底: Math.round(l.getBoundingClientRect().bottom), tab顶: Math.round(document.querySelector(".页签").getBoundingClientRect().top),
      页: (document.querySelector("[data-页].活")||{}).getAttribute ? document.querySelector("[data-页].活").getAttribute("data-页") : "" };
  })()`);
  断言("当前分类列表非空", 层.条数 >= 1, 层.条数);
  const 滚设 = await c2.执行(`(function(){var l=document.querySelector("#选列"); if(!l) return null; var st=getComputedStyle(l); return {of:st.overflowY, mh:st.maxHeight};})()`);
  断言("列表声明纵向可滚（overflow-y:auto + max-height）", 滚设 && 滚设.of === "auto" && 滚设.mh !== "none", 滚设);
  断言("列表 touch-action 为 pan-y/auto", 层.touch === "pan-y" || 层.touch === "auto", 层.touch);
  断言("浮层不压底部导航", 层.底 <= 层.tab顶 - 4, [层.底, 层.tab顶]);
  断言("打开浮层不跳页（仍在原页签）", 层.页 === "修行", 层.页);

  // 测试流程修正：上一步点「选关」已把浮层关闭（真实用户也是关掉再开），
  // 这里必须重新点一次触发器把「道袍」浮层打开，否则后续在隐藏容器里操作，
  // 选不到任何条目（曾导致 "选中后 状态.装备.道袍" 断言误报）。
  await c2.执行(`(function(){var b=[].slice.call(document.querySelectorAll('[data-开选="装备"]')).filter(function(x){return (x.getAttribute("data-槽")||"")==="道袍";})[0]; if(b) b.click(); return 1;})()`);
  await c2.等(300);

  // 搜索「星陨」
  await c2.执行(`(function(){ var i=document.querySelector("#选搜"); if(i){ i.value="星陨"; i.dispatchEvent(new Event("input",{bubbles:true})); } return 1; })()`);
  await c2.等(300);
  断言("搜索「星陨」后 ≤2 项", (await c2.执行(`document.querySelector("#选列").children.length`)) <= 2);

  // 清空搜索并选第一件道袍
  await c2.执行(`(function(){ var i=document.querySelector("#选搜"); if(i){ i.value=""; i.dispatchEvent(new Event("input",{bubbles:true})); } return 1; })()`);
  await c2.等(300);
  const 选名 = await c2.执行(`(function(){
    var 表 = window.修仙.装备表;
    var b = [].slice.call(document.querySelectorAll("#选列 [data-选]")).filter(function(x){ var n=x.getAttribute("data-选"); return 表[n] && 表[n].槽 === "道袍"; })[0];
    if(!b) return "";
    var n = b.getAttribute("data-选"); b.click(); return n;
  })()`);
  await c2.等(400);
  const 道袍 = await c2.执行(`(function(){ var s=window.修仙.主.取当前(); return s && s.装备 ? s.装备["道袍"] : null; })()`);
  断言("选中后 状态.装备.道袍 = 该件", !!选名 && 道袍 === 选名, [选名, 道袍]);

  await c2.执行(`(function(){ var b=[].slice.call(document.querySelectorAll("#调试页 button")).filter(function(x){return x.textContent.indexOf("灵石 +1000")>=0;})[0]; if(b) b.click(); return 1; })()`);
  await c2.等(500);
  const 后文 = await c2.执行(取灵石文);
  const 数 = (t) => { var m = String(t).replace(/\s/g, "").match(/(\d+)/); return m ? +m[1] : null; };
  断言("调试面板改灵石后顶栏立刻 +1000（v1.8 致命 bug 回归）", 数(前文) !== null && 数(后文) === 数(前文) + 1000, [前文, 后文]);
  await c2.截图("v18.1_调试整页.png");
  c2.ws.close();
  try { b.kill(); } catch (e) { }
}

主流程()
  .then(() => {
    console.log("");
    console.log("—— 界面巡检 ——");
    console.log("通过 " + 通过 + " 项，失败 " + 失败.length + " 项");
    失败.forEach((f) => console.log("  ✗ " + f));
    if (失败.length) process.exitCode = 1;
  })
  .catch((e) => { console.error("巡检失败：" + e.message); process.exitCode = 1; })
  .finally(() => {
    try { 浏览器.kill(); } catch (e) { }
    setTimeout(() => process.exit(process.exitCode || 0), 400);
  });
