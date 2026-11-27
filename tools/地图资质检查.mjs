/*
 * 地图资质检查.mjs —— v1.6 第一批的验收（Node 里跑，不开浏览器）。
 *
 * 覆盖：
 *   1) 20 个地点的解锁判定（三重条件：境界 / 标记 / 路引）
 *   2) 危险度 → 遭遇率倍率 / 敌人境界上限
 *   3) 路引购买（灵石、标记、解锁）
 *   4) 资质：抽卡三组合法、自选 100 点核算、超额被拒
 *   5) 两条资质路线 50 坐收益差距
 *   6) 日记：30 天上限、同日合并、跨天新建
 *
 * 跑法：node tools\地图资质检查.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 文件 = ["data.js", "data-events.js", "data-历练.js", "data-equip.js", "state.js", "规则.js", "事件.js", "行动.js", "存档.js", "界面.js"];

const 储 = new Map();
globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.localStorage = {
  getItem: (k) => (储.has(k) ? 储.get(k) : null),
  setItem: (k, v) => 储.set(k, String(v)),
  removeItem: (k) => 储.delete(k)
};

// 极简伪 DOM：界面.js 加载时不至于炸（本脚本不测渲染）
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
globalThis.document = {
  getElementById() { return 造节点(); },
  createElement() { return 造节点(); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  addEventListener() {},
  readyState: "complete"
};

for (const f of 文件) vm.runInThisContext(fs.readFileSync(path.join(根, "js", f), "utf8"), { filename: f });

const 修仙 = globalThis.修仙;
const S = 修仙.状态;
const R = 修仙.规则;
const A = 修仙.行动;
const 地点表 = 修仙.地点表;

let 通过 = 0;
const 失败 = [];
function 断言(名, 条件, 实际) {
  if (条件) 通过++;
  else 失败.push(名 + (实际 !== undefined ? " ← " + JSON.stringify(实际) : ""));
}

/* ================= 1. 20 个地点都能去（按条件造状态） ================= */
{
  断言("地点一共 20 个", Object.keys(地点表).length === 20, Object.keys(地点表).length);
  断言("每个地点都有四件套（打坐乘/产出/危险/解锁）", Object.keys(地点表).every((k) => {
    const 地 = 地点表[k];
    return typeof 地.打坐乘 === "number" && Array.isArray(地.产出) &&
      typeof 地.危险 === "string" && 地.解锁 && typeof 地.解锁 === "object";
  }));

  const 阶序 = (名) => 修仙.境界表.findIndex((境) => 境.id === 名);
  const 不可达 = [];
  Object.keys(地点表).forEach((键) => {
    const 地 = 地点表[键];
    const st = S.创建();
    // 按解锁条件把状态凑齐：境界拉到要求、该有的标记/路引都写上
    if (地.解锁.阶) st.身份.阶段 = 修仙.境界表[地.解锁.阶].id;
    (地.解锁.标记 || []).forEach((标) => { if (st.标记.indexOf(标) < 0) st.标记.push(标); });
    if (地.解锁.路引) st.标记.push("路引:" + 地.解锁.路引);
    if (!S.可前往(st, 键).可) 不可达.push(键 + "：" + S.可前往(st, 键).原因);
  });
  断言("20 个地点在凑齐条件后全部可达", 不可达.length === 0, 不可达);
}

/* ================= 2. 条件不满足时给出正确原因 ================= */
{
  const st = S.创建();
  断言("开局去不了内圈门", S.可前往(st, "内圈门").可 === false);
  断言("内圈门原因写明境界", S.可前往(st, "内圈门").原因.indexOf("需") === 0, S.可前往(st, "内圈门").原因);

  // 境界刚好、但缺标记 → 原因里必须出现标记名
  st.身份.阶段 = "筑基后期";
  const 判 = S.可前往(st, "内圈门");
  断言("缺标记时原因带『进过内圈的殿』", 判.可 === false && 判.原因.indexOf("进过内圈的殿") >= 0, 判.原因);

  // 有路引可替代标记
  const st2 = S.创建();
  st2.身份.阶段 = "炼气九层";
  st2.标记.push("路引:剑冢");
  断言("剑冢：有路引就能进（不必有『见过断剑』）", S.可前往(st2, "后山剑冢").可 === true, S.可前往(st2, "后山剑冢"));
  const st3 = S.创建();
  st3.身份.阶段 = "炼气九层";
  断言("剑冢：没标记没路引则不可进", S.可前往(st3, "后山剑冢").可 === false);
  断言("条件文案同时写了境界、标记、路引价", (() => {
    const 文 = S.条件文案("后山剑冢");
    return 文.indexOf("炼气九层") >= 0 && 文.indexOf("见过断剑") >= 0 && 文.indexOf("70") >= 0;
  })(), S.条件文案("后山剑冢"));
}

/* ================= 3. 危险度 → 倍率 / 敌阶上限 ================= */
{
  const 期望 = { 极低: [0.3, 0], 低: [0.6, 0], 中: [1.0, 1], 高: [1.4, 2], 极高: [1.8, 3], 必死: [2.5, 4] };
  const 不对 = [];
  Object.keys(地点表).forEach((键) => {
    const st = S.创建();
    st.地点 = 键;
    const p = R.危险参数(st);
    const e = 期望[地点表[键].危险];
    if (!e || p.遭遇倍率 !== e[0] || p.敌阶上限 !== e[1]) 不对.push(键 + " " + JSON.stringify(p));
  });
  断言("危险度到倍率/敌阶上限的映射全对", 不对.length === 0, 不对);

  // 遭遇卡实际受危险度约束：高危地点打一百次，敌人不会高过我 +2（极高三，必死四）
  const st = S.创建();
  st.身份.阶段 = "炼气圆满";     // 阶 9
  st.地点 = "废矿";              // 高：+2
  let 超 = 0;
  for (let i = 0; i < 200; i++) {
    const 卡 = A.造遭遇(st);
    if (卡.敌阶 - R.阶序(st) > 2) 超++;
  }
  断言("高危地点遭遇不会高我 2 阶以上", 超 === 0, 超);
}

/* ================= 4. 路引 ================= */
{
  const st = S.创建();
  st.地点 = "平川城坊市";
  S.加灵石(st, 100);
  断言("没路引时劫修窝棚不可进", S.可前往(st, "劫修窝棚").可 === false);
  const 果 = A.买路引(st, "赤砂岭");
  断言("买路引成功", 果.ok === true, 果.文本);
  断言("买路引扣了 60 灵石", st.资源.灵石 === 40, st.资源.灵石);
  断言("买路引写了标记 路引:赤砂岭", st.标记.indexOf("路引:赤砂岭") >= 0, st.标记);
  st.身份.阶段 = "炼气八层";
  断言("买完路引，劫修窝棚解锁", S.可前往(st, "劫修窝棚").可 === true, S.可前往(st, "劫修窝棚"));
  断言("同一张路引不能买两次", A.买路引(st, "赤砂岭").ok === false);

  const 穷 = S.创建();
  穷.地点 = "平川城坊市";
  断言("灵石不够办不了路引", A.买路引(穷, "泠月泽").ok === false);
}

/* ================= 5. 资质 ================= */
{
  // 抽卡：三组都合法
  const 组们 = R.抽资质组();
  断言("抽卡一次给 3 组", 组们.length === 3, 组们.length);
  断言("每组的灵根/属性都在范围内（灵根 0—100、三属性 ≤80）", 组们.every((g) =>
    g.属性.灵根 >= 0 && g.属性.灵根 <= 100 &&
    ["根基", "神识", "悟性"].every((k) => g.属性[k] >= 0 && g.属性[k] <= 80)), 组们.map((g) => g.属性));
  断言("每组点数不超过 100", 组们.every((g) => R.资质核算(g.属性).已用 <= 100), 组们.map((g) => g.点));
  断言("抽卡的组都能直接开局（核算不报错）", 组们.every((g) => R.资质核算(g.属性).错.length === 0));

  // 重抽每局限 1 次：UI 里靠 重抽过 这个开关，源码里必须能看到这道闸
  const ui = fs.readFileSync(path.join(根, "js", "界面.js"), "utf8");
  断言("择资质面板有「重抽次数」的闸（重抽剩 −1，用完禁用）",
    ui.indexOf("重抽剩 <= 0) return;") >= 0 && ui.indexOf("重抽剩 -= 1;") >= 0);

  // 灵根档位收费
  const 档 = [[10, 0], [30, 12], [49, 12], [50, 25], [69, 25], [70, 42], [89, 42], [90, 62], [100, 62]];
  断言("灵根档位收费全对", 档.every(([v, 价]) => R.灵根价(v) === 价), 档.map(([v]) => v + ":" + R.灵根价(v)));

  // 自选：100 点刚好花完
  const 天灵根 = { 灵根: 95, 根基: 13, 神识: 13, 悟性: 12 };
  const 核 = R.资质核算(天灵根);
  断言("天灵根 + 13/13/12 = 100 点整", 核.已用 === 100 && 核.剩余 === 0 && 核.错.length === 0, 核);
  const 超 = R.资质核算({ 灵根: 95, 根基: 20, 神识: 20, 悟性: 20 });
  断言("超额 22 点被拒", 超.剩余 === -22 && 超.错.some((x) => x.indexOf("超额") >= 0), 超);
  const 越界 = R.资质核算({ 灵根: 30, 根基: 81, 神识: 0, 悟性: 0 });
  断言("单属性超过 80 被拒", 越界.错.some((x) => x.indexOf("上限 80") >= 0), 越界);
  const 剩 = R.资质核算({ 灵根: 30, 根基: 10, 神识: 10, 悟性: 10 });
  断言("没花完时剩余 > 0（界面据此禁用开始）", 剩.剩余 > 0, 剩);
  // 界面：剩余不为 0 时「以这份资质开始」必须是 disabled
  断言("界面在剩余点数不为 0 时禁用开始按钮",
    ui.indexOf("(核.剩余 === 0 && !核.错.length ? \"\" : \"disabled\")") >= 0);
}

/* ================= 6. 资质写入状态 ================= */
{
  const st = S.创建({ 模式: "自选", 属性: { 灵根: 95, 根基: 13, 神识: 13, 悟性: 12 } });
  断言("自选资质写进状态（灵根 95）", S.属性当前(st, "灵根") === 95, S.属性当前(st, "灵根"));
  断言("人物.资质模式 = 自选", st.人物.资质模式 === "自选", st.人物.资质模式);
  const 老 = S.创建();
  断言("不传资质时模式记为 随机（旧）", 老.人物.资质模式 === "随机（旧）", 老.人物.资质模式);
}

/* ================= 7. 两条路线 50 坐收益 ================= */
{
  const 跑 = (资) => {
    const st = S.创建(资);
    let 坐 = 0, 冲 = 0;
    while (坐 < 50 && 冲 < 40) {
      const 境 = S.当前境界(st);
      if (st.修为 >= 境.修为需求) {
        const 息 = R.突破信息(st);
        if (息.可) { A.突破(st); 冲++; continue; }
        S.元气(st).值 = S.元气(st).上限;   // 只比资质：把元气这条正交线拉平
      A.打坐(st); 坐++; continue;
      }
      S.元气(st).值 = S.元气(st).上限;   // 只比资质：把元气这条正交线拉平
      A.打坐(st); 坐++;
    }
    return S.累计道行(st);
  };
  const 平均 = (资, n) => {
    let 和 = 0;
    for (let i = 0; i < n; i++) 和 += 跑(资);
    return 和 / n;
  };
  const 天 = 平均({ 模式: "自选", 属性: { 灵根: 95, 根基: 13, 神识: 13, 悟性: 12 } }, 400);
  const 四 = 平均({ 模式: "自选", 属性: { 灵根: 30, 根基: 80, 神识: 80, 悟性: 80 } }, 400);
  const 差 = Math.abs(天 - 四) / Math.max(天, 四) * 100;
  console.log("  路线实测：天灵根+低属性 " + Math.round(天) + " 道行；四灵根+高属性 " + Math.round(四) +
    " 道行；差距 " + 差.toFixed(1) + "%");
  断言("两条路线 50 坐收益差距 < 20%", 差 < 20, 差.toFixed(1) + "%");
}

/* ================= 8. 日记 ================= */
{
  const st = S.创建();
  S.记日记(st, "第一天的事");
  S.记日记(st, "同一天的第二条");
  断言("同一天的多条合进同一条日记", st.日记.length === 1 && st.日记[0].条目.length === 2, st.日记);
  S.施加时间(st, 10);
  S.记日记(st, "第二天的事");
  断言("跨天新建一条", st.日记.length === 2 && st.日记[1].条目[0] === "第二天的事", st.日记.length);

  // 连做 35 天
  const 长 = S.创建();
  for (let i = 0; i < 35; i++) {
    S.记日记(长, "第 " + (i + 1) + " 天");
    S.施加时间(长, 10);
  }
  断言("35 天后只留 30 天", 长.日记.length === 30, 长.日记.length);
  断言("丢掉的是最旧的（现在最早是第 6 天）", 长.日记[0].条目[0] === "第 6 天", 长.日记[0].条目[0]);
  断言("最新一天是第 35 天", 长.日记[29].条目[0] === "第 35 天", 长.日记[29].条目[0]);
}

console.log("");
console.log("—— 地图资质检查（v1.6）——");
console.log("通过 " + 通过 + " 项，失败 " + 失败.length + " 项");
if (失败.length) {
  失败.forEach((f) => console.log("  ✗ " + f));
  process.exit(1);
}
console.log("全部通过");
