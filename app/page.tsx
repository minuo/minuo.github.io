// 首页：站点介绍 + 第一页文章列表。
import type { Metadata } from "next";
import PostList from "@/components/PostList";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <h1>{siteConfig.title}</h1>
        <p className="muted">{siteConfig.description}</p>
      </section>
      <PostList page={1} />
    </>
  );
}
