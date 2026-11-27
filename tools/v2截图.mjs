// v2.0 截图：进游戏 → 修行页 / 背包页 / 功法页（390 与 360 各一套）
import { spawn } from "node:child_process";
import fs from "node:fs";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const URL = "file:///D:/mingyue/%E6%96%87%E5%AD%97%E4%BF%AE%E4%BB%99/dist/%E7%8E%84%E8%A1%A1%E7%95%8C.html";
const OUT = "D:\\mingyue\\文字修仙\\qa";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shoot(width, height, tag) {
  const port = 9400 + width % 100;
  const p = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, "--hide-scrollbars", URL], { stdio: "ignore" });
  let t;
  for (let i = 0; i < 60 && !t; i++) { try { const j = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); t = j.find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {} if (!t) await sleep(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const w = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
  await new Promise((r) => (ws.onopen = r));
  const send = (m, pr = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method: m, params: pr })); return new Promise((r) => w.set(i, r)); };
  const ev = async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true })).result?.result?.value;
  const shotFile = async (name) => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(`${OUT}\\${name}`, Buffer.from(r.result.data, "base64"));
    console.log("  ->", name);
  };
  await send("Page.enable"); await send("Runtime.enable");
  await sleep(1200);
  await ev("localStorage.clear(); 1"); await sleep(300);
  const 点 = (s) => ev(`(function(){var b=[].slice.call(document.querySelectorAll("button")).filter(function(x){return x.textContent.trim().indexOf(${JSON.stringify(s)})>=0;})[0]; if(b){b.click();return 1;} return 0;})()`);
  await 点("新的开始"); await sleep(500); await 点("就这个名"); await sleep(500); await 点("就选这一组"); await sleep(900);
  await shotFile(`v2.0_${tag}_修行.png`);
  await ev(`(function(){var b=document.querySelector('[data-页="背包"]'); if(b) b.click(); return 1;})()`); await sleep(600);
  await shotFile(`v2.0_${tag}_背包.png`);
  await ev(`(function(){var b=document.querySelector('[data-页="功法"]'); if(b) b.click(); return 1;})()`); await sleep(500);
  await shotFile(`v2.0_${tag}_功法.png`);
  ws.close(); p.kill();
  await sleep(400);
}

await shoot(390, 844, "390");
await shoot(360, 800, "360");
console.log("完成");
