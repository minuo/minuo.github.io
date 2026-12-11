// 分类总览：旧站的 7 个分类独立成页，保留原有结构。
import type { Metadata } from "next";
import Link from "next/link";
import { getAllCategories } from "@/lib/posts";

export const metadata: Metadata = {
  title: "分类",
  description: "按分类浏览米诺的后花园的全部文章。",
  alternates: { canonical: "/categories" },
};

export default function CategoriesPage() {
  const categories = getAllCategories();

  return (
    <>
      <section className="hero">
        <h1>全部分类</h1>
        <p className="muted">共 {categories.length} 个分类</p>
      </section>
      <div className="chip-list">
        {categories.map((category) => (
          <Link key={category.slug} className="chip" href={`/categories/${category.slug}`}>
            {category.name}
            <span className="chip-count">{category.count}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
