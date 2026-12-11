// 分页组件：首页使用 /page/2 形式，分类和标签页使用 /分类/page/2 形式。
import Link from "next/link";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  basePath?: string;
}

export default function Pagination({ currentPage, totalPages, basePath = "/" }: PaginationProps) {
  if (totalPages <= 1) return null;

  function hrefFor(page: number) {
    if (basePath === "/") return page === 1 ? "/" : `/page/${page}`;
    return page === 1 ? basePath : `${basePath}/page/${page}`;
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 2,
  );

  return (
    <nav className="pagination" aria-label="文章分页">
      {currentPage > 1 && <Link href={hrefFor(currentPage - 1)}>上一页</Link>}
      {pages.map((page, index) => (
        <span key={page} className="pagination-item">
          {index > 0 && page - pages[index - 1] > 1 && <span className="pagination-gap">…</span>}
          <Link
            href={hrefFor(page)}
            className={page === currentPage ? "pagination-current" : undefined}
            aria-current={page === currentPage ? "page" : undefined}
          >
            {page}
          </Link>
        </span>
      ))}
      {currentPage < totalPages && <Link href={hrefFor(currentPage + 1)}>下一页</Link>}
    </nav>
  );
}
