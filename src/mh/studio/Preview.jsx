// لوحة المعاينة: تنتظر خط الاسم ثم ترسم، وتبقي الرسمة السابقة ظاهرة إلى أن يجهز الجديد
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawDesign } from "./draw";
import { loadFonts } from "./fonts";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const keyOf = (r) => [r.text, r.css, r.piece.id, r.piece.base, r.shape.id, r.shape.d, r.shape.box, r.tone, r.setting?.id, r.stones && r.stone.id, r.size.id, r.thick, r.length, r.backdrop.id].join("|");

export function Preview({ r, zoom = 1, pan, label, animate, fit, lift, className, ...rest }) {
  const ref = useRef(null), last = useRef("");
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]));
    ro.observe(ref.current.parentElement);
    return () => ro.disconnect();
  }, []);
  const key = keyOf(r), px = pan?.[0] || 0, py = pan?.[1] || 0;
  useEffect(() => {
    if (!box || !box[0] || !box[1]) return;
    let off = false;
    loadFonts(r).then(() => requestAnimationFrame(() => {
      const c = ref.current;
      if (off || !c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(box[0] * dpr), h = Math.round(box[1] * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      drawDesign(c, r, { zoom, pan: [px * dpr, py * dpr], fit, lift });
      c.dataset.ready = "1";
      // انتقال ناعم عند تغيير شكل القطعة، وبدونه أثناء الكتابة
      const look = key.slice(r.text.length);
      if (animate && last.current && last.current !== look && !calm()) c.animate([{ opacity: 0.25, transform: "scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,.61,.36,1)" });
      last.current = look;
    }));
    return () => { off = true; };
  }, [key, zoom, px, py, box, fit]);
  return <canvas ref={ref} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={className} {...rest} />;
}
