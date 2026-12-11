// 页脚：展示站点信息和订阅入口。
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <span>© {new Date().getFullYear()} 米诺的后花园</span>
        <Link href="/rss.xml">RSS 订阅</Link>
      </div>
    </footer>
  );
}
