// 页面读取层：旧站的 5 个页面也转成了本地 MDX。
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const PAGES_DIR = path.join(process.cwd(), "content", "pages");

export interface StaticPage {
  slug: string;
  title: string;
  date: string;
  content: string;
  oldUrl?: string;
}

function parsePage(slug: string): StaticPage | null {
  const file = path.join(PAGES_DIR, `${slug}.mdx`);
  if (!fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  return {
    slug,
    title: String(data.title || slug),
    date: new Date(data.date || Date.now()).toISOString(),
    content,
    oldUrl: data.oldUrl ? String(data.oldUrl) : undefined,
  };
}

export function getAllPageSlugs(): string[] {
  if (!fs.existsSync(PAGES_DIR)) return [];
  return fs.readdirSync(PAGES_DIR).filter((name) => name.endsWith(".mdx")).map((name) => name.replace(/\.mdx$/, ""));
}

export function getPageBySlug(slug: string): StaticPage | null {
  return parsePage(slug);
}
