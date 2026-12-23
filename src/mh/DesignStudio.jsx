// استوديو مشهد للتصميم: معاينة حية ثابتة + ثماني خطوات تنتهي بملخص وطلب سعر
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, ImagePlus, MessageCircle, Check, Sparkles, Plus, Minus, Maximize2, Heart, Download, Columns2, ChevronLeft, ChevronRight, Trash2, Pencil } from "lucide-react";
import { supabase } from "../supabaseClient";
import { T, COUNTRIES, latinDigits } from "./strings";
import { S } from "./text";
import { W } from "./studio/words";
import { AUDIENCES, BACKDROPS, COLORS, DRAFT, SIZES, STONES, SYMBOLS, THICKNESS, buildCatalog, cannot, fontsFor, hasArabic, hasLatin, resolve, shapesFor } from "./studio/catalog";
import { Preview } from "./studio/Preview";
import { exportDesign, fitSize } from "./studio/draw";
import { loadFont, loadFonts } from "./studio/fonts";
import "./studio/studio.css";

const STEPS = ["who", "piece", "text", "font", "shape", "metal", "finish", "sum"];
const K_DRAFT = "mh_studio_draft", K_SAVED = "mh_studio_saved", MAX_SAVED = 8;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const same = (a, b) => JSON.stringify({ ...a, id: 0, touched: 0 }) === JSON.stringify({ ...b, id: 0, touched: 0 });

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
// يضبط ما يُكتب بحسب نوع الكتابة: حرف، حرفان، أو نص حر
export function fitText(kind, v) {
  const s = latinDigits(v).replace(/[\u0000-\u001F]/g, " ");
  if (kind === "one" || kind === "two") {
    const l = [...s.replace(/[\s\u064B-\u0652♥★∞]/g, "")];
    return kind === "one" ? l.slice(-1).join("") : l.slice(0, 2).join(" ");
  }
  return s.slice(0, W.kinds[kind].max);
}

const Card = ({ on, onClick, children, badge, className = "", label }) => (
  <button type="button" className={"ds-card " + className} aria-pressed={on} aria-label={label} onClick={onClick}>
    {children}{badge && <em>{badge}</em>}{on && <i className="ds-tick"><Check size={14} strokeWidth={3} /></i>}
  </button>
);
const Group = ({ title, children, aside }) => <fieldset className="ds-group"><legend>{title}{aside && <small>{aside}</small>}</legend>{children}</fieldset>;
const Chips = ({ value, items, onPick }) => <div className="ds-chips">{items.map((o) => <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onPick(o.v)}>{o.sw && <i style={{ background: o.sw }} />}{o.l}{value === o.v && <Check size={13} strokeWidth={3} />}</button>)}</div>;

// بطاقة خط: تُحمَّل عند ظهورها، ومكتوبة بنص الزبون نفسه
function FontCard({ font, text, on, onPick, lang, badge }) {
  const ref = useRef(null), [st, setSt] = useState("wait");
  useEffect(() => {
    let off = false;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); loadFont(font, text).then((ok) => !off && setSt(ok ? "ok" : "bad")); }, { rootMargin: "300px" });
    io.observe(ref.current);
    return () => { off = true; io.disconnect(); };
  }, [font.family]);
  if (st === "bad") return null;
  return (
    <button ref={ref} type="button" className="ds-card ds-font" aria-pressed={on} data-font={font.id} onClick={onPick}>
      <b dir="auto" style={{ fontFamily: `'${font.family}', serif`, opacity: st === "ok" ? 1 : 0, fontSize: st === "ok" ? fitSize(text, font.family, (ref.current?.clientWidth || 200) - 36, 46) : 24 }}>{text}</b>
      <span>{font.name[lang]}</span>{badge && <em>{badge}</em>}{on && <i className="ds-tick"><Check size={14} strokeWidth={3} /></i>}
    </button>
  );
}

export function DesignStudio({ lang, profile, whatsapp, initialText = "", config, onClose, onAi }) {
  const cat = useMemo(() => buildCatalog(config), [config]);
  const [d, setD] = useState(() => { const x = { ...DRAFT, ...read(K_DRAFT, {}) }; return initialText ? { ...x, kind: "name", ...(initialText.length > 24 || /\s/.test(initialText) ? { kind: "phrase" } : {}), text: fitText("phrase", initialText) } : x; });
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(0);
  const [view, setView] = useState("edit"); // edit | mine | done
  const [saved, setSaved] = useState(() => read(K_SAVED, []));
  const [image, setImage] = useState("");
  const [info, setInfo] = useState({ name: profile?.name || "", phone: profile?.phone || "", country: COUNTRIES[0].id, notes: "" });
  const [zoom, setZoom] = useState(1), [pan, setPan] = useState([0, 0]);
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [note, setNote] = useState(""), [reqId, setReqId] = useState(null);
  const head = useRef(null), body = useRef(null), tabs = useRef(null), touch = useRef({ p: new Map() }), sending = useRef(false);

  const sample = W.empty[lang], r = useMemo(() => resolve(cat, d, sample), [cat, d, sample]);
  const set = (patch) => { setErr(""); setD((x) => ({ ...x, ...patch })); };
  const step_ = STEPS[step], isRef = r.shape.id === "custom";
  const text = d.text.trim();

  useEffect(() => { write(K_DRAFT, d); }, [d]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 2600); return () => clearTimeout(t); }, [note]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    body.current?.scrollTo({ top: 0 }); head.current?.focus({ preventScroll: true });
    const on = tabs.current?.querySelector('[aria-current="step"]');
    if (on) tabs.current.scrollTo({ left: on.offsetLeft - (tabs.current.clientWidth - on.clientWidth) / 2, behavior: "smooth" });
  }, [step, view]);

  const go = (n) => { const x = Math.max(0, Math.min(STEPS.length - 1, n)); setErr(""); setView("edit"); setStep(x); setSeen((s) => Math.max(s, x)); };
  const next = () => (step_ === "text" && !text ? setErr(W.needText[lang]) : go(step + 1));
  const zoomTo = (z) => { const v = Math.min(3, Math.max(0.6, z)); setZoom(v); if (v <= 1) setPan([0, 0]); };

  /* ---- سحب وتكبير المعاينة بالإصبع أو الفأرة ---- */
  const down = (e) => { const t = touch.current; t.p.set(e.pointerId, [e.clientX, e.clientY]); if (zoom > 1 || t.p.size > 1) e.currentTarget.setPointerCapture(e.pointerId); t.start = { zoom, pan, at: [e.clientX, e.clientY], gap: gapOf(t.p) }; };
  const gapOf = (p) => { const [a, b] = [...p.values()]; return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  const move = (e) => {
    const t = touch.current; if (!t.p.has(e.pointerId)) return;
    t.p.set(e.pointerId, [e.clientX, e.clientY]);
    if (t.p.size > 1 && t.start.gap) return zoomTo(t.start.zoom * (gapOf(t.p) / t.start.gap));
    if (zoom > 1) { const lim = 260 * zoom, c = (v) => Math.max(-lim, Math.min(lim, v)); setPan([c(t.start.pan[0] + e.clientX - t.start.at[0]), c(t.start.pan[1] + e.clientY - t.start.at[1])]); }
  };
  const up = (e) => { touch.current.p.delete(e.pointerId); };

  /* ---- الأوصاف ---- */
  const colorName = COLORS.find((c) => c.id === r.color.id).name[lang];
  const lenText = r.length ? `${r.length} ${W[r.piece.unit]?.[lang] || ""}` : "";
  const rows = [
    [W.who, AUDIENCES.find((a) => a.id === d.who)?.name[lang], "who"], [S.dsPiece, r.piece.name[lang], "piece"], [S.dsText, text, "text"],
    [S.dsFont, [r.fontAr, r.fontLa].filter(Boolean).map((f) => f.name[lang]).join(" + "), "font"], [W.steps.shape, r.shape.name[lang], "shape"],
    [W.metal, r.metal.name[lang], "metal"], [W.color, colorName, "metal"], r.setting && [W.setting, r.setting.name[lang], "finish"],
    [W.stones, d.stones ? r.stone.name[lang] : W.noStones[lang], "finish"], [W.size, `${r.size.name[lang]} (${W.about[lang]} ${r.size.mm} ${W.mm[lang]})`, "finish"], [W.thick, `${r.thick} ${W.mm[lang]}`, "finish"],
    lenText && [W.len[r.piece.base] || W.len.necklace, lenText, "finish"], image && [W.ref, W.attached[lang], "finish"],
  ].filter(Boolean);
  const label = `${r.piece.name[lang]}, ${r.text}, ${r.metal.name[lang]}, ${colorName}, ${r.shape.name[lang]}`;
  const summary = () => [`*${S.dsTitle[lang]}*${reqId ? ` · ${W.reqNo[lang]} ${reqId}` : ""}`, ...rows.map(([k, v]) => `${k[lang]}: ${v}`), info.notes.trim() && `${S.dsNotes[lang]}: ${info.notes.trim()}`, info.name.trim() && `${S.dsName[lang]}: ${info.name.trim()}`].filter(Boolean).join("\n");

  /* ---- الأفعال ---- */
  const save = () => {
    if (!text) { go(2); return setErr(W.needText[lang]); }
    if (saved.some((x) => same(x, d))) return setNote(W.already[lang]);
    if (saved.length >= MAX_SAVED) { setView("mine"); return setNote(W.savedFull[lang]); }
    const list = [{ ...d, id: Date.now() }, ...saved];
    if (!write(K_SAVED, list)) return setNote(W.saveBlocked[lang]);
    setSaved(list); setNote(W.saved[lang]);
  };
  const remove = (id) => { const l = saved.filter((x) => x.id !== id); setSaved(l); write(K_SAVED, l); };
  const download = async () => {
    setBusy("img");
    try {
      await loadFonts(r);
      const a = document.createElement("a");
      a.href = await exportDesign(r, { note: W.disclaimer[lang] }); a.download = "machhad-design.jpg";
      document.body.appendChild(a); a.click(); a.remove();
    } finally { setBusy(""); }
  };
  const pickImage = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try { setImage(await shrink(file)); setErr(""); } catch { setErr(S.dsBadImage[lang]); }
  };
  const send = async (e) => {
    e.preventDefault();
    if (sending.current) return;
    if (!text) return setErr(W.needText[lang]);
    if (isRef && !image) return setErr(W.needRef[lang]);
    if (!info.name.trim() || latinDigits(info.phone).replace(/\D/g, "").length < 7) return setErr(W.needInfo[lang]);
    sending.current = true; setBusy("send"); setErr("");
    let preview = "";
    try { await loadFonts(r); preview = await exportDesign(r, { size: 900, quality: 0.8, logo: false }); } catch { /* الطلب أهم من الصورة */ }
    const spec = { who: d.who, kind: d.kind, shape: r.shape.id, fontAr: r.fontAr?.id, fontLa: r.fontLa?.id, color: r.color.id, setting: r.setting?.id, stones: !!d.stones, stone: r.stone.id, size: r.size.id, mm: r.size.mm, thick: r.thick, length: r.length, unit: r.piece.unit, backdrop: r.backdrop.id, base: r.piece.base, names: { piece: r.piece.name.ar, shape: r.shape.name.ar, font: [r.fontAr, r.fontLa].filter(Boolean).map((f) => f.name.ar).join(" + ") } };
    const { data, error } = await supabase.rpc("submit_design_request", { p: { name: info.name.trim(), phone: latinDigits(info.phone), country: info.country, notes: info.notes.trim(), text, piece: r.piece.id, metal: r.metal.metal, purity: r.metal.purity, font: (r.fontAr || r.fontLa)?.id, image, preview, spec, lang } });
    sending.current = false; setBusy("");
    if (error) return setErr((/rate_limited/.test(error.message) ? S.dsLimited : S.dsFailed)[lang]);
    setReqId(data); setView("done");
  };
  const restart = () => { setD({ ...DRAFT, who: d.who }); setImage(""); setReqId(null); setView("edit"); setStep(0); setSeen(0); };

  const refPicker = image ? <div className="mh-ref"><img src={image} alt={W.ref[lang]} /><button type="button" onClick={() => setImage("")} aria-label={W.del[lang]}><X size={15} /></button></div>
    : <label className="mh-upload"><ImagePlus size={18} /> {S.dsImageAdd[lang]}<input type="file" accept="image/*" onChange={pickImage} /></label>;
  const Thumb = ({ patch }) => <span className="ds-thumb"><Preview r={resolve(cat, { ...d, ...patch, backdrop: "noir" }, sample)} fit={1.04} /></span>;
  const fontText = text || sample;
  const scripts = [hasArabic(fontText) && "ar", (hasLatin(fontText) || !hasArabic(fontText)) && "la"].filter(Boolean);
  const Back = lang === "ar" ? ChevronRight : ChevronLeft, Fwd = lang === "ar" ? ChevronLeft : ChevronRight;
  const waLink = whatsapp && <a className="mh-btn wa" target="_blank" rel="noopener noreferrer" onClick={(e) => { if (!text) { e.preventDefault(); return setErr(W.needText[lang]); } download(); }} href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(summary())}`}><MessageCircle size={17} /> {W.wa[lang]}</a>;

  const panel = {
    who: () => <>
      <div className="ds-grid two">{AUDIENCES.map((a) => <Card key={a.id} on={d.who === a.id} className="ds-who" onClick={() => set({ who: a.id, ...(d.touched ? {} : { fontAr: fontsFor(cat, "", a.id, "ar")[0]?.id, fontLa: fontsFor(cat, "", a.id, "la")[0]?.id }) })}><b>{a.name[lang]}</b></Card>)}</div>
      <Group title={W.ideas[lang]} aside={W.ideasHint[lang]}>
        <div className="ds-grid three">{cat.templates.filter((x) => x.show && x.for.includes(d.who)).map((x) => { const p = { piece: x.piece, shape: x.shape, metal: x.metal, color: x.color, fontAr: x.fontAr, fontLa: x.fontLa }; return <Card key={x.id} on={Object.keys(p).every((k) => d[k] === p[k])} onClick={() => set({ ...p, touched: 1 })}><Thumb patch={p} /><span>{x.name[lang]}</span></Card>; })}</div>
      </Group></>,
    piece: () => <div className="ds-grid three">{cat.pieces.filter((p) => p.show).map((p) => <Card key={p.id} on={r.piece.id === p.id} onClick={() => set({ piece: p.id })}><Thumb patch={{ piece: p.id }} /><span>{p.name[lang]}</span></Card>)}</div>,
    text: () => <>
      <Group title={W.kind[lang]}><Chips value={d.kind} items={Object.keys(W.kinds).map((v) => ({ v, l: W.kinds[v].n[lang] }))} onPick={(kind) => set({ kind, text: fitText(kind, d.text), ...(kind === "two" && r.shape.id === "none" ? { shape: "monogram" } : {}) })} /></Group>
      <label className="mh-field"><span>{W.textLabel[lang]}</span><input className="ds-text" dir="auto" autoComplete="off" value={d.text} onChange={(e) => set({ text: fitText(d.kind, e.target.value) })} placeholder={W.kinds[d.kind].ph[lang]} /></label>
      {!["one", "two"].includes(d.kind) && <Group title={W.addSymbol[lang]}><div className="ds-chips">{SYMBOLS.map((s) => <button key={s} type="button" onClick={() => set({ text: fitText(d.kind, `${d.text.trim()} ${s} `.trimStart()) })}><b aria-hidden="true">{s}</b> {W.symbols[s][lang]}</button>)}</div></Group>}
      <p className="ds-hint">{W.langs[lang]}</p></>,
    font: () => <><p className="ds-hint">{W.fontHint[lang]}</p>{scripts.map((sc) => { const key = sc === "ar" ? "fontAr" : "fontLa", cur = r[key]?.id; return (
      <Group key={sc} title={(sc === "ar" ? W.arFonts : W.laFonts)[lang]}><div className="ds-grid two">{fontsFor(cat, fontText, d.who, sc).map((f) => <FontCard key={f.id} font={f} text={fontText} lang={lang} on={cur === f.id} badge={f.for.includes(d.who) && W.suggested[lang]} onPick={() => set({ [key]: f.id, touched: 1 })} />)}</div></Group>); })}
      {cat.fonts.some((f) => f.show && cannot(f, fontText)) && <p className="ds-hint">{W.notFor[lang]} {cat.fonts.filter((f) => f.show && cannot(f, fontText)).map((f) => f.name[lang]).join(lang === "ar" ? "، " : ", ")}</p>}</>,
    shape: () => <>
      <div className="ds-grid three">{shapesFor(cat, d.who).map((s) => <Card key={s.id} on={r.shape.id === s.id} badge={s.for.includes(d.who) && s.id !== "none" && W.suggested[lang]} onClick={() => set({ shape: s.id })}>{s.id === "custom" ? <span className="ds-thumb ds-photo"><ImagePlus size={26} /></span> : <Thumb patch={{ shape: s.id, setting: s.id === "vertical" ? "bail" : d.setting }} />}<span>{s.name[lang]}</span></Card>)}</div>
      {r.shape.id === "monogram" && <p className="ds-hint">{W.monoHint[lang]}</p>}
      {isRef && <Group title={W.ref[lang]}><p className="ds-hint">{W.refHint[lang]}</p>{refPicker}</Group>}</>,
    metal: () => <>
      <Group title={W.metal[lang]}><div className="ds-grid two">{cat.metals.filter((m) => m.show).map((m) => { const x = resolve(cat, { ...d, metal: m.id }, sample); return <Card key={m.id} on={r.metal.id === m.id} className="ds-metal" onClick={() => set({ metal: m.id, color: x.color.id })}><i className="ds-swatch" style={{ background: `linear-gradient(135deg, ${x.tone[0]}, ${x.tone[1]} 25%, ${x.tone[2]} 55%, ${x.tone[3]})` }} /><b>{m.name[lang]}</b></Card>; })}</div></Group>
      <Group title={W.color[lang]}><div className="ds-grid two">{COLORS.filter((c) => r.metal.colors.includes(c.id)).map((c) => { const tone = resolve(cat, { ...d, color: c.id }, sample).tone; return <Card key={c.id} on={r.color.id === c.id} className="ds-metal" onClick={() => set({ color: c.id })}><i className="ds-swatch" style={{ background: `linear-gradient(135deg, ${tone[0]}, ${tone[1]} 25%, ${tone[2]} 55%, ${tone[3]})` }} /><b>{c.name[lang]}</b></Card>; })}</div></Group></>,
    finish: () => <>
      {r.settings.length > 1 && <Group title={W.setting[lang]}><div className="ds-grid two">{r.settings.map((s) => <Card key={s.id} on={r.setting?.id === s.id} onClick={() => set({ setting: s.id })}><Thumb patch={{ setting: s.id }} /><span>{s.name[lang]}</span></Card>)}</div></Group>}
      <Group title={W.stones[lang]}><Chips value={d.stones ? d.stone : ""} items={[{ v: "", l: W.noStones[lang] }, ...STONES.map((s) => ({ v: s.id, l: s.name[lang], sw: `radial-gradient(circle at 35% 30%, ${s.c.join(",")})` }))]} onPick={(v) => set(v ? { stones: true, stone: v } : { stones: false })} /></Group>
      <Group title={W.size[lang]}><Chips value={r.size.id} items={SIZES.map((s) => ({ v: s.id, l: `${s.name[lang]} · ${W.about[lang]} ${s.mm} ${W.mm[lang]}` }))} onPick={(size) => set({ size })} /></Group>
      <Group title={W.thick[lang]}><Chips value={r.thick} items={THICKNESS.map((v) => ({ v, l: `${v} ${W.mm[lang]}` }))} onPick={(thick) => set({ thick })} /></Group>
      {r.length && <Group title={(W.len[r.piece.base] || W.len.necklace)[lang]}><Chips value={r.length} items={r.piece.lengths.map((v) => ({ v, l: `${v} ${W[r.piece.unit][lang]}` }))} onPick={(length) => set({ length })} /></Group>}
      {!isRef && <Group title={S.dsImage[lang]}>{refPicker}</Group>}
      <label className="mh-field"><span>{W.notes[lang]}</span><textarea rows={3} maxLength={1000} value={info.notes} onChange={(e) => setInfo({ ...info, notes: e.target.value })} placeholder={W.notesPh[lang]} /></label></>,
    sum: () => <form className="ds-sum" onSubmit={send} noValidate>
      <dl>{rows.map(([k, v, s]) => <div key={k.en + s}><dt>{k[lang]}</dt><dd dir="auto">{v || "—"}</dd><button type="button" onClick={() => go(STEPS.indexOf(s))} aria-label={`${W.change[lang]}: ${k[lang]}`}><Pencil size={15} /></button></div>)}</dl>
      <div className="ds-row"><button type="button" className="mh-btn line" onClick={save}><Heart size={16} /> {W.save[lang]}</button><button type="button" className="mh-btn line" onClick={() => go(0)}><Pencil size={16} /> {W.edit[lang]}</button></div>
      <h3>{W.yourInfo[lang]}</h3>
      <div className="mh-two">
        <label className="mh-field"><span>{S.dsName[lang]}</span><input autoComplete="name" maxLength={120} value={info.name} onChange={(e) => { setErr(""); setInfo({ ...info, name: e.target.value }); }} /></label>
        <label className="mh-field"><span>{S.dsPhone[lang]}</span><input type="tel" dir="ltr" autoComplete="tel" maxLength={20} value={info.phone} onChange={(e) => { setErr(""); setInfo({ ...info, phone: e.target.value }); }} /></label>
      </div>
      <label className="mh-field"><span>{S.dsCountry[lang]}</span><select value={info.country} onChange={(e) => setInfo({ ...info, country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c[lang]}</option>)}</select></label>
      {err && <p className="mh-err" role="alert">{err}</p>}
      <button className="mh-btn dark" disabled={busy === "send"}>{busy === "send" ? S.dsSending[lang] : W.quote[lang]}</button>
      {waLink}{whatsapp && <p className="ds-hint">{W.waHint[lang]}</p>}
      <button type="button" className="mh-textlink" onClick={onAi}><Sparkles size={14} /> {S.dsAi[lang]}</button>
    </form>,
  };

  return (
    <div className="mh-sheet-back ds-back" onClick={onClose}>
      <div className="mh-sheet ds" role="dialog" aria-modal="true" aria-label={W.brand} data-view={view} onClick={(e) => e.stopPropagation()}>
        <header className="ds-top">
          <strong className="mh-latin" dir="ltr">{W.brand}</strong>
          <button type="button" className="ds-mine" onClick={() => setView(view === "mine" ? "edit" : "mine")} aria-pressed={view === "mine"}><Columns2 size={17} /> <span>{W.mine[lang]}</span>{saved.length > 0 && <b>{saved.length}</b>}</button>
          <button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button>
        </header>
        {view === "mine" ? (
          <div className="ds-compare" ref={body}>
            <h2 ref={head} tabIndex={-1}>{W.compare[lang]}</h2>{saved.length < 2 && <p className="mh-lead">{W.compareHint[lang]}</p>}
            <div className="ds-cmp">{[...(saved.some((x) => same(x, d)) ? [] : [{ ...d, id: "now" }]), ...saved].map((x) => { const q = resolve(cat, x, sample), now = x.id === "now"; return (
              <article key={x.id} data-now={now || undefined}>
                <div className="ds-cmp-img"><Preview r={q} label={q.text} fit={1} /></div>
                <h3 dir="auto">{q.text}</h3>
                <p>{q.piece.name[lang]} · {q.shape.name[lang]}<br />{q.metal.name[lang]} · {q.color.name[lang]}<br />{(q.fontAr || q.fontLa)?.name[lang]} · {q.size.name[lang]}{x.stones ? ` · ${W.stones[lang]}` : ""}</p>
                {now ? <span className="ds-now">{W.current[lang]}</span> : <div className="ds-row"><button type="button" className="mh-btn dark" onClick={() => { const { id, ...rest } = x; setD(rest); setReqId(null); go(STEPS.length - 1); }}>{W.use[lang]}</button><button type="button" className="mh-x" onClick={() => remove(x.id)} aria-label={`${W.del[lang]}: ${q.text}`}><Trash2 size={17} /></button></div>}
              </article>); })}</div>
            <button type="button" className="mh-btn line" onClick={() => setView("edit")}>{W.backTo[lang]}</button>
          </div>
        ) : <div className="ds-main">
          <section className="ds-view" data-dark={r.backdrop.dark || undefined}>
            <div className="ds-stage" data-pan={zoom > 1 || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => zoomTo(zoom > 1 ? 1 : 2)}><Preview r={r} zoom={zoom} pan={pan} lift={0.03} label={label} animate /></div>
            <div className="ds-tools">
              <button type="button" onClick={() => zoomTo(zoom + 0.35)} disabled={zoom >= 3} aria-label={W.zoomIn[lang]}><Plus size={18} /></button>
              <button type="button" onClick={() => zoomTo(zoom - 0.35)} disabled={zoom <= 0.6} aria-label={W.zoomOut[lang]}><Minus size={18} /></button>
              {(zoom !== 1 || pan[0] || pan[1]) ? <button type="button" onClick={() => zoomTo(1)} aria-label={W.zoomReset[lang]}><Maximize2 size={16} /></button> : null}
            </div>
            <div className="ds-acts">
              <button type="button" onClick={save} aria-label={W.save[lang]} title={W.save[lang]}><Heart size={18} fill={saved.some((x) => same(x, d)) ? "currentColor" : "none"} /></button>
              <button type="button" onClick={download} disabled={busy === "img"} aria-label={W.download[lang]} title={W.download[lang]}><Download size={18} /></button>
            </div>
            <div className="ds-foot">
              <div className="ds-bgs" role="group" aria-label={W.backdrop[lang]}>{BACKDROPS.map((b) => <button key={b.id} type="button" aria-pressed={r.backdrop.id === b.id} aria-label={b.name[lang]} title={b.name[lang]} onClick={() => set({ backdrop: b.id })}><i style={{ background: `linear-gradient(135deg, ${b.c[0]}, ${b.c[1]})` }} /></button>)}</div>
              <small>{W.disclaimer[lang]}</small>
            </div>
            {note && <p className="ds-note" role="status">{note}</p>}
          </section>
          {view === "done" ? (
            <div className="mh-studio-done ds-done" ref={body}>
              <span><Check size={26} /></span><h2 ref={head} tabIndex={-1}>{S.dsDone[lang]}</h2>
              <p className="ds-req">{W.reqNo[lang]}: <b>{reqId}</b></p><p>{S.dsDoneText[lang]}</p>
              {waLink}<button className="mh-btn line" onClick={restart}>{W.another[lang]}</button><button className="mh-btn dark" onClick={onClose}>{T.backToShop[lang]}</button>
            </div>
          ) : (
            <div className="ds-panel">
              <nav className="ds-steps" ref={tabs} aria-label={W.step[lang]}>{STEPS.map((s, i) => <button key={s} type="button" aria-current={i === step ? "step" : undefined} data-done={i < seen && i !== step || undefined} onClick={() => (i > 2 && !text ? (go(2), setErr(W.needText[lang])) : go(i))}><i>{i < seen && i !== step ? <Check size={13} strokeWidth={3} /> : i + 1}</i>{W.steps[s][lang]}</button>)}</nav>
              <div className="ds-body" ref={body}><div className="ds-in" key={step_}><h2 ref={head} tabIndex={-1}>{W.titles[step_][lang]}</h2>{panel[step_]()}{err && step_ !== "sum" && <p className="mh-err" role="alert">{err}</p>}</div></div>
              {step_ !== "sum" && <div className="ds-nav">{step > 0 && <button type="button" className="mh-btn line" onClick={() => go(step - 1)}><Back size={17} /> {W.back[lang]}</button>}<button type="button" className="mh-btn dark" onClick={next}>{(step === STEPS.length - 2 ? W.toSum : W.next)[lang]} <Fwd size={17} /></button></div>}
            </div>
          )}
        </div>}
      </div>
    </div>
  );
}
