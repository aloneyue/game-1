import { spawn } from "node:child_process";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const URL = "file:///D:/mingyue/%E6%96%87%E5%AD%97%E4%BF%AE%E4%BB%99/dist/%E7%8E%84%E8%A1%A1%E7%95%8C_%E8%B0%83%E8%AF%95%E7%89%88.html";
const PORT = 9337;
const p = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, "--window-size=390,844", URL], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 40 && !t; i++) { try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); t = j.find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {} if (!t) await sleep(250); }
const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const w = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (m, pr = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method: m, params: pr })); return new Promise((r) => w.set(i, r)); };
async function ev(x) { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true }); if (r.result?.exceptionDetails) return "EXC:" + (r.result.exceptionDetails.exception?.description || "").slice(0, 150); return r.result?.result?.value; }
await send("Page.enable"); await send("Runtime.enable"); await sleep(1200);
console.log("有浮钮:", await ev(`!!document.querySelector("#调试浮钮")`));
console.log("有面板:", await ev(`!!document.querySelector("#调试页")`));
console.log("面板类:", await ev(`(function(){var e=document.querySelector("#调试页"); return e? e.className : null;})()`));
console.log("点浮钮:", await ev(`(function(){var b=document.querySelector("#调试浮钮"); if(!b) return "no"; b.click(); return "ok";})()`));
await sleep(500);
console.log("点后面板类:", await ev(`(function(){var e=document.querySelector("#调试页"); return e? e.className : null;})()`));
ws.close(); p.kill();
