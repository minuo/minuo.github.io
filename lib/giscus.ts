// Giscus 配置：四项齐全才启用新评论，未配置时页面只展示历史评论。
// 变量名必须以 NEXT_PUBLIC_ 开头，Next.js 才会在客户端 bundle 中内联。
export interface GiscusConfig {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
}

export function getGiscusConfig(): GiscusConfig | null {
  const repo = process.env.NEXT_PUBLIC_GISCUS_REPO?.trim() || "";
  const repoId = process.env.NEXT_PUBLIC_GISCUS_REPO_ID?.trim() || "";
  const category = process.env.NEXT_PUBLIC_GISCUS_CATEGORY?.trim() || "";
  const categoryId = process.env.NEXT_PUBLIC_GISCUS_CATEGORY_ID?.trim() || "";
  if (!repo || !repoId || !category || !categoryId) return null;
  return { repo, repoId, category, categoryId };
}
