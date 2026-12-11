/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 纯静态导出：产物在 out/ 目录，由 GitHub Pages 直接托管，不需要 Node 服务器。
  output: "export",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
