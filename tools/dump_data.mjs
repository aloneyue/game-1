// 检查 data.js / data-equip.js 的结构（供导出图鉴用）
import fs from "node:fs";
import vm from "node:vm";

const ctx = { window: {}, console };
ctx.globalThis = ctx;
vm.createContext(ctx);

for (const f of ["js/data.js", "js/data-equip.js"]) {
  const code = fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
  vm.runInContext(code, ctx, { filename: f });
}

const X = ctx.window.修仙;
console.log("顶层键:", Object.keys(X).join(", "));
for (const k of ["功法表", "套装表", "装备表", "行商货表", "丹药表", "材料表"]) {
  const v = X[k];
  if (!v) { console.log(k, "= 无"); continue; }
  const keys = Object.keys(v);
  console.log(`${k}: ${keys.length} 项，示例键 ${keys.slice(0, 3).join("/")}`);
  const first = v[keys[0]];
  console.log("   结构:", JSON.stringify(first).slice(0, 400));
}
