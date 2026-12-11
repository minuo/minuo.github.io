// 文章读取层：只依赖本地 MDX 文件，不访问任何数据库。
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { siteConfig } from "./site";

const POSTS_DIR = path.join(process.cwd(), "content", "posts");
const CATEGORY_MAP = path.join(process.cwd(), "content", "category-map.json");
const TAG_MAP = path.join(process.cwd(), "content", "tag-map.json");

export interface BlogPostMeta {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  tags: string[];
  category: string;
  categoryName: string;
  coverImage?: string;
  commentCount: number;
  readingTime: number;
}

export interface BlogPost extends BlogPostMeta {
  content: string;
  author: string;
  oldUrl?: string;
}

export interface PaginationResult<T> {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// 阅读时长：中文按每分钟 400 字，英文按每分钟 200 词估算。
function calculateReadingTime(content: string): number {
  const chineseChars = (content.match(/[\u4e00-\u9fff]/g) || []).length;
  const englishWords = content.replace(/[\u4e00-\u9fff]/g, "").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(chineseChars / 400 + englishWords / 200));
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function parsePost(slug: string): BlogPost | null {
  for (const extension of [".mdx", ".md"]) {
    const file = path.join(POSTS_DIR, `${slug}${extension}`);
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, "utf8");
    const { data, content } = matter(raw);
    const categoryMap = readJson<Record<string, string>>(CATEGORY_MAP, {});
    return {
      slug,
      title: String(data.title || slug),
      date: new Date(data.date || Date.now()).toISOString(),
      excerpt: String(data.excerpt || content.slice(0, 160)),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      category: String(data.category || "uncategorized"),
      categoryName: String(data.categoryName || categoryMap[data.category] || "其他"),
      coverImage: data.coverImage ? String(data.coverImage) : undefined,
      author: String(data.author || siteConfig.author),
      oldUrl: data.oldUrl ? String(data.oldUrl) : undefined,
      commentCount: Number(data.commentCount || 0),
      readingTime: calculateReadingTime(content),
      content,
    };
  }
  return null;
}

export function getAllPosts(): BlogPostMeta[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((name) => /\.(mdx|md)$/.test(name))
    .map((name) => name.replace(/\.(mdx|md)$/, ""))
    .map((slug) => parsePost(slug))
    .filter((post): post is BlogPost => post !== null)
    .map(({ content: _content, ...meta }) => meta)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getAllPostSlugs(): string[] {
  return getAllPosts().map((post) => post.slug);
}

export function getPostBySlug(slug: string): BlogPost | null {
  return parsePost(slug);
}

export function getPostsByTag(tag: string): BlogPostMeta[] {
  return getAllPosts().filter((post) => post.tags.includes(tag));
}

export function getPostsByCategory(category: string): BlogPostMeta[] {
  return getAllPosts().filter((post) => post.category === category);
}

export interface TagInfo {
  name: string;
  slug: string;
  count: number;
}

export function getAllTags(): TagInfo[] {
  const map = readJson<Record<string, { slug: string; count: number }>>(TAG_MAP, {});
  const counts = new Map<string, number>();
  for (const post of getAllPosts()) {
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count, slug: map[name]?.slug || name }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
}

export interface CategoryInfo {
  slug: string;
  name: string;
  count: number;
}

export function getAllCategories(): CategoryInfo[] {
  const map = readJson<Record<string, string>>(CATEGORY_MAP, {});
  const counts = new Map<string, number>();
  for (const post of getAllPosts()) counts.set(post.category, (counts.get(post.category) || 0) + 1);
  return Array.from(counts.entries())
    .map(([slug, count]) => ({ slug, count, name: map[slug] || slug }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
}

export function paginate<T>(items: T[], requestedPage: number, pageSize = siteConfig.postsPerPage): PaginationResult<T> {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (currentPage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    currentPage,
    totalPages,
    totalItems,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
  };
}

// 统一用北京时间格式化，避免服务器时区导致文章日期显示偏差。
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(date));
}
