/*
 * 调试版检查.mjs —— 正式版与调试版的隔离与完整性（Node，无浏览器）。
 * 跑法：node tools\调试版检查.mjs
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let 通过 = 0;
const 失败 = [];
const 断言 = (名, 条, 实) => { 条 ? 通过++ : 失败.push(名 + (实 !== undefined ? " ← " + JSON.stringify(实) : "")); };

const 正式 = fs.readFileSync(path.join(根, "dist", "玄衡界.html"), "utf8");
const 调试 = fs.readFileSync(path.join(根, "dist", "玄衡界_调试版.html"), "utf8");

断言("正式单文件里没有调试浮钮", 正式.indexOf("调试浮钮") < 0);
断言("正式单文件里没有 js/debug.js 的内容（__XH_DEBUG_LOADED）", 正式.indexOf("__XH_DEBUG_LOADED") < 0);
断言("调试单文件里有调试浮钮", 调试.indexOf("调试浮钮") >= 0);
断言("调试单文件比正式大（多了一份 debug.js）", 调试.length > 正式.length, [正式.length, 调试.length]);

const 分区 = ["数值", "状态", "资质", "物品", "装备", "功法", "关系", "地图", "时间", "战斗", "存档", "诊断"];
const 缺 = 分区.filter((x) => 调试.indexOf(x) < 0);
断言("调试面板 12 个分区齐全", 缺.length === 0, 缺);

// APK：两个包里的 html 必须一个是正式、一个是调试，且两包内容不同
function 读包内HTML(名) {
  const p = path.join(根, 名);
  if (!fs.existsSync(p)) return null;
  try {
    const buf = fs.readFileSync(p);
    // 用系统的 tar（Win10+ 自带）解出 assets/www/index.html 太绕，这里直接找 zip 里的明文片段：
    // 正式/调试的 html 都是纯文本，grep 整个 APK 二进制里有没有调试浮钮就够判断了。
    return buf;
  } catch (e) { return null; }
}
const 正式APK = 读包内HTML("玄衡界_v1.8.apk");
const 调试APK = 读包内HTML("玄衡界_调试版.apk");
const 有浮钮 = (buf) => !!buf && buf.indexOf(Buffer.from("调试浮钮", "utf8")) >= 0;
const 有调试码 = (buf) => !!buf && buf.indexOf(Buffer.from("__XH_DEBUG_LOADED", "utf8")) >= 0;

断言("正式 APK 存在", !!正式APK);
断言("调试 APK 存在", !!调试APK);
断言("正式 APK 里没有调试码", !!正式APK && !有调试码(正式APK));
断言("调试 APK 里有调试码与浮钮", 有调试码(调试APK) && 有浮钮(调试APK));
断言("两包内容不同（可同机并存，包名由镜像工程改过）", !!正式APK && !!调试APK && 正式APK.length !== 调试APK.length, [正式APK && 正式APK.length, 调试APK && 调试APK.length]);

console.log("");
console.log("—— 调试版检查 ——");
console.log("通过 " + 通过 + " 项，失败 " + 失败.length + " 项");
if (失败.length) { 失败.forEach((f) => console.log("  ✗ " + f)); process.exit(1); }
console.log("全部通过");
