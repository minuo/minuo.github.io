// 404 页面：保持中文提示并给出返回首页入口。
import Link from "next/link";

export default function NotFound() {
  return (
    <section className="hero">
      <h1>页面未找到</h1>
      <p className="muted">这个地址不存在，或者文章还没有迁移过来。</p>
      <p>
        <Link href="/">返回首页</Link>
      </p>
    </section>
  );
}
