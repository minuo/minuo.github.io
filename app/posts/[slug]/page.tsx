// 文章详情：从本地 MDX 读取正文，静态渲染 Markdown、代码高亮与历史评论。
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "@/components/Markdown";
import Comments from "@/components/Comments";
import { formatDate, getAllPostSlugs, getAllPosts, getPostBySlug } from "@/lib/posts";
import { getCommentsBySlug } from "@/lib/comments";

export const dynamicParams = false;

interface PageProps {
  params: { slug: string };
}

export function generateStaticParams() {
  return getAllPostSlugs().map((slug) => ({ slug }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  const post = getPostBySlug(params.slug);
  if (!post) return { title: "文章未找到" };

  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/posts/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: `/posts/${post.slug}`,
      publishedTime: post.date,
      tags: post.tags,
      images: post.coverImage ? [post.coverImage] : ["/og-default.svg"],
    },
  };
}

export default function PostPage({ params }: PageProps) {
  const post = getPostBySlug(params.slug);
  if (!post) notFound();

  const comments = getCommentsBySlug(post.slug);
  const posts = getAllPosts();
  const index = posts.findIndex((item) => item.slug === post.slug);
  const newer = index > 0 ? posts[index - 1] : null;
  const older = index >= 0 && index < posts.length - 1 ? posts[index + 1] : null;

  return (
    <article>
      <header className="article-header">
        <h1 className="article-title">{post.title}</h1>
        <div className="post-meta">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <Link href={`/categories/${post.category}`}>{post.categoryName}</Link>
          <span>约 {post.readingTime} 分钟阅读</span>
          <span>{post.author}</span>
        </div>
        {post.tags.length > 0 && (
          <div className="tag-list" style={{ marginTop: "0.75rem" }}>
            {post.tags.map((tag) => (
              <Link key={tag} className="tag" href={`/tags/${encodeURIComponent(tag)}`}>
                # {tag}
              </Link>
            ))}
          </div>
        )}
      </header>

      {post.coverImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="article-cover" src={post.coverImage} alt={post.title} />
      )}

      <Markdown content={post.content} />

      {post.oldUrl && (
        <p className="muted" style={{ marginTop: "2rem", fontSize: "0.85rem" }}>
          原文链接：<a href={post.oldUrl}>{post.oldUrl}</a>
        </p>
      )}

      <nav className="article-nav" aria-label="相邻文章">
        {newer ? <Link href={`/posts/${newer.slug}`}>← {newer.title}</Link> : <span />}
        {older ? <Link href={`/posts/${older.slug}`}>{older.title} →</Link> : <span />}
      </nav>

      <Comments comments={comments} />
    </article>
  );
}
