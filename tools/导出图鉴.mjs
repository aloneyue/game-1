// 导出《玄衡界》装备与功法图鉴（从游戏数据直接生成，保证与游戏一致）
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ctx = { console };
ctx.window = ctx;
ctx.globalThis = ctx;
ctx.修仙 = {};
vm.createContext(ctx);
for (const f of ["js/data.js", "js/data-equip.js"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
}
const X = ctx.修仙;

const 品阶序 = { 黄品: 0, 玄品: 1, 地品: 2, 天品: 3 };
const 槽序 = { 武器: 0, 道袍: 1, 法宝: 2 };

function 加成文本(a) {
  const out = [];
  if (a.攻击) out.push(`攻击 +${a.攻击}`);
  if (a.防御) out.push(`防御 +${a.防御}`);
  if (a.气血) out.push(`气血 +${a.气血}`);
  if (a.打坐) out.push(`打坐 +${Math.round(a.打坐 * 1000) / 10}%`);
  if (a.稳定) out.push(`稳定 +${a.稳定}`);
  return out.join("  ") || "无";
}

const 套表 = X.套装表 || {};
const 装表 = X.装备表 || {};
const 功表 = X.功法表 || {};

const 件 = Object.values(装表);
const 套件 = 件.filter((e) => e.套);
const 散件 = 件.filter((e) => !e.套);

const L = [];
const line = (s = "") => L.push(s);

line("玄衡界 · 霁川纪　装备与功法图鉴");
line("版本 v1.7　｜　由游戏内数据（js/data.js、js/data-equip.js）直接导出，非手写");
line("生成时间：" + new Date().toLocaleString("zh-CN"));
line("=".repeat(64));
line();
line(`【总览】功法 ${Object.keys(功表).length} 部　套装 ${Object.keys(套表).length} 套 × 3 件 = ${套件.length} 件　散件 ${散件.length} 件　装备合计 ${件.length} 件`);
line();
line("【装备属性五项口径】");
line("  攻击：直接加战力　　防御：战斗减伤点数　　气血：战斗耐久上限");
line("  打坐：打坐收益百分比　　稳定：突破稳定度点数");
line("  每件 2—4 项非零；套装件单件数值低于同阶散件 15%（补偿是套装效果），散件高 15%");
line();
line("=".repeat(64));
line("一、功法");
line("=".repeat(64));

const 功名列表 = Object.keys(功表);
const 功法列表 = 功名列表
  .map((k) => Object.assign({ 名: k }, 功表[k]))
  .sort(
    (a, b) => (品阶序[a.品阶] ?? 9) - (品阶序[b.品阶] ?? 9) || String(a.名).localeCompare(String(b.名), "zh")
  );
const 功法分组 = {};
for (const g of 功法列表) (功法分组[g.品阶] ||= []).push(g);

for (const 品 of ["黄品", "玄品", "地品", "天品"]) {
  const arr = 功法分组[品] || [];
  if (!arr.length) continue;
  line();
  line(`◆ ${品}　${arr.length} 部（层上限 ${arr[0].上限层 ?? arr[0].层上限 ?? "?"}）`);
  for (const g of arr) {
    const 上限 = g.上限层 ?? g.层上限 ?? "?";
    const 每层 = g.每层加成 || g.每层 || {};
    const 定位分 = {
      打坐: (每层.打坐 || 0) * 100,
      战力: (每层.战力 || 0) * 100,
      稳定度: (每层.稳定度 || 0) * 5,
    };
    const 定位 = Object.keys(定位分).sort((a, b) => 定位分[b] - 定位分[a])[0];
    const 倍率 = { 黄品: 1, 玄品: 2.5, 地品: 5, 天品: 10 }[g.品阶] ?? 1;
    const 首层价 = Math.round(30 * 1 * (1 + 0 * 0.35) * 倍率);
    const 满层价 = Math.round(30 * 上限 * (1 + 17 * 0.35) * 倍率);
    line(`  · ${g.名}`);
    line(`      品阶 ${g.品阶}　定位 ${定位}　层上限 ${上限}`);
    const 加成行 = [];
    if (每层.打坐) 加成行.push(`打坐 +${Math.round(每层.打坐 * 1000) / 10}%`);
    if (每层.战力) 加成行.push(`战力 +${Math.round(每层.战力 * 1000) / 10}%`);
    if (每层.稳定度) 加成行.push(`稳定度 +${每层.稳定度}`);
    line(`      每层加成：${加成行.join("　") || "无"}`);
    line(`      修习价：首层约 ${首层价} 灵石 ～ 金丹期满层约 ${满层价} 灵石（价 = 30×当前层×(1+境界阶×0.35)×品阶倍率）`);
    if (g.说明) line(`      说明：${g.说明}`);
  }
}

line();
line("=".repeat(64));
line("二、套装（13 套 × 3 件：武器 / 道袍 / 法宝）");
line("=".repeat(64));

const 套名列表 = Object.keys(套表).sort(
  (a, b) => (品阶序[套表[a].品阶] ?? 9) - (品阶序[套表[b].品阶] ?? 9) || String(a).localeCompare(String(b), "zh")
);

for (const 名 of 套名列表) {
  const 套 = 套表[名];
  const 我的件 = 套件.filter((e) => e.套 === 名).sort((a, b) => (槽序[a.槽] ?? 9) - (槽序[b.槽] ?? 9));
  line();
  line(`◆ ${名}　${套.品阶}　主题 ${套.主题 || "—"}　（${我的件.length}/3 件）`);
  if (套.说明) line(`   ${套.说明}`);
  line("   ── 单件 ──");
  for (const e of 我的件) {
    line(`   ${e.槽}：${e.名}　价 ${e.价 ?? "?"} 灵石`);
    line(`        ${加成文本(e.加成 || e.属性 || {})}`);
  }
  if (Array.isArray(套.档)) {
    line("   ── 套装效果 ──");
    for (const d of 套.档) {
      const 效果 = [];
      if (d.战力) 效果.push(`战力 +${Math.round(d.战力 * 1000) / 10}%`);
      if (d.攻击) 效果.push(`攻击 +${d.攻击}`);
      if (d.防御) 效果.push(`防御 +${d.防御}`);
      if (d.气血) 效果.push(`气血 +${d.气血}`);
      if (d.打坐) 效果.push(`打坐 +${Math.round(d.打坐 * 1000) / 10}%`);
      if (d.稳定) 效果.push(`稳定 +${d.稳定}`);
      line(`       集齐 ${d.件} 件：${效果.join("  ")}${d.特效 ? "　【" + d.特效 + "】" : ""}`);
    }
  }
}

line();
line("=".repeat(64));
line(`三、散件（${散件.length} 件，不参与任何套装）`);
line("=".repeat(64));
const 散分组 = {};
for (const e of 散件.sort((a, b) => (品阶序[a.品阶] ?? 9) - (品阶序[b.品阶] ?? 9))) {
  (散分组[e.品阶] ||= []).push(e);
}
for (const 品 of ["黄品", "玄品", "地品", "天品"]) {
  const arr = 散分组[品] || [];
  if (!arr.length) continue;
  line();
  line(`◆ ${品}　${arr.length} 件`);
  for (const e of arr) {
    line(`  · ${e.名}（${e.槽}）　价 ${e.价 ?? "?"} 灵石`);
    line(`      ${加成文本(e.加成 || e.属性 || {})}${e.说明 ? "　// " + e.说明 : ""}`);
  }
}

line();
line("=".repeat(64));
line("四、速查");
line("=".repeat(64));
line("品阶　层上限　修习价倍率　颜色");
line("黄品　3 层　　×1　　　　　棕黄");
line("玄品　5 层　　×2.5　　　　青");
line("地品　7 层　　×5　　　　　紫");
line("天品　9 层　　×10　　　　 金");
line();
line("流派推荐：");
line("  打坐流：黄品「青禾农事」套 + 打坐型功法（青禾引气诀 / 九霄太虚经）");
line("  战力流：战力型功法（太上御雷真解）+ 高攻击武器散件");
line("  稳突破：道袍为主的稳定加成型套装 + 稳定度型功法");
line();
line("（本文档由 tools/导出图鉴.mjs 生成，改数值请改 js/data-equip.js、js/data.js 后重新生成）");

const out = path.join(ROOT, "qa", "v17_图鉴_完整.txt");
fs.writeFileSync(out, L.join("\r\n"), "utf8");
console.log("已生成:", out, fs.statSync(out).size, "字节，", L.length, "行");

// 同时输出一份到桌面（用户要求）
const 桌面 = path.join(process.env.USERPROFILE || "", "Desktop", "玄衡界_装备功法图鉴.txt");
try {
  fs.copyFileSync(out, 桌面);
  console.log("已复制到桌面:", 桌面);
} catch (e) {
  console.log("复制桌面失败:", e.message);
}
