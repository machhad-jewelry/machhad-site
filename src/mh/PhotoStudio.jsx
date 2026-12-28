// تعديل صور المنتج بأسلوب المتجر (خلفية داكنة + مخمل أسود + الشعار): قبل/بعد، ولا يُستبدل شيء قبل الاعتماد ثم حفظ المنتج
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Sparkles, Check, RotateCcw, Upload } from "lucide-react";
import { supabase } from "../supabaseClient";
import { THEME } from "./theme";
import { latinDigits } from "./strings";

const t = (ar, en, fr) => ({ ar, en, fr });
const L = {
  title: t("تعديل الصور بالذكاء الاصطناعي", "AI photo editing", "Retouche photo par IA"),
  hint: t("قارن قبل الاعتماد: لون الحجر، الكتابة المنقوشة، وعدد الأحجار أو الحبات. الصورة الأصلية تبقى محفوظة، ولا يتغيّر المتجر قبل حفظ المنتج.", "Compare before approving: stone colour, engraving, and the number of stones or beads. The original photo is kept, and the shop doesn't change until you save the product.", "Comparez avant d'approuver : couleur de la pierre, gravure, nombre de pierres ou de perles. L'original est conservé et la boutique ne change qu'après l'enregistrement."),
  cost: t("كل ضغطة على «عدّل» تُحسب على رصيد Gemini.", "Each edit is charged to your Gemini account.", "Chaque retouche est facturée sur votre compte Gemini."),
  before: t("الأصلية", "Original", "Originale"), after: t("المعدّلة", "Edited", "Retouchée"),
  run: t("عدّل", "Edit", "Retoucher"), again: t("أعد المحاولة", "Try again", "Réessayer"), all: t("عدّل كل الصور", "Edit all photos", "Tout retoucher"),
  busy: t("جارٍ التعديل...", "Editing...", "Retouche..."), use: t("اعتمد هذه الصورة", "Use this photo", "Utiliser"), used: t("اعتُمدت", "Approved", "Approuvée"),
  restore: t("ارجع إلى الأصلية", "Back to original", "Revenir à l'originale"), done: t("تم", "Done", "Terminé"),
  size: t("المقاس المكتوب على الصورة (اتركه فارغًا لإخفائه)", "Size written on the photo (leave empty to hide)", "Taille affichée (vide pour masquer)"),
  upload: t("رفع صورة معدّلة", "Upload edited photo", "Importer une photo retouchée"),
  addMark: t("أضف الشعار والمقاس (أزل العلامة إن كانا على الصورة)", "Add logo and size (untick if the photo already has them)", "Ajouter le logo et la taille (décochez s'ils y sont déjà)"),
  errors: {
    bad_file: t("تعذّر فتح هذا الملف. اختر صورة JPG أو PNG أو WebP.", "Couldn't open this file. Choose a JPG, PNG or WebP photo.", "Fichier illisible. Choisissez une photo JPG, PNG ou WebP."),
    quota: t("رصيد Gemini لا يسمح بتعديل الصور. فعّل الفوترة في Google AI Studio ثم أعد المحاولة.", "Your Gemini account doesn't allow image editing. Turn on billing in Google AI Studio, then try again.", "Votre compte Gemini n'autorise pas la retouche. Activez la facturation dans Google AI Studio."),
    forbidden: t("حسابك لا يملك صلاحية تعديل المنتجات.", "Your account can't edit products.", "Votre compte ne peut pas modifier les produits."),
    no_image: t("لم تُرجع الخدمة صورة. أعد المحاولة.", "No image came back. Try again.", "Aucune image reçue. Réessayez."),
    other: t("تعذّر تعديل الصورة. أعد المحاولة بعد قليل.", "Couldn't edit the photo. Try again shortly.", "Échec de la retouche. Réessayez."),
  },
};
const W = 1080, H = 1350, GOLD = "#C9A45C";

// تُجلب كملف لا كرابط مباشر، وإلا يمنع المتصفح قراءة الصورة من canvas
async function loadImage(src) {
  const url = URL.createObjectURL(src instanceof Blob ? src : await (await fetch(src)).blob());
  try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
function toJpeg(img, max, quality) {
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}
const pair = (img) => ({ full: toJpeg(img, 2000, 0.92), thumbnail: toJpeg(img, 480, 0.82) });

let markFont;
const loadMarkFont = () => (markFont ||= new Promise((ok) => {
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&display=swap"; l.onload = l.onerror = ok;
  document.head.appendChild(l);
}).then(() => document.fonts.load("600 56px 'Cormorant Garamond'", "MACHHAD")).catch(() => {}));

// الشعار والمقاس نرسمهما نحن: نفس المكان واللون في كل الصور، وكتابة صحيحة دائمًا
async function brand(src, size) {
  const [img] = await Promise.all([loadImage(src), loadMarkFont(), document.fonts.load("500 34px 'IBM Plex Sans Arabic'", "مقاس").catch(() => {})]);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), k = Math.max(W / img.width, H / img.height);
  g.fillStyle = "#1b1b1e"; g.fillRect(0, 0, W, H);
  g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  // الماسة: عرضها 92 وارتفاعها 66
  g.strokeStyle = g.fillStyle = GOLD; g.lineWidth = 2.6; g.lineJoin = "round";
  const p = (x, y) => [W / 2 + x, 58 + y];
  const line = (...pts) => { g.beginPath(); pts.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...p(...q))); g.stroke(); };
  line([-28, 0], [28, 0], [46, 21], [0, 66], [-46, 21], [-28, 0]); line([-46, 21], [46, 21]);
  line([-28, 0], [-17, 21], [0, 66], [17, 21], [28, 0]); line([-17, 21], [0, 0], [17, 21]);
  // تباعد الحروف يدويًا حتى يظهر بنفس الشكل في كل المتصفحات
  g.font = "600 56px 'Cormorant Garamond', Georgia, serif"; g.textBaseline = "alphabetic"; g.textAlign = "left";
  const word = [..."MACHHAD"], gap = 24, widths = word.map((ch) => g.measureText(ch).width);
  let x = (W - widths.reduce((a, b) => a + b, gap * (word.length - 1))) / 2;
  word.forEach((ch, i) => { g.fillText(ch, x, 184); x += widths[i] + gap; });
  if (size) { g.font = "500 34px 'IBM Plex Sans Arabic', sans-serif"; g.textAlign = "center"; g.direction = "rtl"; g.fillText(`مقاس ${size}`, W / 2, H - 58); }
  return pair(c);
}

export function PhotoStudio({ lang, photos, kind, defaultSize, onApply, onClose }) {
  // المصدر دائمًا الصورة الحقيقية الأصلية، حتى لا يُعدَّل فوق تعديل سابق
  const [rows, setRows] = useState(() => photos.map((p) => ({ src: p.original || p.image, state: "idle" })));
  const [size, setSize] = useState(defaultSize || "");
  const alive = useRef(true), dialog = useRef(null);
  useEffect(() => { alive.current = true; dialog.current?.focus(); return () => { alive.current = false; }; }, []);
  const patch = (i, v) => alive.current && setRows((r) => r.map((x, k) => (k === i ? { ...x, ...v } : x)));
  const busy = rows.some((r) => r.state === "busy");

  const run = async (i) => {
    patch(i, { state: "busy", error: null });
    try {
      const image = toJpeg(await loadImage(rows[i].src), 1536, 0.9);
      const { data, error } = await supabase.functions.invoke("enhance-photo", { body: { image, kind } });
      if (error || !data?.image) {
        const code = (await error?.context?.json?.().catch(() => null))?.error;
        patch(i, { state: "idle", error: L.errors[code] ? code : "other" });
        return code !== "quota" && code !== "forbidden";
      }
      patch(i, { state: "ready", raw: data.image, uploaded: false, mark: true, result: await brand(data.image, size.trim()) });
      return true;
    } catch { patch(i, { state: "idle", error: "other" }); return true; }
  };
  // صورة عُدّلت خارج الموقع. ملفاتنا الجاهزة بمقاس اللوحة نفسه (1080×1350) تحمل الشعار أصلًا فلا نكرّره
  const render = async (raw, mark) => (mark ? brand(raw, size.trim()) : pair(await loadImage(raw)));
  const upload = async (i, file) => {
    if (!file) return;
    patch(i, { state: "busy", error: null });
    try {
      const img = await loadImage(file), mark = !(img.width === W && img.height === H);
      patch(i, { state: "ready", raw: file, uploaded: true, mark, result: await render(file, mark) });
    } catch { patch(i, { state: "idle", raw: null, result: null, error: "bad_file" }); }
  };
  const toggleMark = async (i, mark) => { const result = await render(rows[i].raw, mark); patch(i, { mark, result }); };
  // واحدة تلو الأخرى، ونتوقف فورًا إن كان السبب الرصيد أو الصلاحية
  const runAll = async () => { for (let i = 0; i < rows.length; i++) if (alive.current && rows[i].state === "idle" && !(await run(i))) break; };
  const resize = async () => { // المقاس يُعاد رسمه على النتائج الجاهزة بلا توليد جديد
    for (let i = 0; i < rows.length; i++) if (rows[i].raw && rows[i].mark && rows[i].state === "ready") patch(i, { result: await brand(rows[i].raw, size.trim()) });
  };
  const restore = async (i) => {
    try { onApply(i, pair(await loadImage(rows[i].src)), false); patch(i, { state: "idle", raw: null, result: null, error: null }); } catch { patch(i, { error: "other" }); }
  };

  const btn = "px-4 py-2 rounded-lg text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50";
  const main = { background: THEME.gold, color: "#fff" }, line = { border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const frame = { aspectRatio: "4 / 5", background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}` };
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-3" style={{ background: "rgba(28,28,28,0.65)" }} dir={lang === "ar" ? "rtl" : "ltr"} onClick={(e) => e.stopPropagation()}>
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={L.title[lang]} className="rounded-lg max-w-3xl w-full max-h-[92vh] overflow-y-auto p-5" style={{ background: THEME.surface, color: THEME.ivory, outline: "none" }}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-medium">{L.title[lang]}</h2>
          <button type="button" aria-label={L.done[lang]} onClick={onClose} className="p-2"><X size={18} /></button>
        </div>
        <p className="text-sm mb-1" style={{ color: THEME.ivoryDim, lineHeight: 1.7 }}>{L.hint[lang]}</p>
        <p className="text-sm mb-4" style={{ color: THEME.ivoryDim }}>{L.cost[lang]}</p>
        <div className="flex flex-wrap items-end gap-3 mb-5">
          {kind === "ring" && <label className="text-xs" style={{ color: THEME.ivoryDim }}>{L.size[lang]}
            <input value={size} onChange={(e) => setSize(latinDigits(e.target.value).slice(0, 12))} onBlur={resize} className="block mt-1 w-28 px-3 py-2 rounded-lg text-sm" style={{ ...line, background: THEME.bgSoft }} />
          </label>}
          <button type="button" disabled={busy || !rows.some((r) => r.state === "idle")} onClick={runAll} className={btn} style={main}><Sparkles size={15} />{L.all[lang]}</button>
        </div>
        <div className="grid gap-6">
          {rows.map((r, i) => (
            <div key={i} className="pb-6" style={{ borderBottom: i < rows.length - 1 ? `1px solid ${THEME.surfaceLine}` : 0 }}>
              <div className="grid grid-cols-2 gap-3">
                {[[L.before, r.src], [L.after, r.result?.full]].map(([label, src]) => (
                  <figure key={label.en} className="m-0">
                    <div className="w-full flex items-center justify-center overflow-hidden rounded-lg" style={frame}>
                      {src ? <img src={src} alt={label[lang]} className="w-full h-full object-contain" /> : <span role="status" className="text-sm p-3 text-center" style={{ color: THEME.ivoryDim }}>{r.state === "busy" ? L.busy[lang] : "—"}</span>}
                    </div>
                    <figcaption className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>{label[lang]}</figcaption>
                  </figure>
                ))}
              </div>
              {r.error && <p role="alert" className="text-sm mt-2" style={{ color: "#A3271F" }}>{L.errors[r.error][lang]}</p>}
              {r.uploaded && r.state === "ready" && <label className="flex items-center gap-2 text-sm mt-3"><input type="checkbox" checked={r.mark} onChange={(e) => toggleMark(i, e.target.checked)} />{L.addMark[lang]}</label>}
              <div className="flex flex-wrap gap-2 mt-3">
                {r.state === "ready" && <button type="button" onClick={() => { onApply(i, r.result, true); patch(i, { state: "used" }); }} className={btn} style={main}><Check size={15} />{L.use[lang]}</button>}
                {r.state === "used" && <span className="text-sm inline-flex items-center gap-1 px-2" style={{ color: "#256B45" }}><Check size={15} />{L.used[lang]}</span>}
                <button type="button" disabled={busy} onClick={() => run(i)} className={btn} style={line}><Sparkles size={15} />{r.state === "busy" ? L.busy[lang] : r.result ? L.again[lang] : L.run[lang]}</button>
                <label className={btn + " focus-within:ring-2" + (busy ? " opacity-50" : " cursor-pointer")} style={line}><Upload size={15} />{L.upload[lang]}
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(e) => { const file = e.target.files[0]; e.target.value = ""; upload(i, file); }} />
                </label>
                {(r.state === "used" || photos[i].original) && <button type="button" disabled={busy} onClick={() => restore(i)} className={btn} style={line}><RotateCcw size={14} />{L.restore[lang]}</button>}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end"><button type="button" onClick={onClose} className={btn} style={main}>{L.done[lang]}</button></div>
      </div>
    </div>,
    document.body
  );
}
