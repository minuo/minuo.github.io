// 文章列表卡片：兼容有封面和没有封面的文章。
import Link from "next/link";
import type { BlogPostMeta } from "@/lib/posts";
import { formatDate } from "@/lib/posts";

export default function PostCard({ post }: { post: BlogPostMeta }) {
  return (
    <article className="post-card">
      <div className="post-card-body">
        <h2 className="post-card-title">
          <Link href={`/posts/${post.slug}`}>{post.title}</Link>
        </h2>
        <div className="post-meta">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <Link href={`/categories/${post.category}`}>{post.categoryName}</Link>
          <span>约 {post.readingTime} 分钟</span>
          {post.commentCount > 0 && <span>{post.commentCount} 条评论</span>}
        </div>
        <p className="post-excerpt">{post.excerpt}</p>
        {post.tags.length > 0 && (
          <div className="tag-list">
            {post.tags.map((tag) => (
              <Link key={tag} className="tag" href={`/tags/${encodeURIComponent(tag)}`}>
                # {tag}
              </Link>
            ))}
          </div>
        )}
      </div>
      {post.coverImage && (
        <Link href={`/posts/${post.slug}`} className="post-card-cover">
          {/* 图片已本地化，使用原生 img 即可，避免额外图片优化开销。 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.coverImage} alt={post.title} loading="lazy" />
        </Link>
      )}
    </article>
  );
}
