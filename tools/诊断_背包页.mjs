// 诊断：进游戏 → 点「背包」页签 → 打印人物区与装备槽的可见性/尺寸
import { spawn } from "node:child_process";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const URL = "file:///D:/mingyue/%E6%96%87%E5%AD%97%E4%BF%AE%E4%BB%99/index.html";
const PORT = 9335;
const p = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, "--window-size=390,844", URL], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t;
for (let i = 0; i < 40 && !t; i++) { try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); t = j.find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {} if (!t) await sleep(250); }
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const w = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r) => w.set(i, r)); };
async function ev(expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) return "EXC:" + (r.result.exceptionDetails.exception?.description || "").slice(0, 160); return r.result?.result?.value; }
await send("Page.enable"); await send("Runtime.enable"); await sleep(1000);
await ev("localStorage.clear(); 1"); await sleep(200);
const 点 = (文字) => ev(`(function(){var b=[].slice.call(document.querySelectorAll("button")).filter(function(x){return x.textContent.trim().indexOf(${JSON.stringify(文字)})>=0;})[0]; if(b){b.click();return 1;} return 0;})()`);
await 点("新的开始"); await sleep(400); await 点("就这个名"); await sleep(400); await 点("就选这一组"); await sleep(600);
console.log("页签列表:", await ev(`[].slice.call(document.querySelectorAll("[data-页]")).map(function(b){return b.getAttribute("data-页");})`));
console.log("点背包:", await ev(`(function(){var b=document.querySelector('[data-页="背包"]'); if(!b) return "无"; b.click(); return 1;})()`));
await sleep(500);
console.log("背包人物存在:", await ev(`!!document.querySelector("#背包人物")`));
console.log("人物区尺寸:", await ev(`(function(){var e=document.querySelector("#背包人物"); if(!e) return null; var r=e.getBoundingClientRect(); return [Math.round(r.width),Math.round(r.height)];})()`));
console.log("装备槽数量:", await ev(`document.querySelectorAll("[data-装备槽]").length`));
console.log("装备槽尺寸:", await ev(`(function(){var e=document.querySelector("[data-装备槽]"); if(!e) return null; var r=e.getBoundingClientRect(); var s=getComputedStyle(e); return [Math.round(r.width),Math.round(r.height),s.display,s.visibility];})()`));
ws.close(); p.kill();
