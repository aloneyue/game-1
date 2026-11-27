/*
 * v19 流程与数值：用行动 API 真跑一遍（元气耗尽→静养→拜入→宗门委托→个人委托成功/失败→筑基），
 * 顺便量出影响评估表需要的数字，写 qa/v19_playthru_log.json。
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 储 = new Map();
globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.localStorage = { getItem: (k) => (储.has(k) ? 储.get(k) : null), setItem: (k, v) => 储.set(k, String(v)), removeItem: (k) => 储.delete(k) };
const 节 = () => ({ textContent: "", innerHTML: "", className: "", style: {}, childNodes: [], classList: { add() { }, remove() { }, contains() { return false; }, toggle() { } }, appendChild() { }, removeChild() { }, addEventListener() { }, setAttribute() { }, getAttribute() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, scrollTop: 0, scrollHeight: 0 });
globalThis.document = { getElementById: () => 节(), createElement: 节, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, readyState: "complete" };
const 文件 = ["data.js", "data-equip.js", "data-events.js", "data-历练.js", "data-宗门.js", "data-委托.js", "state.js", "规则.js", "事件.js", "行动.js", "存档.js"];
for (const f of 文件) vm.runInThisContext(fs.readFileSync(path.join(根, "js", f), "utf8"), { filename: f });
const S = 修仙.状态, R = 修仙.规则, A = 修仙.行动;

const 日志 = [];
const 记 = (x) => { 日志.push(String(x)); };

const st = S.创建();
st.人物.名 = "沈砚";
st.资源.灵石 = 300;

// 1) 打坐至元气耗尽
let 坐 = 0;
while (S.元气(st).值 >= R.打坐元气(st) && 坐 < 40) { A.打坐(st); 坐++; }
记("打坐 " + 坐 + " 次后元气 " + Math.round(S.元气(st).值) + " / " + S.元气(st).上限);
记("此时打坐按钮可用？" + A.列表(st).find((x) => x.id === "打坐").可用);

// 2) 静养回气（先造个伤，否则静养会被拒）
st.状态.push({ 类型: "轻伤", 剩余旬: 4 });
const 静 = A.静养(st);
记("静养：" + (静.ok ? "回了元气" : "被拒") + "，元气 " + Math.round(S.元气(st).值));

// 3) 出门/历练
A.移动(st, "北坡废观");
const 历 = A.历练(st, "人际");
记("历练：" + (历.ok ? "出了一张" + (历.历练卡 ? "·" + 历.历练卡.题 : "·无卡") : "失败"));

// 4) 拜入太明宗（投帖）
const 拜 = A.拜入(st);
记("拜入太明宗：" + (拜.ok ? "成" : "失败") + "，贡献 " + S.宗门(st).贡献);

// 5) 接宗门委托并完成
st.时间.时 = 12;
A.刷新告示板(st);
const 宗条 = st.告示板.filter((x) => x.宗门)[0];
if (宗条) {
  A.接委托(st, 宗条.uid);
  const 单 = st.委托.find((x) => x.uid === 宗条.uid);
  if (单 && 单.要求 !== "耗时到点") S.改材料(st, 单.要求, 单.数量);
  const 交 = A.交委托(st, 宗条.uid);
  记("宗门委托：" + (交.ok ? "完成，贡献 " + S.宗门(st).贡献 : "失败"));
}

// 6) 个人委托：完成 1 次、失败 1 次
st.时间.日 = (st.时间.日 % 30) + 1;
A.刷新告示板(st);
const 个条 = st.告示板.filter((x) => !x.宗门);
if (个条[0]) {
  A.接委托(st, 个条[0].uid);
  const 单 = st.委托.find((x) => x.uid === 个条[0].uid);
  if (单 && 单.要求 !== "耗时到点") S.改材料(st, 单.要求, 单.数量);
  const 交 = A.交委托(st, 个条[0].uid);
  记("个人委托完成：" + (交.ok ? "成" : "失败"));
}
if (个条[1]) {
  A.接委托(st, 个条[1].uid);
  const 单 = st.委托.find((x) => x.uid === 个条[1].uid);
  if (单) { 单.截止 = S.日序号(st) - 1; }
  const 罚 = A.结算委托(st);
  记("个人委托失败结算：" + (罚.length ? 罚[0] : "无"));
}

// 7) 推到筑基，量年龄/余寿
let 步 = 0;
while (R.阶序(st) < 10 && 步 < 3000) {
  步++;
  const 境 = S.当前境界(st);
  if (S.剩余寿元(st) <= 0) break;
  S.元气(st).值 = S.元气(st).上限;
  if (st.修为 < 境.修为需求) { A.打坐(st); continue; }
  const 息 = R.突破信息(st);
  if (息.可) { A.突破(st); continue; }
  A.打坐(st);
}
记("到筑基：" + st.身份.阶段 + " · " + S.年龄(st) + " 岁 · 余寿 " + S.剩余寿元(st));

// 8) 单坐最高道行（天灵根 + 全加成 + 晨 + 聚灵室）
const 测 = S.创建({ 属性: { 灵根: 95, 根基: 13, 神识: 13, 悟性: 12 } });
测.时间.时 = 6;
S.设功法(测, "主修", "九霄太虚经", 9);
["头盔", "上衣", "裤子", "鞋子", "武器", "饰品一", "饰品二", "饰品三"].forEach((槽) => {
  const 件 = Object.keys(修仙.装备表).filter((k) => 修仙.装备表[k].槽 === 槽 && 修仙.装备表[k].品阶 === "天品")[0];
  if (件) 测.装备[槽] = 件;
});
测.标记.push("聚灵室当日");
const 最高 = R.打坐实得(测);
记("单坐最高道行（天灵根+天品套+晨+聚灵室）：" + 最高);

fs.writeFileSync(path.join(根, "qa", "v19_playthru_log.json"),
  JSON.stringify({ 日志, 状态: { 阶段: st.身份.阶段, 年龄: S.年龄(st), 余寿: S.剩余寿元(st), 元气: S.元气(st), 宗门: S.宗门(st) } }, null, 1), "utf8");
console.log(日志.join("\n"));
