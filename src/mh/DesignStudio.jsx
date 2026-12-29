// استوديو مشهد للتصميم: معاينة حية ثابتة + خطوات تنتهي بملخص وطلب سعر.
// يعمل للزبون، وللمشرف أيضًا عند تعديل تصميم طلب موجود (admin)
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, ImagePlus, MessageCircle, Check, Sparkles, Plus, Minus, Maximize2, Heart, Download, Columns2, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Trash2, Pencil, Share2, FlipHorizontal2, TriangleAlert } from "lucide-react";
import { supabase } from "../supabaseClient";
import { T, COUNTRIES, latinDigits } from "./strings";
import { S } from "./text";
import { W } from "./studio/words";
import { AUDIENCES, COLORS, DRAFT, ENAMELS, HAND, STONE_TYPES, TEMPLATE_CATS, buildCatalog, cannot, cleanDesign, fontsFor, forWho, hasArabic, hasLatin, resolve, shapesFor } from "./studio/catalog";
import { INLINE, ZODIAC } from "./studio/symbols";
import { Preview } from "./studio/Preview";
import { exportDesign, fitSize } from "./studio/draw";
import { loadFont, loadFonts } from "./studio/fonts";
import { applyTemplate, describe, fitText, lenWord, packDesign, refNo, shareUrl } from "./studio/describe";
import "./studio/studio.css";

const STEPS = ["who", "piece", "ideas", "text", "font", "shape", "metal", "decor", "size", "sum"], TEXT_AT = STEPS.indexOf("text"), LAST = STEPS.length - 1;
const K_DRAFT = "mh_studio_draft", K_SAVED = "mh_studio_saved", K_REFS = "mh_studio_refs", MAX_SAVED = 8, MAX_REFS = 3, MAX_DECOR = 4;
const read = (k, d, box = localStorage) => { try { return JSON.parse(box.getItem(k)) || d; } catch { return d; } };
const write = (k, v, box = localStorage) => { try { box.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const same = (a, b) => JSON.stringify(packDesign(a)) === JSON.stringify(packDesign(b));
const LOOK = { women: "n1", men: "b3", girls: "a8", boys: "a9", unisex: "a1", couples: "l7" }; // صورة كل فئة

// يقرأ الصورة ويصغّرها حتى تبقى خفيفة على الإرسال
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [dim, q] of [[1200, 0.76], [960, 0.7], [720, 0.62], [520, 0.55]]) {
    const k = Math.min(1, dim / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = c.toDataURL("image/jpeg", q); if (d.length < 440000) return d;
  }
  throw new Error("too big");
}

const Tick = () => <i className="ds-tick"><Check size={14} strokeWidth={3} /></i>;
const Card = ({ on, onClick, children, badge, className = "", label, ...rest }) => <button type="button" className={"ds-card " + className} aria-pressed={on} aria-label={label} onClick={onClick} {...rest}>{children}{badge && <em>{badge}</em>}{on && <Tick />}</button>;
const Group = ({ title, children, aside, shut }) => <details className="ds-group" open={!shut}><summary>{title}<ChevronDown size={17} /></summary>{aside && <p className="ds-hint">{aside}</p>}{children}</details>;
const Chips = ({ value, items, onPick, label }) => <div className="ds-chips" role="group" aria-label={label}>{items.map((o) => <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onPick(o.v)}>{o.sw && <i style={{ background: o.sw }} />}{o.l}{value === o.v && <Check size={13} strokeWidth={3} />}</button>)}</div>;
const Slide = ({ label, value, min, max, step = 1, onChange, show }) => <label className="ds-slide"><span>{label}<b dir="ltr">{show ?? value}</b></span><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={String(show ?? value)} onChange={(e) => onChange(+e.target.value)} /></label>;
const metalFace = (t) => ({ background: `linear-gradient(135deg, ${t[0]}, ${t[1]} 25%, ${t[2]} 55%, ${t[3]})` });
const gem = (c) => `radial-gradient(circle at 35% 30%, ${c.join(",")})`;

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
      <span>{font.name[lang]}</span>{badge && <em>{badge}</em>}{on && <Tick />}
    </button>
  );
}
function Photo({ g, lang, onUse }) {
  return <article className="ds-real"><div>{g.type === "video" ? <video src={g.url} muted loop playsInline controls preload="metadata" aria-label={g.name[lang]} /> : <img src={g.url} alt={g.name[lang]} loading="lazy" decoding="async" />}<em>{W.realTag[lang]}</em></div><h3>{g.name[lang]}</h3><button type="button" className="mh-btn line" onClick={onUse}>{W.similar[lang]}</button></article>;
}

export function DesignStudio({ lang, profile, whatsapp, initialText = "", model = "", shared, admin, config, onClose, onAi }) {
  const cat = useMemo(() => buildCatalog(config), [config]), own = !admin;
  const [d, setD] = useState(() => {
    if (admin) return { ...DRAFT, ...cleanDesign(admin.design) };
    if (shared) return { ...DRAFT, ...shared, touched: 1 };
    const x = { ...DRAFT, ...cleanDesign(read(K_DRAFT, {})) };
    return initialText ? { ...x, kind: initialText.length > 24 || /\s/.test(initialText) ? "phrase" : "name", text: fitText("phrase", latinDigits(initialText)), full: latinDigits(initialText) } : x;
  });
  const [step, setStep] = useState(() => (own && !shared && !initialText ? Math.min(LAST, Math.max(0, +read(K_DRAFT, {}).step || 0)) : 0));
  const [seen, setSeen] = useState(step), [view, setView] = useState("edit"); // edit | mine | done
  const [saved, setSaved] = useState(() => read(K_SAVED, []).map((x) => ({ ...DRAFT, ...cleanDesign(x), id: x.id })));
  const [refs, setRefs] = useState(() => (own ? read(K_REFS, [], sessionStorage).filter((x) => /^data:image\/jpeg;base64,/.test(x)).slice(0, MAX_REFS) : []));
  const [info, setInfo] = useState({ name: profile?.name || "", phone: profile?.phone || "", country: COUNTRIES[0].id, notes: model, budget: "", review: false });
  const [zoom, setZoom] = useState(1), [pan, setPan] = useState([0, 0]), [back, setBack] = useState(false), [facts, setFacts] = useState(null);
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [note, setNote] = useState(shared ? W.sharedIn[lang] : ""), [reqId, setReqId] = useState(null);
  const [tplCat, setTplCat] = useState(""), [realOf, setRealOf] = useState("");
  const head = useRef(null), body = useRef(null), tabs = useRef(null), touch = useRef({ p: new Map() }), sending = useRef(false);

  const sample = W.empty[lang], r = useMemo(() => resolve(cat, d, sample), [cat, d, sample]);
  const set = (patch) => { setErr(""); setD((x) => ({ ...x, ...patch })); };
  const at = STEPS[step], isRef = r.shape.id === "custom", isIdea = r.piece.id === "special", typed = r.typed || (admin?.template ? r.text : ""), showBack = back && !!r.back;
  const use = (tpl) => { setErr(""); setBack(false); setD((x) => applyTemplate(x, tpl)); };

  useEffect(() => { if (own) write(K_DRAFT, { ...d, step }); }, [d, step, own]);
  useEffect(() => { if (own) write(K_REFS, refs, sessionStorage); }, [refs, own]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 3200); return () => clearTimeout(t); }, [note]);
  const first = useRef(true);
  useEffect(() => {
    const on = tabs.current?.querySelector('[aria-current="step"]');
    if (on) tabs.current.scrollTo({ left: on.offsetLeft - (tabs.current.clientWidth - on.clientWidth) / 2, behavior: first.current ? "instant" : "smooth" });
    if (first.current) { first.current = false; return; }
    body.current?.scrollTo({ top: 0 }); head.current?.focus({ preventScroll: true });
  }, [step, view]);

  const go = (n) => { const x = Math.max(0, Math.min(LAST, n)); setErr(""); setView("edit"); setStep(x); setSeen((s) => Math.max(s, x)); };
  const needText = () => { go(TEXT_AT); setErr(W.needText[lang]); };
  const jump = (n) => (n > TEXT_AT && !typed ? needText() : go(n));
  const zoomTo = (z) => { const v = Math.min(3, Math.max(0.6, z)); setZoom(v); if (v <= 1) setPan([0, 0]); };
  const moveDecor = (i, patch) => set({ decor: d.decor.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const lim = (v) => Math.round(Math.max(-0.5, Math.min(0.5, v)) * 1000) / 1000;

  /* ---- سحب وتكبير المعاينة، وسحب الزخارف في خطوتها ---- */
  const gapOf = (p) => { const [a, b] = [...p.values()]; return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  const down = (e) => {
    const t = touch.current, b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    t.p.set(e.pointerId, [e.clientX, e.clientY]);
    const hit = at === "decor" && !showBack && t.p.size === 1 && facts?.hits.find(([, hx, hy, R]) => Math.hypot(x - hx, y - hy) < R + 8);
    t.start = { zoom, pan, at: [e.clientX, e.clientY], gap: gapOf(t.p), decor: hit ? hit[0] : -1, q: hit ? d.decor[hit[0]] : null };
    if (hit || zoom > 1 || t.p.size > 1) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const t = touch.current; if (!t.p.has(e.pointerId)) return;
    t.p.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - t.start.at[0], dy = e.clientY - t.start.at[1];
    if (t.start.q && t.p.size === 1) return moveDecor(t.start.decor, { x: lim((t.start.q.x || 0) + dx / facts.px[0]), y: lim((t.start.q.y || 0) + dy / facts.px[1]) });
    if (t.p.size > 1 && t.start.gap) return zoomTo(t.start.zoom * (gapOf(t.p) / t.start.gap));
    if (zoom > 1) { const m = 260 * zoom, c = (v) => Math.max(-m, Math.min(m, v)); setPan([c(t.start.pan[0] + dx), c(t.start.pan[1] + dy)]); }
  };
  const up = (e) => { touch.current.p.delete(e.pointerId); };

  /* ---- الوصف والتنبيهات ---- */
  const rows = describe(r, lang, { info: facts, refs: refs.length });
  const warns = (facts?.warn || []).filter((w) => typed || w === "review");
  const fixes = {
    thin: d.weight < 4 && (() => set({ weight: d.weight + 1 })), stones: d.weight < 4 && (() => set({ weight: d.weight + 1 })),
    small: r.mm < r.piece.mm[1] && (() => set({ mm: Math.min(r.piece.mm[1], Math.ceil(r.mm * 1.2)) })), overlap: () => set({ decor: d.decor.map((q) => ({ ...q, x: 0, y: 0, at: q.at === "center" && r.shape.kind !== "family" ? "above" : q.at })) }),
  };
  const label = `${r.piece.name[lang]}, ${r.text}, ${r.metal.name[lang]}, ${r.color.name[lang]}, ${r.shape.name[lang]}`;
  const summary = () => [`*${S.dsTitle[lang]}*${reqId ? ` · ${W.reqNo[lang]} ${refNo(reqId)}` : ""}`, ...rows.map(([k, v]) => `${k}: ${v}`), info.budget.trim() && `${W.budget[lang].replace(/\s*\(.*\)/, "")}: ${info.budget.trim()}`, info.notes.trim() && `${S.dsNotes[lang]}: ${info.notes.trim()}`, info.name.trim() && `${S.dsName[lang]}: ${info.name.trim()}`].filter(Boolean).join("\n");

  /* ---- الأفعال ---- */
  const save = () => {
    if (!typed) return needText();
    if (saved.some((x) => same(x, d))) return setNote(W.already[lang]);
    if (saved.length >= MAX_SAVED) { setView("mine"); return setNote(W.savedFull[lang]); }
    const list = [{ ...d, id: Date.now() }, ...saved];
    if (!write(K_SAVED, list)) return setNote(W.saveBlocked[lang]);
    setSaved(list); setNote(W.saved[lang]);
  };
  const remove = (id) => { const l = saved.filter((x) => x.id !== id); setSaved(l); write(K_SAVED, l); };
  const download = async () => {
    setBusy("img");
    try { await loadFonts(r); const a = document.createElement("a"); a.href = await exportDesign(r, { note: W.disclaimer[lang], back: showBack }); a.download = "machhad-design.jpg"; document.body.appendChild(a); a.click(); a.remove(); } finally { setBusy(""); }
  };
  const share = async () => {
    if (!typed) return needText();
    const url = shareUrl(d);
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: S.dsTitle[lang], url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); setNote(W.shared[lang]); } catch { setNote(W.shareFail[lang]); }
  };
  const addRefs = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = ""; if (!files.length) return;
    if (refs.length + files.length > MAX_REFS) return setErr(W.maxRefs[lang]);
    try { const list = []; for (const f of files) list.push(await shrink(f)); setRefs((x) => [...x, ...list].slice(0, MAX_REFS)); setErr(""); } catch { setErr(S.dsBadImage[lang]); }
  };
  const specOf = () => ({ v: 2, design: packDesign(d.kind === "names" ? d : { ...d, names: DRAFT.names }), text: typed, who: r.who, w: facts?.w, h: facts?.h, warn: warns, review: info.review || undefined, lines: Object.fromEntries([...new Set(["ar", lang])].map((l) => [l, describe(r, l, { info: facts, refs: refs.length }).map(([k, v]) => [k, v])])) });
  const shot = async () => { try { await loadFonts(r); return await exportDesign(r, { size: 900, quality: 0.8, logo: false }); } catch { return ""; } };
  const send = async (e) => {
    e.preventDefault();
    if (sending.current) return;
    if (!typed) return setErr(W.needText[lang]);
    if (!own) { sending.current = true; setBusy("send"); const ok = await admin.onSave({ spec: specOf(), preview: await shot() }); sending.current = false; setBusy(""); if (!ok) setErr(T.updateFailed[lang]); return; }
    if (isRef && !refs.length) return setErr(W.needRef[lang]);
    if (isIdea && !refs.length && !info.notes.trim()) return setErr(W.needIdea[lang]);
    if (!info.name.trim() || latinDigits(info.phone).replace(/\D/g, "").length < 7) return setErr(W.needInfo[lang]);
    sending.current = true; setBusy("send"); setErr("");
    const { data, error } = await supabase.rpc("submit_design_request", { p: { name: info.name.trim(), phone: latinDigits(info.phone), country: info.country, notes: info.notes.trim(), budget: latinDigits(info.budget.trim()), text: typed, piece: r.piece.id, metal: r.metal.metal, purity: r.metal.purity, font: (r.fontAr || r.fontLa)?.id, refs, preview: await shot(), spec: specOf(), lang } });
    sending.current = false; setBusy("");
    if (error) return setErr((/rate_limited/.test(error.message) ? S.dsLimited : S.dsFailed)[lang]);
    setReqId(data); setView("done");
  };
  const restart = () => { setD({ ...DRAFT, who: d.who }); setRefs([]); setInfo((x) => ({ ...x, notes: "", budget: "", review: false })); setReqId(null); setView("edit"); setStep(0); setSeen(0); };

  const Thumb = ({ patch, full, bare }) => <span className="ds-thumb"><Preview lazy r={resolve(cat, { ...(full || { ...d, ...patch }), backdrop: "noir" }, sample)} fit={bare ? 1.2 : 1.04} /></span>;
  const tplDesign = (t) => applyTemplate(d, t.design);
  const fontText = typed || sample, scripts = [hasArabic(fontText + d.back) && "ar", (hasLatin(fontText + d.back) || !hasArabic(fontText)) && "la"].filter(Boolean);
  const Back = lang === "ar" ? ChevronRight : ChevronLeft, Fwd = lang === "ar" ? ChevronLeft : ChevronRight;
  const waLink = own && whatsapp && <a className="mh-btn wa" target="_blank" rel="noopener noreferrer" onClick={(e) => { if (!typed) { e.preventDefault(); return setErr(W.needText[lang]); } download(); }} href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(summary())}`}><MessageCircle size={17} /> {W.wa[lang]}</a>;
  const refBox = <div className="ds-refs">{refs.map((x, i) => <div className="mh-ref" key={i}><img src={x} alt={`${W.ref[lang]} ${i + 1}`} /><button type="button" onClick={() => setRefs(refs.filter((_, j) => j !== i))} aria-label={`${W.del[lang]} ${i + 1}`}><X size={15} /></button></div>)}{refs.length < MAX_REFS && <label className="mh-upload"><ImagePlus size={18} /> {S.dsImageAdd[lang]}<input type="file" accept="image/*" multiple onChange={addRefs} /></label>}</div>;
  const nameRow = (i, v) => set({ names: d.names.map((x, j) => (j === i ? latinDigits(v).slice(0, 24) : x)) });
  const swap = (i, j) => { const n = [...d.names]; [n[i], n[j]] = [n[j], n[i]]; set({ names: n }); };
  const setKind = (kind) => {
    const words = d.kind === "names" ? d.names.filter((x) => x.trim()).join(" ") : d.full || d.text;
    if (kind === "names") return set({ kind, full: words, names: d.names.some((x) => x.trim()) ? d.names : [words.slice(0, 24), ""] });
    set({ kind, full: words, text: fitText(kind, d.kind === "names" && kind !== "phrase" ? d.names.find((x) => x.trim()) || "" : words), ...(kind === "two" && r.shape.id === "none" && !d.mid ? { shape: "monogram" } : {}) });
  };
  const templates = cat.templates.filter((t) => t.show && (tplCat ? t.cat === tplCat : forWho(t, d.who))).sort((a, b) => (b.design.piece === r.piece.id) - (a.design.piece === r.piece.id) || forWho(b, d.who) - forWho(a, d.who));
  const real = cat.gallery.filter((g) => g.show), realPieces = cat.pieces.filter((p) => real.some((g) => g.piece === p.id));

  const panel = {
    who: () => <div className="ds-grid three">{AUDIENCES.map((a) => { const t = cat.templates.find((x) => x.id === LOOK[a.id]) || cat.templates.find((x) => forWho(x, a.id)); return <Card key={a.id} on={d.who === a.id} onClick={() => set({ who: a.id, ...(d.touched ? {} : { fontAr: fontsFor(cat, "", a.id, "ar")[0]?.id, fontLa: fontsFor(cat, "", a.id, "la")[0]?.id }) })}>{t && <Thumb full={{ ...DRAFT, ...t.design }} />}<span>{a.name[lang]}</span></Card>; })}</div>,
    piece: () => <div className="ds-grid three">{cat.pieces.filter((p) => p.show).map((p) => <Card key={p.id} on={r.piece.id === p.id} onClick={() => set({ piece: p.id, mm: 0, length: 0, ...(["necklace", "bracelet", "anklet", "namechain"].includes(p.id) ? {} : { link: "" }), ...(p.id === "namechain" ? { setting: "direct" } : {}) })}>{p.id === "special" ? <span className="ds-thumb ds-photo"><Sparkles size={26} /></span> : <Thumb patch={{ piece: p.id, mm: 0, length: 0, ...(p.id === "namechain" ? { setting: "direct" } : {}) }} />}<span>{p.name[lang]}</span></Card>)}</div>,
    ideas: () => <>
      {real.length > 0 && <Group title={W.real[lang]} aside={W.realHint[lang]}>
        {realPieces.length > 1 && <Chips value={realOf} items={[{ v: "", l: W.all[lang] }, ...realPieces.map((p) => ({ v: p.id, l: p.name[lang] }))]} onPick={setRealOf} />}
        <div className="ds-reals">{real.filter((g) => !realOf || g.piece === realOf).map((g) => <Photo key={g.id} g={g} lang={lang} onUse={() => { use({ ...g.design, piece: g.design.piece || g.piece }); go(TEXT_AT); }} />)}</div></Group>}
      <Group title={W.templates[lang]} aside={W.templatesHint[lang]}>
        <Chips value={tplCat} items={[{ v: "", l: W.forYou[lang] }, ...TEMPLATE_CATS.map((c) => ({ v: c.id, l: c.name[lang] }))]} onPick={setTplCat} />
        <div className="ds-grid three">{templates.map((x) => { const f = tplDesign(x); return <Card key={x.id} data-tpl={x.id} on={same(f, d)} onClick={() => use(x.design)}><Thumb full={f} /><span>{x.name[lang]}</span></Card>; })}</div></Group>
      {own && <Group title={W.idea[lang]} aside={W.ideaHint[lang]}>{refBox}
        <label className="mh-field"><span>{W.notes[lang]}</span><textarea rows={3} maxLength={1000} value={info.notes} onChange={(e) => { setErr(""); setInfo({ ...info, notes: e.target.value }); }} placeholder={W.notesPh[lang]} /></label>
        <label className="mh-field"><span>{W.budget[lang]}</span><input dir="auto" maxLength={60} value={info.budget} onChange={(e) => setInfo({ ...info, budget: e.target.value })} placeholder={W.budgetPh[lang]} /></label>
        <label className="ds-check"><input type="checkbox" checked={info.review} onChange={(e) => setInfo({ ...info, review: e.target.checked })} /> {W.askReview[lang]}</label></Group>}</>,
    text: () => <>
      <Group title={W.kind[lang]}><Chips value={d.kind} items={Object.keys(W.kinds).map((v) => ({ v, l: W.kinds[v].n[lang] }))} onPick={setKind} /></Group>
      {d.kind === "names" ? <><Group title={W.names[lang]}><ol className="ds-names">{d.names.map((n, i) => <li key={i}><input dir="auto" autoComplete="off" value={n} aria-label={`${W.nameN[lang]} ${i + 1}`} placeholder={`${W.nameN[lang]} ${i + 1}`} onChange={(e) => nameRow(i, e.target.value)} />
        <button type="button" disabled={!i} onClick={() => swap(i, i - 1)} aria-label={`${W.up[lang]} ${i + 1}`}><ChevronUp size={17} /></button><button type="button" disabled={i === d.names.length - 1} onClick={() => swap(i, i + 1)} aria-label={`${W.down[lang]} ${i + 1}`}><ChevronDown size={17} /></button><button type="button" disabled={d.names.length < 2} onClick={() => set({ names: d.names.filter((_, j) => j !== i) })} aria-label={`${W.del[lang]} ${i + 1}`}><Trash2 size={16} /></button></li>)}</ol>
        {d.names.length < cat.limits.maxNames && <button type="button" className="mh-btn line" onClick={() => set({ names: [...d.names, ""] })}><Plus size={16} /> {W.addName[lang]}</button>}</Group>
        <Group title={W.sep[lang]}><Chips value={d.sep} items={[...INLINE.filter((s) => s.id !== "crown").map((s) => ({ v: s.ch, l: s.name[lang] })), { v: "", l: W.none[lang] }]} onPick={(sep) => set({ sep })} /></Group></>
        : <label className="mh-field"><span>{W.textLabel[lang]}</span><input className="ds-text" dir="auto" autoComplete="off" value={d.text} onChange={(e) => { const v = latinDigits(e.target.value); set({ text: d.kind === "one" ? [...v.trim()].slice(-1).join("") : fitText(d.kind, v), full: d.kind === "one" || d.kind === "two" ? "" : v }); }} placeholder={W.kinds[d.kind].ph[lang]} /></label>}
      {d.kind === "two" && !["monogram", "hearts"].includes(r.shape.kind) && <Group title={W.mid[lang]}><Chips value={d.mid} items={[{ v: "", l: W.none[lang] }, ...INLINE.filter((s) => ["heart", "infinity", "crown", "star"].includes(s.id)).map((s) => ({ v: s.ch, l: s.name[lang] }))]} onPick={(mid) => set({ mid })} /></Group>}
      {["name", "phrase", "date"].includes(d.kind) && <Group title={W.addSymbol[lang]}><div className="ds-chips">{INLINE.map((s) => <button key={s.id} type="button" onClick={() => { const v = fitText(d.kind, `${d.text.trim()} ${s.ch} `.trimStart()); set({ text: v, full: v }); }}><svg viewBox="0 0 100 100" width="18" height="18" aria-hidden="true"><path d={s.d} fill={s.line ? "none" : "currentColor"} stroke={s.line ? "currentColor" : "none"} strokeWidth={s.line} /></svg> {s.name[lang]}</button>)}</div></Group>}
      {r.shape.solid && <label className="mh-field"><span>{W.backText[lang]}</span><input dir="auto" autoComplete="off" maxLength={40} value={d.back} onChange={(e) => { set({ back: latinDigits(e.target.value) }); setBack(!!e.target.value.trim()); }} onBlur={() => setBack(false)} placeholder={W.backPh[lang]} /></label>}
      <p className="ds-hint">{W.langs[lang]}</p></>,
    font: () => { const sc0 = hasArabic(fontText) ? "ar" : "la", k0 = sc0 === "ar" ? "fontAr" : "fontLa"; return <>
      <Group title={W.picks[lang]} aside={W.fontHint[lang]}><div className="ds-grid three">{fontsFor(cat, fontText + d.back, d.who, sc0).slice(0, 6).map((f) => <Card key={f.id} on={r[k0]?.id === f.id} onClick={() => set({ [k0]: f.id, touched: 1 })}><Thumb patch={{ [k0]: f.id }} bare /><span>{f.name[lang]}</span></Card>)}</div></Group>
      <Group title={W.weight[lang]}><Slide label={W.weight[lang]} min={0} max={4} step={1} value={d.weight} show={`${d.weight + 1}/5`} onChange={(weight) => set({ weight })} /><Slide label={W.tsize[lang]} min={60} max={100} step={5} value={d.tsize} show={`${d.tsize}%`} onChange={(tsize) => set({ tsize })} />
        {typed.includes(" ") && !["family", "monogram", "hearts", "woven"].includes(r.shape.kind) && <Chips label={W.lines[lang]} value={d.lines} items={[0, 1, 2, 3].map((v) => ({ v, l: v ? `${W.lines[lang]}: ${v}` : W.auto[lang] }))} onPick={(lines) => set({ lines })} />}</Group>
      {scripts.map((sc) => { const key = sc === "ar" ? "fontAr" : "fontLa", cur = r[key]?.id; return <Group key={sc} title={(sc === "ar" ? W.arFonts : W.laFonts)[lang]}><div className="ds-grid two">{fontsFor(cat, fontText + d.back, d.who, sc).map((f) => <FontCard key={f.id} font={f} text={fontText} lang={lang} on={cur === f.id} badge={forWho(f, d.who) && W.suggested[lang]} onPick={() => set({ [key]: f.id, touched: 1 })} />)}</div></Group>; })}
      {scripts.includes("ar") && <Group title={W.hand[lang]} aside={W.handHint[lang]}><Chips value={d.hand} items={[{ v: "", l: W.none[lang] }, ...HAND.map((h) => ({ v: h.id, l: h.name[lang] }))]} onPick={(hand) => set({ hand })} /></Group>}
      {cat.fonts.some((f) => f.show && cannot(f, fontText)) && <p className="ds-hint">{W.notFor[lang]} {cat.fonts.filter((f) => f.show && cannot(f, fontText)).map((f) => f.name[lang]).join(lang === "ar" ? "، " : ", ")}</p>}</>; },
    shape: () => <>
      {r.techs.length > 1 && <Group title={W.tech[lang]}><div className="ds-grid three">{r.techs.map((x) => <Card key={x.id} on={r.tech === x.id} onClick={() => set({ tech: x.id })}><Thumb patch={{ tech: x.id }} bare /><span>{x.name[lang]}</span></Card>)}</div></Group>}
      {r.shape.solid && r.tech !== "cut" && <Group title={W.enamel[lang]}><Chips value={d.enamel} items={[{ v: "", l: W.none[lang] }, ...ENAMELS.map((e) => ({ v: e.id, l: e.name[lang], sw: e.c }))]} onPick={(enamel) => set({ enamel })} /></Group>}
      {r.shape.kind === "zodiac" && <Group title={W.sign[lang]}><Chips value={d.zodiac} items={ZODIAC.map((z, i) => ({ v: i, l: z.name[lang] }))} onPick={(zodiac) => set({ zodiac })} /></Group>}
      {r.shape.rect && r.shape.rect[0] < 1 && <Group title={W.ratio[lang]}><Slide label={W.ratio[lang]} min={0.16} max={0.7} step={0.02} value={d.ratio || r.shape.rect[0]} show={`${Math.round((d.ratio || r.shape.rect[0]) * 100)}%`} onChange={(ratio) => set({ ratio })} /></Group>}
      {isRef && <Group title={W.ref[lang]} aside={W.refHint[lang]}>{refBox}</Group>}
      {r.shape.kind === "monogram" && <p className="ds-hint">{W.monoHint[lang]}</p>}
      <Group title={W.steps.shape[lang]}><div className="ds-grid three">{shapesFor(cat, d.who).map((s) => <Card key={s.id} data-shape={s.id} on={r.shape.id === s.id} badge={forWho(s, d.who) && s.id !== "none" && W.suggested[lang]} onClick={() => set({ shape: s.id, ratio: 0 })}>{s.id === "custom" ? <span className="ds-thumb ds-photo"><ImagePlus size={26} /></span> : <Thumb patch={{ shape: s.id, ratio: 0, ...(s.turn ? { setting: "bail" } : {}) }} />}<span>{s.name[lang]}</span></Card>)}</div></Group></>,
    metal: () => <>
      <Group title={W.metal[lang]}><div className="ds-grid two">{cat.metals.filter((m) => m.show).map((m) => { const x = resolve(cat, { ...d, metal: m.id }, sample); return <Card key={m.id} on={r.metal.id === m.id} className="ds-metal" onClick={() => set({ metal: m.id, color: x.color.id })}><i className="ds-swatch" style={metalFace(x.tone)} /><b>{m.name[lang]}</b></Card>; })}</div></Group>
      {r.metal.colors.length > 1 && <Group title={W.color[lang]}><div className="ds-grid two">{COLORS.filter((c) => r.metal.colors.includes(c.id)).map((c) => <Card key={c.id} on={r.color.id === c.id} className="ds-metal" onClick={() => set({ color: c.id })}><i className="ds-swatch" style={metalFace(resolve(cat, { ...d, color: c.id }, sample).tone)} /><b>{c.name[lang]}</b></Card>)}</div></Group>}
      {r.link?.kind === "chain" && <Group title={W.chainColor[lang]}><Chips value={d.chainTone} items={[{ v: "", l: W.sameAs[lang] }, ...COLORS.filter((c) => c.id !== r.color.id && cat.metals.some((m) => m.show && m.colors.includes(c.id))).map((c) => ({ v: c.id, l: c.name[lang], sw: metalFace(c.tone).background }))]} onPick={(chainTone) => set({ chainTone })} /></Group>}</>,
    decor: () => <>
      <Group title={W.decor[lang]} aside={W.decorHint[lang]}><div className="ds-chips">{cat.decor.filter((s) => s.show).map((s) => <button key={s.id} type="button" disabled={d.decor.length >= MAX_DECOR} onClick={() => set({ decor: [...d.decor, { t: s.id, at: ["after", "before", "above", "below"].find((p) => !d.decor.some((q) => q.at === p)) || "center", x: 0, y: 0, s: 1 }] })}><svg viewBox="0 0 100 100" width="19" height="19" aria-hidden="true"><path d={s.d} fill={s.line ? "none" : "currentColor"} stroke={s.line ? "currentColor" : "none"} strokeWidth={s.line} /></svg> {s.name[lang]}</button>)}</div>
        {d.decor.map((q, i) => { const s = cat.decor.find((x) => x.id === q.t); if (!s) return null; const nm = `${s.name[lang]} ${i + 1}`, mv = (x, y) => moveDecor(i, { x: lim((q.x || 0) + x), y: lim((q.y || 0) + y) }); return <div className="ds-item" key={i} data-decor={i}>
          <header><b>{s.name[lang]}</b>{!s.pearl && <label className="ds-check"><input type="checkbox" checked={!!q.gem} onChange={(e) => moveDecor(i, { gem: e.target.checked || undefined })} /> {W.gem[lang]}</label>}<button type="button" className="mh-x" onClick={() => set({ decor: d.decor.filter((_, j) => j !== i) })} aria-label={`${W.del[lang]}: ${nm}`}><Trash2 size={16} /></button></header>
          <Chips label={W.place[lang]} value={q.at} items={Object.keys(W.at).map((v) => ({ v, l: W.at[v][lang] }))} onPick={(p) => moveDecor(i, { at: p, x: 0, y: 0 })} />
          <div className="ds-move"><Slide label={W.dSize[lang]} min={0.4} max={2.2} step={0.1} value={q.s} show={`${Math.round(q.s * 100)}%`} onChange={(v) => moveDecor(i, { s: v })} /><div dir="ltr">{[["l", ChevronLeft, -0.03, 0], ["u", ChevronUp, 0, -0.04], ["d", ChevronDown, 0, 0.04], ["r", ChevronRight, 0.03, 0]].map(([k, I, x, y]) => <button key={k} type="button" onClick={() => mv(x, y)} aria-label={`${W.moves[k][lang]}: ${nm}`}><I size={17} /></button>)}</div></div></div>; })}</Group>
      <Group title={W.stonePlace[lang]}><Chips value={r.stoneMode} items={[{ v: "", l: W.noStones[lang] }, ...r.places.map((p) => ({ v: p.id, l: p.name[lang] }))]} onPick={(stoneMode) => set({ stoneMode })} /></Group>
      {(r.stoneMode || d.decor.some((q) => q.gem)) && <Group title={W.stoneColor[lang]}>{STONE_TYPES.filter((t) => cat.stones.some((s) => s.show && s.type === t.id)).map((t, _, all) => <div key={t.id} className="ds-sub">{all.length > 1 && <p className="ds-hint">{t.name[lang]}</p>}<Chips value={r.stone.id} items={cat.stones.filter((s) => s.show && s.type === t.id).map((s) => ({ v: s.id, l: s.name[lang], sw: gem(s.c) }))} onPick={(stone) => set({ stone })} /></div>)}</Group>}
      {r.stoneMode && <Group title={W.count[lang]}><Slide label={W.count[lang]} min={0} max={r.stoneMode === "ends" ? 7 : r.stoneMode === "letters" ? 24 : 40} value={d.stoneCount} show={d.stoneCount || W.auto[lang]} onChange={(stoneCount) => set({ stoneCount })} /><Chips label={W.stoneSize[lang]} value={d.stoneSize} items={W.sizes.map((s, i) => ({ v: i + 1, l: s[lang] }))} onPick={(stoneSize) => set({ stoneSize })} /></Group>}</>,
    size: () => <>
      {r.settings.length > 1 && <Group title={W.setting[lang]}><div className="ds-grid three">{r.settings.map((s) => <Card key={s.id} on={r.setting?.id === s.id} onClick={() => set({ setting: s.id })}><Thumb patch={{ setting: s.id }} /><span>{s.name[lang]}</span></Card>)}</div></Group>}
      {r.links.length > 1 && <Group title={W[r.piece.link][lang]}><div className="ds-grid three">{r.links.map((l) => <Card key={l.id} on={r.link.id === l.id} onClick={() => set({ link: l.id })}><Thumb patch={{ link: l.id }} /><span>{l.name[lang]}</span></Card>)}</div></Group>}
      {r.base === "cord" && <Group title={W.closing[lang]}><Chips value={d.adjust} items={[{ v: true, l: W.adjustable[lang] }, { v: false, l: W.clasp[lang] }]} onPick={(adjust) => set({ adjust })} /></Group>}
      <Group title={W.size[lang]}><Slide label={W.width[lang]} min={r.piece.mm[0]} max={r.piece.mm[1]} step={0.5} value={r.mm} show={`${r.mm} ${W.mm.en}`} onChange={(mm) => set({ mm })} />{facts && <p className="ds-hint">{W.real2[lang]}: <b dir="ltr">{facts.w} × {facts.h} mm</b></p>}</Group>
      <Group title={W.thick[lang]}><Chips value={r.thick} items={cat.limits.thick.map((v) => ({ v, l: `${v} ${W.mm[lang]}` }))} onPick={(thick) => set({ thick })} /></Group>
      {["bracelet", "cord"].includes(r.base) && <label className="mh-field"><span>{W.wrist[lang]} ({W.cm[lang]})</span><input dir="ltr" inputMode="decimal" value={d.wrist || ""} onChange={(e) => { const v = Math.min(40, +latinDigits(e.target.value).replace(",", ".") || 0), want = v + (r.base === "cord" ? 1 : 1.5); set({ wrist: v, ...(v >= 10 ? { length: r.piece.lengths.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)) } : {}) }); }} placeholder="16" /><small className="ds-hint">{W.wristHint[lang]}</small></label>}
      {r.length && <Group title={lenWord(r)[lang]}><Chips value={r.length} items={r.piece.lengths.map((v) => ({ v, l: `${v} ${W[r.piece.unit][lang]}` }))} onPick={(length) => set({ length })} /></Group>}
      {own && <label className="mh-field"><span>{W.notes[lang]}</span><textarea rows={3} maxLength={1000} value={info.notes} onChange={(e) => setInfo({ ...info, notes: e.target.value })} placeholder={W.notesPh[lang]} /></label>}</>,
    sum: () => <form className="ds-sum" onSubmit={send} noValidate>
      <dl>{rows.map(([k, v, s]) => <div key={k + s}><dt>{k}</dt><dd dir="auto">{v}</dd><button type="button" onClick={() => go(STEPS.indexOf(s))} aria-label={`${W.change[lang]}: ${k}`}><Pencil size={15} /></button></div>)}</dl>
      {facts?.joints > 0 && !r.hand && <p className="ds-hint">{W.joints[lang]}</p>}
      {own ? <>
        <div className="ds-row wrap"><button type="button" className="mh-btn line" onClick={save}><Heart size={16} /> {W.save[lang]}</button><button type="button" className="mh-btn line" onClick={() => go(2)}><Pencil size={16} /> {W.edit[lang]}</button><button type="button" className="mh-btn line" onClick={download} disabled={busy === "img"}><Download size={16} /> {W.download[lang]}</button><button type="button" className="mh-btn line" onClick={share}><Share2 size={16} /> {W.share[lang]}</button></div>
        <h3>{W.yourInfo[lang]}</h3>
        <div className="mh-two">
          <label className="mh-field"><span>{S.dsName[lang]}</span><input autoComplete="name" maxLength={120} value={info.name} onChange={(e) => { setErr(""); setInfo({ ...info, name: e.target.value }); }} /></label>
          <label className="mh-field"><span>{S.dsPhone[lang]}</span><input type="tel" dir="ltr" autoComplete="tel" maxLength={20} value={info.phone} onChange={(e) => { setErr(""); setInfo({ ...info, phone: e.target.value }); }} /></label>
        </div>
        <label className="mh-field"><span>{S.dsCountry[lang]}</span><select value={info.country} onChange={(e) => setInfo({ ...info, country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c[lang]}</option>)}</select></label>
        <p className="ds-hint">{W.priceNote[lang]}</p></> : null}
      {err && <p className="mh-err" role="alert">{err}</p>}
      <button className="mh-btn dark" disabled={busy === "send"}>{busy === "send" ? S.dsSending[lang] : (own ? W.quote : W.saveRevised)[lang]}</button>
      {waLink}{own && whatsapp && <p className="ds-hint">{W.waHint[lang]}</p>}
      {own && <button type="button" className="mh-textlink" onClick={onAi}><Sparkles size={14} /> {S.dsAi[lang]}</button>}
    </form>,
  };

  return (
    <div className="mh-sheet-back ds-back" onClick={own ? onClose : undefined}>
      <div className="mh-sheet ds" role="dialog" aria-modal="true" aria-label={W.brand} data-view={view} onClick={(e) => e.stopPropagation()}>
        <header className="ds-top">
          <strong className="mh-latin" dir="ltr">{W.brand}</strong><span className="ds-slogan">{W.slogan[lang]}</span>
          {own && <button type="button" className="ds-mine" onClick={() => setView(view === "mine" ? "edit" : "mine")} aria-pressed={view === "mine"}><Columns2 size={17} /> <span>{W.mine[lang]}</span>{saved.length > 0 && <b>{saved.length}</b>}</button>}
          <button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button>
        </header>
        {view === "mine" ? (
          <div className="ds-compare" ref={body}>
            <h2 ref={head} tabIndex={-1}>{W.compare[lang]}</h2>{saved.length < 2 && <p className="mh-lead">{W.compareHint[lang]}</p>}
            <div className="ds-cmp">{[...(saved.some((x) => same(x, d)) ? [] : [{ ...d, id: "now" }]), ...saved].map((x) => { const q = resolve(cat, x, sample), now = x.id === "now"; return (
              <article key={x.id} data-now={now || undefined}>
                <div className="ds-cmp-img"><Preview r={q} label={q.text} fit={1} /></div>
                <h3 dir="auto">{q.text}</h3>
                <p>{q.piece.name[lang]} · {q.shape.name[lang]}<br />{q.metal.name[lang]} · {q.color.name[lang]}<br />{(q.fontAr || q.fontLa)?.name[lang]} · {q.mm} {W.mm[lang]}{q.stoneMode ? ` · ${W.stones[lang]}` : ""}</p>
                {now ? <span className="ds-now">{W.current[lang]}</span> : <div className="ds-row"><button type="button" className="mh-btn dark" onClick={() => { const { id, ...rest } = x; setD(rest); setReqId(null); go(LAST); }}>{W.use[lang]}</button><button type="button" className="mh-x" onClick={() => remove(x.id)} aria-label={`${W.del[lang]}: ${q.text}`}><Trash2 size={17} /></button></div>}
              </article>); })}</div>
            <button type="button" className="mh-btn line" onClick={() => setView("edit")}>{W.backTo[lang]}</button>
          </div>
        ) : <div className="ds-main">
          <section className="ds-view" data-dark={(r.backdrop.dark && !r.backdrop.scene) || undefined}>
            <div className="ds-stage" data-pan={zoom > 1 || undefined} data-drag={(at === "decor" && d.decor.length > 0) || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => zoomTo(zoom > 1 ? 1 : 2)}><Preview r={r} zoom={zoom} pan={pan} lift={0.03} back={showBack} label={label} animate onInfo={setFacts} /></div>
            <img className="ds-logo" src="/brand/logo.webp" alt="" />
            <div className="ds-tools">
              <button type="button" onClick={() => zoomTo(zoom + 0.35)} disabled={zoom >= 3} aria-label={W.zoomIn[lang]}><Plus size={18} /></button>
              <button type="button" onClick={() => zoomTo(zoom - 0.35)} disabled={zoom <= 0.6} aria-label={W.zoomOut[lang]}><Minus size={18} /></button>
              {(zoom !== 1 || pan[0] || pan[1]) ? <button type="button" onClick={() => zoomTo(1)} aria-label={W.zoomReset[lang]}><Maximize2 size={16} /></button> : null}
              {r.back && <button type="button" aria-pressed={showBack} onClick={() => setBack(!back)} aria-label={(showBack ? W.showFront : W.showBack)[lang]} title={(showBack ? W.showFront : W.showBack)[lang]}><FlipHorizontal2 size={18} /></button>}
            </div>
            {own && <div className="ds-acts">
              <button type="button" onClick={save} aria-label={W.save[lang]} title={W.save[lang]}><Heart size={18} fill={saved.some((x) => same(x, d)) ? "currentColor" : "none"} /></button>
              <button type="button" onClick={download} disabled={busy === "img"} aria-label={W.download[lang]} title={W.download[lang]}><Download size={18} /></button>
              <button type="button" onClick={share} aria-label={W.share[lang]} title={W.share[lang]}><Share2 size={17} /></button>
            </div>}
            <div className="ds-foot">
              <div className="ds-bgs" role="group" aria-label={W.backdrop[lang]}>{r.backdrops.map((b) => <button key={b.id} type="button" aria-pressed={r.backdrop.id === b.id} aria-label={b.name[lang]} title={b.name[lang]} data-scene={b.id} onClick={() => set({ backdrop: b.id })}><i style={{ background: b.id === "ringbox" ? "#8E2A38" : b.id === "wrist" ? "#E0B99B" : b.id === "stand" ? "linear-gradient(90deg,#CDBFA9 30%,#2a221d 30% 70%,#CDBFA9 70%)" : `linear-gradient(135deg, ${b.c[0]}, ${b.c[1]})` }} /></button>)}</div>
              <small>{W.disclaimer[lang]}</small>
            </div>
            {note && <p className="ds-note" role="status">{note}</p>}
          </section>
          {view === "done" ? (
            <div className="mh-studio-done ds-done" ref={body}>
              <span><Check size={26} /></span><h2 ref={head} tabIndex={-1}>{S.dsDone[lang]}</h2>
              <p className="ds-req">{W.reqNo[lang]}: <b dir="ltr">{refNo(reqId)}</b></p><p>{S.dsDoneText[lang]}</p>
              {waLink}<button className="mh-btn line" onClick={restart}>{W.another[lang]}</button><button className="mh-btn dark" onClick={onClose}>{T.backToShop[lang]}</button>
            </div>
          ) : (
            <div className="ds-panel">
              <nav className="ds-steps" ref={tabs} aria-label={W.step[lang]}>{STEPS.map((s, i) => <button key={s} type="button" data-step={s} aria-current={i === step ? "step" : undefined} data-done={i < seen && i !== step || undefined} onClick={() => jump(i)}><i>{i < seen && i !== step ? <Check size={13} strokeWidth={3} /> : i + 1}</i>{W.steps[s][lang]}</button>)}</nav>
              <div className="ds-body" ref={body}><div className="ds-in" key={at}><h2 ref={head} tabIndex={-1}>{W.titles[at][lang]}</h2>
                {step >= TEXT_AT && warns.length > 0 && <ul className="ds-warn">{warns.map((w) => <li key={w}><TriangleAlert size={16} /><span>{W.warn[w][lang]}</span>{fixes[w] && <button type="button" onClick={fixes[w]}>{W.fix[w][lang]}</button>}</li>)}</ul>}
                {panel[at]()}{err && at !== "sum" && <p className="mh-err" role="alert">{err}</p>}</div></div>
              {at !== "sum" && <div className="ds-nav">{step > 0 && <button type="button" className="mh-btn line" onClick={() => go(step - 1)}><Back size={17} /> {W.back[lang]}</button>}<button type="button" className="mh-btn dark" onClick={() => jump(step + 1)}>{(step === LAST - 1 ? W.toSum : W.next)[lang]} <Fwd size={17} /></button></div>}
            </div>
          )}
        </div>}
      </div>
    </div>
  );
}

// صفحة موافقة الزبون على التصميم المعدّل، من رابط خاص أرسله مشهد
export function DesignReview({ lang, token, onClose }) {
  const [d, setD] = useState(null), [mode, setMode] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { let off = false; supabase.rpc("get_design_review", { t: token }).then(({ data }) => !off && setD(data || "bad")); return () => { off = true; }; }, [token]);
  const reply = async (ok) => {
    setBusy(true); setErr("");
    const { error } = await supabase.rpc("reply_design_review", { t: token, ok, note: note.trim() });
    setBusy(false); if (error) return setErr((/not_open/.test(error.message) ? W.review.closed : W.review.fail)[lang]);
    setMode(ok ? "yes" : "no");
  };
  const R = W.review, lines = d?.spec?.lines?.[lang] || d?.spec?.lines?.ar || [], img = /^data:image\/(jpeg|png|webp);base64,/.test(d?.preview || "") && d.preview;
  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet ds-review" role="dialog" aria-modal="true" aria-label={R.title[lang]} onClick={(e) => e.stopPropagation()}>
        <header className="ds-top"><strong>{R.title[lang]}</strong><button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button></header>
        {d && <div className="ds-review-in">{d === "bad" ? <p>{R.bad[lang]}</p> : mode === "yes" || mode === "no" ? <p role="status" className="ds-req">{(mode === "yes" ? R.done : R.changed)[lang]}</p> : <>
          {img && <img src={img} alt={d.text} />}
          <div className="ds-sum"><p className="ds-hint">{W.reqNo[lang]}: <b dir="ltr">{refNo(d.id)}</b></p><h2 dir="auto">{d.text}</h2>
            <p className="ds-price">{R.price[lang]}: <b dir="ltr">{d.price != null ? `${Number(d.price).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${d.currency}` : R.noPrice[lang]}</b></p>{d.note && <p dir="auto">{d.note}</p>}
            <dl className="two">{lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd dir="auto">{v}</dd></div>)}</dl><p className="ds-hint">{W.disclaimer[lang]}</p>
            {err && <p className="mh-err" role="alert">{err}</p>}
            {d.status !== "quoted" ? <p role="status">{R.closed[lang]}</p> : mode === "ask" ? <><label className="mh-field"><span>{R.what[lang]}</span><textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label><button className="mh-btn dark" disabled={busy || !note.trim()} onClick={() => reply(false)}>{R.sendNo[lang]}</button></>
              : <><button className="mh-btn dark" disabled={busy || d.price == null} onClick={() => reply(true)}><Check size={17} /> {R.ok[lang]}</button><button className="mh-btn line" onClick={() => setMode("ask")}>{R.no[lang]}</button></>}
          </div></>}</div>}
      </div>
    </div>
  );
}
