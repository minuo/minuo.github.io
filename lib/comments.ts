// 评论读取层：迁移时保存为本地 JSON，静态渲染，不依赖任何后端服务。
import fs from "node:fs";
import path from "node:path";

const COMMENTS_DIR = path.join(process.cwd(), "content", "comments");

export interface SiteComment {
  id: number;
  parent: number;
  author: string;
  authorUrl: string;
  date: string;
  content: string;
}

export function getCommentsBySlug(slug: string): SiteComment[] {
  const file = path.join(COMMENTS_DIR, `${slug}.json`);
  if (!fs.existsSync(file)) return [];
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as SiteComment[];
  } catch {
    return [];
  }
}
