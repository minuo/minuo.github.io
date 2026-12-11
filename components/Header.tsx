// 顶部导航：使用 App Router 的 Link 做客户端跳转。
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="site-title">
          米诺的后花园
        </Link>
        <nav className="site-nav" aria-label="主导航">
          <Link href="/">首页</Link>
          <Link href="/tags">标签</Link>
          <Link href="/categories">分类</Link>
          <Link href="/about">关于</Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
