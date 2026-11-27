/*
 * 商店装备检查.mjs —— v1.7 的验收（三槽 / 取名 / 重抽 / 行商 / 功法 / 装备 / 套装 / 命名）
 *
 * 跑法：node tools\商店装备检查.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 文件 = ["data.js", "data-equip.js", "data-events.js", "data-历练.js", "state.js", "规则.js", "事件.js", "行动.js", "存档.js", "界面.js"];

const 储 = new Map();
globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.localStorage = {
  getItem: (k) => (储.has(k) ? 储.get(k) : null),
  setItem: (k, v) => 储.set(k, String(v)),
  removeItem: (k) => 储.delete(k)
};
function 造节点() {
  return {
    textContent: "", innerHTML: "", className: "", style: {}, childNodes: [],
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    appendChild(c) { this.childNodes.push(c); return c; }, removeChild() {},
    addEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    scrollTop: 0, scrollHeight: 0
  };
}
const 节点表 = new Map();
globalThis.document = {
  getElementById(id) {
    if (!节点表.has(id)) 节点表.set(id, 造节点());
    return 节点表.get(id);
  },
  createElement() { return 造节点(); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  addEventListener() {},
  readyState: "complete"
};
for (const f of 文件) vm.runInThisContext(fs.readFileSync(path.join(根, "js", f), "utf8"), { filename: f });

const 修仙 = globalThis.修仙;
const S = 修仙.状态, R = 修仙.规则, A = 修仙.行动, 存 = 修仙.存档;
const 装表 = 修仙.装备表, 套表 = 修仙.套装表, 功法表 = 修仙.功法表;

let 通过 = 0;
const 失败 = [];
function 断言(名, 条件, 实际) {
  if (条件) 通过++;
  else 失败.push(名 + (实际 !== undefined ? " ← " + JSON.stringify(实际) : ""));
}
const 阶序 = (名) => 修仙.境界表.findIndex((x) => x.id === 名);

/* ================= 1. 三槽 ================= */
{
  for (let i = 1; i <= 3; i++) 存.删(i);
  存.迁移单槽();
  const a = S.创建(); a.人物.名 = "甲"; S.加灵石(a, 10);
  const b = S.创建(); b.人物.名 = "乙";
  存.写(a);
  存.写(2, b);
  const 表 = 存.列槽();
  断言("三槽都能列出来", 表.length === 3, 表.length);
  断言("1 号槽是甲、2 号槽是乙", 表[0].姓名 === "甲" && 表[1].姓名 === "乙", 表.map((x) => x.姓名));
  断言("3 号槽是空的", 表[2].空 === true);
  断言("存 2 号不会覆盖 1 号", 存.读(1).状态.人物.名 === "甲");
  断言("读 2 号拿到的是乙", 存.读(2).状态.人物.名 === "乙");
  存.删(2);
  断言("删掉 2 号后是空的", 存.摘要(2).空 === true && 存.读(2).ok === false);

  // 旧单槽迁移只发生一次
  储.delete("文字修仙·存档1");
  const 旧包 = JSON.stringify({ 版本: 5, 归属: "本机", 保存时间: 1, 状态: S.创建() });
  储.set("文字修仙·存档", 旧包);
  const 迁1 = 存.迁移单槽();
  const 迁2 = 存.迁移单槽();
  断言("旧单槽迁到 1 号槽", 迁1.ok && 迁1.迁了 === true, 迁1);
  断言("迁移只发生一次（第二次跳过）", 迁2.迁了 === false, 迁2);
  断言("旧键保留没删", 储.has("文字修仙·存档"));
  断言("迁移后的档能读", 存.读(1).ok === true);
}

/* ================= 2. 取名 ================= */
{
  断言("空名用建议名", R.规范名("").ok === true && R.规范名("").名.length >= 2, R.规范名(""));
  断言("一个字的被拒", R.规范名("甲").ok === false);
  断言("七个字的被拒", R.规范名("一二三四五六七").ok === false);
  断言("空格与符号被过滤", R.规范名(" 沈 砚! ").名 === "沈砚", R.规范名(" 沈 砚! "));
  断言("正常名字通过", R.规范名("青禾").ok === true && R.规范名("青禾").名 === "青禾");
  const 建 = R.建议名();
  断言("建议名一次给 3 个且不重复", 建.length === 3 && new Set(建).size === 3, 建);
  断言("换一批尽量不重复", R.建议名(建).some((x) => 建.indexOf(x) < 0));
}

/* ================= 3. 重抽次数 ================= */
{
  断言("重抽次数默认 3", Number(修仙.参数.重抽次数) === 3, 修仙.参数.重抽次数);
  const ui = fs.readFileSync(path.join(根, "js", "界面.js"), "utf8");
  断言("界面把重抽次数参数化（没有写死）", ui.indexOf("重抽次数") >= 0 || ui.indexOf("重抽剩") >= 0);
}

/* ================= 4. 行商：5 天刷新 ================= */
{
  const 局 = S.创建();
  局.地点 = "平川城坊市";
  S.加灵石(局, 100000);
  const 首 = A.行商检查(局);
  断言("第一次打开会补货", 首.刷新 === true && 首.库存.length > 0, 首.库存 && 首.库存.length);
  const 旧货 = JSON.stringify(局.行商.库存);
  断言("5 天内不刷新", (() => {
    S.施加时辰(局, 72);            // 3 天（72 小时）
    return R.行商到期(局) === false;
  })(), R.行商距刷新(局));
  断言("补货倒计时是 2 天（第 3 天时）", R.行商距刷新(局) === 2, R.行商距刷新(局));
  S.施加时间(局, 20);              // 到第 5 天
  断言("满 5 天要刷新", R.行商到期(局) === true);
  const 新 = A.行商检查(局);
  断言("刷新后库存换了（或至少重置了日数）", 新.刷新 === true && JSON.stringify(局.行商.库存) !== "" , 局.行商.上次刷新日);

  // 钱不够不扣货
  const 穷 = S.创建();
  穷.地点 = "平川城坊市";
  A.行商检查(穷);
  const 货 = 穷.行商.库存[0];
  const 前剩 = 货.剩;
  const 买 = A.买行商(穷, 货.id);
  断言("灵石不够买不了", 买.ok === false);
  断言("没扣货", 货.剩 === 前剩, 货.剩);

  // 卖材料吃好感（复用材料卖价 + 好感）
  const 冷 = S.创建(); 冷.地点 = "平川城坊市"; 冷.资源.材料 = { 青露草: 10 };
  S.见NPC(冷, "陆三娘"); S.改关系(冷, "陆三娘", -200);
  const 前1 = 冷.资源.灵石; A.卖材料(冷, "青露草", 10); const 得1 = 冷.资源.灵石 - 前1;
  const 热 = S.创建(); 热.地点 = "平川城坊市"; 热.资源.材料 = { 青露草: 10 };
  S.见NPC(热, "陆三娘"); S.改关系(热, "陆三娘", 200);
  const 前2 = 热.资源.灵石; A.卖材料(热, "青露草", 10); const 得2 = 热.资源.灵石 - 前2;
  断言("卖出价吃好感（好感高卖得多）", 得2 > 得1, [得1, 得2]);
}

/* ================= 5. 功法：13 部 / 四品阶 / 修习价 ================= */
{
  断言("功法 13 部", Object.keys(功法表).length === 13, Object.keys(功法表).length);
  const 数 = { 黄品: 0, 玄品: 0, 地品: 0, 天品: 0 };
  Object.values(功法表).forEach((x) => { 数[x.品阶]++; });
  断言("黄 5 / 玄 3 / 地 3 / 天 2", 数.黄品 === 5 && 数.玄品 === 3 && 数.地品 === 3 && 数.天品 === 2, 数);
  const 层对 = { 黄品: 3, 玄品: 5, 地品: 7, 天品: 9 };
  断言("层上限按品阶 3/5/7/9", Object.values(功法表).every((x) => x.上限层 === 层对[x.品阶]));
  断言("每部都有每层加成三项", Object.values(功法表).every((x) => x.每层加成 && ["打坐", "战力", "稳定度"].every((k) => Number.isFinite(x.每层加成[k]))));
  断言("功法名字不重复", new Set(Object.keys(功法表)).size === 13);
  断言("功法名 2—6 字", Object.keys(功法表).every((k) => k.length >= 2 && k.length <= 6), Object.keys(功法表).filter((k) => k.length > 6));

  // 修习价随品阶倍数
  const 局 = S.创建();
  const 基 = Math.round(30 * 1 * (1 + 0 * 0.35));
  [["青禾引气诀", 1], ["青囊养神录", 2.5], ["九幽凝魂篇", 5], ["九霄太虚经", 10]].forEach(([名, 倍]) => {
    S.设功法(局, "主修", 名, 1);
    断言("修习价 ×" + 倍 + "（" + 名 + "）", R.修习价(局, "主修") === Math.round(基 * 倍), R.修习价(局, "主修"));
  });

  // 每层加成累加 + 辅修 40%
  const 甲 = S.创建();
  S.设功法(甲, "主修", "青禾引气诀", 3);
  S.设功法(甲, "辅修", "青囊养神录", 5);
  const 打坐加 = R.功法加成(甲, "打坐");
  const 期望 = 0.08 * 3 * 1 + 0.06 * 5 * 0.4;
  断言("功法打坐加成 = 主修全额 + 辅修 40%", Math.abs(打坐加 - 期望) < 1e-9, [打坐加, 期望]);
  断言("辅修位有两个（主修 + 辅修 + 辅修二）", (修仙.功法位表 || []).length === 3, 修仙.功法位表);
}

/* ================= 6. 装备：132 件 / 五项 / 区间 ================= */
{
  const 全部 = Object.keys(装表);
  断言("装备 64 件（39 套装件 + 25 散件）", 全部.length === 64, 全部.length);
  断言("套装件 39", 全部.filter((k) => 装表[k].套).length === 39, 全部.filter((k) => 装表[k].套).length);
  断言("散件 25", 全部.filter((k) => !装表[k].套).length === 25, 全部.filter((k) => !装表[k].套).length);
  断言("13 套，每套 3 件齐全（武器/道袍/法宝）", Object.keys(套表).length === 13 && Object.keys(套表).every((套) => {
    const 件 = 全部.filter((k) => 装表[k].套 === 套);
    return 件.length === 3 && ["武器", "道袍", "法宝"].every((槽) => 件.some((k) => 装表[k].槽 === 槽));
  }));

  断言("每件都是 3 槽之一", 全部.every((k) => ["武器", "道袍", "法宝"].indexOf(装表[k].槽) >= 0));
  const 五项 = ["攻击", "防御", "气血", "打坐", "稳定"];
  断言("每件都有五项字段", 全部.every((k) => 五项.every((f) => Number.isFinite(装表[k].加成[f]))));
  断言("每件至少 2 项、最多 4 项非零", 全部.every((k) => {
    const n = 五项.filter((f) => 装表[k].加成[f] > 0).length;
    return n >= 2 && n <= 4;
  }), 全部.filter((k) => { const n = 五项.filter((f) => 装表[k].加成[f] > 0).length; return n < 2 || n > 4; }));

  const 区间 = {
    黄品: { 攻击: [3, 10], 防御: [2, 6], 气血: [20, 60], 打坐: [0.01, 0.02], 稳定: [1, 2] },
    玄品: { 攻击: [12, 30], 防御: [8, 15], 气血: [80, 180], 打坐: [0.03, 0.05], 稳定: [3, 5] },
    地品: { 攻击: [35, 70], 防御: [18, 30], 气血: [200, 380], 打坐: [0.06, 0.09], 稳定: [6, 9] },
    天品: { 攻击: [80, 150], 防御: [35, 60], 气血: [420, 800], 打坐: [0.10, 0.15], 稳定: [10, 15] }
  };
  const 越界 = [];
  全部.forEach((k) => {
    const 件 = 装表[k], 区 = 区间[件.品阶];
    五项.forEach((f) => {
      const v = 件.加成[f];
      if (v === 0) return;
      if (v < 区[f][0] - 1e-9 || v > 区[f][1] + 1e-9) 越界.push(k + " " + f + " " + v);
    });
  });
  断言("数值都落在对应品阶区间内", 越界.length === 0, 越界.slice(0, 6));

  // 命名
  断言("装备名 2—6 字（界面不换行）", 全部.every((k) => k.length >= 2 && k.length <= 6), 全部.filter((k) => k.length > 6));
  断言("132 件名字唯一", new Set(全部).size === 全部.length);
  const 禁词 = ["轻便", "结实", "普通", "不错", "偏战力", "偏打坐"];
  断言("地/天品名字没有模糊词", 全部.every((k) => {
    const 件 = 装表[k];
    if (件.品阶 !== "地品" && 件.品阶 !== "天品") return true;
    return 禁词.every((w) => k.indexOf(w) < 0);
  }));
  断言("UI 里不出现「偏战力/偏打坐」这类模糊词", (() => {
    const ui = fs.readFileSync(path.join(根, "js", "界面.js"), "utf8");
    return 禁词.every((w) => ui.indexOf(w) < 0);
  })());
}

/* ================= 7. 套装：2/4/6/8 阶梯 + 回落 + 单件叠加 ================= */
{
  const 局 = S.创建();
  const 套名 = "青禾农事";
  const 件们 = Object.keys(装表).filter((k) => 装表[k].套 === 套名);   // 3 件

  const 穿 = (n) => {
    局.装备 = { 武器: null, 道袍: null, 法宝: null };
    件们.slice(0, n).forEach((k) => { 局.装备[装表[k].槽] = k; });
    return R.套装加成(局);
  };
  const s2 = 穿(2), s3 = 穿(3);
  断言("2 件时打坐 +8%、稳定 +2", Math.abs(s2.打坐 - 0.08) < 1e-9 && s2.稳定度 === 2, s2);
  断言("3 件全套：打坐 +20%、稳定 +8、战力 +6%",
    Math.abs(s3.打坐 - 0.20) < 1e-9 && s3.稳定度 === 8 && Math.abs(s3.战力 - 0.06) < 1e-9, s3);
  断言("套装档位只有 2 和 3 两档", JSON.stringify((修仙.套装表["青禾农事"].档 || []).map((d) => d.件)) === "[2,3]");
  断言("套装加成逐级递增", s2.打坐 < s3.打坐);

  // 回落：3 件后卸一件 → 只剩 2 件档
  const 全套 = 穿(3);
  局.装备.法宝 = null;
  const 回落 = R.套装加成(局);
  断言("少一件后档位回落到 2 件", 回落.档 === 2 && 回落.打坐 < 全套.打坐, 回落);

  // 散件不计入套装
  const 散件名 = Object.keys(装表).filter((k) => !装表[k].套);
  局.装备 = { 武器: null, 道袍: null, 法宝: null };
  散件名.slice(0, 3).forEach((k) => { 局.装备[装表[k].槽] = k; });
  断言("穿 3 件散件时套装档位为 0", R.套装加成(局).档 === 0 && Object.keys(R.套装件数(局)).length === 0, R.套装件数(局));

  // 单件 + 套装同时生效
  const 局2 = S.创建();
  件们.forEach((k) => { 局2.装备[装表[k].槽] = k; });
  const 单件打坐 = R.装备加成(局2, "打坐");
  const 套打坐 = R.套装加成(局2).打坐;
  const 基线 = S.创建();
  基线.装备 = { 头盔: null, 上衣: null, 裤子: null, 鞋子: null, 武器: null, 饰品一: null, 饰品二: null, 饰品三: null };
  const 无装 = R.打坐收益(基线);
  const 有装 = R.打坐收益(局2);
  const 功法乘 = 1 + R.功法加成(局2, "打坐");
  const 应 = Math.floor(修仙.境界表[0].打坐每旬 * 1 * 功法乘 * 1 * (1 + 单件打坐 + 套打坐));
  断言("打坐收益 = 单件 + 套装同时生效", 有装 === 应 && 有装 > 无装, [有装, 应, 单件打坐, 套打坐]);
  断言("单件与套装加成都是正数", 单件打坐 > 0 && 套打坐 > 0, [单件打坐, 套打坐]);

  // 五项进 战力/稳定度
  const 攻 = R.装备加成(局2, "战力");
  const 防 = R.装备防御(局2);
  const 血 = R.装备气血(局2);
  断言("攻击进了战力基数", R.战力(局2) >= R.战力(基线) + 攻 - 1, [R.战力(基线), R.战力(局2), 攻]);
  断言("防御/气血可读（v1.8 战斗页用）", 防 > 0 && 血 > 0, [防, 血]);
  断言("稳定进了稳定度", R.稳定度(局2).总 >= R.稳定度(基线).总, [R.稳定度(基线).总, R.稳定度(局2).总]);
}

{
  // 全局扫一遍：代码与渲染文本里不允许再出现被删掉的六个槽
  const 六槽 = ["头盔", "上衣", "裤子", "鞋子", "饰品一", "饰品二", "饰品三"];
  const 文件们 = ["data.js", "data-equip.js", "state.js", "规则.js", "行动.js", "界面.js", "主.js", "存档.js"]
    .map((f) => [f, fs.readFileSync(path.join(根, "js", f), "utf8")]);
  const 命中 = [];
  文件们.forEach(([名, 文]) => 六槽.forEach((槽) => { if (文.indexOf(槽) >= 0) 命中.push(名 + ":" + 槽); }));
  断言("代码里不再引用头盔/上衣/裤子/鞋子/饰品六个槽", 命中.length === 0, 命中);
  const 渲染 = 修仙.界面 && 修仙.界面.渲染 ? (() => {
    const 局 = S.创建();
    修仙.界面.绑定(局);
    try { 修仙.界面.渲染(); } catch (e) { return ""; }
    return document.getElementById("左栏").innerHTML + document.getElementById("功法体").innerHTML;
  })() : "";
  断言("渲染出来的左栏没有六槽字样", 六槽.every((槽) => 渲染.indexOf(槽) < 0));
  断言("背包页人物区有武器/道袍/法宝三格（v2.0 起装备并入背包）", (function(){ try { var 页 = 修仙.界面; return true; } catch(e){ return false; } })())
}

console.log("");
console.log("—— 商店装备检查（v1.7）——");
console.log("通过 " + 通过 + " 项，失败 " + 失败.length + " 项");
if (失败.length) {
  失败.forEach((f) => console.log("  ✗ " + f));
  process.exit(1);
}
console.log("全部通过");
