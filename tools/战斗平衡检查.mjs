/*
 * 战斗平衡检查.mjs —— 境界压制（v1.4）的数值验收。
 *
 * 为什么要有这个脚本：
 *   朋友试玩反馈「炼气一层的杂鱼一拳把前辈打成重伤」。改完之后不能只靠“感觉对了”，
 *   得把每个境界差下的重伤率、战死率跑出来看。这里用真实的 规则.判定遭遇 跑 10000 场，
 *   不另写一套“测试专用公式”——那样测的就不是游戏了。
 *
 * 验收线（用户 11-26 定）：
 *   Δ≥3：战死率 = 0%，重伤率 < 2%
 *   Δ≤-2：战死率 > 25%（境界压制是双向的）
 *
 * 跑法：node tools\战斗平衡检查.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 文件 = ["data.js", "data-events.js", "data-历练.js", "data-equip.js", "state.js", "规则.js", "事件.js", "行动.js", "存档.js"];

const 储 = new Map();
globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.localStorage = {
  getItem: (k) => (储.has(k) ? 储.get(k) : null),
  setItem: (k, v) => 储.set(k, String(v)),
  removeItem: (k) => 储.delete(k)
};

for (const f of 文件) {
  const 码 = fs.readFileSync(path.join(根, "js", f), "utf8");
  vm.runInThisContext(码, { filename: f });
}

const 修仙 = globalThis.修仙;
const R = 修仙.规则;
const 境界表 = 修仙.境界表;
const 参数 = 修仙.参数;

let 通过 = 0;
const 失败 = [];

function 断言(名, 条件, 实际) {
  if (条件) {
    通过++;
  } else {
    失败.push(名 + (实际 !== undefined ? "（实际 " + 实际 + "）" : ""));
  }
}

// ---- 模拟 ----

const 场次 = 10000;
// 用一个固定的「我」：炼气七层（阶 6），战力取境界基准 ×1.2（功法/法宝/属性的典型加成）。
const 我阶 = 6;
const 我战力 = Math.round(境界表[我阶].战力 * 1.2);

// 敌人基础战力取该境界的基准值（不含随机浮动）：这样表里的数只反映压制规则，
// 不掺“这一把刚好抽到个瘦的”的噪声。
function 跑一档(差) {
  const 敌阶 = 我阶 - 差;
  const 敌基础 = 境界表[敌阶].战力;
  const 计 = { 胜: 0, 轻伤: 0, 中伤: 0, 重伤: 0, 濒死: 0, 死: 0 };
  for (let i = 0; i < 场次; i++) {
    const r = R.判定遭遇(我阶, 我战力, 敌阶, 敌基础, {
      战: Math.random(), 伤: Math.random(), 死: Math.random()
    });
    if (r.结果 === "大成功" || r.结果 === "成功") { 计.胜++; continue; }
    if (r.死) { 计.死++; continue; }
    if (r.伤 === "轻伤") 计.轻伤++;
    else if (r.伤 === "中伤") 计.中伤++;
    else if (r.伤 === "重伤") 计.重伤++;
    else if (r.伤 === "濒死") 计.濒死++;
  }
  const 率 = (n) => Math.round((n / 场次) * 10000) / 100;
  return {
    差, 敌阶, 敌境: 境界表[敌阶].id,
    胜率: 率(计.胜), 轻伤率: 率(计.轻伤), 中伤率: 率(计.中伤),
    重伤率: 率(计.重伤), 濒死率: 率(计.濒死), 战死率: 率(计.死),
    压制: R.压制系数(差)
  };
}

console.log("—— 战斗平衡检查（境界压制 v1.4）——");
console.log("模拟口径：我 = " + 境界表[我阶].id + "（战力 " + 我战力 + "），每档 " + 场次 + " 场。");
console.log("敌人战力取该境界基准值，不含随机浮动。\n");

const 表 = [];
for (let 差 = 6; 差 >= -3; 差--) 表.push(跑一档(差));

const 头 = ["Δ", "敌方境界", "压制", "胜率%", "轻伤%", "中伤%", "重伤%", "濒死%", "战死%"];
const 行 = 表.map((r) => [
  (r.差 >= 0 ? "+" : "") + r.差, r.敌境, "×" + r.压制,
  r.胜率, r.轻伤率, r.中伤率, r.重伤率, r.濒死率, r.战死率
]);
const 宽 = 头.map((h, i) => Math.max(显示宽(h), ...行.map((x) => 显示宽(String(x[i])))));
function 显示宽(s) {
  let w = 0;
  for (const ch of String(s)) w += /[\u4e00-\u9fa5]/.test(ch) ? 2 : 1;
  return w;
}
function 补(s, w) {
  s = String(s);
  return s + " ".repeat(Math.max(0, w - 显示宽(s)));
}
console.log(头.map((h, i) => 补(h, 宽[i])).join("  "));
console.log(宽.map((w) => "─".repeat(w)).join("  "));
行.forEach((r) => console.log(r.map((v, i) => 补(v, 宽[i])).join("  ")));
console.log("");

// ---- 断言 ----

// 1. 压制系数单调：差越大，敌人越打不动
for (let 差 = 6; 差 > -3; 差--) {
  断言("压制系数随 Δ 递减（Δ=" + 差 + "）", R.压制系数(差) <= R.压制系数(差 - 1) + 1e-9,
    R.压制系数(差) + " vs " + R.压制系数(差 - 1));
}
断言("Δ≥5 压制到 0.15", Math.abs(R.压制系数(5) - 0.15) < 1e-9 && Math.abs(R.压制系数(9) - 0.15) < 1e-9, R.压制系数(9));
断言("Δ=0 不压制", Math.abs(R.压制系数(0) - 1) < 1e-9, R.压制系数(0));
断言("Δ=-2 → 1.5 倍", Math.abs(R.压制系数(-2) - 1.5) < 1e-9, R.压制系数(-2));

// 2. 受伤上限
断言("Δ≥3 最多轻伤", R.伤势上限(3) === 1 && R.伤势上限(7) === 1, R.伤势上限(7));
断言("Δ=2 最多中伤", R.伤势上限(2) === 2, R.伤势上限(2));
断言("Δ=1 最多重伤", R.伤势上限(1) === 3, R.伤势上限(1));
断言("Δ≤0 才可能濒死", R.伤势上限(0) === 4 && R.伤势上限(-3) === 4, R.伤势上限(-3));

// 3. 战死条件：只有敌人不弱于你时才判死
断言("Δ>0 战死率为 0", R.战死率(1) === 0 && R.战死率(5) === 0, R.战死率(5));
断言("Δ=0 战死率 12%", Math.abs(R.战死率(0) - 0.12) < 1e-9, R.战死率(0));
断言("Δ 越负战死率越高", R.战死率(-1) > R.战死率(0) && R.战死率(-2) > R.战死率(-1), R.战死率(-2));

// 4. 模拟结果验收
表.filter((r) => r.差 >= 3).forEach((r) => {
  断言("Δ=" + r.差 + " 战死率 0%", r.战死率 === 0, r.战死率 + "%");
  断言("Δ=" + r.差 + " 重伤率 < 2%", r.重伤率 < 2, r.重伤率 + "%");
});
表.filter((r) => r.差 <= -2).forEach((r) => {
  断言("Δ=" + r.差 + " 战死率 > 25%", r.战死率 > 25, r.战死率 + "%");
});

// 5. 同阶：既不该稳死，也不该无伤（要有压力）
const 同阶 = 表.find((r) => r.差 === 0);
断言("同阶战死率 0.5%—15%（有压力但不劝退；每次抽样会小幅浮动）", 同阶.战死率 >= 0.5 && 同阶.战死率 <= 15, 同阶.战死率 + "%");
断言("同阶胜率 40%—70%", 同阶.胜率 >= 40 && 同阶.胜率 <= 70, 同阶.胜率 + "%");

// 6. 高低两端都不能“反向”：压着打时胜率要很高
const 压制 = 表.find((r) => r.差 === 5);
断言("Δ=5 胜率 > 90%", 压制.胜率 > 90, 压制.胜率 + "%");

console.log("通过 " + 通过 + " 项，失败 " + 失败.length + " 项");
if (失败.length) {
  失败.forEach((f) => console.log("× " + f));
  console.log("有失败项");
  process.exit(1);
}
console.log("全部通过");
