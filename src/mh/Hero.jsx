// صورة الواجهة المتجددة: من صور المنتجات المتوفرة نفسها، أو من القطع التي ثبّتها المشرف.
// الصورة التالية تُحمَّل مسبقًا كطبقة شفافة ولا يحصل التبديل إلا بعد اكتمالها، فلا تظهر شاشة فارغة.
// العدّ يتوقف لما تكون الواجهة خارج الشاشة أو التبويب مخفيًا.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Gemstone } from "./visual";
import { THEME } from "./theme";
import { S } from "./text";
import { sized } from "./img";
import { V } from "./variants";

const FADE_MS = 1600;
const MIN_WIDTH = 800; // صورة أضيق من ذلك تظهر ضبابية بهذا الحجم

function imagesOf(product) {
  const full = product.images || [], thumbs = product.thumbnails || [];
  return Array.from({ length: Math.max(full.length, thumbs.length) }, (_, i) => ({ src: full[i] || thumbs[i], thumb: thumbs[i] || null })).filter((im) => im.src);
}

// التصنيف الأقل ظهورًا أولًا (وغير الحالي)، ثم المنتج الأقل ظهورًا ضمنه مع تفضيل خامة مختلفة، ثم الصورة التالية له
function pickSlide(pool, current, shown, bad) {
  const usable = pool.map((product) => ({ product, imgs: imagesOf(product).filter((im) => !bad.has(im.src)) })).filter((x) => x.imgs.length > 0);
  let options = usable.filter((x) => x.product.id !== current?.id);
  if (!options.length) options = usable.map((x) => ({ ...x, imgs: x.imgs.filter((im) => im.src !== current?.src) })).filter((x) => x.imgs.length > 0);
  if (!options.length) return null;
  const countOf = (key) => shown.get(key) || 0;
  const least = (list, score) => { const min = Math.min(...list.map(score)); return list.filter((x) => score(x) === min); };
  const otherCats = options.filter((x) => x.product.cat !== current?.cat);
  if (otherCats.length) options = otherCats;
  options = least(options, (x) => countOf("cat:" + x.product.cat));
  options = least(options, (x) => countOf("id:" + x.product.id));
  const otherMat = options.filter((x) => x.product.mat?.ar !== current?.mat);
  if (otherMat.length) options = otherMat;
  const { product, imgs } = options[Math.floor(Math.random() * options.length)];
  return { id: product.id, cat: product.cat, mat: product.mat?.ar, ...imgs[countOf("id:" + product.id) % imgs.length] };
}

export function HeroRotator({ products, pinned, seconds, categories, lang, fmtPrice, onOpen }) {
  const pool = useMemo(() => {
    const ok = products.filter((p) => !p.hidden && p.stock > 0 && imagesOf(p).length > 0);
    const chosen = ok.filter((p) => pinned.includes(p.id));
    return chosen.length ? chosen : ok;
  }, [products, pinned]);
  const [layers, setLayers] = useState([]);
  const [activeSeq, setActiveSeq] = useState(0);
  const boxRef = useRef(null);
  const live = useRef({ seq: 0, current: null, next: null, nextReady: false, elapsed: 0, onScreen: true, shown: new Map(), bad: new Set(), cleanup: null });
  live.current.pool = pool;
  live.current.seconds = seconds;

  const create = () => {
    const r = live.current;
    const slide = pickSlide(r.pool, r.current, r.shown, r.bad);
    return slide ? { ...slide, seq: ++r.seq } : null;
  };
  const activate = (slide) => {
    const r = live.current;
    Object.assign(r, { current: slide, next: null, nextReady: false, elapsed: 0 });
    ["cat:" + slide.cat, "id:" + slide.id].forEach((k) => r.shown.set(k, (r.shown.get(k) || 0) + 1));
    setActiveSeq(slide.seq);
  };

  useEffect(() => {
    const r = live.current;
    if (r.current && pool.some((p) => p.id === r.current.id)) return;
    const first = create();
    if (!first) { r.current = null; r.next = null; setLayers([]); return; }
    clearTimeout(r.cleanup);
    setLayers([first]);
    activate(first);
  }, [pool]);

  useEffect(() => {
    if (!boxRef.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => { live.current.onScreen = entry.isIntersecting; });
    io.observe(boxRef.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const drop = (seq) => { const r = live.current; r.next = null; r.nextReady = false; setLayers((ls) => ls.filter((l) => l.seq !== seq)); };
    const id = setInterval(() => {
      const r = live.current;
      if (!r.current || !r.onScreen || document.hidden) return;
      r.elapsed += 1;
      if (r.next && !r.pool.some((p) => p.id === r.next.id)) drop(r.next.seq);
      if (!r.next && r.elapsed >= 10) {
        const next = create();
        if (!next) return;
        r.next = next; r.nextReady = false;
        setLayers((ls) => [...ls, next]);
      }
      if (r.next && r.nextReady && r.elapsed >= r.seconds) {
        const next = r.next;
        activate(next);
        clearTimeout(r.cleanup);
        r.cleanup = setTimeout(() => setLayers((ls) => ls.filter((l) => l.seq >= next.seq)), FADE_MS + 200);
      }
    }, 1000);
    return () => { clearInterval(id); clearTimeout(live.current.cleanup); };
  }, []);

  const reject = (layer) => {
    const r = live.current;
    r.bad.add(layer.src);
    if (r.next?.seq !== layer.seq) return;
    r.next = null; // الدورة التالية (بعد ثانية) تختار صورة غيرها
    setLayers((ls) => ls.filter((l) => l.seq !== layer.seq));
  };
  const onLoad = async (e, layer) => {
    const img = e.currentTarget, r = live.current;
    if (r.next?.seq === layer.seq && img.naturalWidth < MIN_WIDTH && r.pool.length - r.bad.size > 3) return reject(layer);
    try { await img.decode?.(); } catch { /* الصورة محمّلة، فك الترميز المسبق تحسين فقط */ }
    if (r.next?.seq === layer.seq) r.nextReady = true;
  };
  const onError = (e, layer) => {
    const img = e.currentTarget;
    if (img.dataset.raw !== "1" && !img.src.endsWith(layer.src)) { img.dataset.raw = "1"; img.src = layer.src; return; } // المصغّر متعطل: الأصلية
    img.style.visibility = "hidden";
    reject(layer);
  };

  const active = layers.find((l) => l.seq === activeSeq);
  const product = active && products.find((p) => p.id === active.id);
  const cat = product && categories.find((c) => c.id === product.cat)?.name?.[lang];
  const Arrow = lang === "ar" ? ChevronLeft : ChevronRight;
  return (
    <div className="mh-hero-media" ref={boxRef}>
      <div className="mh-cutbox" style={{ cursor: product ? "pointer" : undefined }} onClick={() => product && onOpen(product)}>
        {!product && <div className="mh-nophoto"><Gemstone size={64} color={THEME.gold} /></div>}
        {layers.map((l) => (
          <div key={l.seq} className="mh-hero-layer" data-active={l.seq === activeSeq}
            style={{ opacity: l.seq <= activeSeq ? 1 : 0, transition: `opacity ${FADE_MS}ms ease-in-out`, backgroundImage: l.thumb ? `url("${sized(l.thumb, 160)}")` : undefined }}>
            <img src={sized(l.src, 1280)} alt={l.seq === activeSeq ? product?.name?.[lang] || "" : ""} decoding="async" fetchpriority={l.seq === 1 ? "high" : undefined}
              onLoad={(e) => onLoad(e, l)} onError={(e) => onError(e, l)} />
          </div>
        ))}
      </div>
      {product && (
        <button className="mh-hero-tag" onClick={() => onOpen(product)}>
          <span key={activeSeq}>
            <small>{cat}</small><b>{product.name[lang]}</b>
            <em>{product.priceFrom ? `${V.from[lang]} ` : ""}{fmtPrice(product.price)}<span>{S.see[lang]} <Arrow size={15} /></span></em>
          </span>
        </button>
      )}
    </div>
  );
}

// العنوان يتبدّل بين عنوان الواجهة والعبارات التسويقية؛ كلها مكدّسة بنفس الخانة فلا يقفز المحتوى
export function HeroTitle({ phrases, eyebrow, seconds = 7 }) {
  const [i, setI] = useState(0);
  const key = phrases.join("|");
  useEffect(() => {
    setI(0);
    if (phrases.length < 2) return;
    const id = setInterval(() => { if (!document.hidden) setI((x) => (x + 1) % phrases.length); }, seconds * 1000);
    return () => clearInterval(id);
  }, [key, seconds]);
  return <h1>{phrases.map((p, k) => <span key={k} data-on={k === i} aria-hidden={k !== i}><small className="mh-eyebrow">{eyebrow}</small>{p}</span>)}</h1>;
}
