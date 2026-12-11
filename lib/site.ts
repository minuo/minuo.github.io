// 站点级配置：所有页面共用，SEO 也依赖这里的地址与文案。
// 部署到 GitHub Pages 时由环境变量注入实际域名，本地默认沿用 minuo.org。
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://minuo.org").replace(/\/$/, "");

export const siteConfig = {
  title: "米诺的后花园",
  description: "书写一段蜂花成蜜的往事……",
  url: siteUrl,
  author: "米诺",
  locale: "zh-CN",
  postsPerPage: 10,
} as const;

export type SiteConfig = typeof siteConfig;
