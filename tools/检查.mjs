/*
 * 检查.mjs —— 数据与内容的一致性格检查（不跑游戏，只查表）。
 *
 * 为什么要这个：境界表、属性名、地点、物品表分散在 data.js，
 * 而 48 张事件卡在 data-events.js。两边任何一处改名而另一处没跟，
 * 程序不会报错——它只会静默跳过那个效果，玩家看到的就是"选了没反应"。
 * 这个脚本就是把这类"静默失败"提前抓出来。
 *
 * 用法：node tools/检查.mjs
 * 退出码：引擎/数据层有问题 → 1；只有内容引用对不上 → 0（并列出清单）
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const 根 = path.resolve(import.meta.dirname, "..");

globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};

for (const 名 of ["data.js", "data-events.js", "data-equip.js"]) {
  vm.runInThisContext(fs.readFileSync(path.join(根, "js", 名), "utf8"), { filename: 名 });
}

const 仙 = globalThis.修仙;

let 错 = 0;
const 内容问题 = [];

function 断言(名, 条件, 附加) {
  if (条件) {
    console.log("  √ " + 名);
  } else {
    错++;
    console.log("  ✗ " + 名 + (附加 === undefined ? "" : "  ← " + JSON.stringify(附加)));
  }
}

console.log("【境界表】");
断言("18 阶", 仙.境界表.length === 18, 仙.境界表.length);
断言("首阶炼气一层", 仙.境界表[0].id === "炼气一层");
断言("末阶金丹圆满", 仙.境界表[17].id === "金丹圆满");

let 累 = 0;
let 连 = true;
仙.境界表.forEach(function (境) {
  if (境.道行起点 !== 累) 连 = false;
  累 += 境.修为需求;
});
断言("道行起点逐阶连续", 连);
断言("总道行 28000", 累 === 28000, 累);

const 四处 = 仙.境界表.filter(function (x) { return x.大突破; }).map(function (x) { return x.id; });
断言("大突破四处（炼气三/六、炼气圆满、筑基圆满）",
  四处.join(",") === "炼气三层,炼气六层,炼气圆满,筑基圆满", 四处);

const 旬 = 仙.境界表.reduce(function (和, 境) { return 和 + 境.修为需求 / 境.打坐每旬; }, 0);
断言("纯打坐 200—260 旬", 旬 > 200 && 旬 < 260, Math.round(旬));

console.log("【属性与状态】");
断言("四属性 = 根基/神识/悟性/灵根", 仙.属性名.join(",") === "根基,神识,悟性,灵根", 仙.属性名);
断言("开局属性齐全", 仙.属性名.every(function (名) { return Number.isFinite(仙.开局.属性[名]); }), 仙.开局.属性);
断言("状态表 14 种（含四级伤势）", Object.keys(仙.状态表).length === 14, Object.keys(仙.状态表));
断言("状态字段合法", Object.keys(仙.状态表).every(function (k) {
  const 项 = 仙.状态表[k];
  return typeof 项.属性乘 === "number" && typeof 项.属性上限乘 === "number" && typeof 项.打坐乘 === "number";
}));

console.log("【地点与物品】");
断言("地点 20 个（v1.6）", Object.keys(仙.地点表).length === 20, Object.keys(仙.地点表));
断言("采药地点都在地点表里", (仙.采药地点 || []).every(function (地) { return !!仙.地点表[地]; }), 仙.采药地点);
断言("开局地点合法", !!仙.地点表[仙.开局.地点], 仙.开局.地点);
断言("开局功法合法", !!仙.功法表[仙.开局.功法.主修.id], 仙.开局.功法.主修.id);
断言("开局法宝合法", Object.keys(仙.开局.法宝).every(function (槽) {
  const id = 仙.开局.法宝[槽];
  return id === null || (!!仙.法宝表[id] && 仙.法宝表[id].槽 === 槽);
}), 仙.开局.法宝);
断言("功法品阶 黄/玄/地/天", ["黄品", "玄品", "地品", "天品"].every(function (p) { return Object.keys(仙.功法表).some(function (k) { return 仙.功法表[k].品阶 === p; }); }));
断言("法宝槽位自洽", Object.keys(仙.法宝表).every(function (k) {
  return ["兵器", "护身", "本命", "辅器"].indexOf(仙.法宝表[k].槽) >= 0;
}));
断言("丹药都有价", Object.keys(仙.丹药表).every(function (k) { return Number.isFinite(仙.丹药表[k].价); }));
断言("配方材料都存在", Object.keys(仙.配方表).every(function (丹) {
  const 料 = 仙.配方表[丹].材料;
  return Object.keys(料).every(function (k) { return !!仙.材料表[k]; });
}));
断言("配方产物都是丹药", Object.keys(仙.配方表).every(function (丹) { return !!仙.丹药表[丹]; }));
断言("解锁地点都存在", 仙.境界表.every(function (境) {
  return (境.解锁 || []).every(function (地) { return !!仙.地点表[地]; });
}));

console.log("【事件卡 → 数据表】");
const 卡表 = 仙.事件表 || [];
断言("事件卡 54 张（v1.5 加了 6 张链卡）", 卡表.length === 54, 卡表.length);
断言("每张卡有 id/题/文/选", 卡表.every(function (卡) {
  return 卡.id && 卡.题 && 卡.文 && Array.isArray(卡.选) && 卡.选.length >= 2;
}));
断言("卡 id 不重复", new Set(卡表.map(function (卡) { return 卡.id; })).size === 卡表.length);

function 查效果(卡, 效果) {
  if (!效果) return;
  const 处 = 卡.id;
  if (效果.属性) {
    Object.keys(效果.属性).forEach(function (名) {
      if (仙.属性名.indexOf(名) < 0) 内容问题.push(处 + "：未知属性「" + 名 + "」");
    });
  }
  if (效果.功法 && !仙.功法表[效果.功法]) 内容问题.push(处 + "：未知功法「" + 效果.功法 + "」");
  if (效果.法宝 && !仙.法宝表[效果.法宝]) 内容问题.push(处 + "：未知法宝「" + 效果.法宝 + "」");
  if (效果.丹药) {
    Object.keys(效果.丹药).forEach(function (k) {
      if (!仙.丹药表[k]) 内容问题.push(处 + "：未知丹药「" + k + "」");
    });
  }
  if (效果.材料) {
    Object.keys(效果.材料).forEach(function (k) {
      if (!仙.材料表[k]) 内容问题.push(处 + "：未知材料「" + k + "」");
    });
  }
  (效果.状态加 || []).forEach(function (项) {
    if (!仙.状态表[项[0]]) 内容问题.push(处 + "：未知状态「" + 项[0] + "」");
  });
  (效果.状态去 || []).forEach(function (类) {
    if (!仙.状态表[类]) 内容问题.push(处 + "：未知状态「" + 类 + "」");
  });
  if (效果.战斗) {
    查效果(卡, 效果.战斗.胜);
    查效果(卡, 效果.战斗.败);
  }
}

卡表.forEach(function (卡) {
  (卡.地 || []).forEach(function (地) {
    if (!仙.地点表[地]) 内容问题.push(卡.id + "：未知地点「" + 地 + "」");
  });
  卡.选.forEach(function (选) { 查效果(卡, 选[2]); });
});

if (内容问题.length) {
  console.log("  ⚠ 内容引用对不上 " + 内容问题.length + " 处（不是引擎问题，交给内容侧修）：");
  内容问题.slice(0, 40).forEach(function (s) { console.log("     · " + s); });
  if (内容问题.length > 40) console.log("     · …另有 " + (内容问题.length - 40) + " 处");
} else {
  console.log("  √ 事件卡引用的地点/属性/功法/法宝/丹药/材料/状态全部存在");
}

console.log("");
console.log(错 === 0 ? "数据层检查：全部通过" : "数据层检查：失败 " + 错 + " 项");
process.exit(错 === 0 ? 0 : 1);
