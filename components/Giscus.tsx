"use client";

// Giscus 评论：用 GitHub Discussions 存新评论，不引入数据库。
// 主题跟随站点的深浅色切换，通过 postMessage 同步到 iframe。
import { useEffect, useRef } from "react";
import { getGiscusConfig } from "@/lib/giscus";

export default function Giscus() {
  const config = getGiscusConfig();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !config) return;

    const script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.setAttribute("data-repo", config.repo);
    script.setAttribute("data-repo-id", config.repoId);
    script.setAttribute("data-category", config.category);
    script.setAttribute("data-category-id", config.categoryId);
    script.setAttribute("data-mapping", "pathname");
    script.setAttribute("data-strict", "0");
    script.setAttribute("data-reactions-enabled", "1");
    script.setAttribute("data-emit-metadata", "0");
    script.setAttribute("data-input-position", "bottom");
    script.setAttribute("data-theme", "light");
    script.setAttribute("data-lang", "zh-CN");
    container.appendChild(script);

    const syncTheme = () => {
      const iframe = document.querySelector<HTMLIFrameElement>("iframe.giscus-frame");
      const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      iframe?.contentWindow?.postMessage({ giscus: { theme } }, "https://giscus.app");
    };
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // iframe 是异步加载的，前几次同步需要重试。
    const timers = [300, 1000, 2500].map((delay) => window.setTimeout(syncTheme, delay));

    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      script.remove();
    };
  }, [config?.repo, config?.repoId, config?.category, config?.categoryId]);

  if (!config) {
    return (
      <div className="giscus-placeholder">
        <p className="muted">新评论功能即将开放，敬请期待。</p>
      </div>
    );
  }

  return <div ref={containerRef} className="giscus-container" />;
}
