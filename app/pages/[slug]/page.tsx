// 旧站其他页面的通用路由：Moments、友邻动态、读过的闲书、归档页等。
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Markdown from "@/components/Markdown";
import { getAllPageSlugs, getPageBySlug } from "@/lib/pages";
import { formatDate } from "@/lib/posts";

export const dynamicParams = false;

interface PageProps {
  params: { slug: string };
}

export function generateStaticParams() {
  return getAllPageSlugs().map((slug) => ({ slug }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  const page = getPageBySlug(params.slug);
  return {
    title: page?.title || params.slug,
    alternates: { canonical: `/pages/${params.slug}` },
  };
}

export default function StaticPageRoute({ params }: PageProps) {
  const page = getPageBySlug(params.slug);
  if (!page) notFound();

  return (
    <article>
      <header className="article-header">
        <h1 className="article-title">{page.title}</h1>
        <div className="post-meta">
          <time dateTime={page.date}>{formatDate(page.date)}</time>
        </div>
      </header>
      <Markdown content={page.content} />
    </article>
  );
}
