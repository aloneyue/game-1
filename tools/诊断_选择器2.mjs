// 诊断：进游戏 → 开调试面板 → 开「道袍」选择器 → 打印条目与槽位分布
import { spawn } from "node:child_process";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const URL = "file:///D:/mingyue/%E6%96%87%E5%AD%97%E4%BF%AE%E4%BB%99/dist/%E7%8E%84%E8%A1%A1%E7%95%8C_%E8%B0%83%E8%AF%95%E7%89%88.html";
const PORT = 9334;
const p = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, "--window-size=390,844", URL], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let t;
for (let i = 0; i < 40 && !t; i++) {
  try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); t = j.find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {}
  if (!t) await sleep(250);
}
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const w = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r) => w.set(i, r)); };
async function ev(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return "EXC:" + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text).slice(0, 200);
  return r.result?.result?.value;
}
const 点 = (文字) => ev(`(function(){var b=[].slice.call(document.querySelectorAll("button")).filter(function(x){return x.textContent.trim().indexOf(${JSON.stringify(文字)})>=0;})[0]; if(b){b.click();return "ok";} return "no";})()`);

await send("Page.enable"); await send("Runtime.enable");
await sleep(1000);
await ev("localStorage.clear(); 1"); await sleep(300);
console.log("新的开始:", await 点("新的开始")); await sleep(500);
console.log("就这个名:", await 点("就这个名")); await sleep(500);
console.log("就选这一组:", await 点("就选这一组")); await sleep(700);
console.log("--- 进入游戏 ---");
console.log("有当前状态:", await ev("!!(window.修仙.主 && window.修仙.主.取当前 && window.修仙.主.取当前())"));

console.log("点调钮:", await ev(`(function(){var b=document.querySelector("#调试浮钮"); if(!b) return "no"; b.click(); return "ok";})()`));
await sleep(600);
console.log("调试页可见:", await ev(`!!document.querySelector("#调试页") && !document.querySelector("#调试页").classList.contains("隐藏")`));
console.log("道袍触发器数:", await ev(`[].slice.call(document.querySelectorAll('[data-开选="装备"][data-槽="道袍"]')).length`));
console.log("开道袍:", await ev(`(function(){var b=document.querySelector('[data-开选="装备"][data-槽="道袍"]'); if(!b) return "no"; b.click(); return "ok";})()`));
await sleep(600);
console.log("选页可见:", await ev(`!!document.querySelector("#调试选页") && !document.querySelector("#调试选页").classList.contains("隐藏")`));
console.log("条目数:", await ev(`document.querySelectorAll("#选列 [data-选]").length`));
console.log("前8个id:", await ev(`[].slice.call(document.querySelectorAll("#选列 [data-选]")).slice(0,8).map(function(b){return b.getAttribute("data-选");})`));
console.log("槽位分布:", await ev(`(function(){var 表=window.修仙.装备表;var c={};[].slice.call(document.querySelectorAll("#选列 [data-选]")).forEach(function(b){var n=b.getAttribute("data-选");var s=(表[n]&&表[n].槽)||"?";c[s]=(c[s]||0)+1;});return c;})()`));
console.log("标题:", await ev(`(document.querySelector(".选头 b")||{}).textContent`));

ws.close(); p.kill();
