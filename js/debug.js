/*
 * debug.js —— 调试版专用（正式版不内联）。
 * v1.9.1：所有 <select> 换成自绘全屏选择器（安卓上原生下拉会整屏接管、丢标题、没法关）。
 */
(function () {
  if (window.__XH_DEBUG_LOADED) return;
  window.__XH_DEBUG_LOADED = true;

  function 主() { return window.修仙 && 修仙.主; }
  function 状态() { var m = 主(); return m ? m.取当前() : null; }
  function 提交() { var m = 主(); return m ? m.提交() : false; }
  function 记(文) { try { 修仙.界面.日志(["［调试］" + 文], "得"); } catch (e) { } }

  // 当前在“选什么”：物品 / 装备 / 功法 / 人物
  var 选中 = { 物: "", 装: "", 法: "", 人: "" };
  var 面板 = null;      // 调试主页
  var 选页 = null;      // 选择器
  var 搜词 = "";
  var 选类 = "";

  function 品阶序(品) { return { 天品: 0, 地品: 1, 玄品: 2, 黄品: 3 }[品] !== undefined ? { 天品: 0, 地品: 1, 玄品: 2, 黄品: 3 }[品] : 9; }
  function 色(品) { return (修仙.品阶色 || {})[品] || "#6b6459"; }

  // 数值行：只列非零项
  function 数值文(件) {
    var g = 件.加成 || {}, 段 = [];
    if (g.攻击) 段.push("攻击+" + g.攻击);
    if (g.防御) 段.push("防御+" + g.防御);
    if (g.气血) 段.push("气血+" + g.气血);
    if (g.打坐) 段.push("打坐+" + Math.round(g.打坐 * 100) + "%");
    if (g.稳定) 段.push("稳定+" + g.稳定);
    return 段.join(" · ") || "无加成";
  }

  /* ---------------- 数据源 ---------------- */
  function 候选(类) {
    var 装 = 修仙.装备表 || {}, 法 = 修仙.功法表 || {};
    if (类 === "物品") {
      return Object.keys(修仙.丹药表).map(function (k) { return { id: k, 名: "丹 · " + k, 品: null, 副: "" }; })
        .concat(Object.keys(修仙.材料表).map(function (k) { return { id: k, 名: "材 · " + k, 品: null, 副: "" }; }));
    }
    if (类 === "装备") {
      return Object.keys(装).map(function (k) {
        return { id: k, 名: k, 品: 装[k].品阶, 副: 装[k].槽 + " · " + 数值文(装[k]), 套: 装[k].套 };
      }).sort(function (a, b) { return 品阶序(a.品) - 品阶序(b.品) || a.名.localeCompare(b.名); });
    }
    if (类 === "功法") {
      return Object.keys(法).map(function (k) {
        return { id: k, 名: k, 品: 法[k].品阶, 副: "上限 " + 法[k].上限层 + " 层" };
      }).sort(function (a, b) { return 品阶序(a.品) - 品阶序(b.品) || a.名.localeCompare(b.名); });
    }
    if (类 === "人物") {
      return Object.keys(修仙.NPC表 || {}).map(function (k) { return { id: k, 名: k, 品: null, 副: 修仙.NPC表[k].境界 + " · " + 修仙.NPC表[k].身份 }; });
    }
    return [];
  }

  /* ---------------- 选择器（底部浮层，v1.9.1） ---------------- */
  // 不用原生 <select>：安卓会把原生下拉展开成整屏列表，标题被切、关闭入口消失。
  // 这里自绘一个 70vh 的 bottom sheet：遮罩 + 可滚动列表 + 搜索，三处都能关。
  function 开选择器(类, 槽) {
    选类 = 类; 搜词 = ""; 槽过滤 = 槽 || "";
    画选择器();
  }
  var 槽过滤 = "";

  function 画选择器() {
    if (!选页) {
      选页 = document.createElement("div");
      选页.id = "调试选页";
      选页.className = "调罩 隐藏";
      document.body.appendChild(选页);
    }
    var 列 = 候选(选类).filter(function (x) {
      if (槽过滤 && x.副.indexOf(槽过滤) !== 0) return false;
      if (搜词 && x.名.toLowerCase().indexOf(搜词.toLowerCase()) < 0) return false;
      return true;
    });

    选页.innerHTML =
      '<div class="调罩背" data-关="1"></div>' +
      '<div class="选层" role="dialog">' +
      '<div class="选把" data-关="1"></div>' +
      '<div class="选头"><b>选 ' + 选类 + (槽过滤 ? "（" + 槽过滤 + "）" : "") + "</b>" +
      '<button id="选关">×</button></div>' +
      '<div class="选搜行"><input id="选搜" placeholder="搜名字…" value="' + 搜词 + '"></div>' +
      '<div class="选列" id="选列">' +
      (列.length ? 列.map(function (x) {
        var c = x.品 ? 色(x.品) : "#6b6459";
        return '<div class="选行"><div class="选文">' +
          '<div class="选名" style="color:' + c + '">' + x.名 +
          (x.品 ? '<i class="品阶" style="color:' + c + ";border-color:" + c + '">' + x.品 + "</i>" : "") +
          (x.套 === null && 选类 === "装备" ? '<i class="套签">散件</i>' : "") + "</div>" +
          '<div class="选副">' + (x.副 || "") + "</div></div>" +
          '<button class="选用" data-选="' + x.id + '">' + (选类 === "装备" ? "穿上" : "选择") + "</button></div>";
      }).join("") : '<div class="空记">没找到</div>') +
      "</div>" +
      '<div class="选尾">共 ' + 列.length + " 件</div>" +
      "</div>";

    选页.classList.remove("隐藏");
    var 搜 = 选页.querySelector("#选搜");
    搜.oninput = function () { 搜词 = 搜.value; 画选择器(); var s2 = 选页.querySelector("#选搜"); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } };
    选页.querySelector("#选关").onclick = 关选择器;
    Array.prototype.forEach.call(选页.querySelectorAll("[data-关]"), function (el) { el.onclick = 关选择器; });
    Array.prototype.forEach.call(选页.querySelectorAll("[data-选]"), function (b) {
      b.onclick = function () { 采纳(选类, b.getAttribute("data-选")); 关选择器(); };
    });
  }

  function 关选择器() { if (选页) 选页.classList.add("隐藏"); 画(); }

  // 选中后：装备直接穿、其余记在 选中 里给按钮用
  function 采纳(类, id) {
    if (类 === "装备") {
      选中.装 = id;
      做(function (st) {
        if (!st.行囊) st.行囊 = { 装备: [] };
        st.行囊.装备.push(id);
        return 修仙.行动.穿戴(st, id);
      }, "穿上 " + id);
      return;
    }
    if (类 === "物品") 选中.物 = id;
    if (类 === "功法") 选中.法 = id;
    if (类 === "人物") 选中.人 = id;
    记("选了 " + 类 + "：" + id);
    画();
  }

  function 触发器(类, 槽) {
    var 值 = 类 === "物品" ? 选中.物 : (类 === "装备" ? 选中.装 : (类 === "功法" ? 选中.法 : 选中.人));
    return '<button class="调选" data-开选="' + 类 + '"' + (槽 ? ' data-槽="' + 槽 + '"' : "") + ">" +
      (值 ? "已选：" + 值 : "选择" + 类) + " ▾</button>";
  }

  /* ---------------- 主页 ---------------- */
  var 展开 = false;

  function 画() {
    // v2.0.1：记住调试页的滚动位置，重绘后还原——否则点一下按钮就弹回顶部
    var 旧滚 = 0;
    if (面板) {
      var 旧身 = 面板.querySelector("#调身");
      旧滚 = (旧身 && 旧身.scrollTop) || 面板.scrollTop || document.scrollingElement.scrollTop || 0;
    }
    if (!面板) {
      面板 = document.createElement("div");
      面板.id = "调试页";
      面板.className = "调试页 隐藏";
      document.body.appendChild(面板);
    }
    var S = 修仙.状态, R = 修仙.规则, st = 状态();
    var 片 = [];
    片.push('<div class="调顶"><b>调试</b><input id="调搜" placeholder="搜：灵石 / 功法 / 装备…" value="' + 搜词 + '">' +
      '<button id="调返">返回</button></div><div class="调身" id="调身"></div>');
    面板.innerHTML = 片.join("");
    if (展开) 面板.classList.remove("隐藏");
    // 还原滚动位置（用 rAF 等布局算完再设，避免被重排冲掉）
    requestAnimationFrame(function () {
      var 身 = 面板.querySelector("#调身");
      if (身) 身.scrollTop = 旧滚;
      else 面板.scrollTop = 旧滚;
    });
    var 身 = 面板.querySelector("#调身");

    function 卡(题, 内容) {
      if (搜词 && (题 + " " + 内容.replace(/<[^>]+>/g, " ")).indexOf(搜词) < 0) return;
      var d = document.createElement("section");
      d.className = "调卡";
      d.innerHTML = '<div class="调题">' + 题 + "</div>" + 内容;
      身.appendChild(d);
    }
    function 钮们(列) { return '<div class="调钮">' + 列.map(function (x) { return '<button data-调="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>"; }

    卡("数值", 钮们([["灵石1000", "灵石 +1000"], ["灵石10000", "灵石 +10000"], ["道行满", "道行一键满"], ["境界+1", "境界 +1 阶"], ["金丹", "直达金丹圆满"]]));
    卡("状态", 钮们([["寿命", "余寿 +100 年"], ["回满", "伤势 / 心境 / 经脉回满"]]));
    卡("资质", 钮们([["灵根10", "灵根 +10"], ["属性20", "四属性 +20"]]));
    卡("物品", 触发器("物品") + 钮们([["物品", "加 10 个"]]));
    卡("装备", 触发器("装备", "武器") + 触发器("装备", "道袍") + 触发器("装备", "法宝") + 钮们([["装备入包", "入包"], ["装备穿", "直接穿"]]));
    卡("功法", 触发器("功法") + 钮们([["法主", "设主修"], ["法辅", "设辅修"], ["法拉满", "层数拉满"]]));
    卡("关系", 触发器("人物") + 钮们([["好+50", "好感 +50"], ["好-50", "好感 −50"]]));
    卡("地图", 钮们([["解锁", "一键解锁 20 地点"]]));
    卡("时间", 钮们([["+1天", "+1 天"], ["+10天", "+10 天"], ["+1年", "+1 年"]]));
    卡("战斗", 钮们([["必胜", "强制胜"], ["必败", "强制败"], ["必死", "必死（走结局）"]]));
    卡("存档", 钮们([["导出", "导出当前槽 JSON"], ["导入", "从 JSON 导入"], ["清1", "清空 1 号槽"]]));
    if (st) {
      var 稳 = R.稳定度(st), 套 = R.套装加成(st);
      卡("诊断", '<div class="调诊">战力 ' + R.战力(st) + "（攻击 +" + R.装备加成(st, "战力") + "，套装 +" + Math.round(套.战力 * 100) + "%）<br>打坐 " +
        R.打坐收益(st) + "/旬 · 元气 " + Math.round(S.元气(st).值) + "/" + S.元气(st).上限 + "<br>稳定 " + 稳.总 +
        "（功法 " + Math.round(稳.功法稳 * 10) / 10 + "、装备 " + Math.round(稳.装备稳 * 10) / 10 + "、套装 " + 稳.套装稳 + "）</div>");
    }

    面板.querySelector("#调返").onclick = 关;
    var 搜 = 面板.querySelector("#调搜");
    搜.oninput = function () { 搜词 = 搜.value; 画(); };
    Array.prototype.forEach.call(面板.querySelectorAll("[data-开选]"), function (b) {
      b.onclick = function () { 开选择器(b.getAttribute("data-开选"), b.getAttribute("data-槽") || ""); };
    });
    Array.prototype.forEach.call(面板.querySelectorAll("[data-调]"), function (b) {
      b.onclick = function () { 执行(b.getAttribute("data-调")); };
    });
  }

  function 开() { 展开 = true; 画(); }
  function 关() { 展开 = false; if (面板) 面板.classList.add("隐藏"); }

  function 做(fn, 说明) {
    var st = 状态();
    if (!st) { 记("还没有开局"); return; }
    try { fn(st); 提交(); 记(说明); } catch (e) { 记(说明 + " 出错：" + e.message); }
  }

  function 执行(动作) {
    var S = 修仙.状态, R = 修仙.规则, A = 修仙.行动;
    做(function (st) {
      switch (动作) {
        case "灵石1000": S.加灵石(st, 1000); break;
        case "灵石10000": S.加灵石(st, 10000); break;
        case "道行满": S.改修为(st, S.当前境界(st).修为需求); break;
        case "境界+1": { var i = R.阶序(st); if (i < 修仙.境界表.length - 1) st.身份.阶段 = 修仙.境界表[i + 1].id; break; }
        case "金丹": st.身份.阶段 = "金丹圆满"; break;
        case "寿命": S.改寿元(st, 100); break;
        case "回满": ["濒死", "重伤", "中伤", "轻伤", "走火入魔", "经脉伤", "脏腑伤", "骨伤", "神魂伤", "皮肉伤"].forEach(function (c) { if (S.有状态(st, c)) S.去状态(st, c); }); S.改心境(st, 100); S.改经脉(st, 100); break;
        case "灵根10": S.加属性(st, "灵根", 10); break;
        case "属性20": ["根基", "神识", "悟性", "灵根"].forEach(function (n) { S.加属性(st, n, 20); }); break;
        case "物品": {
          var v = 选中.物.replace("丹 · ", "").replace("材 · ", "");
          if (!v) break;
          if (修仙.丹药表[v]) S.改丹药(st, v, 10); else S.改材料(st, v, 10);
          break;
        }
        case "装备入包": {
          if (!选中.装) break;
          if (!st.行囊) st.行囊 = { 装备: [] };
          st.行囊.装备.push(选中.装);
          break;
        }
        case "装备穿": {
          if (!选中.装) break;
          if (!st.行囊) st.行囊 = { 装备: [] };
          st.行囊.装备.push(选中.装);
          A.穿戴(st, 选中.装);
          break;
        }
        case "法主": if (选中.法) S.设功法(st, "主修", 选中.法, 1); break;
        case "法辅": if (选中.法) S.设功法(st, "辅修", 选中.法, 1); break;
        case "法拉满": {
          if (!选中.法) break;
          ["主修", "辅修", "辅修二"].forEach(function (位) { if (st.功法[位] && st.功法[位].id === 选中.法) st.功法[位].层 = 修仙.功法表[选中.法].上限层; });
          S.同步功法修正(st);
          break;
        }
        case "好+50": if (选中.人) { S.见NPC(st, 选中.人); S.改关系(st, 选中.人, 50); } break;
        case "好-50": if (选中.人) { S.见NPC(st, 选中.人); S.改关系(st, 选中.人, -50); } break;
        case "解锁": Object.keys(修仙.地点表).forEach(function (键) { var 条 = 修仙.地点表[键].解锁 || {}; (条.标记 || []).forEach(function (m) { S.加标记(st, m); }); if (条.路引) S.加标记(st, "路引:" + 条.路引); }); break;
        case "+1天": S.施加时间(st, 10); break;
        case "+10天": S.施加时间(st, 100); break;
        case "+1年": S.施加时间(st, 3600); break;
        case "必胜": S.记战斗(st, true); break;
        case "必败": S.记战斗(st, false); break;
        case "必死": { var 上 = S.寿元上限(st), 龄 = S.年龄(st); st.寿元.增减 = -(上 - 龄 + 1); break; }
        case "导出": { var 文 = JSON.stringify(st); try { navigator.clipboard.writeText(文); } catch (e) { } console.log(文); break; }
        case "导入": { var 源 = prompt("粘贴存档 JSON："); if (源) { 修仙.存档.写(1, JSON.parse(源)); location.reload(); } break; }
        case "清1": 修仙.存档.删(1); break;
      }
    }, 动作);
    画();
  }

  /* ---------------- 浮钮 ---------------- */
  function 装() {
    var 样式 = document.createElement("style");
    样式.textContent = `#dbgBtn{position:fixed;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));width:48px;height:48px;border-radius:50%;background:#9c3b2e;color:#fff;border:0;font-size:15px;z-index:60;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.调罩{position:fixed;inset:0;z-index:75}
.调罩.隐藏{display:none!important}
.调罩背{position:absolute;inset:0;background:rgba(0,0,0,.35)}
.选层{position:absolute;left:0;right:0;bottom:calc(64px + env(safe-area-inset-bottom));height:70vh;background:var(--纸);border-radius:16px 16px 0 0;display:flex;flex-direction:column;box-shadow:0 -4px 20px rgba(0,0,0,.2)}
.选把{height:14px;display:flex;align-items:center;justify-content:center}
.选把::after{content:"";width:44px;height:4px;border-radius:2px;background:var(--线)}
.选头{display:flex;align-items:center;justify-content:space-between;padding:4px 14px 8px;border-bottom:1px solid var(--纸深)}
.选头 b{font-weight:400;font-size:16px}
.选头 button{min-width:44px;min-height:44px;font-size:18px}
.选搜行{padding:8px 14px}
.选搜行 input{width:100%;font:inherit;font-size:13px;padding:10px;border:1px solid var(--线);border-radius:10px;background:var(--纸)}
.选列{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:0 14px;max-height:calc(70vh - 150px)}
.选尾{padding:8px 14px calc(10px + env(safe-area-inset-bottom));font-size:12px;color:var(--墨淡);border-top:1px solid var(--纸深)}
.调试页{position:fixed;top:0;left:0;right:0;bottom:calc(64px + env(safe-area-inset-bottom));z-index:70;background:var(--纸);display:flex;flex-direction:column}
.调试页.隐藏{display:none!important}
.调顶{display:flex;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid var(--线);background:var(--纸深)}
.调顶 b{font-weight:400;font-size:16px}
.调顶 input{flex:1;min-width:0;font:inherit;font-size:13px;padding:8px 10px;border:1px solid var(--线);border-radius:8px;background:var(--纸)}
.调顶 button{min-height:44px;padding:0 12px}
.调身{flex:1;overflow-y:auto;padding:12px;padding-bottom:calc(24px + env(safe-area-inset-bottom))}
.调卡{border:1px solid var(--线);border-radius:12px;padding:12px;margin-bottom:12px}
.调题{font-size:12px;color:var(--墨淡);letter-spacing:.16em;margin-bottom:8px;border-bottom:1px solid var(--纸深);padding-bottom:6px}
.调钮{display:flex;flex-direction:column;gap:8px}
.调钮 button,.调选{min-height:44px;text-align:left;font-size:14px;padding:10px 12px;border-radius:10px}
.选行{display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--纸深);padding:8px 0}
.选文{flex:1;min-width:0}
.选名{font-size:14px}
.选副{font-size:12px;color:var(--墨淡);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.选用{min-width:56px;min-height:44px}
.调诊{font-size:12.5px;line-height:1.9;color:var(--墨淡)}`;
    document.head.appendChild(样式);

    var 钮 = document.createElement("button");
    钮.id = "dbgBtn";
    钮.textContent = "调";
    钮.onclick = function () { if (面板 && !面板.classList.contains("隐藏")) 关(); else 开(); };
    document.body.appendChild(钮);
    画();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", 装);
  else 装();
})();
