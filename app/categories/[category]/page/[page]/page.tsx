// 分类筛选页的后续分页：/分类slug/page/2
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import { getAllCategories, getPostsByCategory, paginate } from "@/lib/posts";

export const dynamicParams = false;

interface PageProps {
  params: { category: string; page: string };
}

export function generateStaticParams() {
  const params: PageProps["params"][] = [];
  for (const category of getAllCategories()) {
    const totalPages = paginate(getPostsByCategory(category.slug), 1).totalPages;
    for (let page = 2; page <= totalPages; page += 1) {
      params.push({ category: category.slug, page: String(page) });
    }
  }
  return params;
}

export function generateMetadata({ params }: PageProps): Metadata {
  return {
    title: `分类：${params.category} · 第 ${params.page} 页`,
    alternates: { canonical: `/categories/${params.category}/page/${params.page}` },
  };
}

export default function CategoryPaginationPage({ params }: PageProps) {
  const page = Number(params.page);
  if (!Number.isInteger(page) || page < 2) notFound();
  if (!getAllCategories().some((item) => item.slug === params.category)) notFound();

  const result = paginate(getPostsByCategory(params.category), page);
  if (page > result.totalPages) notFound();

  return (
    <>
      <section className="hero">
        <h1>分类：{params.category} · 第 {page} 页</h1>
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
        basePath={`/categories/${params.category}`}
      />
    </>
  );
}
