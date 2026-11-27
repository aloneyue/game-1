import { spawn } from "node:child_process";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const URL = "file:///D:/mingyue/%E6%96%87%E5%AD%97%E4%BF%AE%E4%BB%99/index.html";
const PORT = 9336;
const p = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, "--window-size=390,844", URL], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 40 && !t; i++) { try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); t = j.find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {} if (!t) await sleep(250); }
const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const w = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (m, pr = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method: m, params: pr })); return new Promise((r) => w.set(i, r)); };
async function ev(x) { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true }); if (r.result?.exceptionDetails) return "EXC:" + (r.result.exceptionDetails.exception?.description || "").slice(0, 120); return r.result?.result?.value; }
await send("Page.enable"); await send("Runtime.enable"); await sleep(900);
await ev("localStorage.clear(); 1");
const 点 = (s) => ev(`(function(){var b=[].slice.call(document.querySelectorAll("button")).filter(function(x){return x.textContent.trim().indexOf(${JSON.stringify(s)})>=0;})[0]; if(b){b.click();return 1;} return 0;})()`);
await 点("新的开始"); await sleep(350); await 点("就这个名"); await sleep(350); await 点("就选这一组"); await sleep(500);
await ev(`(function(){var b=document.querySelector('[data-页="背包"]'); if(b) b.click(); return 1;})()`); await sleep(400);
console.log(await ev(`(function(){
  var e=document.querySelector("[data-装备槽]"); var out=[];
  while(e && out.length<6){ var r=e.getBoundingClientRect(); var s=getComputedStyle(e);
    out.push([e.tagName+"."+(e.className||"")+"#"+(e.id||""), Math.round(r.width), Math.round(r.height), s.display, s.position, s.overflow, s.flex]);
    e=e.parentElement; }
  return out;
})()`));
ws.close(); p.kill();
