// 分类筛选页第一页：/分类slug
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import { getAllCategories, getPostsByCategory, paginate } from "@/lib/posts";

export const dynamicParams = false;

interface PageProps {
  params: { category: string };
}

export function generateStaticParams() {
  return getAllCategories().map((category) => ({ category: category.slug }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  const category = getAllCategories().find((item) => item.slug === params.category);
  return {
    title: `分类：${category?.name || params.category}`,
    description: `分类「${category?.name || params.category}」下的全部文章。`,
    alternates: { canonical: `/categories/${params.category}` },
  };
}

export default function CategoryPage({ params }: PageProps) {
  const category = getAllCategories().find((item) => item.slug === params.category);
  if (!category) notFound();

  const result = paginate(getPostsByCategory(params.category), 1);
  const basePath = `/categories/${params.category}`;

  return (
    <>
      <section className="hero">
        <h1>分类：{category.name}</h1>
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
