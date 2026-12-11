// 文章列表：按页读取本地 MDX 元数据，并渲染卡片与分页。
import Link from "next/link";
import PostCard from "./PostCard";
import Pagination from "./Pagination";
import { getAllPosts, paginate } from "@/lib/posts";

export default function PostList({ page }: { page: number }) {
  const result = paginate(getAllPosts(), page);

  return (
    <>
      {result.items.length === 0 ? (
        <p className="muted">暂时没有文章。</p>
      ) : (
        <div className="post-list">
          {result.items.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      )}
      <Pagination currentPage={result.currentPage} totalPages={result.totalPages} basePath="/" />
      {result.totalPages > 1 && (
        <p className="muted page-summary">
          第 {result.currentPage} / {result.totalPages} 页，共 {result.totalItems} 篇文章 ·{" "}
          <Link href="/pages/archive">查看归档</Link>
        </p>
      )}
    </>
  );
}
