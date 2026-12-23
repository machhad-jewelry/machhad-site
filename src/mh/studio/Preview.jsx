// لوحة المعاينة: تنتظر خط الاسم ثم ترسم، وتبقي الرسمة السابقة ظاهرة إلى أن يجهز الجديد
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawDesign } from "./draw";
import { loadFonts } from "./fonts";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const lookOf = (r) => JSON.stringify([r.css, r.piece.id, r.base, r.shape.id, r.shape.d, r.shape.box, r.tech, r.enamel?.id, r.tone, r.chainTone, r.setting?.id, r.link?.id, r.link?.style, r.link?.color, r.adjust, r.stoneMode, r.stone.id, r.stone.c, r.stoneCount, r.stoneSize, r.thick, r.weight, r.lines, r.length, r.sign.ch, r.backdrop.id, r.limits]);
const liveOf = (r) => JSON.stringify([r.text, r.back, r.names, r.sep, r.mm, r.tsize, r.ratio, r.decor.map((q) => [q.t, q.x, q.y, q.s, q.gem, q.at])]);

// lazy: بطاقات القوالب لا تُرسم قبل أن تقترب من الشاشة
export function Preview({ r, zoom = 1, pan, label, animate, fit, lift, back, lazy, onInfo, className, ...rest }) {
  const ref = useRef(null), last = useRef("");
  const [box, setBox] = useState(null), [near, setNear] = useState(!lazy);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]));
    ro.observe(ref.current.parentElement);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (near) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); setNear(true); } }, { rootMargin: "240px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  const look = lookOf(r) + !!back, live = liveOf(r), px = pan?.[0] || 0, py = pan?.[1] || 0;
  useEffect(() => {
    if (!near || !box || !box[0] || !box[1]) return;
    let off = false;
    loadFonts(r).then(() => requestAnimationFrame(() => {
      const c = ref.current;
      if (off || !c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(box[0] * dpr), h = Math.round(box[1] * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const res = drawDesign(c, r, { zoom, pan: [px * dpr, py * dpr], fit, lift, back });
      c.dataset.ready = "1";
      onInfo?.({ ...res.info, hits: res.hits.map((q) => [q[0], q[1] / dpr, q[2] / dpr, q[3] / dpr]), px: res.px.map((v) => v / dpr) });
      // انتقال ناعم عند تغيير شكل القطعة، وبدونه أثناء الكتابة
      if (animate && last.current && last.current !== look && !calm()) c.animate([{ opacity: 0.25, transform: "scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,.61,.36,1)" });
      last.current = look;
    }));
    return () => { off = true; };
  }, [look, live, zoom, px, py, box, fit, near]);
  return <canvas ref={ref} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={className} {...rest} />;
}
