// 旧站迁移脚本：从 WordPress REST API 拉取全部公开内容，转换为本地 MDX + 静态资源。
// 用法：npm run migrate       重新抓取并转换
//      USE_RAW=1 npm run migrate  复用 scripts/raw 里已抓取的数据，只重跑转换

import fs from "node:fs/promises";
import path from "node:path";
import TurndownService from "turndown";
import matter from "gray-matter";

const API = "https://minuo.org/wp-json/wp/v2";
const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, "scripts", "raw");
const POSTS_DIR = path.join(ROOT, "content", "posts");
const PAGES_DIR = path.join(ROOT, "content", "pages");
const COMMENTS_DIR = path.join(ROOT, "content", "comments");
const PUBLIC_IMAGES = path.join(ROOT, "public", "images");
const USE_RAW = process.env.USE_RAW === "1";
const TIMEZONE = "+08:00";

function log(...args) {
  console.log("[迁移]", ...args);
}

// 从 URL 中取规范化路径，用于把 srcset 变体映射回同一个附件原图。
function normalizeUrl(raw) {
  if (!raw) return "";
  try {
    const url = new URL(raw, "https://minuo.org");
    try {
      return decodeURIComponent(url.pathname);
    } catch {
      return url.pathname;
    }
  } catch {
    return raw;
  }
}

// 生成纯 ASCII 文件名：中文文件名在构建和 CDN 上容易出问题，这里只保留英文数字片段。
function asciiBase(rawName) {
  let decoded = rawName;
  try {
    decoded = decodeURIComponent(rawName);
  } catch {
    // 原始字符串已经是解码状态，直接使用。
  }
  const tokens = decoded.match(/[A-Za-z0-9]+/g) || [];
  return tokens.join("-").slice(0, 70) || "image";
}

function toLocalDate(dateString) {
  if (!dateString) return new Date().toISOString();
  if (/[+-]\d\d:\d\d$|Z$/.test(dateString)) return dateString;
  return `${dateString}${TIMEZONE}`;
}

function truncate(text, max = 160) {
  const clean = text.replace(/\s+/g, " ").trim().replace(/[…\.]{3,}$/, "").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

// 抓取某个类型的全部条目，自动翻页。
async function fetchAll(type, extra = "") {
  const all = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const url = `${API}/${type}?per_page=100&page=${page}&orderby=id&order=asc${extra}`;
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) {
      throw new Error(`抓取 ${type} 第 ${page} 页失败：${response.status} ${await response.text()}`);
    }
    const data = await response.json();
    totalPages = Number(response.headers.get("x-wp-totalpages") || 1);
    all.push(...data);
    log(`${type} 第 ${page}/${totalPages} 页，累计 ${all.length} 条`);
    page += 1;
  }
  return all;
}

async function writeJson(relativePath, data) {
  const target = path.join(ROOT, relativePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function readJson(relativePath) {
  return JSON.parse(await fs.readFile(path.join(ROOT, relativePath), "utf8"));
}

async function getCollection(name, type, extra = "") {
  if (USE_RAW) {
    const data = await readJson(`scripts/raw/${name}.json`);
    log(`复用本地数据 ${name}.json，共 ${data.length} 条`);
    return data;
  }
  const data = await fetchAll(type, extra);
  await writeJson(`scripts/raw/${name}.json`, data);
  return data;
}

// 并发执行任务，限制并发数，避免把旧站打挂。
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  const failures = [];
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor;
        cursor += 1;
        try {
          results[index] = await worker(items[index], index);
        } catch (error) {
          failures.push({ index, message: error instanceof Error ? error.message : String(error) });
        }
      }
    }),
  );
  return { results, failures };
}

// 配置 HTML 转 Markdown 的规则，重点照顾 Gutenberg 的图片、引用和代码块。
function createTurndown() {
  const service = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*",
  });

  service.addRule("移除脚本样式", {
    filter: ["script", "style"],
    replacement: () => "",
  });

  service.addRule("图片图注整体转换", {
    filter: (node) => node.nodeName === "FIGURE",
    replacement: (content, node) => {
      const img = node.querySelector("img");
      if (!img) return `\n\n${content.trim()}\n\n`;
      const alt = (img.getAttribute("alt") || "").replace(/\]/g, "\\]");
      const src = img.getAttribute("src") || "";
      const caption = node.querySelector("figcaption");
      const captionText = caption ? `\n\n*${caption.textContent.trim()}*` : "";
      return `\n\n![${alt}](${src})${captionText}\n\n`;
    },
  });

  service.addRule("独立图片转换", {
    filter: (node) => node.nodeName === "IMG",
    replacement: (content, node) => {
      const alt = (node.getAttribute("alt") || "").replace(/\]/g, "\\]");
      const src = node.getAttribute("src") || "";
      return `\n\n![${alt}](${src})\n\n`;
    },
  });

  service.addRule("代码块保留语言", {
    filter: (node) => node.nodeName === "PRE" && node.firstChild?.nodeName === "CODE",
    replacement: (content, node) => {
      const code = node.firstChild;
      const language = (code.className || "").match(/language-([\w-]+)/)?.[1] || "";
      const text = (code.textContent || "").replace(/\n$/, "");
      return `\n\n\`\`\`${language}\n${text}\n\`\`\`\n\n`;
    },
  });

  service.addRule("嵌入内容保留链接", {
    filter: (node) => ["IFRAME", "VIDEO", "AUDIO"].includes(node.nodeName),
    replacement: (content, node) => {
      const src = node.getAttribute("src");
      return src ? `\n\n[嵌入内容](${src})\n\n` : "";
    },
  });

  return service;
}

const turndown = createTurndown();

function htmlToMarkdown(html) {
  if (!html) return "";
  return turndown
    .turndown(html)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function htmlToText(html) {
  return htmlToMarkdown(html)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// 生成目录始终存在；文章 slug 稳定，重跑时直接覆盖同名文件即可。
async function ensureGeneratedDirectories() {
  for (const directory of [POSTS_DIR, PAGES_DIR, COMMENTS_DIR]) {
    await fs.mkdir(directory, { recursive: true });
  }
}

async function main() {
  await fs.mkdir(RAW_DIR, { recursive: true });
  await ensureGeneratedDirectories();

  log("开始抓取旧站数据");
  const [posts, pages, categories, tags, comments, media] = await Promise.all([
    getCollection("posts", "posts"),
    getCollection("pages", "pages"),
    getCollection("categories", "categories"),
    getCollection("tags", "tags"),
    getCollection("comments", "comments"),
    getCollection("media", "media"),
  ]);

  const categoryById = new Map(categories.map((item) => [item.id, item]));
  const tagById = new Map(tags.map((item) => [item.id, item]));
  const slugByPostId = new Map(posts.map((item) => [item.id, item.slug]));
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const localPathById = new Map();
  const localPathByUrl = new Map();

  // 为全部媒体生成安全文件名，并建立任意尺寸 URL 到原图的映射。
  for (const item of media) {
    if (!item.source_url) continue;
    let extension = path.extname(new URL(item.source_url).pathname).toLowerCase();
    if (!extension) extension = "";
    const base = asciiBase(path.basename(new URL(item.source_url).pathname, extension));
    const year = (item.date_gmt || item.date || "2026").slice(0, 4);
    const localPath = `/images/${year}/${item.id}-${base}${extension}`;
    localPathById.set(item.id, localPath);
    localPathByUrl.set(normalizeUrl(item.source_url), localPath);
    const sizes = item.media_details?.sizes || {};
    for (const size of Object.values(sizes)) {
      if (size?.source_url) localPathByUrl.set(normalizeUrl(size.source_url), localPath);
    }
  }

  // 正文里还有少量没有登记在媒体库中的旧站资源，先下载并纳入映射。
  const strayUrls = new Set();
  for (const item of [...posts, ...pages]) {
    const html = item.content?.rendered || "";
    for (const match of html.matchAll(/https:\/\/minuo\.org\/wp-content\/uploads\/[^\s"'<>)]+/g)) {
      const url = match[0].replace(/[,\.;]+$/, "");
      const key = normalizeUrl(url);
      if (key && !localPathByUrl.has(key)) strayUrls.add(url);
    }
  }
  log(`发现 ${strayUrls.size} 个正文直链资源，开始下载`);
  const strayFailures = [];
  for (const url of strayUrls) {
    try {
      const parsed = new URL(url);
      const extension = path.extname(parsed.pathname).toLowerCase();
      const base = asciiBase(path.basename(parsed.pathname, extension));
      const hash = Buffer.from(normalizeUrl(url)).toString("base64url").slice(0, 10);
      const localPath = `/images/extra/${hash}-${base}${extension}`;
      const destination = path.join(ROOT, "public", localPath.replace(/^\//, ""));
      await fs.mkdir(path.dirname(destination), { recursive: true });
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await fs.writeFile(destination, Buffer.from(await response.arrayBuffer()));
      localPathByUrl.set(normalizeUrl(url), localPath);
    } catch (error) {
      strayFailures.push({ url, message: error instanceof Error ? error.message : String(error) });
    }
  }

  log(`开始下载媒体文件，共 ${media.length} 个`);
  let downloaded = 0;
  const downloadFailures = [];
  await mapLimit(media, 6, async (item) => {
    if (!item.source_url) return;
    const originalLocalPath = localPathById.get(item.id);
    if (!originalLocalPath) return;
    const destinationFor = (localPath) => path.join(ROOT, "public", localPath.replace(/^\//, ""));
    try {
      await fs.access(destinationFor(originalLocalPath));
      downloaded += 1;
      return;
    } catch {
      // 文件不存在，继续下载。
    }

    // 部分旧附件的原图已经失效，退回到可用尺寸或备用扩展名。
    const candidates = [item.source_url];
    const sizes = Object.values(item.media_details?.sizes || {})
      .filter((size) => size?.source_url)
      .sort((a, b) => b.width * b.height - a.width * a.height)
      .map((size) => size.source_url);
    candidates.push(...sizes);
    const originalExtension = path.extname(new URL(item.source_url).pathname).toLowerCase();
    for (const candidateExtension of [".jpg", ".jpeg", ".png", ".webp"]) {
      if (candidateExtension !== originalExtension) {
        candidates.push(`${item.source_url.replace(/\.[^.]+$/, "")}${candidateExtension}`);
      }
    }

    for (const url of candidates) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
        if (!response.ok) continue;
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.startsWith("image/") && !contentType.startsWith("application/")) continue;
        const extension = path.extname(new URL(url).pathname).toLowerCase() || path.extname(originalLocalPath);
        const localPath =
          extension === path.extname(originalLocalPath)
            ? originalLocalPath
            : originalLocalPath.replace(/\.[^.]+$/, extension);
        if (localPath !== originalLocalPath) {
          localPathById.set(item.id, localPath);
          for (const [key, value] of localPathByUrl) {
            if (value === originalLocalPath) localPathByUrl.set(key, localPath);
          }
        }
        const destination = destinationFor(localPath);
        await fs.mkdir(path.dirname(destination), { recursive: true });
        await fs.writeFile(destination, Buffer.from(await response.arrayBuffer()));
        downloaded += 1;
        if (downloaded % 50 === 0) log(`已下载 ${downloaded}/${media.length}`);
        return;
      } catch {
        // 尝试下一个候选地址。
      }
    }
    throw new Error(`所有候选地址均不可用：${candidates.slice(0, 3).join(", ")}`);
  }).then(({ failures }) => downloadFailures.push(...failures));

  // 旧站有些附件是同一张图的重复上传（文件名只多一个 WordPress 去重用的 -1），
  // 原图被删后所有候选地址都 404。这里按内容指纹找到已成功下载的副本，直接复用。
  function contentFingerprint(item) {
    const details = item.media_details || {};
    const name = path.basename(details.file || item.filename || "").replace(/-\d+/g, "").toLowerCase();
    return [item.filesize, details.width, details.height, item.mime_type, name].join("|");
  }
  const siblingsByFingerprint = new Map();
  for (const [index, item] of media.entries()) {
    const key = contentFingerprint(item);
    if (!siblingsByFingerprint.has(key)) siblingsByFingerprint.set(key, []);
    siblingsByFingerprint.get(key).push(index);
  }

  const mediaRecovered = [];
  const remainingFailures = [];
  for (const failure of downloadFailures) {
    const item = media[failure.index];
    const localPath = localPathById.get(item.id);
    const expectedBytes = Number(item.filesize);
    const destination = localPath ? path.join(ROOT, "public", localPath.replace(/^\//, "")) : "";
    const siblings = (siblingsByFingerprint.get(contentFingerprint(item)) || [])
      .filter((index) => index !== failure.index && expectedBytes > 0);
    let restored = false;
    for (const index of siblings) {
      const sibling = media[index];
      const sourceLocalPath = localPathById.get(sibling.id);
      if (!sourceLocalPath || !destination) continue;
      const source = path.join(ROOT, "public", sourceLocalPath.replace(/^\//, ""));
      try {
        const info = await fs.stat(source);
        if (info.size !== expectedBytes) continue;
        await fs.mkdir(path.dirname(destination), { recursive: true });
        await fs.copyFile(source, destination);
        downloaded += 1;
        restored = true;
        mediaRecovered.push({
          id: item.id,
          file: localPath,
          reusedFromId: sibling.id,
          reusedFromFile: sourceLocalPath,
          bytes: info.size,
          reason: "旧站原图与全部尺寸均 404，复用内容完全相同的重复上传附件",
        });
        break;
      } catch {
        // 副本不可用，继续尝试下一个。
      }
    }
    if (!restored) remainingFailures.push(failure);
  }
  downloadFailures.length = 0;
  downloadFailures.push(...remainingFailures);
  if (mediaRecovered.length) {
    log(`复用重复上传的附件 ${mediaRecovered.length} 个：${mediaRecovered.map((item) => `${item.id}←${item.reusedFromId}`).join("、")}`);
  }

  // 转换后的 Markdown 里可能仍有旧站资源直链，统一替换为本地路径。
  function localizeMarkdown(markdown) {
    return markdown.replace(/https:\/\/minuo\.org\/wp-content\/uploads\/[^\s"'<>)\]]+/g, (url) => {
      return localPathByUrl.get(normalizeUrl(url)) || url;
    });
  }

  // 把正文里的图片地址改写为本地原图，并移除 srcset/sizes。
  function localizeImages(html) {
    return html.replace(/<img\b[^>]*>/gi, (tag) => {
      const idMatch = tag.match(/wp-image-(\d+)/);
      const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
      const src = srcMatch ? srcMatch[1] : "";
      const localPath =
        (idMatch && localPathById.get(Number(idMatch[1]))) ||
        localPathByUrl.get(normalizeUrl(src));
      if (!localPath) return tag;
      return tag
        .replace(/\bsrc=["'][^"']+["']/i, `src="${localPath}"`)
        .replace(/\ssrcset=["'][^"']+["']/i, "")
        .replace(/\ssizes=["'][^"']+["']/i, "");
    });
  }

  function coverFor(post) {
    if (post.featured_media && localPathById.has(post.featured_media)) {
      return localPathById.get(post.featured_media);
    }
    const markdown = localizeMarkdown(htmlToMarkdown(localizeImages(post.content?.rendered || "")));
    return markdown.match(/!\[[^\]]*\]\((\/images\/[^)]+)\)/)?.[1] || "";
  }

  const commentsByPost = new Map();
  for (const comment of comments) {
    const slug = slugByPostId.get(comment.post);
    if (!slug) continue;
    if (!commentsByPost.has(slug)) commentsByPost.set(slug, []);
    commentsByPost.get(slug).push({
      id: comment.id,
      parent: comment.parent || 0,
      author: htmlToText(comment.author_name || "匿名访客"),
      authorUrl: comment.author_url || "",
      date: toLocalDate(comment.date),
      content: htmlToMarkdown(comment.content?.rendered || ""),
    });
  }

  log(`开始转换 ${posts.length} 篇文章`);
  for (const post of posts) {
    const markdown = localizeMarkdown(htmlToMarkdown(localizeImages(post.content?.rendered || "")));
    const data = {
      title: htmlToText(post.title?.rendered || "无标题"),
      date: toLocalDate(post.date),
      excerpt: truncate(htmlToText(post.excerpt?.rendered || "") || markdown),
      tags: (post.tags || []).map((id) => tagById.get(id)?.name).filter(Boolean),
      category: categoryById.get(post.categories?.[0])?.slug || "uncategorized",
      categoryName: categoryById.get(post.categories?.[0])?.name || "Others",
      author: siteAuthor,
      coverImage: coverFor(post),
      slug: post.slug,
      oldUrl: post.link,
      commentCount: commentsByPost.get(post.slug)?.length || 0,
    };
    const file = path.join(POSTS_DIR, `${post.slug}.mdx`);
    await fs.writeFile(file, matter.stringify(markdown, data), "utf8");
  }

  log(`开始转换 ${pages.length} 个页面`);
  for (const page of pages) {
    const markdown = localizeMarkdown(htmlToMarkdown(localizeImages(page.content?.rendered || "")));
    const data = {
      title: htmlToText(page.title?.rendered || "无标题"),
      date: toLocalDate(page.date),
      slug: page.slug,
      oldUrl: page.link,
    };
    const file = path.join(PAGES_DIR, `${page.slug}.mdx`);
    await fs.writeFile(file, matter.stringify(markdown, data), "utf8");
  }

  log(`开始写入 ${commentsByPost.size} 个文章的评论文件`);
  for (const [slug, items] of commentsByPost) {
    await writeJson(`content/comments/${slug}.json`, items.sort((a, b) => a.date.localeCompare(b.date)));
  }

  // 分类与标签的名称映射，供页面展示使用。
  await writeJson(
    "content/category-map.json",
    Object.fromEntries(categories.map((item) => [item.slug, item.name])),
  );
  await writeJson(
    "content/tag-map.json",
    Object.fromEntries(tags.map((item) => [item.name, { slug: item.slug, count: item.count }])),
  );

  // 旧链接全部 301 到新路由，避免搜索引擎和已有读者访问失效。
  const redirects = [];
  for (const post of posts) {
    redirects.push({ source: `/${post.slug}`, destination: `/posts/${post.slug}`, permanent: true });
    redirects.push({ source: `/${post.slug}/`, destination: `/posts/${post.slug}`, permanent: true });
  }
  for (const category of categories) {
    redirects.push({
      source: `/category/${category.slug}`,
      destination: `/categories/${category.slug}`,
      permanent: true,
    });
    redirects.push({
      source: `/category/${category.slug}/`,
      destination: `/categories/${category.slug}`,
      permanent: true,
    });
  }
  for (const tag of tags) {
    const destination = `/tags/${encodeURIComponent(tag.name)}`;
    redirects.push({ source: `/tag/${tag.slug}`, destination, permanent: true });
    redirects.push({ source: `/tag/${tag.slug}/`, destination, permanent: true });
  }
  redirects.push({ source: "/feed", destination: "/rss.xml", permanent: true });
  redirects.push({ source: "/feed/", destination: "/rss.xml", permanent: true });
  for (const page of pages) {
    if (page.slug === "about") continue;
    redirects.push({ source: `/${page.slug}`, destination: `/pages/${page.slug}`, permanent: true });
    redirects.push({ source: `/${page.slug}/`, destination: `/pages/${page.slug}`, permanent: true });
  }
  await writeJson("vercel.json", { redirects });

  await writeJson("content/migration-summary.json", {
    migratedAt: new Date().toISOString(),
    posts: posts.length,
    pages: pages.length,
    categories: categories.length,
    tags: tags.length,
    comments: comments.length,
    media: media.length,
    mediaDownloaded: downloaded,
    mediaRecovered,
    mediaFailures: downloadFailures,
    strayAssetFailures: strayFailures,
    note: "草稿、私密文章、阅读量等未公开字段不在 REST API 中，需要 WordPress 后台导出 XML 才能补齐。",
  });

  log("迁移完成");
  log(`文章 ${posts.length} 篇，页面 ${pages.length} 个，评论 ${comments.length} 条，媒体 ${downloaded}/${media.length} 个`);
  if (downloadFailures.length) log(`媒体下载失败 ${downloadFailures.length} 个，详见 content/migration-summary.json`);
}

const siteAuthor = "米诺";

main().catch((error) => {
  console.error("[迁移失败]", error);
  process.exitCode = 1;
});
