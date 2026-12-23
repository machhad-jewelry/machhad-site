import React, { useEffect, useState } from "react";
import { X, ImagePlus, MessageCircle, Check, Sparkles } from "lucide-react";
import { supabase } from "../supabaseClient";
import { T, COUNTRIES } from "./strings";
import { S } from "./text";

const PIECES = ["necklace", "ring", "bracelet", "earrings", "other"];
export const LETTERING = [
  { id: "ruqaa", css: "'Aref Ruqaa', serif", name: { ar: "رقعة", en: "Ruqaa", fr: "Ruqaa" }, ar: true },
  { id: "naskh", css: "'Amiri', serif", name: { ar: "نسخ", en: "Naskh", fr: "Naskh" }, ar: true },
  { id: "kufi", css: "'Reem Kufi', sans-serif", name: { ar: "كوفي", en: "Kufi", fr: "Koufi" }, ar: true },
  { id: "persian", css: "'Lateef', serif", name: { ar: "فارسي ناعم", en: "Soft Persian", fr: "Persan doux" }, ar: true },
  { id: "modern", css: "'Alexandria', sans-serif", name: { ar: "حديث", en: "Modern", fr: "Moderne" }, ar: true, la: true },
  { id: "script", css: "'Great Vibes', cursive", name: { ar: "لاتيني متصل", en: "Script", fr: "Anglaise" }, la: true },
  { id: "serif", css: "'Cormorant Garamond', serif", name: { ar: "لاتيني كلاسيكي", en: "Classic", fr: "Classique" }, la: true },
];

// يقرأ الصورة ويصغّرها حتى تبقى خفيفة على الإرسال (أقل من ~650KB)
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [dim, q] of [[1200, 0.8], [900, 0.7], [640, 0.6]]) {
    const k = Math.min(1, dim / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const d = c.toDataURL("image/jpeg", q);
    if (d.length < 880000) return d;
  }
  throw new Error("too big");
}

export function DesignStudio({ lang, profile, whatsapp, initialText = "", onClose, onAi }) {
  const [f, setF] = useState({ text: initialText, piece: "necklace", metal: "gold", purity: "18", font: "ruqaa", notes: "", image: "", name: profile?.name || "", phone: profile?.phone || "", country: COUNTRIES[0].id });
  const [state, setState] = useState("idle"); // idle | sending | done
  const [err, setErr] = useState("");
  const set = (patch) => { setErr(""); setF((x) => ({ ...x, ...patch })); };

  // خطوط المعاينة الإضافية تُحمَّل فقط عند فتح هذه النافذة
  useEffect(() => {
    if (document.getElementById("mh-lettering")) return;
    const l = document.createElement("link");
    l.id = "mh-lettering"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Alexandria:wght@400&family=Amiri:wght@400&family=Great+Vibes&family=Lateef&family=Reem+Kufi&display=swap";
    document.head.appendChild(l);
  }, []);

  const hasAr = /[\u0600-\u06FF]/.test(f.text) || (!f.text && lang === "ar");
  const fonts = LETTERING.filter((x) => (hasAr ? x.ar : x.la));
  const font = fonts.find((x) => x.id === f.font) || fonts[0];
  const purities = f.metal === "gold" ? ["18", "21", "22", "24"] : ["925", "999"];
  const sample = f.text.trim() || (lang === "ar" ? "مشهد" : "Machhad");
  const valid = f.text.trim() && f.name.trim() && f.phone.replace(/\D/g, "").length >= 7;

  const summary = () => [S.dsTitle[lang], `${S.dsText[lang]}: ${f.text.trim()}`, `${S.dsPiece[lang]}: ${S.pieces[f.piece][lang]}`, `${S.metal[lang]}: ${S[f.metal][lang]} ${f.purity}`, `${S.dsFont[lang]}: ${font.name[lang]}`, f.notes.trim() && `${S.dsNotes[lang]}: ${f.notes.trim()}`, `${S.dsName[lang]}: ${f.name.trim()}`].filter(Boolean).join("\n");

  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { set({ image: await shrink(file) }); } catch { setErr(S.dsBadImage[lang]); }
  };
  const send = async (e) => {
    e.preventDefault();
    if (state === "sending") return;
    if (!valid) return setErr(S.dsMissing[lang]);
    setState("sending");
    const { error } = await supabase.rpc("submit_design_request", { p: { ...f, text: f.text.trim(), font: font.id, lang } });
    if (error) { setState("idle"); return setErr((/rate_limited/.test(error.message) ? S.dsLimited : S.dsFailed)[lang]); }
    setState("done");
  };

  const chips = (k, opts, label) => (
    <fieldset><legend>{label}</legend><div className="mh-chips">
      {opts.map((o) => <button type="button" key={o.v} aria-pressed={(k === "font" ? font.id : f[k]) === o.v} style={o.css ? { fontFamily: o.css, fontSize: 18, lineHeight: 1.4 } : undefined} onClick={() => set({ [k]: o.v, ...(k === "metal" ? { purity: o.v === "gold" ? "18" : "925" } : {}) })}>{o.l}</button>)}
    </div></fieldset>
  );

  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet mh-studio" role="dialog" aria-modal="true" aria-label={S.dsTitle[lang]} onClick={(e) => e.stopPropagation()}>
        <button className="mh-x float" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button>
        <div className="mh-studio-view" data-metal={f.metal}>
          <div className={"mh-piece " + f.piece}><span dir="auto" style={{ fontFamily: font.css, fontSize: `clamp(30px, ${Math.max(7, 17 - sample.length * 0.5)}cqw, 96px)` }}>{sample}</span></div>
          <small>{S.dsPreview[lang]}</small>
        </div>
        {state === "done" ? (
          <div className="mh-studio-done">
            <span><Check size={26} /></span><h2>{S.dsDone[lang]}</h2><p>{S.dsDoneText[lang]}</p>
            <button className="mh-btn dark" onClick={onClose}>{T.backToShop[lang]}</button>
          </div>
        ) : (
          <form className="mh-filters mh-studio-form" onSubmit={send} noValidate>
            <h2>{S.dsTitle[lang]}</h2><p className="mh-lead">{S.dsIntro[lang]}</p>
            <label className="mh-field"><span>{S.dsText[lang]}</span><input dir="auto" value={f.text} maxLength={60} onChange={(e) => set({ text: e.target.value })} placeholder={T.customDesignTextPlaceholder[lang]} /></label>
            {chips("piece", PIECES.map((v) => ({ v, l: S.pieces[v][lang] })), S.dsPiece[lang])}
            {chips("metal", ["gold", "silver"].map((v) => ({ v, l: S[v][lang] })), S.metal[lang])}
            {chips("purity", purities.map((v) => ({ v, l: v })), S.dsPurity[lang])}
            {chips("font", fonts.map((x) => ({ v: x.id, l: x.name[lang], css: x.css })), S.dsFont[lang])}
            <div className="mh-field"><span>{S.dsImage[lang]}</span>
              {f.image ? <div className="mh-ref"><img src={f.image} alt="" /><button type="button" onClick={() => set({ image: "" })} aria-label={T.close[lang]}><X size={15} /></button></div>
                : <label className="mh-upload"><ImagePlus size={18} /> {S.dsImageAdd[lang]}<input type="file" accept="image/*" onChange={pickImage} /></label>}
            </div>
            <label className="mh-field"><span>{S.dsNotes[lang]}</span><textarea rows={2} maxLength={1000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder={S.dsNotesPh[lang]} /></label>
            <div className="mh-two">
              <label className="mh-field"><span>{S.dsName[lang]}</span><input autoComplete="name" maxLength={120} value={f.name} onChange={(e) => set({ name: e.target.value })} /></label>
              <label className="mh-field"><span>{S.dsPhone[lang]}</span><input type="tel" dir="ltr" autoComplete="tel" maxLength={20} value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
            </div>
            <label className="mh-field"><span>{S.dsCountry[lang]}</span><select value={f.country} onChange={(e) => set({ country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c[lang]}</option>)}</select></label>
            {err && <p className="mh-err" role="alert">{err}</p>}
            <button className="mh-btn dark" disabled={state === "sending"}>{(state === "sending" ? S.dsSending : S.dsSend)[lang]}</button>
            {whatsapp && <a className="mh-btn wa" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(summary())}`}><MessageCircle size={17} /> {S.dsWa[lang]}</a>}
            <button type="button" className="mh-textlink" onClick={onAi}><Sparkles size={14} /> {S.dsAi[lang]}</button>
          </form>
        )}
      </div>
    </div>
  );
}
