// 标签筛选页的后续分页：/标签名/page/2
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import { getAllTags, getPostsByTag, paginate } from "@/lib/posts";

export const dynamicParams = false;

interface PageProps {
  params: { tag: string; page: string };
}

export function generateStaticParams() {
  const params: PageProps["params"][] = [];
  for (const tag of getAllTags()) {
    const totalPages = paginate(getPostsByTag(tag.name), 1).totalPages;
    for (let page = 2; page <= totalPages; page += 1) {
      params.push({ tag: tag.name, page: String(page) });
    }
  }
  return params;
}

export function generateMetadata({ params }: PageProps): Metadata {
  return {
    title: `标签：${params.tag} · 第 ${params.page} 页`,
    alternates: { canonical: `/tags/${encodeURIComponent(params.tag)}/page/${params.page}` },
  };
}

export default function TagPaginationPage({ params }: PageProps) {
  const page = Number(params.page);
  if (!Number.isInteger(page) || page < 2) notFound();
  if (!getAllTags().some((tag) => tag.name === params.tag)) notFound();

  const result = paginate(getPostsByTag(params.tag), page);
  if (page > result.totalPages) notFound();

  return (
    <>
      <section className="hero">
        <h1>标签：{params.tag} · 第 {page} 页</h1>
        <p className="muted">共 {result.totalItems} 篇文章</p>
      </section>
      <div className="post-list">
        {result.items.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
      <Pagination
        currentPage={result.currentPage}
        totalPages={result.totalPages}
        basePath={`/tags/${encodeURIComponent(params.tag)}`}
      />
    </>
  );
}
