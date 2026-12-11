// 评论区：旧站历史评论静态展示，新评论走 Giscus（配置后自动出现）。
import Giscus from "./Giscus";
import type { SiteComment } from "@/lib/comments";

function formatCommentDate(date: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(date));
}

export default function Comments({ comments }: { comments: SiteComment[] }) {
  return (
    <section className="comments">
      <h2>评论（{comments.length}）</h2>
      {comments.length === 0 ? (
        <p className="muted">这篇文章还没有评论。</p>
      ) : (
        <ol className="comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment-item">
              <div className="comment-head">
                {comment.authorUrl ? (
                  <a href={comment.authorUrl} target="_blank" rel="noopener noreferrer">
                    {comment.author}
                  </a>
                ) : (
                  <strong>{comment.author}</strong>
                )}
                <time dateTime={comment.date}>{formatCommentDate(comment.date)}</time>
                {comment.parent > 0 && <span className="comment-reply">回复</span>}
              </div>
              <div className="comment-content">{comment.content}</div>
            </li>
          ))}
        </ol>
      )}
      <p className="muted comment-note">以上为旧站迁移保存的历史评论。</p>
      <div className="giscus-section">
        <h3>发表新评论</h3>
        <Giscus />
      </div>
    </section>
  );
}
