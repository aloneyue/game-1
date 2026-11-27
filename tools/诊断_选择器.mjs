// 诊断：打开调试版 → 调试页 → 道袍选择器，打印列表条目与槽位分布
import { spawn } from "node:child_process";
import fs from "node:fs";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const URL = "file:///D:/mingyue/%E6%96%87%E5%AD%97%E4%BF%AE%E4%BB%99/dist/%E7%8E%84%E8%A1%A1%E7%95%8C_%E8%B0%83%E8%AF%95%E7%89%88.html";
const PORT = 9333;

const p = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, "--window-size=390,844", URL], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const j = await r.json();
      const t = j.find((x) => x.type === "page" && x.webSocketDebuggerUrl);
      if (t) return t;
    } catch {}
    await sleep(250);
  }
  throw new Error("没拿到 target");
}

const t = await targets();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0;
const waiters = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m); waiters.delete(m.id); }
};
await new Promise((r) => (ws.onopen = r));
function send(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((r) => waiters.set(mid, r));
}
async function ev(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return "EXC:" + r.result.exceptionDetails.text;
  return r.result?.result?.value;
}

await send("Page.enable"); await send("Runtime.enable");
await sleep(1200);
// 清空 localStorage 后 reload，保证有存档创建流程
await ev("localStorage.clear(); 1");
await sleep(300);

console.log("版本标记:", await ev("!!window.修仙"));
console.log("有主模块:", await ev("!!(window.修仙 && window.修仙.主)"));

// 直接构造一个有存档的局面：调用游戏开始（点“新的开始”若存在）
console.log("开始页按钮:", await ev(`[].slice.call(document.querySelectorAll("button")).map(b=>b.textContent.trim()).slice(0,8)`));

ws.close(); p.kill();
