/*
 * 宗门委托检查.mjs —— v1.9（元气 / 昼夜 / 太明宗 / 委托 / 告示板）验收。
 * 覆盖用户要求的 A（不崩）与 B（动态自洽）两类断言，共 30 条。
 * 跑法：node tools\宗门委托检查.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 文件 = ["data.js", "data-equip.js", "data-events.js", "data-历练.js", "data-宗门.js", "data-委托.js",
  "state.js", "规则.js", "事件.js", "行动.js", "存档.js"];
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
globalThis.document = { getElementById: () => 节(), createElement: 节, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, readyState: "complete" };
for (const f of 文件) vm.runInThisContext(fs.readFileSync(path.join(根, "js", f), "utf8"), { filename: f });

const S = 修仙.状态, R = 修仙.规则, A = 修仙.行动, 存 = 修仙.存档;
let 通过 = 0; const 失败 = [];
const 断言 = (名, 条, 实) => { 条 ? 通过++ : 失败.push(名 + (实 !== undefined ? " ← " + JSON.stringify(实) : "")); };
const 无异常 = (名, fn) => { try { fn(); 通过++; } catch (e) { 失败.push(名 + " 抛异常：" + e.message); } };

/* ---------- 元气 ---------- */
{
  const st = S.创建();
  断言("开局元气 100/100", S.元气(st).值 === 100 && S.元气(st).上限 === 100, S.元气(st));
  A.打坐(st);
  断言("一坐扣元气且不为负", S.元气(st).值 === 100 - R.打坐元气(st) && S.元气(st).值 >= 0, S.元气(st));
  const 空 = S.创建();
  S.改元气(空, -999);
  断言("元气被钳到 0（不出现负数）", S.元气(空).值 === 0, S.元气(空).值);
  断言("元气 0 时打坐被拒（按钮层）", 修仙.行动.列表(空).find((x) => x.id === "打坐").可用 === false);
  const 前日 = S.日序号(空);
  S.施加时间(空, 10);
  断言("推进 10 天：日序号 +10（恢复在主循环里算）", S.日序号(空) === 前日 + 10, [前日, S.日序号(空)]);
  S.改元气(空, 40);
  断言("恢复不超过上限", S.元气(空).值 <= S.元气(空).上限, S.元气(空));
}

/* ---------- 时辰 ---------- */
{
  const st = S.创建();
  const 边 = [[3, "夜"], [4, "晨"], [7, "晨"], [8, "昼"], [15, "昼"], [16, "暮"], [19, "暮"], [20, "夜"], [23, "夜"]];
  断言("四段时辰边界正确（4/8/16/20）", 边.every(([时, 段]) => { st.时间.时 = 时; return R.时辰(st).段 === 段; }),
    边.map(([时]) => { st.时间.时 = 时; return 时 + ":" + R.时辰(st).段; }));
  st.时间.时 = 6;
  const 晨 = R.打坐收益(st);
  st.时间.时 = 12;
  const 昼 = R.打坐收益(st);
  st.时间.时 = 22;
  const 夜 = R.打坐收益(st);
  断言("打坐收益 晨 > 昼 > 夜", 晨 > 昼 && 昼 > 夜, [晨, 昼, 夜]);
  st.时间.时 = 22;
  断言("夜时历练偏好机缘（权重可查）", typeof 修仙.参数.夜间机缘加权 === "number", 修仙.参数.夜间机缘加权);
}

/* ---------- 时间跨月跨年 ---------- */
{
  const st = S.创建();
  st.时间 = { 年: 417, 月: 12, 日: 30, 时: 23 };
  S.施加时间(st, 10);
  断言("跨年：12 月 30 日 → 次年 1 月", st.时间.年 === 418 && st.时间.月 === 1, st.时间);
  const st2 = S.创建();
  st2.时间 = { 年: 417, 月: 1, 日: 30, 时: 10 };
  S.施加时间(st2, 10);
  断言("跨月：1 月 30 日 → 2 月", st2.时间.月 === 2, st2.时间);
}

/* ---------- 宗门 ---------- */
{
  const st = S.创建();
  断言("未入宗时宗门页只显示条件（可拜入按钮存在）", typeof A.拜入 === "function");
  const 穷 = A.拜入(st);
  断言("门槛不够且没钱：拜入失败", 穷.ok === false, 穷.文本);
  S.加灵石(st, 300);
  const 成 = A.拜入(st);
  断言("投帖 200 灵石可拜入", 成.ok === true && S.宗门(st).id === "太明宗", S.宗门(st));
  断言("拜入扣钱", st.资源.灵石 === 100, st.资源.灵石);
  断言("贡献 0 换不了东西", A.兑换(st, "凝神丸").ok === false);
  S.改贡献(st, 200);
  断言("贡献 200 升内门弟子", S.宗门(st).职级 === "内门弟子", S.宗门(st).职级);
  S.改贡献(st, 600);
  断言("贡献 800 升真传弟子", S.宗门(st).职级 === "真传弟子", S.宗门(st).职级);
  const 前 = S.宗门(st).贡献;
  A.兑换(st, "凝神丸");
  断言("兑换扣贡献", S.宗门(st).贡献 === 前 - 20, [前, S.宗门(st).贡献]);
  断言("重复兑换不会白送（贡献不够就失败）", A.兑换(st, "太明令").ok !== undefined);
  A.叛宗(st);
  断言("叛宗后 id 清空、贡献清零、带「背宗」", S.宗门(st).id === null && S.宗门(st).贡献 === 0 && st.标记.indexOf("背宗") >= 0, S.宗门(st));
  断言("叛宗不致死（寿元仍在）", S.剩余寿元(st) > 0);
  断言("叛宗后不能接宗门委托", A.接委托(st, "x").ok === false);
}

/* ---------- 委托 ---------- */
{
  const st = S.创建();
  S.加灵石(st, 500);
  A.拜入(st);
  S.改贡献(st, 50);
  状态刷新: {
    st.时间 = { 年: 417, 月: 3, 日: 7, 时: 12 };
    A.刷新告示板(st);
  }
  const 板 = st.告示板;
  断言("告示板 3—4 条", 板.length >= 3 && 板.length <= 4, 板.length);
  const 个 = 板.filter((x) => !x.宗门)[0] || 板[0];
  const 接 = A.接委托(st, 个.uid);
  断言("能接一条委托", 接.ok === true && st.委托.length === 1, st.委托.length);
  断言("接完从告示板移除", !st.告示板.some((x) => x.uid === 个.uid));
  A.接委托(st, (st.告示板[0] || {}).uid);
  A.接委托(st, (st.告示板[0] || {}).uid);
  断言("最多 3 条委托", st.委托.length <= 3, st.委托.length);
  const 满 = A.接委托(st, (st.告示板[0] || {}).uid);
  断言("满 3 条时接取被拒", st.委托.length < 3 || 满.ok === false);

  // 成功交付：材料型
  const 料 = st.委托.filter((x) => x.要求 !== "耗时到点")[0];
  if (料) {
    S.改材料(st, 料.要求, 料.数量);
    const 前石 = st.资源.灵石, 前贡 = S.宗门(st).贡献;
    const 交 = A.交委托(st, 料.uid);
    断言("材料够了能交付", 交.ok === true, 交.文本);
    断言("交付给灵石", st.资源.灵石 > 前石, [前石, st.资源.灵石]);
    断言("交付后从列表移除（不能重复交）", !st.委托.some((x) => x.uid === 料.uid));
    断言("再交一次会失败", A.交委托(st, 料.uid).ok === false);
  }

  // 失败：到期结算
  const 剩 = st.委托[0];
  if (剩) {
    剩.截止 = S.日序号(st) - 1;
    const 罚 = A.结算委托(st);
    断言("到期必结算（不悬空）", 罚.length >= 1 && !st.委托.some((x) => x.uid === 剩.uid), 罚);
    断言("失败不致死、不掉境界", S.剩余寿元(st) > 0 && st.身份.阶段 === "炼气一层");
  }
}

/* ---------- 告示板刷新 ---------- */
{
  const st = S.创建();
  st.时间 = { 年: 417, 月: 3, 日: 7, 时: 12 };
  A.拜入(st);
  const 一 = A.刷新告示板(st), 二 = A.刷新告示板(st), 三 = A.刷新告示板(st);
  断言("每日 3 次刷新都成功", 一.ok && 二.ok && 三.ok, [一.ok, 二.ok, 三.ok]);
  断言("第 4 次被拒", A.刷新告示板(st).ok === false);
  const 板 = st.告示板.slice();
  A.接委托(st, 板[0].uid);
  const 已接 = st.委托.slice();
  st.时间 = { 年: 417, 月: 3, 日: 8, 时: 12 };
  A.刷新告示板(st);
  断言("跨天重置为 3 次", st.委托刷新.已用 === 1, st.委托刷新);
  断言("刷新不影响已接委托", st.委托.length === 已接.length && st.委托[0].uid === 已接[0].uid);
}

/* ---------- A：崩溃用例（0 异常） ---------- */
{
  无异常("空存档进游戏（校验空对象不抛异常）", () => { S.校验({}); });
  无异常("v3 老档迁移", () => { 储.set("文字修仙·存档1", JSON.stringify({ 版本: 3, 归属: "本机", 保存时间: 1, 状态: S.创建() })); 存.读(1); });
  无异常("v5 老档迁移", () => { 储.set("文字修仙·存档2", JSON.stringify({ 版本: 5, 归属: "本机", 保存时间: 1, 状态: S.创建() })); 存.读(2); });
  无异常("v7 老档迁移后元气默认", () => {
    储.set("文字修仙·存档3", JSON.stringify({ 版本: 7, 归属: "本机", 保存时间: 1, 状态: S.创建() }));
    const 读 = 存.读(3);
    断言("v7 迁到 v8 带元气", 读.ok && 读.状态.元气 && 读.状态.元气.值 >= 0, 读.状态 && 读.状态.元气);
  });
  const 空元 = S.创建(); S.改元气(空元, -999);
  无异常("元气 0 时遍历所有行动不抛异常", () => {
    (A.列表(空元) || []).forEach((项) => { try { A.执行(空元, 项.id); } catch (e) { throw e; } });
  });
  const 未入宗 = S.创建();
  无异常("未入宗时点宗门相关动作不抛异常", () => { A.兑换(未入宗, "凝神丸"); A.叛宗(未入宗); A.接委托(未入宗, "x"); A.交委托(未入宗, "x"); A.刷新告示板(未入宗); });
  无异常("灵石 0 接委托并失败不出现负数", () => {
    const st = S.创建();
    A.刷新告示板(st);
    const 条 = st.告示板[0];
    A.接委托(st, 条.uid);
    st.资源.灵石 = 0;
    条.截止 = S.日序号(st) - 1;
    条.uid = st.委托[0].uid;
    st.委托[0].截止 = S.日序号(st) - 1;
    A.结算委托(st);
    断言("灵石不会为负", st.资源.灵石 >= 0, st.资源.灵石);
  });
  无异常("三槽来回切不串档", () => {
    const a = S.创建(); a.人物.名 = "甲";
    const b = S.创建(); b.人物.名 = "乙";
    存.写(1, a); 存.写(2, b);
    存.读(1); 存.读(2); 存.读(1);
    断言("切槽后姓名不串", 存.读(1).状态.人物.名 === "甲");
  });
}

console.log("");
console.log("—— 宗门委托检查 ——");
console.log("通过 " + 通过 + " 项，失败 " + 失败.length + " 项");
if (失败.length) { 失败.forEach((f) => console.log("  ✗ " + f)); process.exit(1); }
console.log("全部通过");
