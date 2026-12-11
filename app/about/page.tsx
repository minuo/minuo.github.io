// 关于页：直接复用旧站「关于」页面转出的本地 MDX。
import type { Metadata } from "next";
import Markdown from "@/components/Markdown";
import { getPageBySlug } from "@/lib/pages";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "关于",
  description: `关于「${siteConfig.title}」`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  const page = getPageBySlug("about");

  return (
    <>
      <section className="hero">
        <h1>关于</h1>
        <p className="muted">{siteConfig.description}</p>
      </section>
      {page ? (
        <Markdown content={page.content} />
      ) : (
        <p className="muted">关于内容尚未迁移完成。</p>
      )}
    </>
  );
}
