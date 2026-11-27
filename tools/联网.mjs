// 联调查询小工具（无需 API Key）
// 本机网络实测：国际站点（duckduckgo/wikipedia/searx/moegirl）全部不通，
// 但 国内站点可达：百度百科、TapTap、B 站、gitee。所以这里只做"可达站点"的抓取。
//
// 用法：
//   node tools/联网.mjs --url https://baike.baidu.com/item/xxx     抓任意网页正文
//   node tools/联网.mjs --baike 这就是江湖                          抓百度百科词条
//   node tools/联网.mjs --taptap 这就是江湖                         抓 TapTap 搜索结果标题
//   node tools/联网.mjs --search 这就是江湖 界面                     走百度（质量一般，仅兜底）
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const pexec = promisify(execFile);
const argv = process.argv.slice(2);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const tmp = path.join(os.tmpdir(), `xh_net_${process.pid}.html`);

function pick(flag) {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv.slice(i + 1).join(" ").trim() : "";
}

async function grab(url) {
  await pexec("curl.exe", ["-s", "-L", "-m", "25", "-A", UA,
    "-H", "Accept-Language: zh-CN,zh;q=0.9", "-o", tmp, url], { maxBuffer: 1 << 26 });
  try { return fs.readFileSync(tmp, "utf8"); } catch { return ""; }
}

const tidy = (s) => s
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<br\s*\/?>/gi, "\n")
  .replace(/<\/(p|div|h\d|li)>/gi, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#\d+;/g, "")
  .replace(/[ \t]+/g, " ")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

function article(html) {
  // 去掉导航/页脚噪声：取正文容器
  const m = html.match(/<div[^>]*class="[^"]*(?:lemma-summary|J-lemma-content|main-content|detail-content)[^"]*"[\s\S]*?<\/div>\s*<\/div>/i)
    || html.match(/<article[\s\S]*?<\/article>/i)
    || html.match(/<main[\s\S]*?<\/main>/i);
  return tidy(m ? m[0] : html).slice(0, 4000);
}

async function main() {
  const url = pick("--url");
  if (url) {
    const html = await grab(url);
    if (!html) return console.log("抓取失败（可能被墙或被反爬）");
    const t = (html.match(/<title>([\s\S]*?)<\/title>/i) || [, ""])[1];
    console.log(`# ${tidy(t)}\n${url}\n`);
    console.log(article(html));
    return;
  }

  const baike = pick("--baike");
  if (baike) {
    const html = await grab("https://baike.baidu.com/item/" + encodeURIComponent(baike));
    if (!html) return console.log("百科抓取失败");
    const t = (html.match(/<title>([\s\S]*?)<\/title>/i) || [, ""])[1];
    console.log(`# ${tidy(t)}\nhttps://baike.baidu.com/item/${encodeURIComponent(baike)}\n`);
    console.log(article(html));
    return;
  }

  const tap = pick("--taptap");
  if (tap) {
    const html = await grab("https://www.taptap.cn/search?kw=" + encodeURIComponent(tap));
    if (!html) return console.log("TapTap 抓取失败");
    const names = [...html.matchAll(/"(?:title|name)":"([^"]{2,40})"/g)].map((m) => m[1]);
    const uniq = [...new Set(names)].filter((x) => /[\u4e00-\u9fa5]/.test(x)).slice(0, 15);
    console.log(`# TapTap 搜索：${tap}\n`);
    uniq.forEach((n, i) => console.log(`${i + 1}. ${n}`));
    if (!uniq.length) console.log("没解析到结果（页面可能是动态渲染）");
    return;
  }

  const q = pick("--search");
  if (q) {
    const html = await grab("https://www.baidu.com/s?wd=" + encodeURIComponent(q));
    if (!html) return console.log("搜索失败");
    const rs = [...html.matchAll(/<h3[^>]*>[\s\S]{0,120}?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
      .map((m) => ({ url: m[1], title: tidy(m[2]) }))
      .filter((r) => r.title.length > 3)
      .slice(0, 10);
    console.log(`# 百度：${q}\n`);
    rs.forEach((r, i) => console.log(`${i + 1}. ${r.title}\n   ${r.url}\n`));
    if (!rs.length) console.log("被反爬，换 --baike / --taptap / --url");
    return;
  }

  console.log("用法：--url <地址> | --baike <词条> | --taptap <关键词> | --search <关键词>");
}

await main();
