"use client";

// Twikoo 评论：评论数据存在云端（腾讯云开发或私有部署），无需 GitHub 账号，国内访问快。
// 脚本走国内 CDN 镜像并锁定版本，深浅色由 Twikoo 读取 [data-theme=dark] 自动适配。
import { useEffect, useRef, useState } from "react";
import { getTwikooConfig } from "@/lib/twikoo";

declare global {
  interface Window {
    twikoo?: {
      init: (options: Record<string, unknown>) => Promise<unknown>;
    };
  }
}

// 主镜像失败时依次回退，避免单一 CDN 故障导致评论区空白。
const CDN_SOURCES = [
  "https://registry.npmmirror.com/twikoo/2.0.20/files/dist/twikoo.all.min.js",
  "https://s4.zstatic.net/npm/twikoo@2.0.20/dist/twikoo.all.min.js",
  "https://cdn.jsdelivr.net/npm/twikoo@2.0.20/dist/twikoo.all.min.js",
];

export default function Twikoo() {
  const config = getTwikooConfig();
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !config) return;

    let cancelled = false;
    let activeScript: HTMLScriptElement | null = null;

    const init = () => {
      if (cancelled || !window.twikoo) return;
      // envId 既接受腾讯云环境 ID，也接受私有部署的完整 API 地址。
      window.twikoo
        .init({
          envId: config.envId,
          el: container,
          lang: "zh-CN",
          ...(config.region ? { region: config.region } : {}),
        })
        .catch(() => setError(true));
    };

    const loadFrom = (index: number) => {
      if (cancelled || index >= CDN_SOURCES.length) {
        if (!cancelled) setError(true);
        return;
      }
      const script = document.createElement("script");
      script.src = CDN_SOURCES[index];
      script.async = true;
      activeScript = script;
      script.onload = init;
      script.onerror = () => {
        script.remove();
        loadFrom(index + 1);
      };
      document.head.appendChild(script);
    };

    if (window.twikoo) {
      init();
    } else {
      loadFrom(0);
    }

    return () => {
      cancelled = true;
      activeScript?.remove();
    };
  }, [config?.envId, config?.region]);

  if (!config) {
    return (
      <div className="twikoo-placeholder">
        <p className="muted">新评论功能即将开放，敬请期待。</p>
      </div>
    );
  }

  return (
    <>
      <div ref={containerRef} className="twikoo-container" />
      {error && <p className="muted twikoo-error">评论加载失败，请检查网络后刷新重试。</p>}
    </>
  );
}
