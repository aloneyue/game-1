/*
 * 冒烟测试 —— 在 Node 里把一局从头打到金丹，看会不会崩、能不能走通。
 *
 * 这不是游戏的一部分，是开发用的脚手架：界面不参与，只跑状态/规则/行动/事件。
 * 用法：node tools/冒烟.mjs
 */

import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const 根 = path.resolve(import.meta.dirname, "..");

// ---- 假浏览器 ----
// 只想让脚本能加载，不验证任何渲染。

function 元素() {
  const 节点 = {
    classList: { add() {}, remove() {}, contains() { return false; } },
    style: {},
    textContent: "",
    innerHTML: "",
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
    querySelectorAll() { return []; },
    setAttribute() {},
    getAttribute() { return null; }
  };
  return 节点;
}

const 存档表 = new Map();

globalThis.window = globalThis;
globalThis.修仙 = globalThis.修仙 || {};
globalThis.document = {
  getElementById: () => 元素(),
  createElement: () => 元素(),
  addEventListener: () => {}
};
globalThis.localStorage = {
  getItem: (键) => (存档表.has(键) ? 存档表.get(键) : null),
  setItem: (键, 值) => 存档表.set(键, String(值)),
  removeItem: (键) => 存档表.delete(键)
};

const 文件 = [
  "data.js",
  "data-events.js",
  "data-历练.js", "data-equip.js",
  "state.js",
  "规则.js",
  "事件.js",
  "行动.js",
  "存档.js",
  "界面.js",
  "主.js"
];

for (const 名 of 文件) {
  const 代码 = fs.readFileSync(path.join(根, "js", 名), "utf8");
  try {
    vm.runInThisContext(代码, { filename: 名 });
  } catch (错) {
    console.error("加载失败：" + 名);
    console.error(错 && 错.stack ? 错.stack : 错);
    process.exit(1);
  }
}
console.log("加载：9 个文件全部通过");

const S = 修仙.状态;
const 行 = 修仙.行动;
const 规 = 修仙.规则;
const 事 = 修仙.事件;
const 存 = 修仙.存档;

const 状态 = S.创建();

let 步数 = 0;
let 升阶次数 = 0;
let 事件次数 = 0;
let 战斗次数 = 0;
let 突破失败 = 0;
let 上阶 = 状态.身份.阶段;
const 账单 = [];
const 用过的事件 = new Set();

function 记账(文本) {
  账单.push(文本);
}

// 抽到卡就随便选一个（固定选 0 会让剧情不可控，选随机能覆盖更多分支）
function 处理事件(果) {
  if (!果 || !果.事件) return;
  const 卡 = 果.事件;
  事件次数++;
  用过的事件.add(卡.id);
  const 选 = Math.floor(Math.random() * 卡.选.length);
  try {
    事.结算(状态, 卡, 选);
  } catch (错) {
    console.error("事件结算崩了：" + 卡.id);
    console.error(错 && 错.stack ? 错.stack : 错);
    process.exit(1);
  }
}

function 一旬(果) {
  处理事件(果);
  const 阶 = 状态.身份.阶段;
  if (阶 !== 上阶) {
    升阶次数++;
    记账(Math.round(步数) + " 旬：" + 上阶 + " → " + 阶 + "（" + S.年龄(状态) + " 岁）");
    上阶 = 阶;
  }
}

// 赚钱：北坡废观采药 → 平川城坊市卖料
function 赚钱() {
  const 采药地 = (修仙.采药地点 || [])[0] || "北坡废观";
  const 坊市 = "平川城坊市";
  if (状态.地点 !== 采药地) { 一旬(行.移动(状态, 采药地)); return; }
  for (let i = 0; i < 8; i++) 一旬(行.采药(状态));
  if (S.地点已解锁(状态, 坊市)) {
    if (状态.地点 !== 坊市) { 一旬(行.移动(状态, 坊市)); return; }
    const 料 = Object.keys(状态.资源.材料);
    for (const 键 of 料) {
      if ((状态.资源.材料[键] || 0) > 0) 一旬(行.卖材料(状态, 键, "全部"));
    }
  }
}

const 上限 = 6000;
const 伤序 = ["濒死", "重伤", "中伤", "轻伤", "走火入魔", "神魂伤", "经脉伤", "脏腑伤", "骨伤", "皮肉伤"];
const 好地方 = ["归墟外围", "云岚山聚灵室", "山脚洞府", "北坡废观"];
let 上次冲关 = 0;

while (步数 < 上限) {
  步数++;

  if (S.剩余寿元(状态) <= 0) {
    记账("坐化：" + S.年龄(状态) + " 岁，" + 状态.身份.阶段);
    break;
  }

  const 境 = S.当前境界(状态);
  const 末阶 = !S.下一境界(状态);

  // 结局判定不写死阶段名：十八阶之后最后一阶叫「金丹圆满」
  if (末阶 && 状态.修为 >= 境.修为需求) {
    记账("结局：" + 状态.身份.阶段 + "，第 " + 状态.时间.年 + " 年，" + S.年龄(状态) + " 岁");
    break;
  }

  // 带伤先治。经脉伤在洞府里好得快一半。
  const 伤 = 伤序.find(function (类) { return S.有状态(状态, 类); });
  if (伤 && (伤 !== "皮肉伤" || 状态.修为 >= 境.修为需求)) {
    if (伤 === "经脉伤" && 状态.地点 !== "山脚洞府" && S.地点已解锁(状态, "山脚洞府")) {
      一旬(行.移动(状态, "山脚洞府"));
      continue;
    }
    一旬(行.疗伤(状态));
    continue;
  }

  // 先修满
  if (状态.修为 < 境.修为需求) {
    const 想去 = 好地方.find(function (地) {
      return S.地点已解锁(状态, 地) && 地 !== 状态.地点 &&
        修仙.地点表[地].打坐乘 > 修仙.地点表[状态.地点].打坐乘;
    });
    if (想去) {
      一旬(行.移动(状态, 想去));
      continue;
    }
    一旬(行.打坐(状态));
    continue;
  }

  // 道行满了
  const 息 = 规.突破信息(状态);
  if (!息.可) {
    // 锁期 / 走火入魔：必须推进时间，绝不能原地重试（那是假死循环）
    const 要等 = 息.原因.some(function (理) {
      return 理.indexOf("刚冲过一关") === 0 || 理.indexOf("走火入魔") === 0;
    });
    if (要等) {
      一旬(行.打坐(状态));
      continue;
    }
  }

  // 备丹：够钱就买，不够先攒；攒太久（80 旬）就硬冲
  const 丹 = 息.丹;
  if (丹 && (状态.资源.丹药[丹] || 0) <= 0) {
    const 价 = 修仙.丹药表[丹].价;
    if (状态.资源.灵石 >= 价) {
      if (状态.地点 !== "平川城坊市") { 一旬(行.移动(状态, "平川城坊市")); continue; }
      const 买 = 行.买入(状态, 丹, 1);
      if (买.ok) 一旬(买);
      else 赚钱();
      continue;
    }
    if (步数 - 上次冲关 < 80) {
      赚钱();
      continue;
    }
  }

  if (!息.可) {
    一旬(行.打坐(状态));
    continue;
  }

  // 【v1.5】折寿之后，硬冲是会折命的：剩余不到 40 年就先养一养稳定度再冲。
  // 不这么做，AI 会在炼气期连续强行冲关，把自己冲死（真人玩家也多半会先养）。
  if (息.可 && 息.类型 === "大" && S.剩余寿元(状态) < 40) {
    const 稳 = 规.稳定度(状态).总;
    if (稳 < 75 && 步数 - 上次冲关 < 40) {
      一旬(行.打坐(状态));
      continue;
    }
  }

  // 够了，冲
  上次冲关 = 步数;
  const 果 = 行.突破(状态);
  if (!果.ok) {
    一旬(行.打坐(状态));
    continue;
  }
  if (!果.成功) 突破失败++;
  一旬(果);

  if (步数 % 500 === 0) {
    const 检 = S.校验(状态);
    if (!检.ok) {
      console.error("第 " + 步数 + " 旬校验失败：" + 检.错误.join("；"));
      process.exit(1);
    }
  }
}

console.log("");
console.log("步数（旬）：" + 步数);
console.log("升阶：" + 升阶次数 + " 次");
console.log("事件：" + 事件次数 + " 次，覆盖 " + 用过的事件.size + " 张");
console.log("突破失败：" + 突破失败 + " 次");
console.log("最终：" + 状态.身份.阶段 + "，道行 " + 状态.修为 + "/" + S.当前境界(状态).修为需求 +
  "，年龄 " + S.年龄(状态) + "，寿元上限 " + S.寿元上限(状态) + "，灵石 " + 状态.资源.灵石 +
  "，经脉 " + 状态.经脉 + "，心境 " + 状态.心境);
console.log("战力：" + 规.战力(状态) + "，打坐 " + 规.打坐收益(状态) + "/旬");
console.log("");
console.log("账单：");
账单.forEach(function (一) { console.log("  " + 一); });

const 检 = S.校验(状态);
console.log("");
console.log(检.ok ? "最终校验：通过" : "最终校验：失败 " + 检.错误.join("；"));

if (状态.身份.阶段 !== "金丹圆满") {
  console.log("⚠ 没有走到金丹圆满，检查上面账单");
  process.exit(1);
}
