/*
 * build_single.mjs —— 把游戏打成「一个文件」和「一个 PWA」，两条产物。
 *
 * 为什么需要：
 *   1) 发给手机（微信/QQ/邮件）时，一个 html 文件最省事：不用带 js/css 目录，
 *      也不会因为相对路径找不到而白屏；
 *   2) PWA 需要 index.html + manifest + sw.js 在同一个 https/localhost 目录下，
 *      而且 index.html 里不能有外部 css/js 依赖（离线第一次加载要一次拿全）。
 *
 * 用法：
 *   C:\Users\Administrator\nodejs\node.exe tools\build_single.mjs
 *
 * 产物：
 *   dist\玄衡界.html                     单文件（无 manifest、无 SW，直接双击/分享）
 *   pwa\index.html                       PWA 入口（含 manifest + SW 注册）
 *   pwa\manifest.webmanifest
 *   pwa\sw.js
 *   pwa\icon-192.png / icon-512.png / maskable-512.png
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DIST = path.join(ROOT, 'dist');
const PWA = path.join(ROOT, 'pwa');

const APP_NAME = '玄衡界';
const SW_VERSION = 'xhj-v1';

function read(p) {
  return fs.readFileSync(p, 'utf8');
}

function inlineCss(html) {
  // <link rel="stylesheet" href="css/xxx.css"> → <style>…</style>
  let out = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
    (full, href) => {
      const file = path.join(ROOT, href);
      if (!fs.existsSync(file)) {
        console.warn('  ! 找不到样式：' + href);
        return full;
      }
      return '<style>\n/* ' + href + ' */\n' + read(file) + '\n</style>';
    }
  );
  // 少数写法是 href 在 rel 前面
  out = out.replace(
    /<link\s+[^>]*href=["']([^"']+\.css)["'][^>]*>/gi,
    (full, href) => {
      if (full.indexOf('<style>') >= 0) return full;
      const file = path.join(ROOT, href);
      if (!fs.existsSync(file)) return full;
      return '<style>\n/* ' + href + ' */\n' + read(file) + '\n</style>';
    }
  );
  return out;
}

function inlineJs(html) {
  // <script src="js/xxx.js"></script> → <script>…</script>，保持原顺序
  return html.replace(
    /<script\s+[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (full, src) => {
      const file = path.join(ROOT, src);
      if (!fs.existsSync(file)) {
        console.warn('  ! 找不到脚本：' + src);
        return full;
      }
      const code = read(file);
      if (code.indexOf('</script') >= 0) {
        // 正常不会发生；真发生了就退化成外链，别把页面写坏
        console.warn('  ! ' + src + ' 里出现 </script，跳过内联');
        return full;
      }
      return '<script>\n/* ' + src + ' */\n' + code + '\n</script>';
    }
  );
}

function stripPwaHooks(html) {
  return html
    .replace(/<link\s+[^>]*rel=["']manifest["'][^>]*>/gi, '')
    .replace(/<script>\s*\/\* PWA-SW-START \*\/[\s\S]*?\/\* PWA-SW-END \*\/\s*<\/script>/g, '');
}

function addPwaHooks(html) {
  const hooks = `
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="apple-touch-icon" href="icon-192.png">
  <script>
  /* PWA-SW-START */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 离线仍然可玩，不做提示 */ });
    });
  }
  /* PWA-SW-END */
  </script>
`;
  return html.replace('</body>', hooks + '</body>');
}

function writeManifest() {
  const manifest = {
    name: APP_NAME + ' · 霁川纪',
    short_name: APP_NAME,
    description: '玄衡界文字修仙：闭关、沉淀、后台挂机。',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F5F1E8',
    theme_color: '#1F4E3D',
    lang: 'zh-CN',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
  fs.writeFileSync(path.join(PWA, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2), 'utf8');
}

function writeSw() {
  const sw = `/* 玄衡界 service worker —— 只做最朴素的事：装一次，之后离线也能开。
 * 版本号变了才会重新拉取；不想升级就改 SW_VERSION。
 */
const VERSION = '${SW_VERSION}';
const CACHE = 'xuanhengjie-' + VERSION;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
`;
  fs.writeFileSync(path.join(PWA, 'sw.js'), sw, 'utf8');
}

function copyIcons() {
  const pairs = [['icon-192.png'], ['icon-512.png'], ['maskable-512.png']];
  for (const [name] of pairs) {
    const src = path.join(ROOT, 'icons', name);
    if (!fs.existsSync(src)) {
      console.warn('  ! 缺少图标 icons/' + name + '（先跑 py tools/icon_gen.py）');
      continue;
    }
    fs.copyFileSync(src, path.join(PWA, name));
  }
}

function checkNoExternal(html, label) {
  const bad = [];
  if (/src=["']js\//.test(html)) bad.push('仍有 src="js/…" 外链');
  if (/href=["']css\//.test(html)) bad.push('仍有 href="css/…" 外链');
  if (/src=["']\.?\/?[^"']*\.js["']/.test(html.replace(/<script>[\s\S]*?<\/script>/g, ''))) {
    bad.push('仍有 .js 外链');
  }
  console.log('  校验 ' + label + '：' + (bad.length ? '✗ ' + bad.join('; ') : '✓ 无外部依赖'));
  return bad.length === 0;
}

function kb(str) {
  return (Buffer.byteLength(str, 'utf8') / 1024).toFixed(1) + ' KB';
}

function main() {
  console.log('读入 index.html …');
  const html = read(path.join(ROOT, 'index.html'));

  let single = stripPwaHooks(html);
  single = inlineCss(single);
  single = inlineJs(single);

  fs.mkdirSync(DIST, { recursive: true });
  const singlePath = path.join(DIST, APP_NAME + '.html');
  fs.writeFileSync(singlePath, single, 'utf8');
  console.log('产出 dist\\' + APP_NAME + '.html  ' + kb(single));
  checkNoExternal(single, '单文件版');

  fs.mkdirSync(PWA, { recursive: true });
  const pwaHtml = addPwaHooks(single);
  fs.writeFileSync(path.join(PWA, 'index.html'), pwaHtml, 'utf8');
  console.log('产出 pwa\\index.html  ' + kb(pwaHtml));
  checkNoExternal(pwaHtml, 'PWA 版');

  writeManifest();
  writeSw();
  copyIcons();
  console.log('产出 pwa\\manifest.webmanifest / sw.js / 图标');
  console.log('完成。单文件可直接发手机；PWA 需通过 http(s) 访问才能「添加到主屏幕」。');
}

main();


/* ---------- v1.8：调试版（--debug 或 XH_DEBUG=1 时才生成） ---------- */
{
  const 要调试 = process.argv.indexOf("--debug") >= 0 || process.env.XH_DEBUG === "1";
  if (要调试) {
    const 正式 = path.join(process.cwd(), "dist", "玄衡界.html");
    const 调试文件 = path.join(process.cwd(), "js", "debug.js");
    const 调试样式 = path.join(process.cwd(), "css", "debug.css");
    if (fs.existsSync(正式) && fs.existsSync(调试文件)) {
      let html = fs.readFileSync(正式, "utf8");
      const 调试码 = fs.readFileSync(调试文件, "utf8");
      // 调试样式单独成文件（base.css 里不再包含），只在此处内联，
      // 保证正式包里搜不到任何「调试」相关字符串。
      const 样式码 = fs.existsSync(调试样式) ? fs.readFileSync(调试样式, "utf8") : "";
      html = html.replace(
        "</body>",
        (样式码 ? "<style>\n" + 样式码 + "\n</style>\n" : "") +
          "<script>\n" + 调试码 + "\n</script>\n</body>"
      );
      fs.writeFileSync(path.join(process.cwd(), "dist", "玄衡界_调试版.html"), html);
      console.log("产出 调试版：dist/玄衡界_调试版.html（" + Math.round(html.length / 1024) + " KB）");
    }
  }
}
