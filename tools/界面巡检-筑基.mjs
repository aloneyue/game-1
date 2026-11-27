/*
 * 界面巡检-筑基.mjs —— 正常一局只跑到筑基初期，打印“筑基余寿”，供界面巡检断言。
 * 复用 通关检查 的 AI（不注入存档），目标阶 10。
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 储 = new Map();
globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.localStorage = {
  getItem: (k) => (储.has(k) ? 储.get(k) : null),
  setItem: (k, v) => 储.set(k, String(v)),
  removeItem: (k) => 储.delete(k)
};
const 节 = () => ({
  textContent: "", innerHTML: "", className: "", style: {}, childNodes: [],
  classList: { add() { }, remove() { }, contains() { return false; }, toggle() { } },
  appendChild() { }, removeChild() { }, addEventListener() { }, setAttribute() { },
  getAttribute() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; },
  scrollTop: 0, scrollHeight: 0
});
globalThis.document = {
  getElementById: () => 节(), createElement: 节, querySelector: () => null,
  querySelectorAll: () => [], addEventListener() { }, readyState: "complete"
};
for (const f of ["data.js", "data-equip.js", "data-events.js", "data-历练.js", "state.js", "规则.js", "事件.js", "行动.js", "存档.js"]) {
  vm.runInThisContext(fs.readFileSync(path.join(根, "js", f), "utf8"), { filename: f });
}
const S = 修仙.状态, R = 修仙.规则, A = 修仙.行动;

const st = S.创建();
const 档 = [];
let 步 = 0;
// 这套策略和 通关检查 一致：有伤就医、缺钱采药卖料、够钱买丹、稳过就冲
while (R.阶序(st) < 10 && 步 < 4000) {
  步++;
  if (S.剩余寿元(st) <= 0) break;
  const 境 = S.当前境界(st);
  const 伤 = A.最高伤(st);
  if (伤 === "重伤" || 伤 === "濒死" || 伤 === "走火入魔") { A.疗伤(st); continue; }
  if (st.修为 < 境.修为需求) { A.打坐(st); continue; }
  const 息 = R.突破信息(st);
  if (息.可) { A.突破(st); continue; }
  const 丹 = 息.丹;
  const 价 = 丹 && 修仙.丹药表[丹] ? 修仙.丹药表[丹].价 : 0;
  if (丹 && (st.资源.丹药[丹] || 0) <= 0) {
    if (st.资源.灵石 >= 价) {
      if (st.地点 !== "平川城坊市") { A.移动(st, "平川城坊市"); continue; }
      A.买入(st, 丹, 1); continue;
    }
    if (st.地点 !== "北坡废观") { A.移动(st, "北坡废观"); continue; }
    A.采药(st); continue;
  }
  if (st.地点 === "北坡废观" && Object.keys(st.资源.材料).length) {
    A.移动(st, "平川城坊市");
    Object.keys(st.资源.材料).forEach((k) => A.卖材料(st, k, "全部"));
    continue;
  }
  A.打坐(st);
}
console.log("筑基阶段：" + st.身份.阶段 + " · " + S.年龄(st) + " 岁");
console.log("筑基余寿：" + S.剩余寿元(st));
