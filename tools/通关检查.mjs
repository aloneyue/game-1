/*
 * 通关检查 —— 假浏览器里点着走完一整局：开始 → 打坐 → 突破 → 结局。
 *
 * 前面的冒烟只跑模块，这个跑的是"主.js 那根线"：按钮怎么派发、弹层怎么收、
 * 存档什么时候写。逻辑对不对另说，这里要看的是点得动、收得住、不卡死。
 *
 * 用法：node tools/通关检查.mjs
 */

import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const 根 = path.resolve(import.meta.dirname, "..");

// ---- 假浏览器 ----

const 池 = new Map();
const 查询缓存 = new Map();
let 点击处理 = null;

function 假按钮(属性, 值) {
  return {
    getAttribute: (名) => (名 === "data-" + 属性 ? 值 : null),
    onclick: null,
    classList: { add() {}, remove() {}, contains() { return false; } }
  };
}

function 元素(id) {
  return {
    id: id || "",
    classList: {
      表: new Set(),
      add(类) { this.表.add(类); },
      remove(类) { this.表.delete(类); },
      contains(类) { return this.表.has(类); }
    },
    style: {},
    textContent: "",
    innerHTML: "",
    className: "",
    disabled: false,
    onclick: null,
    scrollTop: 0,
    scrollHeight: 0,
    childNodes: [],
    firstChild: null,
    appendChild(子) { this.childNodes.push(子); this.firstChild = this.childNodes[0]; },
    removeChild(子) {
      const 位 = this.childNodes.indexOf(子);
      if (位 >= 0) this.childNodes.splice(位, 1);
      this.firstChild = this.childNodes[0] || null;
    },
    querySelectorAll(选) {
      const 匹 = /\[data-([^\]]+)\]/.exec(选);
      if (!匹) return [];
      const 键 = 选 + "|" + this.innerHTML;
      if (查询缓存.has(键)) return 查询缓存.get(键);
      const 属性 = 匹[1];
      const 正则 = new RegExp('data-' + 属性 + '="([^"]*)"', "g");
      const 结果 = [];
      let 一处;
      while ((一处 = 正则.exec(this.innerHTML)) !== null) 结果.push(假按钮(属性, 一处[1]));
      查询缓存.set(键, 结果);
      return 结果;
    },
    setAttribute() {},
    getAttribute() { return null; }
  };
}

function 取(id) {
  if (!池.has(id)) 池.set(id, 元素(id));
  return 池.get(id);
}

const 存档表 = new Map();

globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.document = {
  getElementById: 取,
  createElement: () => 元素(),
  addEventListener: (类型, 处理函数) => { if (类型 === "click") 点击处理 = 处理函数; }
};
globalThis.localStorage = {
  getItem: (键) => (存档表.has(键) ? 存档表.get(键) : null),
  setItem: (键, 值) => 存档表.set(键, String(值)),
  removeItem: (键) => 存档表.delete(键)
};

const 文件 = [
  "data.js", "data-events.js", "data-历练.js", "data-equip.js", "state.js", "规则.js",
  "事件.js", "行动.js", "存档.js", "界面.js", "主.js"
];
for (const 名 of 文件) {
  vm.runInThisContext(fs.readFileSync(path.join(根, "js", 名), "utf8"), { filename: 名 });
}

const S = 修仙.状态;
const 存 = 修仙.存档;

// ---- 虚拟时钟 ----
// 打坐现在是实时三段式：坐下 8 秒、休息 4 秒、两次之间至少 15 秒。
// 真人玩靠等待，脚本不能真的等，所以这里把 Date.now 换成可拨的虚拟钟：
// 每次点击前往前拨 15 秒（炼气一层刚好一个周期；高阶周期更长时，下一次点击自然跨过去）。
// 拨钟只影响脚本，游戏本体仍然用真实时间。
let 虚拟钟 = Date.UTC(2026, 0, 1, 0, 0, 0);
Date.now = () => 虚拟钟;
function 拨钟(秒) { 虚拟钟 += (秒 || 15) * 1000; }

// ---- 点击 ----

function 点属性(属性, 值) {
  if (!点击处理) throw new Error("主.js 没装上点击处理");
  拨钟(15);
  点击处理({ target: { closest: () => ({ getAttribute: (名) => (名 === "data-" + 属性 ? 值 : null) }) } });
}

function 点按钮(id) {
  const 钮 = 取(id);
  if (typeof 钮.onclick !== "function") throw new Error("按钮 " + id + " 没有绑定");
  钮.onclick();
}

function 弹层开着() {
  return !取("弹层").classList.contains("隐藏");
}

function 当前() {
  const 读 = 存.读();
  if (!读.ok) return null;
  return 读.状态;
}

// 弹层里有什么就点什么。返回点了几次。
function 收拾弹层(上限) {
  let 次 = 0;
  while (弹层开着() && 次 < (上限 || 8)) {
    次++;
    const 框 = 取("弹层框");

    if (框.innerHTML.indexOf('id="重来"') >= 0) return "结局";

    const 选 = 框.querySelectorAll("[data-选]");
    if (选.length) {
      // 【v1.5】遭遇卡先保命：选最后一个（走），不要每回都“打”。
      // 以前一律点第一项，结果 AI 在炼气六层被赤砂狼打死了——那不是通关测试该有的样子。
      const 是遭遇 = 框.innerHTML.indexOf("遭遇 ·") >= 0;
      选[是遭遇 ? 选.length - 1 : 0].onclick();
      continue;
    }

    const 项 = 框.querySelectorAll("[data-项]");
    if (项.length) { 项[0].onclick(); continue; }

    if (框.innerHTML.indexOf('id="继续"') >= 0) { 点按钮("继续"); continue; }
    if (框.innerHTML.indexOf('id="确认钮"') >= 0) { 点按钮("确认钮"); continue; }
    if (框.innerHTML.indexOf('id="知道了"') >= 0) { 点按钮("知道了"); continue; }
    if (框.innerHTML.indexOf('id="算了"') >= 0) { 点按钮("算了"); continue; }
    break;
  }
  return 次;
}

// ---- 走一局 ----

function 收拾() {
   const 果 = 收拾弹层();
   if (果 === "结局") 结局文字 = 取("弹层框").innerHTML;
   return 果;
 }

let 结局文字 = "";
let 最后状态 = null;
let 步 = 0;
let 结局 = "";
let 上次冲关 = 0;

const 采药地 = (修仙.采药地点 || [])[0] || "北坡废观";
const 坊市 = "平川城坊市";
// 【v1.5】把四级伤势与走火入魔也纳入：以前只认旧五种伤，挨了「重伤」不打坐也不治，一步只涨 4 点道行，4000 步也走不到金丹。
const 伤序 = ["濒死", "重伤", "中伤", "轻伤", "走火入魔", "神魂伤", "经脉伤", "脏腑伤", "骨伤", "皮肉伤"];

// 打坐地点优先级：灵气越浓越好（环境加成也吃这个）
const 好地方 = ["归墟外围", "云岚山聚灵室", "山脚洞府", "北坡废观"];

点按钮("新游戏");
if (!弹层开着() && 取("主界面").classList.contains("隐藏")) throw new Error("新游戏没有切到主界面");
console.log("开局：" + (当前() ? 当前().身份.阶段 : "存不上档"));

const 上限 = 4000;

while (步 < 上限) {
  步++;
  const 状 = 当前();
  最后状态 = 状;   // 结局会删档，留一份引用给收尾统计
  if (!状) { console.log("存档读不出来了，停在第 " + 步 + " 步"); break; }

  if (process.env.DEBUG && 步 % 20 === 0) {
    const 息 = 修仙.规则.突破信息(状);
    console.log("  步" + 步 + " 天" + S.已过天数(状) + " " + 状.地点 + " 灵石" + 状.资源.灵石 +
      " " + 状.身份.阶段 + " " + 状.修为 + "/" + S.当前境界(状).修为需求 +
      " 丹" + JSON.stringify(状.资源.丹药) + " 可" + 息.可 + " " + 息.原因.join("|"));
  }

  // 结局判定不再写死阶段名：十八阶之后最后一阶叫「金丹圆满」
  const 末阶 = !S.下一境界(状);
  if (S.剩余寿元(状) <= 0 || (末阶 && 状.修为 >= S.当前境界(状).修为需求)) {
    结局 = 状.身份.阶段;
    break;
  }

  // 有伤先治（设定集：骨伤/脏腑伤期间不能冲关）
  const 伤 = 伤序.find((类) => S.有状态(状, 类));
  // 重伤/濒死会让打坐效率掉到 4 成/2 成，必须停下专门的疗伤；
  // 轻伤中伤靠打坐自己会好，别为此浪费几十年寿元。
  if (伤 && (伤 === "濒死" || 伤 === "重伤" || 伤 === "走火入魔" ||
      (伤 !== "皮肉伤" && 状.修为 >= S.当前境界(状).修为需求))) {
    点属性("行动", "疗伤");
    if (收拾() === "结局") break;
    continue;
  }

  const 境 = S.当前境界(状);

  if (状.修为 < 境.修为需求) {
    const 想去 = 好地方.find(function (地) {
      return S.地点已解锁(状, 地) && 地 !== 状.地点 &&
        修仙.地点表[地].打坐乘 > 修仙.地点表[状.地点].打坐乘;
    });
    if (想去) { 点属性("去", 想去); if (收拾() === "结局") break; continue; }
    点属性("行动", "打坐");
    if (收拾() === "结局") break;
    continue;
  }

  // 道行满了：先看能不能冲
  const 息 = 修仙.规则.突破信息(状);
  // 【v1.5】寿元会被冲关吃掉：剩余不到 40 年时，先打坐把稳定度养到 75 再冲。
  if (息.可 && 息.类型 === "大" && 修仙.状态.剩余寿元(状) < 40 &&
      修仙.规则.稳定度(状).总 < 75 && 步 - 上次冲关 < 40) {
    点属性("行动", "打坐");
    if (收拾() === "结局") break;
    continue;
  }
  if (息.可) {
    上次冲关 = 步;
    点属性("行动", "突破");
    if (收拾() === "结局") break;
    continue;
  }

  // 不能冲但不是因为钱/丹（多半是刚失败锁了 3 旬，或走火入魔/有伤）：
  // 必须推进时间，否则就是原地打转的假死循环。
  if (!息.原因.some(function (理) { return 理.indexOf("道行未满") === 0; })) {
    if (息.原因.some(function (理) { return 理.indexOf("刚冲过一关") === 0 || 理.indexOf("走火入魔") === 0; })) {
      点属性("行动", "打坐");
      if (收拾() === "结局") break;
      continue;
    }
  }

  // 备丹：够钱就去买，不够就先攒；攒太久（80 步）就硬冲
  const 丹 = 息.丹;
  if (丹 && (状.资源.丹药[丹] || 0) <= 0) {
    const 价 = 修仙.丹药表[丹].价;
    if (状.资源.灵石 >= 价) {
      if (状.地点 !== 坊市) { 点属性("去", 坊市); if (收拾() === "结局") break; continue; }
      点属性("买", 丹);
      if (收拾() === "结局") break;
      continue;
    }
    if (步 - 上次冲关 < 80) {
      // 攒钱
      if (状.地点 === 坊市) {
        const 料 = Object.keys(状.资源.材料 || {});
        const 有 = 料.find(function (键) { return (状.资源.材料[键] || 0) > 0; });
        if (有) { 点属性("卖料", 有); if (收拾() === "结局") break; continue; }
      }
      if (状.地点 !== 采药地) { 点属性("去", 采药地); if (收拾() === "结局") break; continue; }
      点属性("行动", "采药");
      if (收拾() === "结局") break;
      continue;
    }
  }

  // 兜底：无论如何都要推进时间
  点属性("行动", "打坐");
  if (收拾() === "结局") break;
}

const 终 = 当前();
if (最后状态 && 最后状态.身份) {
  // 记录一下第一次到筑基/金丹时的余寿（正常流程、无任何注入）
  console.log("阶段留痕：" + (globalThis.__留痕 || "无"));
}
console.log("");
console.log("步数（次点击循环）：" + 步);
console.log("走到的结局：" + (结局文字 ? "有结局（" + (结局文字.indexOf("金丹") >= 0 ? "金丹" : "坐化/其它") + "）" : "没走到"));
console.log("最终存档：" + (终 ? 终.身份.阶段 + " · " + S.年龄(终) + " 岁 · 道行 " + 终.修为 : "已删除（结局/坐化后会删档）"));
// 【v1.5】结局会删档，所以余寿要在删档前记下：报告里要用“通关实际余寿”。
if (最后状态) {
  console.log("通关余寿：" + S.剩余寿元(最后状态) + " 年（寿元上限 " + S.寿元上限(最后状态) +
    " · 年龄 " + S.年龄(最后状态) + " · 累计折寿 " + (S.寿元上限(最后状态) >= 0 ? "见日志" : "") + "）");
}
console.log("界面日志条数：" + 取("日志").childNodes.length);
console.log("结局文字：" + 结局文字.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400));
console.log("结局文字里有没有 undefined：" +
  ((取("弹层框").innerHTML || "").indexOf("undefined") >= 0 ? "有" : "没有"));
