// 标签总览：按文章数从多到少展示全部标签。
import type { Metadata } from "next";
import Link from "next/link";
import { getAllTags } from "@/lib/posts";

export const metadata: Metadata = {
  title: "标签",
  description: "按标签浏览米诺的后花园的全部文章。",
  alternates: { canonical: "/tags" },
};

export default function TagsPage() {
  const tags = getAllTags();

  return (
    <>
      <section className="hero">
        <h1>全部标签</h1>
        <p className="muted">共 {tags.length} 个标签</p>
      </section>
      <div className="chip-list">
        {tags.map((tag) => (
          <Link key={tag.name} className="chip" href={`/tags/${encodeURIComponent(tag.name)}`}>
            {tag.name}
            <span className="chip-count">{tag.count}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
