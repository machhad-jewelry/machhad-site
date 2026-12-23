import React, { useEffect, useState } from "react";
import { sized, srcSetOf } from "./img";

// صورة بحجم مناسب للشاشة، مع رجوع تلقائي: المصغّرة ← الأصلية ← fallback
export function Pic({ src, fallback, alt = "", widths = [320, 480, 640], sizes = "100vw", eager = false, className, style, onFail }) {
  const [stage, setStage] = useState(0);
  useEffect(() => setStage(0), [src]);
  const chain = [sized(src, widths[Math.min(1, widths.length - 1)]), src?.startsWith?.("/api/") ? null : src, fallback].filter(Boolean);
  const uniq = [...new Set(chain)];
  const cur = uniq[stage];
  if (!cur) return null;
  return (
    <img src={cur} srcSet={stage === 0 ? srcSetOf(src, widths) : undefined} sizes={stage === 0 ? sizes : undefined}
      alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" fetchpriority={eager ? "high" : undefined}
      className={className} style={style}
      onError={() => { if (stage + 1 >= uniq.length) onFail?.(); setStage((s) => s + 1); }} />
  );
}
