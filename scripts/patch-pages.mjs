// GitHub Pages 不支持服务端 301，这里把 vercel.json 的跳转规则内联进 404.html。
// 静态导出构建完成后由 GitHub Actions 调用：node scripts/patch-pages.mjs
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "out");

// 标记文件：阻止 GitHub Pages 用 Jekyll 处理，否则 _next 目录会被忽略。
await fs.writeFile(path.join(OUT_DIR, ".nojekyll"), "");

const redirects = JSON.parse(await fs.readFile(path.join(ROOT, "vercel.json"), "utf8")).redirects || [];
const map = {};
for (const rule of redirects) {
  if (rule.permanent) map[rule.source] = rule.destination;
}

const redirectScript = `<script id="minuo-redirect">
(function () {
  var map = ${JSON.stringify(map)};
  var path = window.location.pathname;
  var target = map[path];
  if (!target && path.length > 1 && path.slice(-1) === '/') {
    target = map[path.slice(0, -1)];
  }
  if (target) window.location.replace(target);
})();
</script>`;

const notFoundPath = path.join(OUT_DIR, "404.html");
const html = await fs.readFile(notFoundPath, "utf8");
if (!html.includes('id="minuo-redirect"')) {
  await fs.writeFile(notFoundPath, html.replace("</head>", `${redirectScript}\n</head>`), "utf8");
}

console.log(`[Pages] 已写入 .nojekyll，并在 404.html 中内联 ${Object.keys(map).length} 条旧链接跳转`);
