/*
 * 界面.js —— 只做一件事：把状态画出来，把点击转成调用。
 *
 * 不在这里算任何规则。打坐给多少修为、突破成不成，都是行动/规则模块的事；
 * 这里只是把结果摆到屏幕上。
 */

window.修仙 = window.修仙 || {};

修仙.界面 = (function () {
  "use strict";

  var S = 修仙.状态;
  var R = 修仙.规则;
  var 地点表 = 修仙.地点表;
  var 功法表 = 修仙.功法表;
  var 法宝表 = 修仙.法宝表;
  var 丹药表 = 修仙.丹药表;
  var 材料表 = 修仙.材料表;
  var 状态表 = 修仙.状态表;
  var 属性名 = 修仙.属性名;

  var 状态 = null;
  var 行动回调 = null;
  var 日志条数上限 = 300;

  function $(id) {
    return document.getElementById(id);
  }

  function 绑定(新状态) {
    状态 = 新状态;
  }

  function 设行动回调(函数) {
    行动回调 = 函数;
  }

  // ---- 顶栏 ----

  function 渲染顶栏() {
    var t = 状态.时间;
    var 境 = S.当前境界(状态);
    $("姓名").textContent = 状态.身份.姓名 || "无名";
    $("境界").textContent = 状态.身份.阶段;
    var 辰 = R.时辰(状态);
    $("日期").textContent = (修仙.设定.历法 || "天衡历") + " " + t.年 + " 年 " + t.月 + " 月 " + t.日 + " 日 · " + 辰.显示;
    // 年岁这行兼做“挂机中”指示灯：不新增 DOM，免得动 index.html 的结构。
    var 挂 = 状态.闭关 && 状态.闭关.进行中 && 状态.闭关.类型 === "挂机"
      ? "◉ 挂机中（1 分钟 = 10 旬）· " : "";
    $("年岁").textContent = 挂 + S.年龄(状态) + " 岁 · 余寿 " + S.剩余寿元(状态) + " 年";
    // 【v1.5】余寿 < 10 年标红。折寿之后这是玩家唯一能看见的“死线”。
    var 寿号 = $("年岁");
    if (寿号 && 寿号.classList) {
      if (S.剩余寿元(状态) < 10) 寿号.classList.add("寿紧");
      else 寿号.classList.remove("寿紧");
    }
    $("灵石").textContent = "灵石 " + 状态.资源.灵石 + " · 道行 " + S.累计道行(状态) + (境 ? " / " + (境.道行起点 + 境.修为需求) : "");
  }

  // ---- 左栏 ----

  function 渲染左栏() {
    var 境 = S.当前境界(状态);
    var 百分比 = Math.min(100, Math.round(状态.修为 / 境.修为需求 * 100));
    var 片段 = [];

    片段.push('<div class="块">');
    片段.push('<div class="块题">道行</div>');
    片段.push('<div class="进度"><i style="width:' + 百分比 + '%"></i></div>');
    片段.push('<div class="小字">本阶 ' + 状态.修为 + " / " + 境.修为需求 + "（" + 境.id +
      "）· 累计 R " + S.累计道行(状态) + " · 约 " + S.本阶旬数(状态) + " 旬" + "</div>");

    // 待沉淀：道行的影子。它不占进度条，但卡突破，所以必须看得见。
    var 池 = Math.round((状态.沉淀 && 状态.沉淀.值) || 0);
    var 门槛 = 状态.沉淀 ? R.沉淀门槛(状态) : { 上限: 0, 超: false };
    if (池 > 0 || (状态.闭关 && 状态.闭关.进行中)) {
      var 满 = 门槛.上限 > 0 ? Math.min(100, Math.round(池 / 门槛.上限 * 100)) : 0;
      片段.push(
        '<div class="待沉淀' + (门槛.超 ? " 超" : "") + '">' +
        '<div class="小字">待沉淀 ' + 池 + " / 上限 " + 门槛.上限 +
        "（" + Math.round(R.沉淀速率(状态) * 100) + "%/旬）" +
        (门槛.超 ? " · 太浮了，冲不动关" : "") + "</div>" +
        '<div class="进度 细"><i style="width:' + Math.min(100, 满) + '%"></i></div>' +
        "</div>"
      );
    }
    片段.push("</div>");

    片段.push('<div class="块">');
    片段.push('<div class="块题">属性</div>');
    属性名.forEach(function (名) {
      var 值 = S.属性当前(状态, 名);
      var 上限 = S.有效上限(状态, 名);
      var 加点钮 = 状态.属性点 > 0
        ? '<button class="加点" data-加点="' + 名 + '">＋</button>'
        : "";
      片段.push(
        '<div class="行"><span>' + 名 + '</span>' +
        '<span class="数">' + 值 + " / " + 上限 + "</span>" + 加点钮 + "</div>"
      );
    });
    // 心境与经脉是独立字段（设定集第十一章：心境 H 与经脉状态 M），
    // 所以不放进属性数组，单独两行摆出来。
    片段.push(
      '<div class="行"><span>心境</span><span class="数">' + 状态.心境 + " / 100</span></div>" +
      '<div class="行"><span>经脉</span><span class="数">' + 状态.经脉 + " / 100</span></div>"
    );
    if (状态.属性点 > 0) {
      片段.push('<div class="小字 提示">还有 ' + 状态.属性点 + " 点没分。</div>");
    }
    片段.push("</div>");

    片段.push(稳定度块(境));

    // 状态
    if (状态.状态.length) {
      片段.push('<div class="块"><div class="块题">身上</div>');
      状态.状态.forEach(function (项) {
        var 表 = 状态表[项.类型] || {};
        var 剩余 = 项.剩余旬 === null ? "长期" : 项.剩余旬 + " 旬";
        片段.push(
          '<div class="行 病"><span title="' + (表.说明 || "") + '">' + 项.类型 +
          '</span><span class="数">' + 剩余 + "</span></div>"
        );
      });
      片段.push("</div>");
    }

    // 功法
    片段.push('<div class="块"><div class="块题">功法</div>');
    (修仙.功法位表 || ["主修", "辅修", "辅修二"]).forEach(function (位) {
      var 修 = 状态.功法[位];
      if (!修) {
        片段.push('<div class="行 空"><span>' + 位 + '</span><span class="数">无</span></div>');
        return;
      }
      var 表 = 功法表[修.id];
      var 满 = 修.层 >= 表.上限层;
      var 价 = R.修习价 ? R.修习价(状态, 位) : 0;
      var 色 = (修仙.品阶色 || {})[表.品阶] || "inherit";
      // 【v1.7】显示成「太上御雷真解 · 天品 · 战力 3/9 层」：
      // 名字用品阶色，品阶单独小签（也上色），定位从 每层加成 里取最大的那项。
      var 每 = 表.每层加成 || {};
      var 定位 = "平衡";
      if (每.打坐 && 每.打坐 >= (每.战力 || 0) && 每.打坐 >= (每.稳定度 || 0)) 定位 = "打坐";
      else if (每.稳定度 && 每.稳定度 >= (每.战力 || 0)) 定位 = "稳定";
      else if (每.战力) 定位 = "战力";
       // 【v1.7.1】品阶签紧跟在名字后面（原来放在右侧 .数 里，窄屏换行时会被看成下一行的品阶）
      片段.push(
        '<div class="功法行">' +
        '<div class="功法名行"><span class="功法名" style="color:' + 色 + '">' + (表.名 || 修.id) + "</span>" +
        '<i class="品阶" style="color:' + 色 + ';border-color:' + 色 + '">' + (表.品阶 || "黄品") + "</i></div>" +
        '<div class="功法数行"><span class="功法位">' + 位 + "</span>" +
        "<span>" + 定位 + " " + 修.层 + "/" + 表.上限层 + " 层</span>" +
        (满 ? "" : '<button class="练" data-修习="' + 位 + '" title="闭关参悟十日">练 ' + 价 + "</button>") +
        "</div></div>"
      );
    });
    片段.push("</div>");

    // 【v1.7】装备：八槽，点一行就能换装（旧的四件法宝行已拆掉，不再留两套）
    var 装表 = 修仙.装备表 || {};
    片段.push('<div class="块"><div class="块题">装备</div>');
    ["武器", "道袍", "法宝"].forEach(function (槽) {
      var id = 状态.装备 ? 状态.装备[槽] : null;
      var 件 = id ? 装表[id] : null;
      var 色 = 件 ? ((修仙.品阶色 || {})[件.品阶] || "inherit") : "";
      片段.push(
        '<button class="行 装备行' + (id ? "" : " 空") + '" data-装备槽="' + 槽 + '">' +
        "<span>" + 槽 + "</span><span class='数'>" +
        (件 ? "<b style='color:" + 色 + "'>" + 件.名 + "</b>" : "无") +
        "</span></button>"
      );
    });
    片段.push("</div>");

    // 资源
    片段.push('<div class="块"><div class="块题">身上东西</div>');
    var 有东西 = false;
    Object.keys(状态.资源.丹药).forEach(function (键) {
      var 数 = 状态.资源.丹药[键];
      if (!数) return;
      有东西 = true;
      片段.push(
        '<div class="行"><span>' + (丹药表[键] && 丹药表[键].名 ? 丹药表[键].名 : 键) + "×" + 数 + "</span>" +
        '<button class="用" data-服丹="' + 键 + '">服</button></div>'
      );
    });
    Object.keys(状态.资源.材料).forEach(function (键) {
      var 数 = 状态.资源.材料[键];
      if (!数) return;
      有东西 = true;
      片段.push('<div class="行 素"><span>' + 键 + "×" + 数 + "</span></div>");
    });
    if (!有东西) 片段.push('<div class="行 空"><span>空空如也</span></div>');
    片段.push("</div>");

    $("左栏").innerHTML = 片段.join("");
  }

  // ---- 中栏：地点 / 行动 / 去处 ----

  function 渲染地点() {
    var 地 = 地点表[状态.地点];
    $("地点").innerHTML =
      '<div class="地名">' + 地.名 + "</div>" +
      '<div class="小字">' + 地.说明 + " · 打坐 ×" + 地.打坐乘 + "</div>";
  }

  // 稳定度条：设定集要求这是公开可算的，所以干脆摆在左栏，
  // 只在本阶是「大关」时出现——不到关口时摆个数字只会分散注意。
  function 稳定度块(境) {
    if (!境 || !境.大突破) return "";
    var 稳 = R.稳定度(状态);
    var 档 = R.档位(稳.总);
    return '<div class="块"><div class="块题">冲关稳定度</div>' +
      '<div class="进度"><i style="width:' + 稳.总 + '%"></i></div>' +
      '<div class="小字">' + 稳.总 + "（" + 档 + "）＝ 根基 " + 稳.根基 + "×0.35 + 经脉 " + 稳.经脉 +
      "×0.25 + 心境 " + 稳.心境 + "×0.25 + 环境 " + 稳.环境 + "</div></div>";
  }

  function 渲染行动(now) {
    var 时 = Number.isFinite(now) ? now : Date.now();
    var 项 = 修仙.行动.列表(状态, 时);
    var 片段 = [];
    var 坐信 = R.打坐状态(状态, 时);

    // 闭关中先把状态摆出来：已关多久、沉淀多少、还剩多久。
    if (状态.闭关 && 状态.闭关.进行中) {
      var 池 = Math.round((状态.沉淀 && 状态.沉淀.值) || 0);
      var 剩 = 状态.闭关.计划旬 > 0
        ? "还差 " + Math.max(0, 状态.闭关.计划旬 - 状态.闭关.已关旬) + " 旬"
        : "没定日子";
      片段.push(
        '<div class="闭关条' + (状态.闭关.类型 === "挂机" ? " 挂" : "") + '">' +
        "<b>" + (状态.闭关.类型 === "挂机" ? "挂机中" : "闭关中") + "</b>" +
        "<span>已关 " + 状态.闭关.已关旬 + " 旬 · " + 剩 + " · 待沉淀 " + 池 +
        " · " + Math.round(R.沉淀速率(状态) * 100) + "%/旬</span></div>"
      );
    }

    片段.push.apply(片段, 项.map(function (一) {
      // 打坐按钮里内嵌一条进度条：主.js 的 100ms 心跳只改这条的宽度与秒数，
      // 不整页重渲染，否则屏幕上会持续闪。
      if (一.id === "打坐") {
        var 宽 = 坐信.阶段 === "进行中" ? 坐信.进度
          : (坐信.阶段 === "休息" || 坐信.阶段 === "待结算" ? 100 : 0);
        return '<button class="行动 打坐钮 阶段-' + 坐信.阶段 + '" data-行动="打坐" data-阶段="' + 坐信.阶段 + '"' +
          (一.可用 ? "" : ' aria-disabled="true" data-因="' + String(一.原因 || "现在不能打坐").replace(/"/g, "") + '"') + '>' +
          "<b>" + 一.名 + "</b>" +
          '<span class="坐说">' + 一.说明 + '</span>' +
          '<i class="坐条"><i style="width:' + 宽 + '%"></i></i>' +
          "</button>";
      }
      // 【v2.1】B4：不用 disabled（点了没反应），改用 aria-disabled + data-因，
      // 点击时由 装事件 统一弹原因。
      return '<button class="行动' + (一.id === "挂机开关" && 状态.闭关 && 状态.闭关.类型 === "挂机" ? " 开" : "") + '" data-行动="' + 一.id + '"' +
        (一.可用 ? "" : ' aria-disabled="true" data-因="' + String(一.原因 || "现在不能这么做").replace(/"/g, "") + '"') +
        '><b>' + 一.名 + "</b><span>" + 一.说明 + "</span></button>";
    }));

    $("行动").innerHTML = 片段.join("");
  }

  // 坊市：只在平川城坊市出现
  function 渲染坊市() {
    var 区 = $("坊市");
    if (状态.地点 !== "平川城坊市") {
      区.innerHTML = "";
      区.classList.add("隐藏");
      return;
    }
    区.classList.remove("隐藏");

    var 买 = Object.keys(丹药表).map(function (id) {
      var 名 = 丹药表[id].名 || id;
      return (
        '<div class="行"><span>' + 名 + '</span>' +
        '<span class="数">' + 丹药表[id].价 + '</span>' +
        '<button class="用" data-买="' + id + '">买</button></div>'
      );
    }).join("");

    var 卖料 = Object.keys(状态.资源.材料).filter(function (键) {
      return 状态.资源.材料[键] > 0;
    }).map(function (键) {
      return (
        '<div class="行"><span>' + 键 + "×" + 状态.资源.材料[键] + "</span>" +
        '<span class="数">' + R.材料卖价(状态, 键) + "</span>" +
        '<button class="用" data-卖料="' + 键 + '">卖</button></div>'
      );
    }).join("");

    // 【v1.6】路引：赤砂岭 / 泠月泽 / 剑冢，买了写标记，危险地带才进得去。
    var 路引表 = 修仙.路引表 || {};
    var 引 = Object.keys(路引表).map(function (键) {
      var 条 = 路引表[键];
      var 有 = (状态.标记 || []).indexOf("路引:" + 键) >= 0;
      return (
        '<div class="行' + (有 ? " 素" : "") + '"><span>' + 条.名 + '</span>' +
        '<span class="数">' + (有 ? "已办" : 条.价) + "</span>" +
        (有 ? "" : '<button class="用" data-路引="' + 键 + '">办</button>') + "</div>"
      );
    }).join("");

    $("坊市").innerHTML =
      '<div class="坊"><div class="块题">买丹药</div>' + 买 + "</div>" +
      '<div class="坊"><div class="块题">卖材料</div>' + (卖料 || '<div class="行 空"><span>没有可卖的</span></div>') + "</div>" +
      '<div class="坊"><div class="块题">路引</div>' + 引 + "</div>" +
      '<div class="坊 行商">' + 行商块(状态) + "</div>";
  }

  // ---- 人物面板（v1.4）----
  // 主角档案 + NPC 名录。只负责画：关系值、解锁状态都从状态模块读。
  function 弹人物(状态) {
    var 框 = $("弹层框");
    var 境 = S.当前境界(状态);
    var 人 = S.人物(状态);
    var 统 = (人 && 人.统计) || {};
    var 伤 = 修仙.行动 && 修仙.行动.最高伤 ? 修仙.行动.最高伤(状态) : null;
    var 灵 = S.属性当前(状态, "灵根");
    var 灵名 = R.灵根名 ? R.灵根名(状态) : "";

    var 片 = [];
    片.push('<div class="卡 人"><div class="卡题">人物</div>');

    // 主角档案
    片.push('<div class="档案">');
    片.push('<div class="头像">' + (状态.身份.姓名 ? 状态.身份.姓名.charAt(0) : "无") + "</div>");
    片.push('<div><div class="档案名">' + (状态.身份.姓名 || "无名") +
      '<span class="标签">' + 状态.身份.阶段 + "</span></div>");
    片.push("<div class=\"小字\">" + (人.出身 || "来历不明") + " · " + S.年龄(状态) + " 岁 · 余寿 " + S.剩余寿元(状态) + " 年</div>");
    片.push("<div class=\"小字\">灵根 " + 灵 + "（" + 灵名 + " ×" + (R.灵根系数 ? R.灵根系数(状态) : 1) + "）</div>");
    if (人.性格 && 人.性格.length) {
      片.push("<div>" + 人.性格.map(function (性) { return '<span class="标签">' + 性 + "</span>"; }).join("") + "</div>");
    }
    片.push("</div></div>");

    片.push('<div class="块">');
    片.push('<div class="块题">生平</div>');
    片.push('<div class="行"><span>破境</span><span class="数">' + (统.突破 || 0) + " 次</span></div>");
    片.push('<div class="行"><span>战斗</span><span class="数">胜 ' + (统.胜 || 0) + " · 败 " + (统.败 || 0) + "</span></div>");
    片.push('<div class="行"><span>游历</span><span class="数">' + (统.里数 || 0) + " 里 · 历练 " + (统.历练 || 0) + " 回</span></div>");
    片.push('<div class="行"><span>当前伤势</span><span class="数">' + (伤 || "无") + "</span></div>");
    片.push("</div>");

    // NPC 名录：没遇到的显示 ？？？
    var 表 = 修仙.NPC表 || {};
    var ids = Object.keys(表);
    var 已识 = ids.filter(function (id) { return S.已经识人(状态, id); }).length;
    片.push('<div class="块"><div class="块题">人名录（' + 已识 + " / " + ids.length + "）</div><div class=\"名录\">");
    ids.forEach(function (id) {
      var 条 = 表[id];
      var 识 = S.已经识人(状态, id);
      var 关 = S.关系(状态, id);
      var 类 = !识 ? "未见" : (关 >= 0 ? "识" : "仇");
      片.push('<div class="人卡 ' + 类 + '">');
      片.push('<div class="人卡题"><span>' + (识 ? 条.名号 : "？？？") + "</span>");
      片.push(识
        ? '<span class="好感 ' + (关 >= 0 ? "正" : "负") + '">好感 ' + 关 + "</span>"
        : '<span class="好感">未遇</span>');
      片.push("</div>");
      片.push('<div class="人卡文">' + (识 ? (条.境界 + " · " + 条.身份 + "。" + 条.小传) : "还没遇到。") + "</div>");
      片.push("</div>");
    });
    片.push("</div></div>");

    片.push('<div class="卡选"><button id="人物关">知道了</button></div></div>');
    框.innerHTML = 片.join("");
    显示弹层();
    $("人物关").onclick = 关弹层;
  }

  // NPC 首次登场：一张卡，符号做头像，不依赖图片。
  function 弹登场(npc, 完成) {
    var 框 = $("弹层框");
    var 行 = npc.初见 || [];
    框.innerHTML =
      '<div class="卡"><div class="卡题">人物登场</div>' +
      '<div class="登场">' +
      '<div class="登场符">' + (npc.符 || "？") + "</div>" +
      '<div><div class="档案名">' + npc.名号 + "</div>" +
      '<div class="小字">' + npc.境界 + " · " + npc.身份 + "</div>" +
      '<div class="小字">初始好感 ' + (npc.初关系 >= 0 ? "+" : "") + (npc.初关系 || 0) + "</div>" +
      "</div></div>" +
      '<div class="卡文">' + 行.map(function (段) { return "<p>" + 段 + "</p>"; }).join("") + "</div>" +
      '<div class="卡选"><button id="登场关">记下了</button></div></div>';
    显示弹层();
    $("登场关").onclick = function () {
      关弹层();
      if (typeof 完成 === "function") 完成();
    };
  }

  // ---- 背包（v1.7） ----
  // 分类：材料 / 丹药 / 装备 / 残页 / 路引 / 其他。
  // 每类一件一行，动作按类型给：丹药→服、装备→穿、材料→卖、残页→研读、路引→看。
  function 弹背包(状态, 回调) {
    var 框 = $("弹层框");
    var 类序 = ["材料", "丹药", "装备", "残页", "路引", "其他"];
    var 当前 = "材料";

    function 物件() {
      var 袋 = (状态.行囊 && 状态.行囊.装备) || [];
      var 页 = (状态.行囊 && 状态.行囊.残页) || [];
      var 马 = (状态.标记 || []).filter(function (m) { return m.indexOf("路引:") === 0; });
      return {
        材料: Object.keys(状态.资源.材料).filter(function (k) { return 状态.资源.材料[k] > 0; })
          .map(function (k) { return { id: k, 名: k, 数: 状态.资源.材料[k] }; }),
        丹药: Object.keys(状态.资源.丹药).filter(function (k) { return 状态.资源.丹药[k] > 0; })
          .map(function (k) { return { id: k, 名: k, 数: 状态.资源.丹药[k] }; }),
        装备: 袋.map(function (id) {
          var 件 = (修仙.装备表 || {})[id] || {};
          return { id: id, 名: 件.名 || id, 数: 1, 品阶: 件.品阶, 槽: 件.槽, 套: 件.套 };
        }),
        残页: 页.map(function (id) { return { id: id, 名: "《" + id + "》残页", 数: 1 }; }),
        路引: 马.map(function (m) { return { id: m.slice(3), 名: m.slice(3) + "路引", 数: 1 }; }),
        其他: (状态.标记 || []).filter(function (m) { return m.indexOf("路引:") !== 0; })
          .map(function (m) { return { id: m, 名: m, 数: 1 }; })
      };
    }

    function 画() {
      var 全 = 物件();
      var 总件 = Object.keys(全).reduce(function (n, 类) {
        return n + 全[类].reduce(function (m, x) { return m + x.数; }, 0);
      }, 0);
      var 片 = ['<div class="卡 背包卡"><div class="卡题">背包</div>'];
      片.push('<div class="卡文 资注">灵石 ' + 状态.资源.灵石 + " · 物件 " + 总件 + " 件（不计负重）</div>");
      片.push('<div class="背包签">' + 类序.map(function (类) {
        return '<button data-类="' + 类 + '" class="' + (当前 === 类 ? "开" : "") + '">' + 类 +
          "（" + 全[类].length + "）</button>";
      }).join("") + "</div>");

      片.push('<div class="背包列">');
      var 列 = 全[当前];
      if (!列.length) 片.push('<div class="空记">空空如也。</div>');
      列.forEach(function (x) {
        var 色 = x.品阶 ? ((修仙.品阶色 || {})[x.品阶] || "inherit") : "inherit";
        var 动 = "";
        if (当前 === "丹药") 动 = '<button class="用" data-用="服|' + x.id + '">服用</button>';
        else if (当前 === "装备") 动 = '<button class="用" data-用="穿|' + x.id + '">穿戴</button>';
        else if (当前 === "材料") 动 = '<button class="用" data-用="卖|' + x.id + '">卖出</button>';
        else if (当前 === "残页") 动 = '<button class="用" data-用="读|' + x.id + '">研读</button>';
        片.push('<div class="背包行"><span' + (x.品阶 ? ' style="color:' + 色 + '"' : "") + ">" + x.名 +
          (x.槽 ? "（" + x.槽 + (x.套 ? " · " + x.套 + " " + ((R.套装件数(状态) || {})[x.套] || 0) + "/3" : " · 散件") + "）" : "") + "</span>" +
          '<span class="数">×' + x.数 + "</span>" + 动 + "</div>");
      });
      片.push("</div>");
      片.push('<div class="卡选"><button id="背包关">收起</button></div></div>');
      框.innerHTML = 片.join("");
      显示弹层();

      Array.prototype.forEach.call(框.querySelectorAll("[data-类]"), function (钮) {
        钮.onclick = function () { 当前 = 钮.getAttribute("data-类"); 画(); };
      });
      Array.prototype.forEach.call(框.querySelectorAll("[data-用]"), function (钮) {
        钮.onclick = function () {
          var 段 = 钮.getAttribute("data-用").split("|");
          关弹层();
          if (回调) 回调(段[0], 段[1]);
        };
      });
      $("背包关").onclick = 关弹层;
    }

    画();
  }

  // ---- 行商货架（v1.7） ----
  // 卡片式；稀有度决定边框颜色；售罄显示「售罄」；顶部显示「N 日后补货」。
  function 行商块(状态) {
    var 到 = R.行商到期(状态);
    if (到 && 状态) {
      // 打开坊市/渔村时顺手补一次货（行动层同一套逻辑，不会重复刷）
      修仙.行动.行商检查(状态);
    }
    var 库 = (状态.行商 && 状态.行商.库存) || [];
    var 剩 = R.行商距刷新(状态);
    var 片 = ['<div class="块题">行商 · ' + (剩 > 0 ? 剩 + " 日后补货" : "今日新到") + "</div>"];
    片.push('<div class="货架">');
    库.forEach(function (条) {
      var 色 = (修仙.品阶色 || {})[条.稀有度 + "品"] || "inherit";
      var 售罄 = 条.剩 === 0;
      片.push('<button class="货卡' + (售罄 ? " 罄" : "") + '" data-行商="' + 条.id + '"' +
        (售罄 ? " disabled" : "") + ' style="border-color:' + 色 + '">' +
        '<span class="货行"><b style="color:' + 色 + '">' + 条.名 + "</b><i>" + 条.稀有度 + "</i></span>" +
        '<span class="货细">' + 条.类 + " · " + 条.价 + " 灵石" +
        (售罄 ? " · 售罄" : (条.剩 < 0 ? " · 不限量" : " · 余 " + 条.剩)) + "</span></button>");
    });
    片.push("</div>");
    return 片.join("");
  }

  // ---- 取名（v1.7） ----
  // 输入 2—6 字；空格与符号过滤；留空就用第一个建议名。
  // 校验放在 规则.规范名()，这里只负责画与转发。
  function 弹取名(完成) {
    var 框 = $("弹层框");
    var 建们 = R.建议名();

    function 画(值) {
      框.innerHTML =
        '<div class="卡 取名卡"><div class="卡题">取名</div>' +
        '<div class="卡文">这个名字会写进档案，也会写进结局。两个字到六个字，留空就用建议名。</div>' +
        '<input id="命名框" class="命名框" maxlength="12" value="' + (值 || "") + '" placeholder="' + 建们[0] + '">' +
        '<div class="建议名">' +
        建们.map(function (n, i) { return '<button class="荐" data-荐="' + i + '">' + n + "</button>"; }).join("") +
        '<button id="换名" class="次要">换一个</button></div>' +
        '<div id="命名错" class="资错"></div>' +
        '<div class="卡选"><button id="名定">就这个名</button></div></div>';
      显示弹层();

      Array.prototype.forEach.call(框.querySelectorAll("[data-荐]"), function (钮) {
        钮.onclick = function () {
          var 框2 = $("命名框");
          if (框2) 框2.value = 建们[parseInt(钮.getAttribute("data-荐"), 10)];
        };
      });
      $("换名").onclick = function () { 建们 = R.建议名(建们); 画($("命名框") ? $("命名框").value : ""); };
      $("名定").onclick = function () {
        var 原文 = $("命名框") ? $("命名框").value : "";
        var 判 = R.规范名(原文);
        if (!判.ok) {
          $("命名错").textContent = 判.错;
          return;
        }
        关弹层();
        if (typeof 完成 === "function") 完成(判.名);
      };
    }

    画("");
  }

  // ---- 存读档面板（v1.7 · 三槽） ----
  // 三个槽一行一槽：存 / 读 / 删。覆盖与删除都要二次确认，确认文案写明是谁、什么境界。
  function 弹存档(状态, 读回调) {
    var 框 = $("弹层框");

    function 画() {
      var 表 = 修仙.存档.列槽();
      var 片 = ['<div class="卡 存档卡"><div class="卡题">存档</div>'];
      片.push('<div class="卡文 资注">三个槽互不干扰。自动存档会写进你正在用的那一槽。</div>');
      表.forEach(function (条) {
        var 当前 = 状态 && 状态.槽位 === 条.槽;
        片.push('<div class="槽' + (当前 ? " 在" : "") + '">');
        片.push('<div class="槽行"><b>第 ' + 条.槽 + " 号槽" + (当前 ? "（在用）" : "") + "</b>" +
          (条.空 ? '<span class="槽空">空</span>'
            : '<span class="槽略">' + 条.姓名 + " · " + 条.境界 + " · " + 条.年龄 + " 岁 · 余寿 " + 条.余寿 + " 年</span>") +
          "</div>");
        片.push('<div class="槽细">' + (条.空 ? "没有存档"
          : "游戏内 " + 条.日期 + " · 保存于 " + new Date(条.保存时间).toLocaleString()) + "</div>");
        片.push('<div class="槽钮">' +
          '<button class="用" data-存槽="' + 条.槽 + '">存</button>' +
          '<button class="用" data-读槽="' + 条.槽 + '"' + (条.空 ? " disabled" : "") + ">读</button>" +
          '<button class="用 危险" data-删槽="' + 条.槽 + '"' + (条.空 ? " disabled" : "") + ">删</button>" +
          "</div></div>");
      });
      片.push('<div class="卡选"><button id="存档关">收起</button></div></div>');
      框.innerHTML = 片.join("");
      显示弹层();

      Array.prototype.forEach.call(框.querySelectorAll("[data-存槽]"), function (钮) {
        钮.onclick = function () {
          var 槽 = parseInt(钮.getAttribute("data-存槽"), 10);
          var 旧 = 修仙.存档.摘要(槽);
          var 做 = function () {
            var 果 = 修仙.存档.写(槽, 状态);
            if (状态) 状态.槽位 = 槽;
            日志([果.ok ? "已存入第 " + 槽 + " 号槽。" : "存不上：" + 果.原因], 果.ok ? "得" : "坏");
            画();
          };
          if (!旧.空) {
            弹确认("覆盖第 " + 槽 + " 号槽？",
              ["那一槽现在是：" + 旧.姓名 + " · " + 旧.境界 + " · " + 旧.年龄 + " 岁。", "覆盖之后找不回来。"],
              "覆盖", 做);
            return;
          }
          做();
        };
      });

      Array.prototype.forEach.call(框.querySelectorAll("[data-读槽]"), function (钮) {
        钮.onclick = function () {
          var 槽 = parseInt(钮.getAttribute("data-读槽"), 10);
          var 读 = 修仙.存档.读(槽);
          if (!读.ok) {
            日志(["读不出来：" + 读.原因], "坏");
            画();
            return;
          }
          关弹层();
          if (typeof 读回调 === "function") 读回调(读.状态, 槽);
        };
      });

      Array.prototype.forEach.call(框.querySelectorAll("[data-删槽]"), function (钮) {
        钮.onclick = function () {
          var 槽 = parseInt(钮.getAttribute("data-删槽"), 10);
          var 旧 = 修仙.存档.摘要(槽);
          弹确认("删掉第 " + 槽 + " 号槽？",
            ["要删的是：" + 旧.姓名 + " · " + 旧.境界 + " · " + 旧.年龄 + " 岁。", "删了不能撤回。"],
            "删掉", function () {
              修仙.存档.删(槽);
              日志(["第 " + 槽 + " 号槽删了。"], "坏");
              画();
            });
        };
      });

      $("存档关").onclick = 关弹层;
    }

    画();
  }

  // ---- 关于（v1.7） ----
  function 弹关于() {
    var 框 = $("弹层框");
    var 版 = (修仙.设定 && 修仙.设定.版本) || "1.7";
    框.innerHTML =
      '<div class="卡"><div class="卡题">关于</div>' +
      '<div class="卡文">' +
      "<p>玄衡界 · 霁川纪　v" + 版 + "</p>" +
      "<p>天衡历四百一十七年，青禾原 · 柳溪镇。一个十六岁的人从镇外旧宅里醒来。</p>" +
      "<p>存档有三个槽，存在这台设备的浏览器里；清浏览器数据会一起清掉。每个槽互不干扰，自动存档写进你正在用的那一槽。</p>" +
      "<p>旧版本的单槽存档会在第一次打开时自动搬进 1 号槽，原数据保留不删。</p>" +
      "</div>" +
      '<div class="卡选"><button id="关于关">知道了</button></div></div>';
    显示弹层();
    $("关于关").onclick = 关弹层;
  }

  // 五项数值文案：只列非零项，写成 +N（打坐写成 +N%）。
  function 装备数值文(件) {
    var 加 = [];
    var g = 件.加成 || {};
    if (g.攻击) 加.push("攻击 +" + g.攻击);
    if (g.防御) 加.push("防御 +" + g.防御);
    if (g.气血) 加.push("气血 +" + g.气血);
    if (g.打坐) 加.push("打坐 +" + Math.round(g.打坐 * 100) + "%");
    if (g.稳定) 加.push("稳定 +" + g.稳定);
    return 加.join(" · ") || "无加成";
  }

  // ---- 装备选择（v1.7） ----
  // 点左栏某个槽 → 列出 行囊 里这个槽的装备 + 卸下。
  function 弹装备(状态, 槽, 回调) {
    var 框 = $("弹层框");
    var 表 = 修仙.装备表 || {};
    var 穿 = 状态.装备 ? 状态.装备[槽] : null;
    var 袋 = (状态.行囊 && 状态.行囊.装备) || [];
    var 可 = 袋.filter(function (id) { return 表[id] && 表[id].槽 === 槽; });
    // 【v2.0.2】只能换"自己已经有"的装备（行囊里的）。
    //  原来这里有个兜底：行囊空了就把该槽全部装备列出来——那等于凭空选天品，
    //  正式版直接变成作弊。装备必须靠行商/事件/秘境获得，不能从换装界面施舍。
    不可用兜底 = false;

    var 集 = 修仙.套装表 || {};
    var 计 = R.套装件数 ? R.套装件数(状态) : {};
    var 片 = ['<div class="卡"><div class="卡题">' + 槽 + "</div>"];
    if (!可.length) {
      片.push('<div class="卡文">行囊里没有可换的' + 槽 + '。装备要从行商购买、事件奖励或秘境里得，不能凭空选。</div>');
      片.push('<div class="卡选"><button class="次要" id="算了">知道了</button></div>');
      框.innerHTML = 片.join("");
      var 关 = $("算了"); if (关) 关.onclick = 关弹层;
      $("弹层").classList.remove("隐藏");
      return;
    }
    片.push('<div class="卡文 资注">' + (穿 ? "现在穿着：" + 表[穿].名 : "这个槽空着")
      + "。同一套穿得越多，套装效果越强（2 件小档 / 3 件全套）。</div>");

    // 先把“已穿套装进度”列出来，玩家换装时才知道自己差几件
    if (Object.keys(计).length) {
      片.push('<div class="套进">');
      Object.keys(计).forEach(function (名) {
        var 套 = 集[名] || {};
        var 档们 = (套.档 || []).map(function (d) { return d.件; });
        var 已 = 计[名];
        var 亮 = (套.档 || []).filter(function (d) { return 已 >= d.件; }).pop();
        片.push('<div class="套行"><b style="color:' + ((修仙.品阶色 || {})[套.品阶] || "inherit") + '">' + 名 + "</b>" +
          '<span>' + 已 + "/" + (套.件数 || 8) + " 件" + (亮 ? " · 已激活 " + 亮.件 + " 件档" + (亮.特效 ? "（" + 亮.特效 + "）" : "") : "") + "</span>" +
          '<span class="套档">' + 档们.map(function (n) { return 已 >= n ? "●" : "○"; }).join("") + "</span></div>");
      });
      片.push("</div>");
    }

    可.forEach(function (id) {
      var 件 = 表[id];
      var 色 = (修仙.品阶色 || {})[件.品阶] || "inherit";
      // 五项只显示非零项，且必须是具体数字（不写“偏高/较强”这种词）
      片.push('<button class="货卡" data-穿="' + id + '" style="border-color:' + 色 + '">' +
        '<span class="货行"><b style="color:' + 色 + '">' + 件.名 + "</b><i>" + 件.品阶 + (件.套 ? "" : " · 散件") + "</i></span>" +
        '<span class="货细">' + 装备数值文(件) + "</span>" +
        (件.套 ? '<span class="货细">套装 ' + 件.套 + " " + (计[件.套] || 0) + "/" + ((修仙.套装表 && 修仙.套装表[件.套] && 修仙.套装表[件.套].件数) || 3) + "</span>" : "") +
        "</button>");
    });
    if (!可.length) 片.push('<div class="空记">行囊里没有这个槽的装备。</div>');
    片.push('<div class="卡选">' +
      (穿 ? '<button id="卸下">脱下现在的</button>' : "") +
      '<button id="装备关" class="次要">收起</button></div></div>');
    框.innerHTML = 片.join("");
    显示弹层();

    Array.prototype.forEach.call(框.querySelectorAll("[data-穿]"), function (钮) {
      钮.onclick = function () { 关弹层(); if (回调) 回调("穿", 钮.getAttribute("data-穿")); };
    });
    if ($("卸下")) $("卸下").onclick = function () { 关弹层(); if (回调) 回调("脱", 槽); };
    $("装备关").onclick = 关弹层;
  }

  // ---- v2.1：当前目标行（B1） ----
  // 优先级：事件 > 元气 <20 > 道行满 > 委托将到期 > 默认
  function 当前目标() {
    var 有事件 = 有未处理事件 || (typeof 待事件 !== "undefined" && 待事件);
    if (有未处理事件) return { 文: "有 1 件奇遇待处置 · 去处理", 页: "修行" };
    var 元 = S.元气(状态);
    if (元.值 < 20) return { 文: "气机枯竭，去静养或出门", 页: "修行" };
    var 境 = S.当前境界(状态);
    if (状态.修为 >= 境.修为需求) return { 文: "道行已满，可以突破", 页: "修行" };
    var 日 = S.日序号(状态);
    var 急 = (状态.委托 || []).filter(function (x) { return x.截止 - 日 <= 1; })[0];
    if (急) return { 文: "「" + 急.名 + "」" + Math.max(0, 急.截止 - 日) + " 日内到期", 页: "委托" };
    return { 文: "心无旁骛，继续打坐", 页: "修行" };
  }

  function 渲染目标() {
    var 钮 = $("当前目标");
    if (!钮) return;
    var 目 = 当前目标();
    钮.textContent = "◎ " + 目.文;
    钮.setAttribute("data-页", 目.页);
  }

  // ---- v2.1：公告跑马灯（B2） ----
  function 渲染公告() {
    var 条 = $("公告条"), 文 = $("公告文");
    if (!条 || !文) return;
    var 日 = S.今日日记 ? S.今日日记(状态) : null;
    var 末 = 日 && 日.条目 && 日.条目.length ? 日.条目[日.条目.length - 1] : "";
    if (!末) { 条.classList.add("隐藏"); return; }
    条.classList.remove("隐藏");
    文.textContent = 末;
  }

  // ---- v1.9：元气条 ----
  function 渲染元气() {
    var 区 = $("元气条");
    if (!区) return;
    var 元 = S.元气(状态);
    var 需 = R.打坐元气(状态);
    var 比 = Math.max(0, Math.min(100, Math.round(元.值 / 元.上限 * 100)));
    var 够 = 元.值 >= 需;
    区.innerHTML =
      '<div class="元气头"><span>元气</span><span>' + Math.round(元.值) + " / " + 元.上限 + "</span></div>" +
      '<div class="元气槽"><i style="width:' + 比 + '%" class="' + (够 ? "" : "枯") + '"></i></div>' +
      '<div class="小字">' + (够 ? "一坐耗 " + 需 + " 点" : "气机枯竭，宜静养或出门") +
      " · 每日回 " + (修仙.参数.元气每日恢复 || 40) + "（约 " + Math.max(1, Math.ceil((100 - 比) / 40)) + " 日后回升）</div>";
  }

  // ---- v1.9：宗门页 ----
  function 渲染宗门页() {
    var 区 = $("宗门体");
    if (!区) return;
    var 宗态 = S.宗门(状态);
    var 表 = (修仙.宗门表 || {}).太明宗;
    var 片 = [];
    if (!宗态.id) {
      片.push('<div class="卡块"><div class="块题">太明宗</div>');
      片.push('<div class="小字">' + (表 ? 表.说明 : "") + "</div>");
      片.push('<div class="小字">驻地：' + (表 ? 表.驻地 : "云岚山脚") + "</div>");
      片.push('<div class="行"><span>门槛</span><span class="数">炼气九层 + 任一好感 ≥30；或投帖 200 灵石</span></div>');
      片.push('<div class="行"><span>你现在</span><span class="数">' + 状态.身份.阶段 + " · 灵石 " + 状态.资源.灵石 + "</span></div>");
      片.push('<div class="卡选"><button data-宗="拜入">投帖 / 拜入</button></div></div>');
    } else {
      片.push('<div class="卡块"><div class="块题">太明宗</div>');
      片.push('<div class="行"><span>职级</span><span class="数">' + 宗态.职级 + "</span></div>");
      片.push('<div class="行"><span>贡献</span><span class="数">' + 宗态.贡献 + "</span></div>");
      片.push('<div class="小字">贡献可换功法提层、丹药、聚灵室与太明令。</div>');
      片.push('<div class="卡选"><button data-宗="叛宗" class="危险">叛宗下山</button></div></div>');
      片.push('<div class="卡块"><div class="块题">贡献兑换</div>');
      (表.兑换 || []).forEach(function (项) {
        片.push('<div class="行"><span>' + 项.名 + '<i class="套签">' + 项.贡献 + " 贡献</i></span>" +
          (状态.标记.indexOf("聚灵室当日") >= 0 && 项.id === "聚灵室" ? '<span class="数">今日已用</span>'
            : '<button class="用" data-兑="' + 项.id + '"' + (宗态.贡献 < 项.贡献 ? " disabled" : "") + ">兑换</button>") +
          "</div>");
      });
      片.push("</div>");
    }
    区.innerHTML = 片.join("");
  }

  // ---- v1.9：委托页 ----
  function 渲染委托页() {
    var 区 = $("委托体");
    if (!区) return;
    var 刷 = 状态.委托刷新 || { 日: -1, 已用: 0 };
    var 日 = S.日序号(状态);
    if (刷.日 !== 日) { 刷.日 = 日; 刷.已用 = 0; }
    if (!Array.isArray(状态.告示板) || !状态.告示板.length) 状态.告示板 = 修仙.行动.抽告示(状态);
    var 上限 = Number(修仙.参数.告示板每日刷新) || 3;
    var 剩 = Math.max(0, 上限 - 刷.已用);
    var 片 = ['<div class="卡块"><div class="块题">告示板</div>'];
    片.push('<div class="小字">今日还可刷新 ' + 剩 + " 次 · 手里 " + (状态.委托 || []).length + " / 3 件</div>");
    片.push('<div class="卡选"><button data-刷="1"' + (剩 <= 0 ? " disabled" : "") + ">" +
      (剩 <= 0 ? "今日告示已尽，明日再来" : "换一批（剩 " + 剩 + " 次）") + "</button></div>");
    (状态.告示板 || []).forEach(function (条) {
      var 满 = (状态.委托 || []).length >= 3;
      片.push('<div class="委托卡"><div class="行"><span>' + (条.宗门 ? "【宗门】" : "【个人】") + 条.名 +
        '</span><span class="数">' + 条.期限 + " 日</span></div>" +
        '<div class="小字">' + 条.类 + " · 要求：" + 条.要求 + (条.数量 ? "×" + 条.数量 : "") +
        " · 奖励：" + (条.贡献 ? 条.贡献 + " 贡献 + " : "") + 条.灵石 + " 灵石</div>" +
        (条.点评 ? '<div class="点语">' + 条.点评 + "</div>" : "") +
        '<button class="用" data-接="' + 条.uid + '"' + (满 ? ' aria-disabled="true" data-因="委托已满 3 件，先做完再说"' : "") + ">接取</button></div>");
    });
    片.push("</div>");

    片.push('<div class="卡块"><div class="块题">进行中（' + (状态.委托 || []).length + " / 3）</div>");
    if (!(状态.委托 || []).length) 片.push('<div class="空记">手里没有委托。</div>');
    (状态.委托 || []).forEach(function (单) {
      var 余 = 单.截止 - 日;
      片.push('<div class="委托卡"><div class="行"><span>' + (单.宗门 ? "【宗门】" : "【个人】") + 单.名 +
        '</span><span class="数">' + (余 > 0 ? "剩 " + 余 + " 日" : "已到期") + "</span></div>" +
        '<div class="小字">要求：' + 单.要求 + (单.数量 ? "×" + 单.数量 : "") + " · 奖励：" +
        (单.贡献 ? 单.贡献 + " 贡献 + " : "") + 单.灵石 + " 灵石</div>" +
        '<button class="用" data-交="' + 单.uid + '">交付</button></div>');
    });
    片.push("</div>");
    区.innerHTML = 片.join("");
  }

  // ---- v2.0.2：功法换位（底部浮层） ----
  // 复用 v1.9.1 选择器的结构：遮罩 + 70vh 浮层 + 搜索 + 可滚列表；只列“已拥有”的功法。
  function 弹功法位(状态, 位, 回调) {
    var 位们 = 修仙.功法位表 || ["主修", "辅修", "辅修二"];
    var 已有 = [];
    位们.forEach(function (p) {
      var r = 状态.功法[p];
      if (r && r.id && 已有.indexOf(r.id) < 0) 已有.push(r.id);
    });
    (S.法册 ? S.法册(状态) : (Array.isArray(状态.法册) ? 状态.法册 : [])).forEach(function (id) {
      if (id && 已有.indexOf(id) < 0) 已有.push(id);
    });

    var 罩 = document.createElement("div");
    罩.className = "调罩";

    function 画(词) {
      var 列 = 已有.filter(function (id) { return !词 || id.indexOf(词) >= 0; });
      罩.innerHTML =
        '<div class="调罩背" data-关="1"></div>' +
        '<div class="选层">' +
        '<div class="选把" data-关="1"></div>' +
        '<div class="选头"><b>选功法 · ' + 位 + "</b><button id=\"法关\">×</button></div>" +
        '<div class="选搜行"><input id="法搜" placeholder="搜功法名…" value="' + (词 || "") + '"></div>' +
        '<div class="选列" id="法列">' +
        (列.length ? 列.map(function (id) {
          var 表 = (修仙.功法表 || {})[id] || {};
          var 色 = (修仙.品阶色 || {})[表.品阶] || "inherit";
          var 在位 = null;
          位们.forEach(function (p) { if (p !== 位 && 状态.功法[p] && 状态.功法[p].id === id) 在位 = p; });
          var 层 = 在位 ? 状态.功法[在位].层 : (状态.功法[位] && 状态.功法[位].id === id ? 状态.功法[位].层 : 1);
          var 每 = 表.每层加成 || {};
          var 定位 = "平衡";
          if (每.打坐 && 每.打坐 >= (每.战力 || 0) && 每.打坐 >= (每.稳定度 || 0)) 定位 = "打坐";
          else if (每.稳定度 && 每.稳定度 >= (每.战力 || 0)) 定位 = "稳定";
          else if (每.战力) 定位 = "战力";
          return '<div class="选行"><div class="选文">' +
            '<div class="选名" style="color:' + 色 + '">' + id +
            '<i class="品阶" style="color:' + 色 + ";border-color:" + 色 + '">' + (表.品阶 || "黄品") + "</i>" +
            (在位 ? '<i class="套签">（现于' + (在位 === "辅修" ? "辅修一" : 在位) + "）</i>" : "") + "</div>" +
            '<div class="选副">' + 定位 + " · " + 层 + "/" + (表.上限层 || 3) + " 层</div></div>" +
            '<button class="选用" data-法选="' + id + '">选</button></div>';
        }).join("")
          : '<div class="空记">还没有别的功法。功法可从行商残页、事件、宗门兑换获得。</div>') +
        "</div>" +
        '<div class="选尾"><button class="用 危" data-卸="1" style="width:100%">卸下这一位</button></div>' +
        "</div>";
      document.body.appendChild(罩);

      罩.querySelector("#法关").onclick = 关;
      Array.prototype.forEach.call(罩.querySelectorAll("[data-关]"), function (el) { el.onclick = 关; });
      Array.prototype.forEach.call(罩.querySelectorAll("[data-法选]"), function (b) {
        b.onclick = function () { 关(); if (回调) 回调("设", b.getAttribute("data-法选")); };
      });
      var 卸 = 罩.querySelector("[data-卸]");
      if (卸) 卸.onclick = function () { 关(); if (回调) 回调("卸", null); };
      var 搜 = 罩.querySelector("#法搜");
      搜.oninput = function () { 画(搜.value); var s2 = 罩.querySelector("#法搜"); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } };
    }

    function 关() { if (罩 && 罩.parentNode) 罩.parentNode.removeChild(罩); }

    画("");
  }

  // ---- v1.8：属性页（每个数字都能看出哪来的） ----
  function 渲染属性页() {
    var 区 = $("左栏");
    if (!区) return;
    var 境 = S.当前境界(状态);
    var 百分比 = Math.min(100, Math.round(状态.修为 / 境.修为需求 * 100));
    var 片 = [];

    片.push('<div class="卡块">');
    片.push('<div class="块题">道行</div>');
    片.push('<div class="进度"><i style="width:' + 百分比 + '%"></i></div>');
    片.push('<div class="小字">本阶 ' + 状态.修为 + " / " + 境.修为需求 + "（" + 境.id +
      "）· 累计 R " + S.累计道行(状态) + " · 约 " + S.本阶旬数(状态) + " 旬</div>");
    片.push("</div>");

    // 属性：值 / 上限 + 来源（基础 + 加点 + 功法修正）
    片.push('<div class="卡块"><div class="块题">属性</div>');
    属性名.forEach(function (名) {
      var 份 = 状态.属性[名];
      var 值 = S.属性当前(状态, 名);
      var 上限 = S.有效上限(状态, 名);
      var 法 = (份.修正 || []).filter(function (x) { return String(x.来源).indexOf("功法:") === 0; })
        .reduce(function (n, x) { return n + Number(x.值 || 0); }, 0);
      var 来 = "基础 " + 份.基础 + (份.加点 ? " + 加点 " + 份.加点 : "") + (法 ? " + 功法 " + 法 : "");
      片.push('<div class="属性行"><div class="属性名">' + 名 + "</div>" +
        '<div class="属性数">' + 值 + " / " + 上限 + "</div>" +
        '<div class="属性来">' + 来 + "</div></div>");
    });
    片.push(
      '<div class="属性行"><div class="属性名">心境</div><div class="属性数">' + 状态.心境 + " / 100</div>" +
      '<div class="属性来">打坐与事件增减</div></div>' +
      '<div class="属性行"><div class="属性名">经脉</div><div class="属性数">' + 状态.经脉 + " / 100</div>" +
      '<div class="属性来">打坐 +1/次，疗伤可回</div></div>' +
      '<div class="属性行"><div class="属性名">境界</div><div class="属性数">' + 状态.身份.阶段 + "</div>" +
      '<div class="属性来">斗法阶序 ' + (R.阶序(状态) + 1) + " / 18</div></div>"
    );
    if (状态.属性点 > 0) 片.push('<div class="小字 提示">还有 ' + 状态.属性点 + " 点没分。</div>");
    片.push("</div>");

    // 稳定度拆解（只在本阶是大关时摆出来，和旧版一致：不到关口摆数字只会分心）
    var 稳 = R.稳定度(状态);
    if (境.大突破) 片.push('<div class="卡块"><div class="块题">冲关稳定度</div>' +
      '<div class="进度"><i style="width:' + 稳.总 + '%"></i></div>' +
      '<div class="小字">' + 稳.总 + "（" + R.档位(稳.总) + "）</div>" +
      '<div class="小字">根基 ' + 稳.根基 + "×0.35 · 经脉 " + 稳.经脉 + "×0.25 · 心境 " + 稳.心境 + "×0.25 · 环境 " + 稳.环境 +
      " · 灵根 " + Math.round(稳.灵根项 * 10) / 10 + " · 功法 " + Math.round(稳.功法稳 * 10) / 10 +
      " · 装备 " + Math.round(稳.装备稳 * 10) / 10 + " · 套装 " + 稳.套装稳 + "</div></div>");

    // 加成来源总表
    var 装 = R.装备加成(状态, "战力"), 坐 = R.装备加成(状态, "打坐");
    var 套 = R.套装加成(状态);
    片.push('<div class="卡块"><div class="块题">加成来源</div>' +
      '<div class="行"><span>装备 · 攻击</span><span class="数">+' + 装 + "</span></div>" +
      '<div class="行"><span>装备 · 打坐</span><span class="数">+' + Math.round(坐 * 100) + "%</span></div>" +
      '<div class="行"><span>套装</span><span class="数">战力 +' + Math.round(套.战力 * 100) + "% · 打坐 +" +
      Math.round(套.打坐 * 100) + "% · 稳定 +" + 套.稳定度 + "</span></div>" +
      '<div class="行"><span>地点</span><span class="数">×' + (地点表[状态.地点] ? 地点表[状态.地点].打坐乘 : 1) +
      " · 危险 " + (地点表[状态.地点] ? 地点表[状态.地点].危险 : "-") + "</span></div>" +
      '<div class="行"><span>灵根</span><span class="数">' + S.属性当前(状态, "灵根") + "（" + R.灵根名(状态) +
      " ×" + R.灵根系数(状态) + "）</span></div></div>");

    if (状态.状态.length) {
      片.push('<div class="卡块"><div class="块题">身上</div>');
      状态.状态.forEach(function (项) {
        var 表 = 状态表[项.类型] || {};
        片.push('<div class="行 病"><span title="' + (表.说明 || "") + '">' + 项.类型 + '</span><span class="数">' +
          (项.剩余旬 === null ? "长期" : 项.剩余旬 + " 旬") + "</span></div>");
      });
      片.push("</div>");
    }

    区.innerHTML = 片.join("");
  }

  // ---- v1.8：功法装备页 ----
  function 渲染功法装备页() {
    var 区 = $("功法体");
    if (!区) return;
    var 片 = ['<div class="卡块"><div class="块题">功法</div>'];
    (修仙.功法位表 || ["主修", "辅修", "辅修二"]).forEach(function (位) {
      var 修 = 状态.功法[位];
      if (!修) {
        // 【v2.0.2】空位也能点：点开换功法浮层
        片.push('<button class="功法行 功法空" data-法位="' + 位 + '">' +
          '<div class="功法名行"><span class="功法名">' + 位 + '</span></div>' +
          '<div class="功法数行"><span class="功法位">空（点击选择）</span></div></button>');
        return;
      }
      var 表 = 功法表[修.id];
      var 色 = (修仙.品阶色 || {})[表.品阶] || "inherit";
      var 满 = 修.层 >= 表.上限层;
      var 价 = R.修习价 ? R.修习价(状态, 位) : 0;
      var 每 = 表.每层加成 || {};
      var 定位 = "平衡";
      if (每.打坐 && 每.打坐 >= (每.战力 || 0) && 每.打坐 >= (每.稳定度 || 0)) 定位 = "打坐";
      else if (每.稳定度 && 每.稳定度 >= (每.战力 || 0)) 定位 = "稳定";
      else if (每.战力) 定位 = "战力";
      片.push('<button class="功法行" data-法位="' + 位 + '">' +
        '<div class="功法名行"><span class="功法名" style="color:' + 色 + '">' + (表.名 || 修.id) + "</span>" +
        '<i class="品阶" style="color:' + 色 + ';border-color:' + 色 + '">' + (表.品阶 || "黄品") + "</i></div>" +
        '<div class="功法数行"><span class="功法位">' + 位 + "</span><span>" + 定位 + " " + 修.层 + "/" +
        表.上限层 + " 层</span>" +
        (满 ? "" : '<button class="练" data-修习="' + 位 + '" title="闭关参悟十日">练 ' + 价 + "</button>") +
        "</div></button>");
    });
    片.push("</div>");

    // v2.0：装备三格与行囊已并入「背包」页（人物区），此处不再重复渲染
    写HTML(区, 片.join(""));
  }

  // ---- v2.0：背包页三段式（人物卡 + 属性表 + 道具） ----
  // 只做组合渲染：数据仍取 S/NPC/装备表，逻辑一行没动。
  function 渲染背包页() {
    var 区 = $("背包体");
    if (!区) return;
    var 人 = S.人物(状态);
    var 统 = (人 && 人.统计) || {};
    var 灵 = S.属性当前(状态, "灵根");
    var 辰 = R.时辰(状态);
    var 元 = S.元气(状态);
    var 片 = [];

    // ① 人物卡
    片.push('<div class="卡块" id="背包人物"><div class="块题">人物</div>');
    片.push('<div class="背人">');
    片.push('<div class="圆头">' + ((人.名 || 状态.身份.姓名 || "无").charAt(0)) + "</div>");
    片.push('<div class="背人信息"><div class="档案名">' + (人.名 || 状态.身份.姓名 || "无名") +
      '<span class="标签">' + 状态.身份.阶段 + "</span></div>" +
      '<div class="小字">' + (人.出身 || "来历不明") + " · " + S.年龄(状态) + " 岁 · 余寿 " + S.剩余寿元(状态) + " 年</div>" +
      '<div class="小字">灵根 ' + 灵 + "（" + R.灵根名(状态) + " ×" + R.灵根系数(状态) + "）</div></div></div>");
    var 计 = R.套装件数(状态);
    var 装表 = 修仙.装备表 || {};
    片.push('<div class="背装">');
    ["武器", "道袍", "法宝"].forEach(function (槽) {
      var id = 状态.装备 ? 状态.装备[槽] : null;
      var 件 = id ? 装表[id] : null;
      var 色 = 件 ? ((修仙.品阶色 || {})[件.品阶] || "inherit") : "";
      片.push('<button class="背装格" data-背装="' + 槽 + '">' +
        '<span class="背装槽">' + 槽 + ' ｜ </span>' +
        (件 ? '<b style="color:' + 色 + '">' + 件.名 + " · " + 件.品阶 + "</b>" +
          '<span class="背装数">' + 装备数值文(件) + "</span>" +
          '<span class="套签">' + (件.套 ? 件.套 + " " + (计[件.套] || 0) + "/3" : "散件") + "</span>"
          : '<span class="小字">未装备</span>') +
        "</button>");
    });
    片.push("</div>");
    片.push("</div>");

    // ② 属性表（八项 + 细条）
    var 稳 = R.稳定度(状态);
    片.push('<div class="卡块" id="背包属性"><div class="块题">属性</div>');
    片.push('<div class="背属格">');
    属性名.forEach(function (名) {
      var 值 = S.属性当前(状态, 名), 上限 = S.有效上限(状态, 名);
      片.push('<div class="背属"><div class="背属行"><span>' + 名 + '</span><span class="数">' + 值 + "/" + 上限 + "</span></div>" +
        '<div class="进度 细"><i style="width:' + Math.min(100, Math.round(值 / 上限 * 100)) + '%"></i></div></div>');
    });
    [["心境", 状态.心境, 100], ["经脉", 状态.经脉, 100], ["元气", Math.round(元.值), 元.上限]].forEach(function (x) {
      片.push('<div class="背属"><div class="背属行"><span>' + x[0] + '</span><span class="数">' + x[1] + "/" + x[2] + "</span></div>" +
        '<div class="进度 细"><i style="width:' + Math.min(100, Math.round(x[1] / x[2] * 100)) + '%"></i></div></div>');
    });
    // 第八项：时辰
    片.push('<div class="背属"><div class="背属行"><span>时辰</span><span class="数">' + 辰.显示 + "</span></div>" +
      '<div class="进度 细"><i style="width:' + Math.round((辰.时 / 24) * 100) + '%"></i></div></div>');
    片.push("</div></div>");

    // ③ 道具
    var 类序 = ["材料", "丹药", "装备", "残页", "路引", "其他"];
    var 全 = 物件表(状态);
    var 总件 = Object.keys(全).reduce(function (n, 类) {
      return n + 全[类].reduce(function (m, x) { return m + x.数; }, 0);
    }, 0);
    片.push('<div class="卡块" id="背包道具"><div class="块题">背包</div>');
    片.push('<div class="小字">灵石 ' + 状态.资源.灵石 + " · 物件 " + 总件 + " 件（不计负重）</div>");
    片.push('<div class="背包签">' + 类序.map(function (类) {
      return '<button data-背类="' + 类 + '" class="' + (背包类 === 类 ? "开" : "") + '">' + 类 + "（" + 全[类].length + "）</button>";
    }).join("") + "</div>");
    片.push('<div class="背包列">');
    var 列 = 全[背包类];
    if (!列.length) 片.push('<div class="空记">空空如也。</div>');
    列.forEach(function (x) {
      var 色 = x.品阶 ? ((修仙.品阶色 || {})[x.品阶] || "inherit") : "inherit";
      var 动 = "";
      if (背包类 === "丹药") 动 = '<button class="用" data-背做="服|' + x.id + '">服用</button>';
      else if (背包类 === "装备") 动 = '<button class="用" data-背做="穿|' + x.id + '">穿戴</button>';
      else if (背包类 === "材料") 动 = '<button class="用" data-背做="卖|' + x.id + '">卖出</button>';
      else if (背包类 === "残页") 动 = '<button class="用" data-背做="读|' + x.id + '">研读</button>';
      片.push('<div class="背包行"><span' + (x.品阶 ? ' style="color:' + 色 + '"' : "") + ">" + x.名 +
        (x.槽 ? "（" + x.槽 + (x.套 ? " · " + x.套 : " · 散件") + "）" : "") + "</span>" +
        '<span class="数">×' + x.数 + "</span>" + 动 + "</div>");
    });
    片.push("</div></div>");

    写HTML(区, 片.join(""));
  }

  // 物件表：背包页与弹层共用一份
  function 物件表(状态) {
    var 袋 = (状态.行囊 && 状态.行囊.装备) || [];
    var 页 = (状态.行囊 && 状态.行囊.残页) || [];
    var 马 = (状态.标记 || []).filter(function (m) { return m.indexOf("路引:") === 0; });
    return {
      材料: Object.keys(状态.资源.材料).filter(function (k) { return 状态.资源.材料[k] > 0; })
        .map(function (k) { return { id: k, 名: k, 数: 状态.资源.材料[k] }; }),
      丹药: Object.keys(状态.资源.丹药).filter(function (k) { return 状态.资源.丹药[k] > 0; })
        .map(function (k) { return { id: k, 名: k, 数: 状态.资源.丹药[k] }; }),
      装备: 袋.map(function (id) {
        var 件 = (修仙.装备表 || {})[id] || {};
        return { id: id, 名: 件.名 || id, 数: 1, 品阶: 件.品阶, 槽: 件.槽, 套: 件.套 };
      }),
      残页: 页.map(function (id) { return { id: id, 名: "《" + id + "》残页", 数: 1 }; }),
      路引: 马.map(function (m) { return { id: m.slice(3), 名: m.slice(3) + "路引", 数: 1 }; }),
      其他: (状态.标记 || []).filter(function (m) { return m.indexOf("路引:") !== 0; })
        .map(function (m) { return { id: m, 名: m, 数: 1 }; })
    };
  }

  // ---- v1.8：人物页 ----
  function 渲染人物页() {
    var 区 = $("人物体");
    if (!区) return;
    var 人 = S.人物(状态);
    var 统 = (人 && 人.统计) || {};
    var 伤 = 修仙.行动 && 修仙.行动.最高伤 ? 修仙.行动.最高伤(状态) : null;
    var 灵 = S.属性当前(状态, "灵根");
    var 片 = ['<div class="卡块">'];
    片.push('<div class="档案"><div class="头像">' + ((人.名 || 状态.身份.姓名 || "无").charAt(0)) + "</div>");
    片.push('<div><div class="档案名">' + (人.名 || 状态.身份.姓名 || "无名") +
      '<span class="标签">' + 状态.身份.阶段 + "</span></div>");
    片.push('<div class="小字">' + (人.出身 || "来历不明") + " · " + S.年龄(状态) + " 岁 · 余寿 " +
      S.剩余寿元(状态) + " 年</div>");
    片.push('<div class="小字">灵根 ' + 灵 + "（" + R.灵根名(状态) + " ×" + R.灵根系数(状态) + "）· 资质：" +
      (人.资质模式 || "随机（旧）") + "</div>");
    if (人.性格 && 人.性格.length) {
      片.push("<div>" + 人.性格.map(function (性) { return '<span class="标签">' + 性 + "</span>"; }).join("") + "</div>");
    }
    片.push("</div></div>");
    片.push('<div class="行"><span>破境</span><span class="数">' + (统.突破 || 0) + " 次</span></div>");
    片.push('<div class="行"><span>战斗</span><span class="数">胜 ' + (统.胜 || 0) + " · 败 " + (统.败 || 0) + "</span></div>");
    片.push('<div class="行"><span>游历</span><span class="数">' + (统.里数 || 0) + " 里 · 历练 " + (统.历练 || 0) + " 回</span></div>");
    片.push('<div class="行"><span>当前伤势</span><span class="数">' + (伤 || "无") + "</span></div>");
    片.push("</div>");

    var 表 = 修仙.NPC表 || {};
    var ids = Object.keys(表);
    var 识 = ids.filter(function (id) { return S.已经识人(状态, id); }).length;
    片.push('<div class="卡块"><div class="块题">人名录（' + 识 + " / " + ids.length + "）</div>");
    ids.forEach(function (id) {
      var 条 = 表[id];
      var 已 = S.已经识人(状态, id);
      var 关 = S.关系(状态, id);
      if (!已) {
        片.push('<div class="人卡 未见"><div class="人卡题"><span>？？？</span><span class="好感">未遇</span></div></div>');
        return;
      }
      var 宽 = Math.max(0, Math.min(100, (关 + 100) / 2));
      片.push('<div class="人卡 ' + (关 >= 0 ? "识" : "仇") + '">' +
        '<div class="人卡题"><span>' + 条.名号 + "</span>" +
        '<span class="好感 ' + (关 >= 0 ? "正" : "负") + '">' + 关 + "</span></div>" +
        '<div class="好条"><i style="width:' + 宽 + '%"></i></div>' +
        '<div class="人卡文">' + 条.境界 + " · " + 条.身份 + "。" + 条.小传 + "</div></div>");
    });
    片.push("</div>");
    区.innerHTML = 片.join("");
  }

  // ---- v1.8：地图页 ----
  function 渲染地图页() {
    var 区 = $("地图体");
    if (!区) return;
    var 地带序 = ["青禾原", "云岚山", "赤砂岭", "泠月泽", "归墟"];
    var 片 = ['<div class="卡块"><div class="块题">地图</div>'];
    片.push('<div class="小字">打坐乘数越高越省时间；产出是本地独有；危险度决定遇敌多少、对手能比你高几阶。</div>');
    地带序.forEach(function (带) {
      var 键们 = Object.keys(地点表).filter(function (k) { return 地点表[k].地带 === 带; });
      if (!键们.length) return;
      片.push('<div class="带题">' + 带 + "</div><div class=\"地点列\">");
      键们.forEach(function (键) {
        var 地 = 地点表[键];
        var 判 = S.可前往(状态, 键);
        var 在此 = 状态.地点 === 键;
        var 险 = (修仙.危险表 && 修仙.危险表[地.危险]) || { 遭遇倍率: 1 };
        片.push('<button class="地点卡' + (在此 ? " 在此" : "") + (判.可 ? "" : " 锁") + '" data-去="' + 键 + '"' +
          (判.可 && !在此 ? "" : " disabled") + ">" +
          '<span class="地行"><b class="地菱' + (判.可 ? " 开" : " 锁") + '"><span>' + (判.可 ? 地.名 : "？？？") + "</span></b>" +
          (在此 ? '<i class="在标">在此</i>' : "") + "</span>" +
          '<span class="地属">打坐 ×' + 地.打坐乘.toFixed(2) + " · 危险 " + 地.危险 + "（×" + 险.遭遇倍率 + "）</span>" +
          '<span class="地属">产出：' + ((地.产出 || []).length ? 地.产出.join("、") : "无") + "</span>" +
          ((地.点评 || (修仙.地点点评 || {})[地.名]) ? '<span class="点语">' + (地.点评 || (修仙.地点点评 || {})[地.名] || "") + "</span>" : "") +
          (判.可 ? "" : '<span class="地锁">' + S.条件文案(键) + "</span>") +
          "</button>");
      });
      片.push("</div>");
    });
    片.push("</div>");
    区.innerHTML = 片.join("");
  }

  // ---- v1.8：新手指引卡 ----
  function 渲染指引() {
    var 卡 = $("指引卡");
    if (!卡) return;
    var 引 = 状态.指引;
    if (!引 || 引.完成) { 卡.classList.add("隐藏"); return; }
    卡.classList.remove("隐藏");
    var 步名 = ["点一次打坐", "道行满了点突破", "打开地图换个地方", "去行商买一件东西", "在功法页点一次练，或在装备页穿一件"];
    var 步 = Math.max(0, Math.min(5, Number(引.步) || 0));
    卡.innerHTML =
      '<div class="指引头"><b>入门</b><span>第 ' + Math.min(5, 步 + 1) + " 步 / 共 5 步</span></div>" +
      '<div class="指引文">' + (步 < 5 ? "现在去做：" + 步名[步] : "五步都走完了。") + "</div>" +
      '<div class="指引条">' + [0, 1, 2, 3, 4].map(function (i) {
        return '<i class="' + (i < 步 ? "过" : (i === 步 ? "当" : "")) + '"></i>';
      }).join("") + "</div>";
  }

  // ---- 地图（v1.6） ----
  // 按地带分组，未解锁的显示「？？？」+ 条件；点已解锁的即移动（耗 10 天由行动层管）。
  // 为什么用弹层而不是常驻列表：20 个地点常驻会把行动按钮挤到屏幕下面去。
  function 弹地图(状态, 移动回调) {
    var 框 = $("弹层框");
    var 地带序 = ["青禾原", "云岚山", "赤砂岭", "泠月泽", "归墟"];
    var 片 = ['<div class="卡 地图卡"><div class="卡题">地图</div>'];
    片.push('<div class="卡文 地图注">打坐乘数越高越省时间；产出是这一地独有；危险度决定遇敌多少、对手能比你高几阶。</div>');

    地带序.forEach(function (带) {
      var 键们 = Object.keys(地点表).filter(function (k) { return 地点表[k].地带 === 带; });
      if (!键们.length) return;
      片.push('<div class="地带"><div class="带题">' + 带 + "</div><div class=\"地点列\">");
      键们.forEach(function (键) {
        var 地 = 地点表[键];
        var 判 = S.可前往(状态, 键);
        var 在此 = 状态.地点 === 键;
        var 险 = (修仙.危险表 && 修仙.危险表[地.危险]) || { 遭遇倍率: 1 };
        片.push(
          '<button class="地点卡' + (在此 ? " 在此" : "") + (判.可 ? "" : " 锁") + '" data-去="' + 键 + '"' +
          (判.可 && !在此 ? "" : " disabled") + ">" +
          '<span class="地行"><b>' + (判.可 ? 地.名 : "？？？") + "</b>" +
          (在此 ? '<i class="在标">在此</i>' : "") + "</span>" +
          '<span class="地属">打坐 ×' + 地.打坐乘.toFixed(2) +
          " · 危险 " + 地.危险 + "（×" + 险.遭遇倍率 + "）</span>" +
          '<span class="地属">产出：' + ((地.产出 || []).length ? 地.产出.join("、") : "无") + "</span>" +
          ((地.点评 || (修仙.地点点评 || {})[地.名]) ? '<span class="点语">' + (地.点评 || (修仙.地点点评 || {})[地.名] || "") + "</span>" : "") +
          (判.可 ? "" : '<span class="地锁">' + S.条件文案(键) + "</span>") +
          "</button>"
        );
      });
      片.push("</div></div>");
    });

    片.push('<div class="卡选"><button id="地图关">收起</button></div></div>');
    框.innerHTML = 片.join("");
    显示弹层();
    $("地图关").onclick = 关弹层;
    Array.prototype.forEach.call(框.querySelectorAll("[data-去]"), function (钮) {
      钮.onclick = function () {
        var 键 = 钮.getAttribute("data-去");
        关弹层();
        if (typeof 移动回调 === "function") 移动回调(键);
      };
    });
  }

  // ---- 记录（v1.6）：翻最近 30 天 + 关键词过滤 ----
  function 弹记录(状态) {
    var 框 = $("弹层框");
    var 天们 = (状态.日记 || []).slice().reverse();

    function 画(关键词) {
      var 关 = String(关键词 || "").trim();
      var 片 = ['<div class="卡 记录卡"><div class="卡题">记录 · 最近 ' + 天们.length + " 天</div>"];
      片.push('<div class="记录搜"><input id="记录搜" placeholder="搜关键词，比如 折寿 / 沈砚 / 灵石" value="' + 关 + '"></div>');
      片.push('<div class="记录列" id="记录列">');
      var 命中 = 0;
      天们.forEach(function (天, i) {
        var 条 = 天.条目 || [];
        if (关) 条 = 条.filter(function (x) { return String(x).indexOf(关) >= 0; });
        if (!条.length) return;
        命中++;
        片.push('<div class="日条" data-日="' + i + '">' +
          '<div class="日行"><b>' + 日期文(天) + "</b><span>" + 条.length + " 条</span></div>" +
          '<div class="日详">' + 条.map(function (x) { return "<p>" + x + "</p>"; }).join("") + "</div></div>");
      });
      if (!命中) 片.push('<div class="空记">没有匹配的记录。</div>');
      片.push("</div>");
      片.push('<div class="卡选"><button id="记录关">收起</button></div></div>');
      框.innerHTML = 片.join("");

      var 搜 = $("记录搜");
      if (搜) {
        搜.oninput = function () {
          // 重画会丢焦点：先记下光标位置，画完再放回去
          var 位 = 搜.selectionStart;
          画(搜.value);
          var 新 = $("记录搜");
          if (新) {
            新.focus();
            try { 新.setSelectionRange(位, 位); } catch (e) { /* 某些浏览器不支持就算了 */ }
          }
        };
      }
      Array.prototype.forEach.call(框.querySelectorAll(".日条"), function (条) {
        条.onclick = function () { 条.classList.toggle("开"); };
      });
      $("记录关").onclick = 关弹层;
    }

    画("");
  }

  // ---- 择资质（v1.6）：抽卡 / 自选 ----
  // 两个模式共用一张卡：上面两个页签，下面一块内容。
  // 抽卡每局只能重抽一次；自选必须把 100 点花完才能开始（否则等于白送点）。
  function 择资质(开局回调) {
    var 框 = $("弹层框");
    var 模式 = "抽卡";
    var 组们 = R.抽资质组();
    // 重抽次数从参数读（data.js 的 重抽次数，默认 3），界面不写死
    var 重抽剩 = Math.max(0, Number(修仙.参数 && 修仙.参数.重抽次数) || 3);
    var 分配 = { 灵根: 30, 根基: 20, 神识: 20, 悟性: 20 };
    var 选中 = 0;

    function 资质预览(资) {
      // 拿真状态算一遍：不信“预览公式”，直接看游戏里一坐给多少。
      var 临时 = S.创建(资);
      return {
        // 用「打坐实得」而不是「每旬收益」：实得已经把灵根系数乘进去了，
        // 否则三组资质都会显示“一坐 10 道行”，玩家根本看不出差别。
        收益: R.打坐实得 ? R.打坐实得(临时) : R.打坐收益(临时),
        系数: R.灵根系数(临时),
        名: R.灵根名(临时),
        稳: R.稳定度(临时).总
      };
    }

    function 画() {
      var 片 = ['<div class="卡 资质卡"><div class="卡题">择资质</div>'];
      片.push('<div class="资页签">' +
        '<button data-模="抽卡" class="' + (模式 === "抽卡" ? "开" : "") + '">抽卡</button>' +
        '<button data-模="自选" class="' + (模式 === "自选" ? "开" : "") + '">自定义 100 点</button>' +
        "</div>");

      if (模式 === "抽卡") {
        片.push('<div class="卡文 资注">三组资质，选一组投胎。抽完可以重抽 ' +
          (Number(修仙.参数 && 修仙.参数.重抽次数) || 3) + " 次。</div>");
        组们.forEach(function (组, i) {
          var 预 = 资质预览({ 属性: 组.属性 });
          片.push('<button class="资组' + (选中 === i ? " 选" : "") + '" data-组="' + i + '">' +
            '<span class="资行"><b>' + R.灵根档位(组.属性.灵根) + "（" + 组.属性.灵根 + "）</b>" +
            "<i>×" + 预.系数 + " · 一坐 " + 预.收益 + " 道行</i></span>" +
            '<span class="地属">根基 ' + 组.属性.根基 + " · 神识 " + 组.属性.神识 + " · 悟性 " + 组.属性.悟性 + "</span>" +
            '<span class="地属">' + 组.出身.名 + " · " + (组.性格 || []).join("、") + "</span>" +
            '<span class="地属">稳定度 ' + 预.稳 + " · 共用 " + 组.点 + " 点</span>" +
            "</button>");
        });
        片.push('<div class="卡选">');
        片.push('<button id="重抽" ' + (重抽剩 <= 0 ? "disabled" : "") + ">" +
          (重抽剩 <= 0 ? "重抽（剩 0 次）" : "重抽（剩 " + 重抽剩 + " 次）") + "</button>");
        片.push('<button id="资定">就选这一组</button>');
        片.push("</div>");
      } else {
        var 核 = R.资质核算(分配);
        var 预 = 资质预览({ 属性: 分配 });
        片.push('<div class="卡文 资注">灵根按档位收费，剩下的一点一价。根骨/神识/悟性各上限 80，必须把点数花完。</div>');
        片.push('<div class="资表">');
        片.push(资行("灵根", 分配.灵根, "灵根", "档位 " + R.灵根档位(分配.灵根) + " · 收费 " + R.灵根价(分配.灵根) + " 点", 100, 5));
        片.push(资行("根基", 分配.根基, "根基", "", 80, 1));
        片.push(资行("神识", 分配.神识, "神识", "", 80, 1));
        片.push(资行("悟性", 分配.悟性, "悟性", "", 80, 1));
        片.push("</div>");
        片.push('<div class="资结算' + (核.剩余 === 0 ? " 满" : "") + '">已用 ' + 核.已用 + " / " + 核.总点 +
          " · 剩余 " + 核.剩余 + " 点</div>");
        片.push('<div class="资预览">一坐（炼气一层）：<b>' + 预.收益 + " 道行</b> · " + 预.名 + " ×" + 预.系数 +
          " · 稳定度 " + 预.稳 + "</div>");
        if (核.错.length) 片.push('<div class="资错">' + 核.错.join("；") + "</div>");
        片.push('<div class="卡选">');
        片.push('<button id="资均">清空均衡</button>');
        片.push('<button id="资定" ' + (核.剩余 === 0 && !核.错.length ? "" : "disabled") + ">就以这份资质开始</button>");
        片.push("</div>");
      }
      片.push("</div>");
      框.innerHTML = 片.join("");
      显示弹层();

      Array.prototype.forEach.call(框.querySelectorAll("[data-模]"), function (钮) {
        钮.onclick = function () { 模式 = 钮.getAttribute("data-模"); 画(); };
      });
      Array.prototype.forEach.call(框.querySelectorAll("[data-组]"), function (钮) {
        钮.onclick = function () { 选中 = parseInt(钮.getAttribute("data-组"), 10); 画(); };
      });
      Array.prototype.forEach.call(框.querySelectorAll("[data-调]"), function (钮) {
        钮.onclick = function () {
          var 名 = 钮.getAttribute("data-调");
          var 步 = parseInt(钮.getAttribute("data-步"), 10);
          var 下 = 分配[名] + 步;
          var 限 = 名 === "灵根" ? 100 : 80;
          if (下 < 0) 下 = 0;
          if (下 > 限) 下 = 限;
          分配[名] = 下;
          画();
        };
      });
      var 重 = $("重抽");
      if (重) 重.onclick = function () {
        if (重抽剩 <= 0) return;
        重抽剩 -= 1;
        组们 = R.抽资质组();
        选中 = 0;
        画();
      };
      var 均 = $("资均");
      if (均) 均.onclick = function () {
        // 清空后按 100 点重新摊：灵根先给 30（免费档），余 100 分三份
        // 均衡要按“扣完灵根后还剩多少”来摊：30 档灵根也要 12 点，
        // 直接写死 34/33/33 一按就超额 12 点（实测过）。
        var 剩 = R.资质总点 - R.灵根价(30);
        var 每 = Math.floor(剩 / 3), 余 = 剩 - 每 * 3;
        分配 = { 灵根: 30, 根基: 每 + 余, 神识: 每, 悟性: 每 };
        画();
      };
      var 定 = $("资定");
      if (定) 定.onclick = function () {
        var 资;
        if (模式 === "抽卡") {
          var 组 = 组们[选中];
          资 = { 模式: "抽卡", 属性: 组.属性, 出身: 组.出身, 性格: 组.性格 };
        } else {
          var 核2 = R.资质核算(分配);
          if (核2.剩余 !== 0 || 核2.错.length) return;
          资 = { 模式: "自选", 属性: { 灵根: 分配.灵根, 根基: 分配.根基, 神识: 分配.神识, 悟性: 分配.悟性 } };
        }
        关弹层();
        if (typeof 开局回调 === "function") 开局回调(资);
      };
    }

    // 一行加减：灵根一次 5 点，其余一次 1 点
    function 资行(名, 值, 键, 附注, 限, 步) {
      return '<div class="资行编辑"><span class="资名">' + 名 + "</span>" +
        '<button class="资减" data-调="' + 键 + '" data-步="-' + 步 + '">−</button>' +
        '<span class="资值">' + 值 + "</span>" +
        '<button class="资加" data-调="' + 键 + '" data-步="' + 步 + '">＋</button>' +
        (附注 ? '<span class="资附">' + 附注 + "</span>" : "") +
        "</div>";
    }

    画();
  }

  // ---- 日志 ----

  // 【v1.6】日志改成按天叙事：条目先进 状态.日记（最多 30 天），再整体重画“今天”。
  // 为什么不是“一行一条 DOM”：同一天里发生的事要能看出先后，却又不该占满屏幕；
  // 按天画，玩家一眼看到的是“今天发生了什么”，翻历史交给记录面板。
  function 日志(文本, 类) {
    文本 = Array.isArray(文本) ? 文本 : [文本];
    var 行们 = 文本.filter(function (x) { return x !== null && x !== undefined && String(x).length; })
      .map(function (x) { return String(x); });
    if (!行们.length) return;

    if (状态 && S.记日记) {
      行们.forEach(function (一行) { S.记日记(状态, 一行, 类); });
      重画日志();
      return;
    }

    // 兜底：没有绑定状态（测试/纯渲染）时，退回老的追加方式
    var 区 = $("日志");
    行们.forEach(function (一行) {
      var 段 = document.createElement("div");
      段.className = "条" + (类 ? " " + 类 : "");
      段.textContent = 一行;
      区.appendChild(段);
    });
    while (区.childNodes.length > 日志条数上限) 区.removeChild(区.firstChild);
    区.scrollTop = 区.scrollHeight;
  }

  function 天号() {
    return (S.已过天数 ? S.已过天数(状态) : 0) + 1;
  }

  function 日期文(天) {
    if (!天) return "";
    var 历 = (修仙.设定 && 修仙.设定.历法) || "天衡历";
    return 历 + " " + 天.年 + " 年 " + 天.月 + " 月 " + 天.日 + " 日";
  }

  function 重画日志() {
    var 区 = $("日志");
    if (!区 || !状态) return;
    var 今 = S.今日日记 ? S.今日日记(状态) : null;
    if (!今) {
      区.innerHTML = '<div class="日题"><b>' + 日期文(状态.时间) + "</b><span>第 " + 天号() + " 天</span></div>";
      return;
    }
    var 片 = ['<div class="日题"><b>' + 日期文(今) + "</b><span>第 " + 天号() + " 天 · " + 今.条目.length + " 条</span></div>"];
    今.条目.forEach(function (一行) {
      片.push('<div class="条">' + 一行 + "</div>");
    });
    区.innerHTML = 片.join("");
    区.scrollTop = 区.scrollHeight;
  }

  function 清日志() {
    var 区 = $("日志");
    if (区) 区.innerHTML = "";
  }

  // 【v2.1】两段式重绘：整块 innerHTML 重建时先压到 0 透明，写完下一帧恢复，
  // 避免“闪一下白”。优先用在背包/功法/择资质/调试页这些整块重绘的地方。
  function 写HTML(区, html) {
    if (!区) return;
    if (区.style) 区.style.opacity = "0";
    区.innerHTML = html;
    var 恢复 = function () { if (区.style) 区.style.opacity = "1"; };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(恢复); else 恢复();
  }

  // ---- 弹层 ----

  function 显示弹层() {
    $("弹层").classList.remove("隐藏");
    // v1.8.1：弹窗期间藏掉修行页的指引卡，同一句话不要出现两次
    if (document.body && document.body.classList) document.body.classList.add("有弹层");
  }

  function 关弹层() {
    $("弹层").classList.add("隐藏");
    $("弹层框").innerHTML = "";
    if (document.body && document.body.classList) document.body.classList.remove("有弹层");
  }

  function 弹确认(标题, 行, 确认文本, 回调) {
    var 框 = $("弹层框");
    框.innerHTML =
      '<div class="卡"><div class="卡题">' + 标题 + "</div>" +
      '<div class="卡文">' + 行.map(function (一) { return "<p>" + 一 + "</p>"; }).join("") + "</div>" +
      '<div class="卡选"><button id="确认钮">' + 确认文本 + "</button>" +
      '<button id="取消钮" class="次要">算了</button></div></div>';
    显示弹层();
    $("确认钮").onclick = function () {
      关弹层();
      回调();
    };
    $("取消钮").onclick = 关弹层;
  }

  function 弹提示(标题, 行) {
    var 框 = $("弹层框");
    var 段 = Array.isArray(行) ? 行 : (行 === undefined || 行 === null ? [] : [行]);
    框.innerHTML =
      '<div class="卡"><div class="卡题">' + 标题 + "</div>" +
      (段.length
        ? '<div class="卡文">' + 段.map(function (一) { return "<p>" + 一 + "</p>"; }).join("") + "</div>"
        : "") +
      '<div class="卡选"><button id="知道了">知道了</button></div></div>';
    显示弹层();
    $("知道了").onclick = 关弹层;
  }

  function 弹选择(标题, 行, 选项, 回调) {
    var 框 = $("弹层框");
    框.innerHTML =
      '<div class="卡"><div class="卡题">' + 标题 + "</div>" +
      (行.length
        ? '<div class="卡文">' + 行.map(function (一) { return "<p>" + 一 + "</p>"; }).join("") + "</div>"
        : "") +
      '<div class="卡选">' +
      选项.map(function (一, i) {
        return '<button data-项="' + i + '">' + 一 + "</button>";
      }).join("") +
      '<button id="算了" class="次要">算了</button></div></div>';
    显示弹层();
    Array.prototype.forEach.call(框.querySelectorAll("[data-项]"), function (钮) {
      钮.onclick = function () {
        var 索引 = parseInt(钮.getAttribute("data-项"), 10);
        关弹层();
        回调(选项[索引]);
      };
    });
    $("算了").onclick = 关弹层;
  }

  // 事件卡：先给选项，选完把结果换上去，再按"继续"。
  // 结算不在这里做——界面只负责画。调用方传一个 结算(索引) 进来，
  // 扣修为、给法宝这些事留在主/事件模块，界面碰不到状态。
  function 弹事件(卡, 结算, 完成) {
    var 框 = $("弹层框");

    function 画选项() {
      框.innerHTML =
        '<div class="卡"><div class="卡题">' + 卡.题 + "</div>" +
        '<div class="卡文">' + 卡.文.split("\n").map(function (段) {
          return "<p>" + 段 + "</p>";
        }).join("") + "</div>" +
        '<div class="卡选">' +
        卡.选.map(function (一, i) {
          return '<button data-选="' + i + '">' + 一[0] + "</button>";
        }).join("") +
        "</div></div>";
      显示弹层();
      Array.prototype.forEach.call(框.querySelectorAll("[data-选]"), function (钮) {
        钮.onclick = function () {
          画结果(parseInt(钮.getAttribute("data-选"), 10));
        };
      });
    }

    function 画结果(索引) {
      var 结果 = 结算(索引) || {};

      // 【v1.4】结果屏优先用结算返回的叙事：
      //   事件卡给 结果（结果字段），遭遇卡给 文本（一行一句），历练卡给 结果。
      // 以前只会画选项的说明文字，于是“你败了、经脉震荡”这类关键反馈根本看不见。
      var 段;
      if (结果.文本 && 结果.文本.length) 段 = 结果.文本.slice();
      else if (结果.结果) 段 = String(结果.结果).split("\n");
      else 段 = String((卡.选[索引] && 卡.选[索引][1]) || "").split("\n");

      框.innerHTML =
        '<div class="卡"><div class="卡题">' + 卡.题 + "</div>" +
        '<div class="卡文">' +
        段.map(function (段文) { return "<p>" + 段文 + "</p>"; }).join("") +
        "</div>" +
        (结果.日志 && 结果.日志.length
          ? '<div class="卡效">' + 结果.日志.map(function (一) { return "<span>" + 一 + "</span>"; }).join("") + "</div>"
          : "") +
        (结果.死亡 ? '<div class="卡效 死"><span>经脉已断</span></div>' : "") +
        '<div class="卡选"><button id="继续">继续</button></div></div>';

      $("继续").onclick = function () {
        关弹层();
        完成();
      };
    }

    画选项();
  }

  function 弹结局(标题, 段落, 重来回调) {
    var 框 = $("弹层框");
    框.innerHTML =
      '<div class="卡 终"><div class="卡题">' + 标题 + "</div>" +
      '<div class="卡文">' + 段落.map(function (段) { return "<p>" + 段 + "</p>"; }).join("") + "</div>" +
      '<div class="卡选"><button id="重来">从头再来</button></div></div>';
    显示弹层();
    $("重来").onclick = function () {
      关弹层();
      重来回调();
    };
  }

  // ---- 渲染总入口 ----

  // 【v1.8】六页分栏。手机上页签在底部（拇指够得到），桌面上在顶部——同一个 DOM，靠 CSS 切。
  var 页们 = ["修行", "背包", "功法", "宗门", "委托", "地图"];
  var 当前页 = "修行";
  var 背包类 = "材料";
  var 有未处理事件 = false;

  // 【v1.9.1】每页各自记住滚动位置：重绘后 rAF 还原，不闪、不跳回顶部。
  var 页滚动 = {};
  function 读滚动() {
    var el = document.scrollingElement || document.documentElement || document.body;
    return el ? Math.max(0, el.scrollTop || 0) : 0;
  }
  function 写滚动(值) {
    var el = document.scrollingElement || document.documentElement || document.body;
    if (el) el.scrollTop = 值;   // 直接赋值，不用 smooth（否则看起来像在“滑回去”）
  }

  function 切页(名) {
    if (页们.indexOf(名) < 0) return;
    // 离开前把当前位置记到旧页上
    页滚动[当前页] = 读滚动();
    当前页 = 名;
    if (名 === "修行") 有未处理事件 = false;   // 进修行页就当看过了
    渲染();
    // 回来后还原该页自己的位置
    var 目标 = 页滚动[名] || 0;
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(function () { 写滚动(目标); });
  }

  function 设事件点(有) {
    有未处理事件 = !!有;
    var 点 = $("事件点");
    if (点) 点.classList[有未处理事件 ? "remove" : "add"]("隐藏");
  }

  function 渲染页签() {
    var 区 = $("页签");
    if (!区) return;
    Array.prototype.forEach.call(区.querySelectorAll("[data-页]"), function (钮) {
      var 名 = 钮.getAttribute("data-页");
      钮.classList[名 === 当前页 ? "add" : "remove"]("活");
    });
    // 测试用的伪 DOM 没有 querySelectorAll，跳过页显隐即可（页面切换不影响数据）
    if (typeof document.querySelectorAll === "function") Array.prototype.forEach.call(document.querySelectorAll(".页"), function (页) {
      页.classList[页.id === "页-" + 当前页 ? "add" : "remove"]("活");
    });
  }

  var 正在还原 = false;
  function 渲染(now) {
    var 备份 = 读滚动();
    渲染顶栏();
    渲染页签();
    // 顶栏与页签永远重画；属性页/功法页的内容量小，顺手一起重画，
    // 这样测试脚本读 #左栏 时不会因为“当前停在修行页”而读到空。
    渲染属性页();
    渲染功法装备页();
    if (当前页 === "修行") {
      渲染指引();
      渲染目标();
      渲染公告();
      渲染元气();
      渲染地点();
      渲染行动(now);
      渲染坊市();
      重画日志();
    } else if (当前页 === "背包") {
      渲染背包页();
    } else if (当前页 === "人物") {
      渲染人物页();
    } else if (当前页 === "宗门") {
      try { 渲染宗门页(); } catch (e) { 日志(["宗门页出错了：" + e.message], "坏"); }
    } else if (当前页 === "委托") {
      try { 渲染委托页(); } catch (e) { 日志(["委托页出错了：" + e.message], "坏"); }
    } else if (当前页 === "地图") {
      渲染地图页();
    }
    // 重绘会把内容高度重置，浏览器可能把 scrollTop 归零；下一帧按刚才的备份还原
    if (!正在还原) {
      正在还原 = true;
      var 还原 = function () { 正在还原 = false; if (读滚动() < 备份 - 1) 写滚动(备份); };
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(还原); else 还原();
    }
  }

  // 打坐计时器只改这一小块：宽度与秒数。
  // 整页重渲染会每秒闪一次，而且会把玩家正要点的按钮抽走。
  // 11-25 优化：只在“真正变了”的时候写 DOM，否则 100ms 一次的 style/文字重写
  // 会触发重复布局，手机上表现为倒计时一顿一顿。
  var 打坐帧 = { 阶段: null, 禁: null, 文: null, 宽: null };

  function 刷打坐按钮(信息) {
    // 工具/脚本（Node 里跑检查）没有真实 DOM：没有 querySelector 就直接跳过，
    // 不能让“界面辅助函数”把主流程弄挂。
    if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
    var 钮 = document.querySelector('button[data-行动="打坐"]');
    if (!钮 || !信息) return;

    var 阶段 = 信息.阶段;
    var 可点 = (阶段 === "可打坐" || 阶段 === "待结算");

    if (打坐帧.阶段 !== 阶段) {
      钮.setAttribute("data-阶段", 阶段);
      钮.className = "行动 打坐钮 阶段-" + 阶段;
      打坐帧.阶段 = 阶段;
    }
    if (打坐帧.禁 !== 可点) {
      钮.disabled = !可点;
      打坐帧.禁 = 可点;
    }

    var 说 = 钮.querySelector(".坐说");
    if (说) {
      var 文;
      if (阶段 === "进行中") 文 = "正在打坐（剩 " + 信息.剩余秒 + " 秒）";
      else if (阶段 === "待结算") 文 = "气机已满，该收功了";
      else if (阶段 === "休息") 文 = "休息中（剩 " + 信息.剩余秒 + " 秒）";
      else if (阶段 === "时钟异常") 文 = "时辰对不上，重新凝神";
      else 文 = "打坐 · " + (信息.小时 != null ? 信息.小时 + " 小时" : "一坐") +
        " · " + (信息.打坐秒 != null ? 信息.打坐秒 + " 秒" : "数秒") +
        (信息.灵根名 ? " · " + 信息.灵根名 + " ×" + 信息.系数 : "") +
        (信息.实得 != null ? " · 道行 +" + 信息.实得 : "");
      if (打坐帧.文 !== 文) {
        说.textContent = 文;
        打坐帧.文 = 文;
      }
    }

    var 条 = 钮.querySelector(".坐条 > i");
    if (条) {
      var 宽;
      if (阶段 === "进行中") 宽 = Math.round(信息.进度);
      else if (阶段 === "休息") {
        // 休息时进度条从左往右退，给一个“在走”的视觉反馈，而不是死守在 100%
        var 总 = Math.max(1, 信息.休息秒 || 1);
        宽 = Math.max(0, Math.min(100, Math.round(信息.剩余秒 / 总 * 100)));
      } else if (阶段 === "待结算") 宽 = 100;
      else 宽 = 0;
      if (打坐帧.宽 !== 宽) {
        条.style.width = 宽 + "%";
        打坐帧.宽 = 宽;
      }
    }
  }

  // ---- 点击转发 ----

  function 装事件() {
    document.addEventListener("click", function (事件) {
      var 目标 = 事件.target.closest("button");
      if (!目标) return;

      if (目标.getAttribute("aria-disabled") === "true") {
        var 因 = 目标.getAttribute("data-因") || "现在不能这么做";
        日志(因, "坏");
        return;
      }
      var 行动 = 目标.getAttribute("data-行动");
      var 去 = 目标.getAttribute("data-去");
      var 加点 = 目标.getAttribute("data-加点");
      var 服丹 = 目标.getAttribute("data-服丹");
      var 买 = 目标.getAttribute("data-买");
      var 卖料 = 目标.getAttribute("data-卖料");
      var 修习 = 目标.getAttribute("data-修习");
      var 路引 = 目标.getAttribute("data-路引");

      if (目标.id === "人物钮" && 行动回调) {
        行动回调({ 类型: "人物" });
        return;
      }
      if (目标.id === "地图钮" && 行动回调) {
        行动回调({ 类型: "地图" });
        return;
      }
      if (目标.id === "记录钮" && 行动回调) {
        行动回调({ 类型: "记录" });
        return;
      }
      if (目标.id === "背包钮" && 行动回调) {
        行动回调({ 类型: "背包" });
        return;
      }
      var 法位 = 目标.getAttribute("data-法位");
      if (法位 && 行动回调) { 行动回调({ 类型: "功法位", 值: 法位 }); return; }
      var 背装 = 目标.getAttribute("data-背装");
      if (背装 && 行动回调) { 行动回调({ 类型: "装备槽", 值: 背装 }); return; }
      var 宗 = 目标.getAttribute("data-宗");
      if (宗 && 行动回调) { 行动回调({ 类型: "宗门", 值: 宗 }); return; }
      var 兑 = 目标.getAttribute("data-兑");
      if (兑 && 行动回调) { 行动回调({ 类型: "兑换", 值: 兑 }); return; }
      var 接 = 目标.getAttribute("data-接");
      if (接 && 行动回调) { 行动回调({ 类型: "接委托", 值: 接 }); return; }
      var 交 = 目标.getAttribute("data-交");
      if (交 && 行动回调) { 行动回调({ 类型: "交委托", 值: 交 }); return; }
      var 刷 = 目标.getAttribute("data-刷");
      if (刷 && 行动回调) { 行动回调({ 类型: "刷新告示板" }); return; }
      var 装备槽 = 目标.getAttribute("data-装备槽");
      if (装备槽 && 行动回调) {
        行动回调({ 类型: "装备槽", 值: 装备槽 });
        return;
      }
      var 行商 = 目标.getAttribute("data-行商");
      if (行商 && 行动回调) {
        行动回调({ 类型: "买行商", 值: 行商 });
        return;
      }

      if (路引 && 行动回调) 行动回调({ 类型: "买路引", 值: 路引 });
      else if (修习 && 行动回调) 行动回调({ 类型: "修习", 值: 修习 });
      else if (行动 && 行动回调) 行动回调({ 类型: "行动", 值: 行动 });
      else if (去 && 行动回调) 行动回调({ 类型: "移动", 值: 去 });
      else if (加点 && 行动回调) 行动回调({ 类型: "加点", 值: 加点 });
      else if (服丹 && 行动回调) 行动回调({ 类型: "服丹", 值: 服丹 });
      else if (买 && 行动回调) 行动回调({ 类型: "买", 值: 买 });
      else if (卖料 && 行动回调) 行动回调({ 类型: "卖料", 值: 卖料 });
    });
  }

  return {
    绑定: 绑定,
    设行动回调: 设行动回调,
    渲染: 渲染,
    刷打坐按钮: 刷打坐按钮,
    日志: 日志,
    清日志: 清日志,
    重画日志: 重画日志,
    切页: 切页,
    设背包类: function (类) { 背包类 = 类; },
    设事件点: 设事件点,
    重新渲染: function () { 渲染(); },
    弹事件: 弹事件,
    弹人物: 弹人物,
    弹登场: 弹登场,
    弹背包: 弹背包,
    行商块: 行商块,
    弹取名: 弹取名,
    弹存档: 弹存档,
    弹关于: 弹关于,
    弹装备: 弹装备,
    弹功法位: 弹功法位,
    写HTML: 写HTML,
    当前目标: 当前目标,
    弹地图: 弹地图,
    弹记录: 弹记录,
    择资质: 择资质,
    弹选择: 弹选择,
    弹确认: 弹确认,
    弹提示: 弹提示,
    弹结局: 弹结局,
    装事件: 装事件,
    关弹层: 关弹层
  };
})();
