// Twikoo 配置：envId 填好才会启用新评论，未配置时页面只展示历史评论。
// 变量名必须以 NEXT_PUBLIC_ 开头，Next.js 才会在客户端 bundle 中内联。
export interface TwikooConfig {
  envId: string;
  region: string;
}

export function getTwikooConfig(): TwikooConfig | null {
  const envId = process.env.NEXT_PUBLIC_TWIKOO_ENV_ID?.trim() || "";
  const region = process.env.NEXT_PUBLIC_TWIKOO_REGION?.trim() || "";
  if (!envId) return null;
  return { envId, region };
}
