// 文章管理脚本：直接读写 content/posts 下的本地 MDX，不依赖数据库。
// 用法：
//   npm run post:new -- <slug> [--title 标题] [--tags a,b] [--category 分类slug] [--excerpt 摘要]
//   npm run post:list
//   npm run post:show -- <slug>
//   npm run post:edit -- <slug> [--title 标题] [--tags a,b] [--date 日期] [--excerpt 摘要]
//   npm run post:rename -- <旧slug> <新slug>
//   npm run post:delete -- <slug>
//   npm run post:sync
//
// 删除不会直接抹掉文件：文章和评论会移到 content/.trash/，可随时找回。

import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, "content", "posts");
const PAGES_DIR = path.join(ROOT, "content", "pages");
const COMMENTS_DIR = path.join(ROOT, "content", "comments");
const TRASH_DIR = path.join(ROOT, "content", ".trash");
const CATEGORY_MAP = path.join(ROOT, "content", "category-map.json");
const TAG_MAP = path.join(ROOT, "content", "tag-map.json");
const SUMMARY_FILE = path.join(ROOT, "content", "migration-summary.json");
const VERCEL_FILE = path.join(ROOT, "vercel.json");

function log(...args) {
  console.log("[文章]", ...args);
}

function fail(message) {
  console.error("[文章] 错误：" + message);
  process.exitCode = 1;
}

function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[index + 1];
      if (next === undefined || next.startsWith("--")) {
        options[key] = true;
      } else {
        options[key] = next;
        index += 1;
      }
    } else {
      positional.push(token);
    }
  }
  return { positional, options };
}

function nowInShanghai() {
  // 当前时间加 8 小时后按 UTC 序列化，得到带 +08:00 的本地墙上时间。
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().replace("Z", "+08:00");
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function splitTags(value) {
  if (!value || value === true) return [];
  return String(value)
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function postPath(slug) {
  for (const extension of [".mdx", ".md"]) {
    const candidate = path.join(POSTS_DIR, `${slug}${extension}`);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // 尝试下一个扩展名。
    }
  }
  return null;
}

async function readPost(slug) {
  const file = await postPath(slug);
  if (!file) return null;
  const raw = await fs.readFile(file, "utf8");
  const { data, content } = matter(raw);
  return { file, data, content };
}

async function readAllPosts() {
  const names = await fs.readdir(POSTS_DIR);
  const posts = [];
  for (const name of names.filter((item) => /\.(mdx|md)$/.test(item))) {
    const raw = await fs.readFile(path.join(POSTS_DIR, name), "utf8");
    const { data, content } = matter(raw);
    posts.push({ slug: name.replace(/\.(mdx|md)$/, ""), data, content });
  }
  return posts.sort((a, b) => String(b.data.date || "").localeCompare(String(a.data.date || "")));
}

// 新建、改名、删除后，重建所有从文章推导出来的索引与跳转规则。
async function syncDerived() {
  const posts = await readAllPosts();
  // 优先从迁移时抓取的原始数据取 WordPress 生成的 slug，保证标签链接稳定。
  const rawTags = await readJson(path.join(ROOT, "scripts", "raw", "tags.json"), []);
  const rawCategories = await readJson(path.join(ROOT, "scripts", "raw", "categories.json"), []);
  const originalTagSlugs = Object.fromEntries(rawTags.map((item) => [item.name, item.slug]));
  const originalCategoryNames = Object.fromEntries(rawCategories.map((item) => [item.slug, item.name]));
  const previousCategoryMap = { ...originalCategoryNames, ...(await readJson(CATEGORY_MAP, {})) };
  const previousTagMap = await readJson(TAG_MAP, {});
  // 每次全量重建，避免删除或改名后残留幽灵标签；旧映射只用来保留 WordPress 生成的 slug。
  const categoryMap = {};
  const tagMap = {};

  for (const post of posts) {
    const category = String(post.data.category || "uncategorized");
    if (!categoryMap[category]) {
      categoryMap[category] = previousCategoryMap[category] || post.data.categoryName || category;
    }
    for (const tag of Array.isArray(post.data.tags) ? post.data.tags : []) {
      const name = String(tag);
      if (!tagMap[name]) {
        tagMap[name] = { slug: originalTagSlugs[name] || previousTagMap[name]?.slug || slugify(name) || name, count: 0 };
      }
      tagMap[name].count += 1;
    }
  }

  const pages = [];
  try {
    for (const name of await fs.readdir(PAGES_DIR)) {
      if (!/\.(mdx|md)$/.test(name)) continue;
      const raw = await fs.readFile(path.join(PAGES_DIR, name), "utf8");
      pages.push(matter(raw).data.slug || name.replace(/\.(mdx|md)$/, ""));
    }
  } catch {
    // 页面目录不存在时跳过。
  }

  const redirects = [];
  for (const post of posts) {
    redirects.push({ source: `/${post.slug}`, destination: `/posts/${post.slug}`, permanent: true });
    redirects.push({ source: `/${post.slug}/`, destination: `/posts/${post.slug}`, permanent: true });
  }
  for (const slug of Object.keys(categoryMap)) {
    redirects.push({ source: `/category/${slug}`, destination: `/categories/${slug}`, permanent: true });
    redirects.push({ source: `/category/${slug}/`, destination: `/categories/${slug}`, permanent: true });
  }
  for (const [name, info] of Object.entries(tagMap)) {
    const destination = `/tags/${encodeURIComponent(name)}`;
    redirects.push({ source: `/tag/${info.slug}`, destination, permanent: true });
    redirects.push({ source: `/tag/${info.slug}/`, destination, permanent: true });
  }
  redirects.push({ source: "/feed", destination: "/rss.xml", permanent: true });
  redirects.push({ source: "/feed/", destination: "/rss.xml", permanent: true });
  for (const slug of pages) {
    if (slug === "about") continue;
    redirects.push({ source: `/${slug}`, destination: `/pages/${slug}`, permanent: true });
    redirects.push({ source: `/${slug}/`, destination: `/pages/${slug}`, permanent: true });
  }

  await writeJson(CATEGORY_MAP, categoryMap);
  await writeJson(TAG_MAP, tagMap);
  await writeJson(VERCEL_FILE, { redirects });

  try {
    const summary = await readJson(SUMMARY_FILE, {});
    await writeJson(SUMMARY_FILE, {
      ...summary,
      posts: posts.length,
      pages: pages.length,
    });
  } catch {
    // 汇总文件不存在时不影响主流程。
  }

  log(`已同步索引：${posts.length} 篇文章、${Object.keys(categoryMap).length} 个分类、${Object.keys(tagMap).length} 个标签`);
}

async function cmdNew({ positional, options }) {
  const slug = slugify(positional[0] || "");
  if (!slug) return fail("缺少文章 slug。示例：npm run post:new -- my-new-post --title 我的新文章");
  if (await postPath(slug)) return fail(`slug 已存在：${slug}`);

  const title = String(options.title || slug);
  const category = slugify(options.category || "uncategorized") || "uncategorized";
  const categoryMap = await readJson(CATEGORY_MAP, {});
  const data = {
    title,
    date: String(options.date || nowInShanghai()),
    excerpt: String(options.excerpt || ""),
    tags: splitTags(options.tags),
    category,
    categoryName: categoryMap[category] || category,
    author: "米诺",
    coverImage: options.cover ? String(options.cover) : "",
    slug,
    oldUrl: "",
    commentCount: 0,
  };
  const body = "\n在这里写正文，支持 Markdown / MDX。\n";
  await fs.mkdir(POSTS_DIR, { recursive: true });
  await fs.writeFile(path.join(POSTS_DIR, `${slug}.mdx`), matter.stringify(body, data), "utf8");
  log(`已新建 ${slug}.mdx，接下来用编辑器打开写正文即可`);
  await syncDerived();
}

async function cmdList() {
  const posts = await readAllPosts();
  if (!posts.length) return log("暂无文章");
  for (const post of posts) {
    const date = String(post.data.date || "").slice(0, 10);
    const tags = (post.data.tags || []).join(", ");
    log(`${date}  ${post.slug.padEnd(36)}  ${post.data.title || post.slug}${tags ? `  [${tags}]` : ""}`);
  }
  log(`共 ${posts.length} 篇`);
}

async function cmdShow({ positional }) {
  const slug = positional[0];
  const post = slug ? await readPost(slug) : null;
  if (!post) return fail(`找不到文章：${slug || "(未指定)"}`);
  log(JSON.stringify(post.data, null, 2));
  console.log(post.content.trim());
}

async function cmdEdit({ positional, options }) {
  const slug = positional[0];
  const post = slug ? await readPost(slug) : null;
  if (!post) return fail(`找不到文章：${slug || "(未指定)"}`);

  const data = post.data;
  if (options.title) data.title = String(options.title);
  if (options.date) data.date = String(options.date);
  if (options.excerpt !== undefined && options.excerpt !== true) data.excerpt = String(options.excerpt);
  if (options.tags !== undefined && options.tags !== true) data.tags = splitTags(options.tags);
  if (options.category) {
    data.category = slugify(options.category);
    const categoryMap = await readJson(CATEGORY_MAP, {});
    data.categoryName = categoryMap[data.category] || data.category;
  }
  if (options.cover) data.coverImage = String(options.cover);
  if (options.author) data.author = String(options.author);

  await fs.writeFile(post.file, matter.stringify(post.content, data), "utf8");
  log(`已更新 ${slug}`);
  await syncDerived();
}

async function cmdRename({ positional }) {
  const [oldSlug, rawNewSlug] = positional;
  const newSlug = slugify(rawNewSlug || "");
  if (!oldSlug || !newSlug) return fail("用法：npm run post:rename -- 旧slug 新slug");
  const post = await readPost(oldSlug);
  if (!post) return fail(`找不到文章：${oldSlug}`);
  if (newSlug === oldSlug) return fail("新旧 slug 相同，无需修改");
  if (await postPath(newSlug)) return fail(`目标 slug 已存在：${newSlug}`);

  const newPath = path.join(POSTS_DIR, `${newSlug}.mdx`);
  const data = { ...post.data, slug: newSlug };
  await fs.writeFile(newPath, matter.stringify(post.content, data), "utf8");
  await fs.rm(post.file);

  const oldComment = path.join(COMMENTS_DIR, `${oldSlug}.json`);
  const newComment = path.join(COMMENTS_DIR, `${newSlug}.json`);
  try {
    await fs.access(oldComment);
    await fs.rename(oldComment, newComment);
  } catch {
    // 没有评论文件则跳过。
  }

  log(`已将 ${oldSlug} 改名为 ${newSlug}`);
  await syncDerived();
}

async function cmdDelete({ positional }) {
  const slug = positional[0];
  const post = slug ? await readPost(slug) : null;
  if (!post) return fail(`找不到文章：${slug || "(未指定)"}`);

  await fs.mkdir(TRASH_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = path.join(TRASH_DIR, `${slug}-${stamp}.mdx`);
  await fs.rename(post.file, target);

  const commentFile = path.join(COMMENTS_DIR, `${slug}.json`);
  try {
    await fs.access(commentFile);
    await fs.rename(commentFile, path.join(TRASH_DIR, `${slug}-${stamp}.json`));
  } catch {
    // 没有评论文件则跳过。
  }

  log(`已把 ${slug} 移入 content/.trash/，需要彻底删除时自行清理该目录`);
  await syncDerived();
}

const [command, ...rest] = process.argv.slice(2);
const parsed = parseArgs(rest);

const commands = {
  new: cmdNew,
  list: cmdList,
  show: cmdShow,
  edit: cmdEdit,
  rename: cmdRename,
  delete: cmdDelete,
  sync: syncDerived,
};

if (!command || !commands[command]) {
  console.log(`用法：
  npm run post:new -- <slug> [--title 标题] [--tags a,b] [--category 分类slug] [--excerpt 摘要]
  npm run post:list
  npm run post:show -- <slug>
  npm run post:edit -- <slug> [--title 标题] [--tags a,b] [--date 日期] [--excerpt 摘要]
  npm run post:rename -- <旧slug> <新slug>
  npm run post:delete -- <slug>
  npm run post:sync`);
} else {
  await commands[command](parsed);
}
