// 首页分页：/page/2、/page/3 …… 全部静态生成。
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostList from "@/components/PostList";
import { getAllPosts, paginate } from "@/lib/posts";

interface PageProps {
  params: { page: string };
}

export function generateStaticParams() {
  const totalPages = paginate(getAllPosts(), 1).totalPages;
  return Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => ({
    page: String(index + 2),
  }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  return {
    title: `第 ${params.page} 页`,
    alternates: { canonical: `/page/${params.page}` },
  };
}

export default function PaginatedHomePage({ params }: PageProps) {
  const page = Number(params.page);
  if (!Number.isInteger(page) || page < 2) notFound();

  const result = paginate(getAllPosts(), page);
  if (page > result.totalPages) notFound();

  return (
    <>
      <section className="hero">
        <h1>文章列表 · 第 {page} 页</h1>
        <p className="muted">共 {result.totalItems} 篇文章</p>
      </section>
      <PostList page={page} />
    </>
  );
}
