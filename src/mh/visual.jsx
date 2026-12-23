import React, { useMemo, useState, useEffect, useRef } from "react";
import { THEME } from "./theme";

export function Gemstone({ color, size = 56 }) {
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <div
        style={{
          position: "absolute", inset: 0, margin: "auto", width: size * 0.6, height: size * 0.6,
          background: `linear-gradient(135deg, ${color} 0%, #ffffff55 30%, ${color} 60%, #00000055 100%)`,
          clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
          boxShadow: `0 0 18px ${color}66`,
        }}
      />
      <div
        style={{
          position: "absolute", top: "8%", left: "50%", width: size * 0.28, height: size * 0.2,
          transform: "translateX(-50%)",
          background: "linear-gradient(135deg, #ffffffbb, transparent)",
          clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
        }}
      />
    </div>
  );
}

export function BeadString({ color }) {
  const beads = new Array(7).fill(0);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      {beads.map((_, i) => {
        const t = i / (beads.length - 1);
        const shift = Math.sin(t * Math.PI) * 8;
        return (
          <div
            key={i}
            style={{
              width: 13, height: 13, borderRadius: "50%",
              background: `radial-gradient(circle at 30% 30%, #ffffffaa, ${color} 55%, #00000066)`,
              transform: `translateX(${shift}px)`,
              boxShadow: `0 0 6px ${color}88`,
            }}
          />
        );
      })}
    </div>
  );
}

// variant="thumbnail" (افتراضي): يعرض النسخة المصغّرة (أسرع تحميلًا)، مع fallback تلقائي للصورة
// الأصلية لأي منتج قديم ما إله نسخة مصغّرة بعد. variant="full": يعرض الصورة الأصلية كاملة الدقة
// دائمًا (صفحة تفاصيل المنتج والـ Lightbox فقط). autoPlay: يبدّل بين الصور تلقائيًا كل 3 ثوانٍ
// (بطاقات المنتجات فقط — لا يُفعَّل بجداول الإدارة ولا السلة)، متوقف مؤقتًا أثناء تمرير الماوس،
// ومتجاهل أي صورة مكررة بنفس المنتج. priority: تحميل فوري (eager) بدل lazy — للصورة الرئيسية فقط.
export function ProductVisual({ product, imageIndex = 0, variant = "thumbnail", autoPlay = false, priority = false }) {
  const isString = product.cat === "masabih" || product.cat === "bracelets";
  const images = product.images || [];
  const thumbs = product.thumbnails || [];
  // thumbnails هي المصدر الأساسي لتحديد "كم صورة عند هالصنف" و"فهرسة العرض" (أخف من images
  // وكافية لكل استخدامات البطاقات/الكاروسيلات) — images fallback فقط لصنف قديم استثنائي بدون
  // نسخ مصغّرة لأي سبب
  const countSource = thumbs.length > 0 ? thumbs : images;

  // فهارس الصور الفريدة فقط (بدون تكرار نفس الصورة الأصلية بالغلط) — تُستخدم فقط بوضع autoPlay
  const uniqueIndices = useMemo(() => {
    const seen = new Set();
    const idxs = [];
    countSource.forEach((src, i) => {
      if (src && !seen.has(src)) {
        seen.add(src);
        idxs.push(i);
      }
    });
    return idxs;
  }, [countSource]);

  const [autoPos, setAutoPos] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setAutoPos(0);
  }, [product.id]);

  useEffect(() => {
    if (!autoPlay || paused || uniqueIndices.length < 2) return;
    const id = setInterval(() => setAutoPos((p) => (p + 1) % uniqueIndices.length), 3000);
    return () => clearInterval(id);
  }, [autoPlay, paused, uniqueIndices.length]);

  const activeIndex = autoPlay
    ? uniqueIndices[autoPos] ?? 0
    : Math.min(imageIndex, Math.max(countSource.length - 1, 0));

  // بوضع "full": يفضّل الصورة كاملة الدقة، ويرجع للنسخة المصغّرة فقط كحماية احتياطية (مثلًا لو
  // فشل رفع الصورة الكاملة لـ Storage جزئيًا) — عمليًا الاثنتان متوفرتان فورًا اليوم لأن كل
  // الأعمدة تُجلب دفعة وحدة (روابط Storage خفيفة، راجع خطة الانتقال من base64)
  const src = variant === "full" ? (images[activeIndex] || thumbs[activeIndex] || null) : (thumbs[activeIndex] || images[activeIndex] || null);
  const hasPhoto = !!src && !imgError;

  useEffect(() => {
    setImgError(false);
  }, [src]);

  // انتقال متدرّج حقيقي بطبقتين ثابتتين بالـ DOM دائمًا (بدون تركيب/فك تركيب أي عنصر) — الطبقة
  // العلوية بحالة الراحة دائمًا شفافة (opacity 0) وتعرض نفس صورة الطبقة السفلية. الطبقة السفلية
  // تبقى معتّمة بالكامل طول الوقت فتغطّي خلفية الحاوية الفاتحة، فما في أي لحظة "وميض أبيض".
  // مهم: تغيير src وopacity بنفس اللحظة (نفس التصيير) كان يمنع انتقال CSS من الانطلاق فعليًا —
  // خطوتين بفاصل زمني بسيط: أول نغيّر محتوى الطبقة العلوية وهي لسا شفافة (بدون أي تغيّر مرئي)،
  // بعدين برسم منفصل نرفع شفافيتها لـ 1 فقط (تغيير وحيد)، فينطلق الانتقال بشكل مضمون.
  // يُفعَّل فقط بوضع autoPlay.
  const [bottomSrc, setBottomSrc] = useState(src);
  const [topSrc, setTopSrc] = useState(src);
  const [topOpacity, setTopOpacity] = useState(0);
  const prevSrcRef = useRef(src);
  const timersRef = useRef([]);

  useEffect(() => {
    if (src === prevSrcRef.current) return;
    prevSrcRef.current = src;
    timersRef.current.forEach(clearTimeout);
    if (!autoPlay) {
      setBottomSrc(src);
      setTopSrc(src);
      setTopOpacity(0);
      timersRef.current = [];
      return;
    }
    setTopSrc(src);
    setTopOpacity(0);
    const fadeInTimer = setTimeout(() => setTopOpacity(1), 50);
    const settleTimer = setTimeout(() => {
      setBottomSrc(src);
      setTopOpacity(0);
    }, 650);
    timersRef.current = [fadeInTimer, settleTimer];
  }, [src, autoPlay]);

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  return (
    <div
      onMouseEnter={autoPlay ? () => setPaused(true) : undefined}
      onMouseLeave={autoPlay ? () => setPaused(false) : undefined}
      style={{
        width: "100%", aspectRatio: "1/1", position: "relative", borderRadius: 2,
        background: "linear-gradient(160deg, #FBFAF8 0%, #EFEBE5 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {hasPhoto ? (
        <>
          <img
            src={bottomSrc}
            alt={product.name?.ar || ""}
            loading={priority ? "eager" : "lazy"}
            onError={() => setImgError(true)}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
          />
          {autoPlay && (
            <img
              src={topSrc}
              alt=""
              loading="eager"
              style={{
                position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
                opacity: topOpacity, transition: "opacity 0.6s ease",
              }}
            />
          )}
        </>
      ) : (
        <>
          <div style={{
            position: "absolute", top: "10%", left: "50%", width: "80%", height: "26%",
            transform: "translateX(-50%)", background: `radial-gradient(circle, ${THEME.goldSoft}22, transparent 70%)`,
          }} />
          {isString ? <BeadString color={product.color} /> : <Gemstone color={product.color} />}
        </>
      )}
    </div>
  );
}


// عرض تقييم بالنجوم (نسبة مئوية جزئية، ليست فقط نجوم كاملة) — طبقتان: نجوم فارغة بالخلفية، نجوم
// ذهبية ممتلئة فوقها مقصوصة بعرض يساوي (rating/5) — بدون أي مكتبة خارجية
export function StarRating({ value = 0, size = 13 }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  const Stars = ({ color }) => (
    <div style={{ display: "flex", gap: 1.5, color }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.6 6.6-.9z" />
        </svg>
      ))}
    </div>
  );
  return (
    <div style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
      <Stars color={THEME.surfaceLine} />
      <div style={{ position: "absolute", inset: 0, width: `${pct}%`, overflow: "hidden" }}>
        <Stars color={THEME.goldSoft} />
      </div>
    </div>
  );
}
