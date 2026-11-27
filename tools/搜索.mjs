// 自建联网搜索（不依赖平台搜索 API）
// 引擎顺序：必应(国内) → 百度移动 → 搜狗网页
// 解析：按各引擎的标题标签提取 标题 / 链接 / 摘要
// 用法：node tools/搜索.mjs "关键词" [条数]
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const pexec = promisify(execFile);
const q = process.argv[2] || "";
const N = Number(process.argv[3] || 8);
if (!q) { console.log('用法：node tools/搜索.mjs "关键词" [条数]'); process.exit(0); }

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const tmp = path.join(os.tmpdir(), `xh_search_${process.pid}.html`);

const tidy = (s) => s
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;|&#160;/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .split('"}],').join(" ").split('"clamp"').join(" ").split("isSingleLine").join(" ")
  .replace(/\{[^{}]{0,80}\}/g, " ")
  .replace(/\s+/g, " ").trim();

async function fetchPage(url) {
  await pexec("curl.exe", ["-s", "-L", "-m", "25", "-A", UA,
    "-H", "Accept-Language: zh-CN,zh;q=0.9",
    "-H", "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "-o", tmp, url], { maxBuffer: 1 << 26 });
  try { return fs.readFileSync(tmp, "utf8"); } catch { return ""; }
}

// 通用：给定标题标签名（h2/h3），提取 标题+链接+后面一段文字
function parseByHeading(html, tag) {
  const out = [];
  const re = new RegExp(`<${tag}[^>]*>[\\s\\S]{0,160}?<a[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>`, "gi");
  let m;
  while ((m = re.exec(html)) && out.length < N * 4) {
    const url = m[1];
    const title = tidy(m[2]);
    if (!title || title.length < 4) continue;
    if (/^(图片|视频|地图|更多|网页|资讯)$/.test(title)) continue;
    const after = html.slice(m.index + m[0].length, m.index + m[0].length + 900);
    const snippet = tidy(after).slice(0, 150);
    out.push({ title, url, snippet });
  }
  const seen = new Set();
  return out.filter((r) => (seen.has(r.title) ? false : (seen.add(r.title), true))).slice(0, N);
}

const engines = [
  {
    name: "必应",
    url: "https://cn.bing.com/search?q=" + encodeURIComponent(q) + "&ensearch=0",
    parse: (h) => parseByHeading(h, "h2"),
  },
  {
    name: "百度",
    url: "https://m.baidu.com/s?word=" + encodeURIComponent(q),
    parse: (h) => parseByHeading(h, "h3"),
  },
  {
    name: "搜狗",
    url: "https://www.sogou.com/web?query=" + encodeURIComponent(q),
    parse: (h) => parseByHeading(h, "h3"),
  },
];

for (const e of engines) {
  let html = "";
  try { html = await fetchPage(e.url); } catch { continue; }
  if (!html || html.length < 3000) continue;          // 反爬空页直接跳过
  let rs = [];
  try { rs = e.parse(html); } catch { rs = []; }
  if (!rs.length) continue;
  console.log(`【${e.name}】${q} —— ${rs.length} 条\n`);
  rs.forEach((r, i) => {
    console.log(`${i + 1}. ${r.title}`);
    if (r.snippet && r.snippet.slice(0, 20) !== r.title.slice(0, 20)) console.log(`   ${r.snippet}`);
    console.log(`   ${r.url}\n`);
  });
  process.exit(0);
}

console.log("三个引擎都没拿到可解析结果（可能被反爬；换个说法或等几分钟再试）");
process.exit(2);
