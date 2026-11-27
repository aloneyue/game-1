/*
 * 渲染检查 —— 不开浏览器，把界面画一遍，看画出来的字里有没有 undefined。
 *
 * 这不是游戏的一部分，是开发用的脚手架。
 * 用法：node tools/渲染检查.mjs
 */

import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const 根 = path.resolve(import.meta.dirname, "..");

const 元素池 = new Map();
const 查询缓存 = new Map();

// 把 innerHTML 里的 data-xxx="yyy" 粗略认成一组按钮，好让检查脚本能"点"它们。
// 只认带 data- 属性的标签，够用；不是通用 DOM。
function 假按钮(属性, 值) {
  return {
    getAttribute: (名) => (名 === "data-" + 属性 ? 值 : null),
    onclick: null,
    classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}
  };
}

function 元素(id) {
  const 节点 = {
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
    appendChild(子) {
      this.childNodes.push(子);
      this.firstChild = this.childNodes[0];
    },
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
  return 节点;
}

function 取(id) {
  if (!元素池.has(id)) 元素池.set(id, 元素(id));
  return 元素池.get(id);
}

const 存档表 = new Map();

globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.document = {
  getElementById: 取,
  createElement: () => 元素(),
  addEventListener: () => {}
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
const 行 = 修仙.行动;
const 姐 = 修仙.界面;

const 状态 = S.创建();
姐.绑定(状态);
姐.清日志();

let 错 = 0;

function 查(标签) {
  const 坏 = [];
  元素池.forEach((节, id) => {
    const 内容 = (节.innerHTML || "") + " " + (节.textContent || "");
    ["undefined", "NaN", "[object Object]", "null"].forEach((词) => {
      if (内容.indexOf(词) >= 0) 坏.push(id + " 里有 " + 词);
    });
  });
  if (!坏.length) {
    console.log("√ " + 标签);
    return;
  }
  错 += 坏.length;
  console.log("× " + 标签);
  坏.forEach((一) => console.log("    " + 一));
}

function 画(标签) {
  姐.渲染();
  查(标签);
}

画("开局");

// 让状态里长点东西，再画一遍，覆盖那些空状态时不走的分支
行.打坐(状态);
行.打坐(状态);
画("打坐两旬");

// 走到药圃采药，让材料/状态非空
行.移动(状态, "药圃");
行.采药(状态);
行.采药(状态);
画("在药圃");

// 坊市：买丹、卖料面板都会画出来
if (S.地点已解锁(状态, "坊市")) {
  行.移动(状态, "坊市");
  S.加灵石(状态, 500);
  行.买入(状态, "疗伤丹", 1);
  S.加状态(状态, "轻伤", 3);
  画("在坊市，背包有货");
}

// 有属性点、有伤、有事件，各类分支混在一起
S.加属性点(状态, 4);
S.加状态(状态, "重伤", 2);
画("带伤带点");

// 弹层的三种形态
let 事件完成 = false;
let 结算收到 = -1;
姐.弹事件(
  { 题: "试一试", 文: "第一段。\n第二段。", 选: [["走", "走了。", {}], ["留", "留了。", {}]] },
  (选) => {
    结算收到 = 选;
    return { 日志: ["选了第 " + 选 + " 项", "修为 +5"] };
  },
  () => { 事件完成 = true; }
);
查("弹事件（选项）");
取("弹层框").querySelectorAll("[data-选]")[0].onclick();
查("弹事件（结果）");
if (结算收到 !== 0) { 错++; console.log("× 结算没收到选项下标：" + 结算收到); }
取("继续").onclick();
if (!事件完成) { 错++; console.log("× 点继续没回到主流程"); }
查("弹事件（关掉）");

姐.弹确认("冲关", ["成功率 65%", "要 160 灵石"], "冲", () => {});
查("弹确认");
取("确认钮").onclick();
姐.弹提示("提一句");
查("弹提示（只有一句）");
姐.弹提示("再提一句", ["这一句", "那一句"]);
查("弹提示（两句）");

let 选择结果 = null;
姐.弹选择("选一个", ["随便挑。"], ["甲", "乙"], (选中) => { 选择结果 = 选中; });
查("弹选择");
取("弹层框").querySelectorAll("[data-项]")[1].onclick();
if (选择结果 !== "乙") { 错++; console.log("× 弹选择回调拿到的是：" + 选择结果); }

姐.弹结局("结丹", ["一段", "两段"], () => {});
查("弹结局");

// 日志：塞 320 条，看会不会爆掉上限
for (let i = 0; i < 320; i++) 姐.日志("第 " + i + " 条");
console.log("日志条数：" + 取("日志").childNodes.length + "（上限 300）");
if (取("日志").childNodes.length > 300) {
  错++;
  console.log("× 日志没有截断");
}

console.log("");
console.log(错 ? "共 " + 错 + " 处问题" : "渲染检查：通过");
if (错) process.exit(1);
