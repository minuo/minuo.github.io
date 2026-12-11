// 标签筛选页第一页：/标签名
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import { getAllTags, getPostsByTag, paginate } from "@/lib/posts";

export const dynamicParams = false;

interface PageProps {
  params: { tag: string };
}

export function generateStaticParams() {
  return getAllTags().map((tag) => ({ tag: tag.name }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  return {
    title: `标签：${params.tag}`,
    description: `标签「${params.tag}」下的全部文章。`,
    alternates: { canonical: `/tags/${encodeURIComponent(params.tag)}` },
  };
}

export default function TagPage({ params }: PageProps) {
  if (!getAllTags().some((tag) => tag.name === params.tag)) notFound();
  const result = paginate(getPostsByTag(params.tag), 1);
  const basePath = `/tags/${encodeURIComponent(params.tag)}`;

  return (
    <>
      <section className="hero">
        <h1>标签：{params.tag}</h1>
        <p className="muted">共 {result.totalItems} 篇文章</p>
      </section>
      <div className="post-list">
        {result.items.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
      <Pagination currentPage={1} totalPages={result.totalPages} basePath={basePath} />
    </>
  );
}
