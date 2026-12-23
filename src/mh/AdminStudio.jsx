// لوحة إدارة استوديو التصميم: الطلبات (سعر + مراحل) وإعدادات الخطوط والأشكال والقطع والمعادن والاقتراحات
import React, { useEffect, useState } from "react";
import { Plus, Trash2, Check as Tick, MessageCircle, Copy } from "lucide-react";
import { supabase } from "../supabaseClient";
import { THEME } from "./theme";
import { T, COUNTRIES, localeFor, latinDigits } from "./strings";
import { S } from "./text";
import { W } from "./studio/words";
import { AUDIENCES, COLORS, FAMILY_RE, PIECES, SETTINGS, SIZES, STONES, buildCatalog, compactCatalog, resolve } from "./studio/catalog";
import { Preview } from "./studio/Preview";
import { loadFont } from "./studio/fonts";

const t = (ar, en, fr) => ({ ar, en, fr });
const L = {
  requests: t("الطلبات", "Requests", "Demandes"), fonts: t("الخطوط", "Fonts", "Polices"), shapes: t("الأشكال", "Shapes", "Formes"), pieces: t("أنواع القطع", "Pieces", "Pièces"), metals: t("المعادن والعيارات", "Metals", "Métaux"), templates: t("التصاميم الجاهزة", "Ready designs", "Modèles"),
  status: { new: t("جديد", "New", "Nouveau"), review: t("قيد المراجعة الفنية", "In review", "À l'étude"), quoted: t("أُرسل السعر", "Quoted", "Devis envoyé"), approved: t("وافق الزبون", "Approved", "Accepté"), making: t("قيد التصنيع", "In production", "En fabrication"), ready: t("جاهز للتسليم", "Ready", "Prêt"), delivered: t("سُلّم", "Delivered", "Livré"), done: t("مكتمل", "Done", "Terminé"), cancelled: t("ملغى", "Cancelled", "Annulé") },
  all: t("الكل", "All", "Toutes"), none: t("لا توجد طلبات هنا.", "No requests here.", "Aucune demande."), more: t("عرض المزيد", "Load more", "Afficher plus"),
  loadFail: t("تعذّر تحميل الطلبات. إن لم تشغّل ملف supabase_schema_part22.sql بعد، فشغّله أولًا.", "Couldn't load requests. If you haven't run supabase_schema_part22.sql yet, run it first.", "Chargement impossible. Exécutez d'abord supabase_schema_part22.sql."),
  showRef: t("عرض الصورة المرجعية", "Show reference photo", "Voir la photo"), price: t("السعر النهائي", "Final price", "Prix final"), currency: t("العملة", "Currency", "Devise"), priceNote: t("ملاحظة للزبون (مدة التصنيع، الوزن...)", "Note to customer (lead time, weight...)", "Note au client (délai, poids...)"), adminNote: t("ملاحظة داخلية لا يراها الزبون", "Internal note, never shown to the customer", "Note interne"),
  savePrice: t("حفظ", "Save", "Enregistrer"), sendWa: t("إرسال السعر عبر واتساب", "Send price on WhatsApp", "Envoyer le prix sur WhatsApp"), copy: t("نسخ الرسالة", "Copy message", "Copier le message"), copied: t("نُسخت", "Copied", "Copié"), sendHint: t("تُفتح رسالة جاهزة على رقم الزبون، وأنت تضغط إرسال. احفظ السعر أولًا.", "Opens a ready message to the customer; you press send. Save the price first.", "Ouvre un message prêt ; vous appuyez sur envoyer. Enregistrez d'abord le prix."),
  badPrice: t("اكتب سعرًا صحيحًا أكبر من صفر.", "Enter a price greater than zero.", "Indiquez un prix supérieur à zéro."), stage: t("مرحلة الطلب", "Stage", "Étape"), old: t("طلب قديم بدون معاينة", "Older request, no preview", "Ancienne demande"),
  save: t("حفظ التغييرات", "Save changes", "Enregistrer"), saving: t("جارٍ الحفظ...", "Saving...", "Enregistrement..."), saved: t("تم الحفظ، والاستوديو محدّث على الموقع.", "Saved. The studio is updated on the site.", "Enregistré."), unsaved: t("لديك تغييرات غير محفوظة.", "You have unsaved changes.", "Modifications non enregistrées."),
  show: t("ظاهر للزبائن", "Visible to customers", "Visible"), name: t("الاسم", "Name", "Nom"), forWho: t("مقترح لـ", "Suggested for", "Conseillé pour"), del: t("حذف", "Delete", "Supprimer"), sample: t("جرّب على اسم", "Try with a name", "Essayer avec un prénom"),
  addFont: t("إضافة خط", "Add a font", "Ajouter une police"), fontHint: t("اكتب اسم الخط كما هو في fonts.google.com، مثل Lateef. لخط من مصدر آخر، ألصق أيضًا رابط ملفه (https). تأكد أن رخصته تسمح بالاستخدام التجاري.", "Type the font name exactly as on fonts.google.com, e.g. Lateef. For a font from elsewhere, also paste its file link (https). Make sure its licence allows commercial use.", "Nom exact sur fonts.google.com, ex. Lateef. Sinon, collez aussi le lien https du fichier. Vérifiez la licence."), family: t("اسم الخط بالإنجليزية", "Font name", "Nom de la police"), fileUrl: t("رابط ملف الخط (اختياري)", "Font file link (optional)", "Lien du fichier (facultatif)"), script: t("لغة الخط", "Script", "Écriture"), arabic: t("عربي", "Arabic", "Arabe"), latin: t("لاتيني", "Latin", "Latin"), testing: t("جارٍ التجربة...", "Testing...", "Test..."), fontBad: t("لم يعمل الخط. تأكد من الاسم أو الرابط.", "The font didn't load. Check the name or link.", "Police introuvable. Vérifiez le nom ou le lien."), fontDup: t("هذا الخط موجود من قبل.", "This font is already listed.", "Cette police existe déjà."),
  addShape: t("إضافة شكل من ملف SVG", "Add a shape from an SVG file", "Ajouter une forme (SVG)"), shapeHint: t("ارفع ملف SVG فيه خط خارجي واحد، مثل فراشة أو تاج. يُرسم الإطار حول الاسم.", "Upload an SVG with a single outline, such as a butterfly or crown. It becomes the frame around the name.", "Importez un SVG avec un seul contour. Il devient le cadre autour du prénom."), shapeBad: t("لم أجد شكلًا صالحًا في هذا الملف.", "No usable outline found in this file.", "Aucun contour utilisable."), textW: t("عرض مساحة الاسم", "Name area width", "Largeur du texte"), textY: t("ارتفاع موضع الاسم", "Name position", "Position du texte"), newShape: t("شكل جديد", "New shape", "Nouvelle forme"),
  settings: t("طرق التثبيت المتاحة", "Available fixings", "Fixations"), lengths: t("المقاسات المتاحة (افصل بفاصلة)", "Available sizes (comma separated)", "Tailles (séparées par des virgules)"), addPiece: t("إضافة نوع قطعة", "Add a piece type", "Ajouter une pièce"), basedOn: t("تُعرض في المعاينة مثل", "Previewed as", "Aperçu comme"), newPiece: t("قطعة جديدة", "New piece", "Nouvelle pièce"),
  colors: t("الألوان المتوفرة فعليًا", "Colours you actually offer", "Couleurs disponibles"), needOne: t("اترك خيارًا واحدًا ظاهرًا على الأقل.", "Keep at least one option visible.", "Gardez au moins une option visible."), addTemplate: t("إضافة تصميم جاهز", "Add a ready design", "Ajouter un modèle"), newTemplate: t("تصميم جديد", "New design", "Nouveau modèle"),
};
const LN = { ar: "العربية", en: "English", fr: "Français" }, CUR = ["USD", "EUR", "XAF", "XOF"];
const input = { background: THEME.surface, border: "1px solid #BDB3A4", color: THEME.ivory }, cls = "w-full px-3 py-2 text-sm";
const card = { background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` };
const Hint = ({ children }) => <p className="text-xs" style={{ color: THEME.ivoryDim, lineHeight: 1.7 }}>{children}</p>;
const Field = ({ label, children }) => <label className="block"><span className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{label}</span>{children}</label>;
const Check = ({ on, set, children }) => <label className="inline-flex items-center gap-2 text-sm cursor-pointer py-1"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ accentColor: THEME.gold, width: 17, height: 17 }} />{children}</label>;
const Pill = ({ on, onClick, children, disabled }) => <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className="px-4 py-2 text-sm border inline-flex items-center gap-1.5 disabled:opacity-50" style={{ borderColor: on ? THEME.gold : THEME.surfaceLine, background: on ? THEME.gold : "transparent", color: on ? "#fff" : THEME.ivory }}>{children}</button>;
const Bad = ({ children }) => <p role="alert" className="text-sm" style={{ color: "#A3271F" }}>{children}</p>;
const isImg = (v) => /^data:image\/(jpeg|png|webp);base64,/.test(v || "");

/* ---------- الطلبات ---------- */
const COLS = "id,created_at,status,customer_name,customer_phone,country,piece,engraving,metal,purity,font,notes,lang,spec,preview,quote_price,quote_currency,quote_note,quoted_at,admin_note";
const PAGE = 20;
// رقم واتساب دولي: يضيف رمز البلد للأرقام المحلية
export function waNumber(phone, country) {
  const raw = latinDigits(String(phone || "")).replace(/[^\d+]/g, ""), d = raw.replace(/\D/g, "").replace(/^00/, "");
  const code = { lebanon: "961", abidjan: "225", congo: "242" }[country];
  if (/^(\+|00)/.test(raw) || !code || (d.startsWith(code) && d.length >= 11) || (code === "961" && d.startsWith(code) && d.length >= 10)) return d;
  return code + (code === "961" ? d.replace(/^0/, "") : d);
}
const money = (r, lang) => `${Number(r.quote_price).toLocaleString(localeFor(lang), { maximumFractionDigits: 2 })} ${r.quote_currency}`;
function quoteMessage(r, info) {
  const l = ["ar", "en", "fr"].includes(r.lang) ? r.lang : "ar", desc = info(l).join(l === "ar" ? "، " : ", ");
  const note = r.quote_note ? `\n${r.quote_note}` : "";
  return {
    ar: `مرحبًا ${r.customer_name}،\nراجعنا تصميمك (طلب رقم ${r.id}): «${r.engraving}»، ${desc}.\nالسعر النهائي: ${money(r, "ar")}${note}\nهل توافق لنبدأ التصنيع؟\nمشهد للمجوهرات`,
    en: `Hello ${r.customer_name},\nWe've reviewed your design (request ${r.id}): "${r.engraving}", ${desc}.\nFinal price: ${money(r, "en")}${note}\nShall we start making it?\nMachhad Jewelry`,
    fr: `Bonjour ${r.customer_name},\nNous avons étudié votre création (demande ${r.id}) : « ${r.engraving} », ${desc}.\nPrix final : ${money(r, "fr")}${note}\nPouvons-nous lancer la fabrication ?\nMachhad Jewelry`,
  }[l];
}
function Request({ row, lang, cat, onChange }) {
  const [q, setQ] = useState({ quote_price: row.quote_price ?? "", quote_currency: row.quote_currency || { congo: "XAF", abidjan: "XOF" }[row.country] || "USD", quote_note: row.quote_note || "", admin_note: row.admin_note || "" });
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false), [ref, setRef] = useState(null);
  const s = row.spec || {}, nm = (list, id) => list.find((x) => x.id === id)?.name;
  const info = (l) => [
    (nm(cat.pieces, row.piece) || S.pieces[row.piece])?.[l] || s.names?.piece, nm(cat.shapes, s.shape)?.[l] || s.names?.shape, `${S[row.metal]?.[l]} ${row.purity}`, nm(COLORS, s.color)?.[l],
    [s.fontAr, s.fontLa].concat(s.fontAr || s.fontLa ? [] : [row.font]).map((f) => nm(cat.fonts, f)?.[l]).filter(Boolean).join(" + ") || s.names?.font, nm(SETTINGS, s.setting)?.[l],
    s.stones && `${W.stones[l]}: ${nm(STONES, s.stone)?.[l]}`, s.size && `${nm(SIZES, s.size)?.[l]} (${s.mm} ${W.mm[l]})`, s.thick && `${W.thick[l]} ${s.thick} ${W.mm[l]}`, s.length && `${(W.len[s.base] || W.len.necklace)[l]} ${s.length} ${W[s.unit]?.[l] || ""}`,
  ].filter(Boolean);
  const update = async (patch, ok) => {
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.from("design_requests").update(patch).eq("id", row.id).select("id");
    setBusy(false);
    if (error || !data?.length) return setMsg({ bad: T.updateFailed[lang] });
    onChange({ ...row, ...patch });
    // نعرض القيم كما حُفظت فعلًا (أرقام لاتينية ومسافات منظّفة)
    if (ok) { setQ((x) => Object.fromEntries(Object.keys(x).map((k) => [k, k in patch ? patch[k] ?? "" : x[k]]))); setMsg({ ok }); }
  };
  const savePrice = () => {
    const raw = latinDigits(String(q.quote_price)).replace(",", ".").trim(), n = Number(raw), notes = { quote_note: q.quote_note.trim() || null, admin_note: q.admin_note.trim() || null };
    if (raw === "" && row.quote_price == null) return update(notes, L.savePrice[lang] + " ✓");
    if (!(n > 0) || n > 1e11) return setMsg({ bad: L.badPrice[lang] });
    update({ ...notes, quote_price: Math.round(n * 100) / 100, quote_currency: q.quote_currency, quoted_at: new Date().toISOString(), ...(["new", "review"].includes(row.status) ? { status: "quoted" } : {}) }, L.savePrice[lang] + " ✓");
  };
  const dirty = String(q.quote_price) !== String(row.quote_price ?? "") || q.quote_note !== (row.quote_note || "") || (row.quote_currency && q.quote_currency !== row.quote_currency);
  const canSend = row.quote_price != null && !dirty, message = canSend ? quoteMessage(row, info) : "", phone = waNumber(row.customer_phone, row.country);
  const loadRef = async () => { const { data } = await supabase.from("design_requests").select("image").eq("id", row.id).maybeSingle(); setRef(isImg(data?.image) ? data.image : "none"); };
  return (
    <article className="p-4 grid gap-4 sm:grid-cols-[200px_1fr]" style={card} data-request={row.id}>
      <div className="space-y-2">{isImg(row.preview) ? <img src={row.preview} alt={row.engraving} style={{ width: "100%", aspectRatio: 1, objectFit: "cover" }} /> : <div className="text-xs grid place-items-center text-center p-3" style={{ aspectRatio: 1, background: "#EEE8DE" }}>{L.old[lang]}</div>}
        {ref === "none" ? <Hint>—</Hint> : ref ? <img src={ref} alt={W.ref[lang]} style={{ width: "100%" }} /> : <button type="button" onClick={loadRef} className="text-xs underline" style={{ color: THEME.gold }}>{L.showRef[lang]}</button>}
      </div>
      <div className="space-y-3 text-sm min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><b dir="auto" style={{ fontSize: 21 }}>{row.engraving}</b><p style={{ color: THEME.ivoryDim }}>#{row.id} · {new Date(row.created_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short" })}</p></div>
          <label><span className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{L.stage[lang]}</span><select value={row.status} disabled={busy} onChange={(e) => update({ status: e.target.value })} className="px-3 py-2 text-sm" style={input}>{Object.keys(L.status).filter((k) => k !== "done" || row.status === "done").map((k) => <option key={k} value={k}>{L.status[k][lang]}</option>)}</select></label>
        </div>
        <p style={{ lineHeight: 1.8 }}>{info(lang).join(" · ")}</p>
        {row.notes && <p dir="auto" style={{ whiteSpace: "pre-line", borderInlineStart: `3px solid ${THEME.gold}`, paddingInlineStart: 10 }}>{row.notes}</p>}
        <p>{row.customer_name} · <a dir="ltr" href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" style={{ color: THEME.gold, textDecoration: "underline" }}>{row.customer_phone}</a> · {COUNTRIES.find((c) => c.id === row.country)?.[lang]}</p>
        <div className="grid grid-cols-2 gap-3"><Field label={L.price[lang]}><input inputMode="decimal" dir="ltr" className={cls} style={input} value={q.quote_price} onChange={(e) => setQ({ ...q, quote_price: e.target.value })} /></Field>
          <Field label={L.currency[lang]}><select className={cls} style={input} value={q.quote_currency} onChange={(e) => setQ({ ...q, quote_currency: e.target.value })}>{CUR.map((c) => <option key={c}>{c}</option>)}</select></Field></div>
        <Field label={L.priceNote[lang]}><input dir="auto" maxLength={1000} className={cls} style={input} value={q.quote_note} onChange={(e) => setQ({ ...q, quote_note: e.target.value })} /></Field>
        <Field label={L.adminNote[lang]}><input dir="auto" maxLength={2000} className={cls} style={input} value={q.admin_note} onChange={(e) => setQ({ ...q, admin_note: e.target.value })} /></Field>
        <div className="flex flex-wrap gap-2"><Pill on onClick={savePrice} disabled={busy}>{L.savePrice[lang]}</Pill>
          {canSend && <><a href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="px-4 py-2 text-sm border inline-flex items-center gap-1.5" style={{ borderColor: "#1E7B4F", color: "#17653F" }}><MessageCircle size={15} /> {L.sendWa[lang]}</a>
            <Pill onClick={() => navigator.clipboard.writeText(message).then(() => setMsg({ ok: L.copied[lang] }), () => {})}><Copy size={14} /> {L.copy[lang]}</Pill></>}</div>
        {!canSend && <Hint>{L.sendHint[lang]}</Hint>}
        {msg && (msg.bad ? <Bad>{msg.bad}</Bad> : <p role="status" style={{ color: "#20734A" }}>{msg.ok}</p>)}
      </div>
    </article>
  );
}
function Requests({ lang, cat }) {
  const [rows, setRows] = useState(null), [err, setErr] = useState(false), [status, setStatus] = useState(""), [end, setEnd] = useState(false);
  const load = async (from) => {
    let q = supabase.from("design_requests").select(COLS).order("id", { ascending: false }).limit(PAGE);
    if (status) q = q.eq("status", status);
    if (from) q = q.lt("id", from);
    return q;
  };
  useEffect(() => { let off = false; setRows(null); setErr(false); load().then(({ data, error }) => { if (off) return; if (error) return setErr(true); setRows(data); setEnd(data.length < PAGE); }); return () => { off = true; }; }, [status]);
  const more = async () => { const { data, error } = await load(rows[rows.length - 1].id); if (error) return setErr(true); setRows((r) => [...r, ...data]); setEnd(data.length < PAGE); };
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2">{["", ...Object.keys(L.status).filter((k) => k !== "done")].map((k) => <Pill key={k} on={status === k} onClick={() => setStatus(k)}>{k ? L.status[k][lang] : L.all[lang]}</Pill>)}</div>
    {err ? <Bad>{L.loadFail[lang]}</Bad> : rows && (rows.length ? rows.map((r) => <Request key={r.id} row={r} lang={lang} cat={cat} onChange={(n) => setRows((l) => l.map((x) => (x.id === n.id ? n : x)))} />) : <Hint>{L.none[lang]}</Hint>)}
    {rows?.length > 0 && !end && <Pill onClick={more}>{L.more[lang]}</Pill>}
  </div>;
}

/* ---------- الإعدادات ---------- */
// يستخرج أطول خط خارجي من ملف SVG ويحوّله إلى مسار داخل مربع 100×100. لا يُدرج أي شيء آخر من الملف بالصفحة
export async function outlineFromSvg(file) {
  if (file.size > 500000) return null;
  const doc = new DOMParser().parseFromString(await file.text(), "image/svg+xml"), NS = "http://www.w3.org/2000/svg";
  const root = document.createElementNS(NS, "svg"); root.style.cssText = "position:absolute;width:10px;height:10px;visibility:hidden"; document.body.appendChild(root);
  let best = null;
  try {
    for (const el of [...doc.querySelectorAll("path,circle,ellipse,rect,polygon")].filter((e) => !e.closest("defs,clipPath,mask")).slice(0, 60)) {
      const ds = el.localName === "path" ? (el.getAttribute("d") || "").split(/(?=M)/).filter((x) => x.trim()).slice(0, 60) : [null];
      for (const d of ds) {
        let host = root;
        const chain = []; for (let p = el; p && p.nodeType === 1; p = p.parentNode) if (p.getAttribute("transform")) chain.unshift(p.getAttribute("transform"));
        for (const tr of chain) { const g = document.createElementNS(NS, "g"); g.setAttribute("transform", tr); host.appendChild(g); host = g; }
        const n = document.createElementNS(NS, el.localName);
        for (const a of ["cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "points"]) if (el.hasAttribute(a)) n.setAttribute(a, el.getAttribute(a));
        if (d) n.setAttribute("d", d);
        host.appendChild(n);
        try {
          const len = n.getTotalLength(), m = n.getCTM();
          if (!(len > 0)) continue;
          const pts = Array.from({ length: 220 }, (_, i) => n.getPointAtLength((len * i) / 220)).map((p) => [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]);
          const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
          if (!best || w * h > best.w * best.h) best = { pts, x0, y0, w, h };
        } catch { /* عنصر غير صالح */ }
      }
    }
  } finally { root.remove(); }
  if (!best || !(best.w > 0) || !(best.h > 0)) return null;
  const k = 92 / Math.max(best.w, best.h), ox = 50 - (best.w * k) / 2, oy = 50 - (best.h * k) / 2;
  return "M" + best.pts.map(([x, y]) => `${((x - best.x0) * k + ox).toFixed(1)} ${((y - best.y0) * k + oy).toFixed(1)}`).join(" L") + " Z";
}
const Names = ({ x, set }) => <div className="grid sm:grid-cols-3 gap-2">{["ar", "en", "fr"].map((l) => <Field key={l} label={LN[l]}><input dir={l === "ar" ? "rtl" : "ltr"} maxLength={60} className={cls} style={input} value={x.name[l]} onChange={(e) => set({ name: { ...x.name, [l]: e.target.value } })} /></Field>)}</div>;
const Toggles = ({ label, all, value, set, lang }) => <div><span className="text-xs block" style={{ color: THEME.ivoryDim }}>{label}</span><div className="flex flex-wrap gap-x-5">{all.map((a) => <Check key={a.id} on={value.includes(a.id)} set={(v) => set(v ? [...value, a.id] : value.filter((i) => i !== a.id))}>{a.name[lang]}</Check>)}</div></div>;
function Lengths({ x, set, lang }) {
  const [v, setV] = useState(x.lengths.join(", "));
  return <Field label={L.lengths[lang]}><input dir="ltr" className={cls} style={input} value={v} onChange={(e) => { setV(e.target.value); set({ lengths: latinDigits(e.target.value).split(/[,،\s]+/).map(Number).filter((n) => n > 0 && n < 200) }); }} /></Field>;
}
function FontSample({ font, text }) { const [ok, setOk] = useState(false); useEffect(() => { let off = false; loadFont(font, text).then((v) => !off && setOk(v)); return () => { off = true; }; }, [font.family]); return <div dir="auto" style={{ fontFamily: `'${font.family}', serif`, fontSize: 30, lineHeight: 1.7, minHeight: 52, opacity: ok ? 1 : 0.25, overflow: "hidden", whiteSpace: "nowrap" }}>{text}</div>; }

function StudioSettings({ lang, kind, cat, setCat, sample, setSample }) {
  const [add, setAdd] = useState({ family: "", url: "", script: "ar" }), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => setMsg(""), [kind]);
  const list = cat[kind], put = (l) => setCat({ ...cat, [kind]: l });
  const set = (id, patch) => {
    if (patch.show === false && list.filter((x) => x.show && (kind !== "fonts" || x.ar === list.find((y) => y.id === id).ar)).length < 2) return setMsg(L.needOne[lang]);
    setMsg(""); put(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };
  const create = (x) => { setMsg(""); put([{ ...x, id: "x-" + Date.now().toString(36), show: true, custom: true }, ...list]); };
  const addFont = async () => {
    const family = add.family.trim(), url = add.url.trim();
    if (!FAMILY_RE.test(family) || (url && !/^https:\/\//.test(url))) return setMsg(L.fontBad[lang]);
    if (list.some((f) => f.family.toLowerCase() === family.toLowerCase())) return setMsg(L.fontDup[lang]);
    setBusy(true); const f = { family, ...(url ? { url } : {}), ar: add.script === "ar", la: add.script === "la", for: [], name: { ar: family, en: family, fr: family } };
    const ok = await loadFont(f, add.script === "ar" ? "مشهد" : "Machhad"); setBusy(false);
    if (!ok) return setMsg(L.fontBad[lang]);
    create(f); setAdd({ family: "", url: "", script: add.script });
  };
  const addShape = async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; const d = await outlineFromSvg(file).catch(() => null); if (!d) return setMsg(L.shapeBad[lang]); create({ d, box: [50, 50, 70, 30], for: [], name: { ...L.newShape } }); };
  const thumb = (x) => { const p = kind === "shapes" ? { shape: x.id } : kind === "pieces" ? { piece: x.id } : kind === "metals" ? { metal: x.id, color: x.colors[0] } : { ...x, name: 0 }; const all = { ...cat, [kind]: list.map((y) => (y.id === x.id ? { ...y, show: true } : y)) }; return <div style={{ width: 150, height: 120, flex: "none", background: "#211f1d" }}><Preview r={resolve(all, { text: sample, ...p }, sample)} fit={1} style={{ width: "100%", height: "100%", display: "block" }} /></div>; };
  const sel = (label, value, opts, on) => <Field label={label}><select className={cls} style={input} value={value} onChange={(e) => on(e.target.value)}>{opts.map((o) => <option key={o.id} value={o.id}>{o.name[lang]}</option>)}</select></Field>;
  return <div className="space-y-4">
    <Field label={L.sample[lang]}><input dir="auto" maxLength={24} className={cls} style={{ ...input, maxWidth: 260 }} value={sample} onChange={(e) => setSample(e.target.value)} /></Field>
    {kind === "fonts" && <div className="p-4 space-y-3" style={card}><b className="text-sm">{L.addFont[lang]}</b><Hint>{L.fontHint[lang]}</Hint>
      <div className="grid sm:grid-cols-3 gap-3"><Field label={L.family[lang]}><input dir="ltr" maxLength={50} className={cls} style={input} value={add.family} onChange={(e) => setAdd({ ...add, family: e.target.value })} /></Field><Field label={L.fileUrl[lang]}><input dir="ltr" maxLength={500} className={cls} style={input} value={add.url} onChange={(e) => setAdd({ ...add, url: e.target.value })} /></Field><Field label={L.script[lang]}><select className={cls} style={input} value={add.script} onChange={(e) => setAdd({ ...add, script: e.target.value })}><option value="ar">{L.arabic[lang]}</option><option value="la">{L.latin[lang]}</option></select></Field></div>
      <Pill onClick={addFont} disabled={busy}><Plus size={14} /> {(busy ? L.testing : L.addFont)[lang]}</Pill></div>}
    {kind === "shapes" && <div className="p-4 space-y-3" style={card}><Hint>{L.shapeHint[lang]}</Hint><label className="px-4 py-2 text-sm border inline-flex items-center gap-1.5 cursor-pointer" style={{ borderColor: THEME.surfaceLine }}><Plus size={14} /> {L.addShape[lang]}<input type="file" accept=".svg,image/svg+xml" onChange={addShape} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} /></label></div>}
    {kind === "pieces" && <Pill onClick={() => create({ base: "pendant", unit: "", settings: ["bail", "sides", "hidden"], lengths: [], name: { ...L.newPiece } })}><Plus size={14} /> {L.addPiece[lang]}</Pill>}
    {kind === "templates" && <Pill onClick={() => create({ piece: "necklace", shape: "none", metal: "gold-18", color: "yellow", fontAr: "ruqaa", fontLa: "script", for: ["women"], name: { ...L.newTemplate } })}><Plus size={14} /> {L.addTemplate[lang]}</Pill>}
    {msg && <Bad>{msg}</Bad>}
    {list.map((x) => <div key={x.id} className="p-4 flex flex-wrap sm:flex-nowrap gap-4" style={{ ...card, opacity: x.show ? 1 : 0.62 }} data-item={x.id}>
      {kind !== "fonts" && x.id !== "custom" && thumb(x)}
      <div className="flex-1 space-y-3 min-w-0">
        {kind === "fonts" && <FontSample font={x} text={x.ar === /[\u0600-\u06FF]/.test(sample) ? sample : x.ar ? "مشهد" : "Machhad"} />}
        <Names x={x} set={(p) => set(x.id, p)} />
        {["fonts", "shapes", "templates"].includes(kind) && <Toggles label={L.forWho[lang]} all={AUDIENCES} value={x.for} set={(v) => set(x.id, { for: v })} lang={lang} />}
        {kind === "shapes" && x.custom && <div className="grid grid-cols-2 gap-4"><Field label={L.textW[lang]}><input type="range" min="20" max="96" value={x.box[2]} onChange={(e) => set(x.id, { box: [x.box[0], x.box[1], +e.target.value, x.box[3]] })} style={{ width: "100%", accentColor: THEME.gold }} /></Field><Field label={L.textY[lang]}><input type="range" min="15" max="85" value={x.box[1]} onChange={(e) => set(x.id, { box: [x.box[0], +e.target.value, x.box[2], x.box[3]] })} style={{ width: "100%", accentColor: THEME.gold }} /></Field></div>}
        {kind === "pieces" && <>
          {x.custom && sel(L.basedOn[lang], x.base, PIECES, (b) => { const p = PIECES.find((y) => y.id === b); set(x.id, { base: b, unit: p.unit, settings: p.settings, lengths: p.lengths }); })}
          {(() => { const base = PIECES.find((p) => p.id === x.base); return <>{base.settings.length > 1 && <Toggles label={L.settings[lang]} all={SETTINGS.filter((s) => base.settings.includes(s.id))} value={x.settings} set={(v) => (v.length ? set(x.id, { settings: v }) : setMsg(L.needOne[lang]))} lang={lang} />}{base.unit && <Lengths key={x.base} x={x} set={(p) => set(x.id, p)} lang={lang} />}</>; })()}</>}
        {kind === "metals" && <Toggles label={L.colors[lang]} all={COLORS} value={x.colors} set={(v) => (v.length ? set(x.id, { colors: v }) : setMsg(L.needOne[lang]))} lang={lang} />}
        {kind === "templates" && <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{sel(S.dsPiece[lang], x.piece, cat.pieces, (v) => set(x.id, { piece: v }))}{sel(W.steps.shape[lang], x.shape, cat.shapes, (v) => set(x.id, { shape: v }))}{sel(W.metal[lang], x.metal, cat.metals, (v) => set(x.id, { metal: v, color: cat.metals.find((m) => m.id === v).colors[0] }))}{sel(W.color[lang], x.color, COLORS.filter((c) => cat.metals.find((m) => m.id === x.metal)?.colors.includes(c.id)), (v) => set(x.id, { color: v }))}{sel(W.arFonts[lang], x.fontAr, cat.fonts.filter((f) => f.ar), (v) => set(x.id, { fontAr: v }))}{sel(W.laFonts[lang], x.fontLa, cat.fonts.filter((f) => f.la), (v) => set(x.id, { fontLa: v }))}</div>}
        <div className="flex flex-wrap items-center justify-between gap-3"><Check on={x.show} set={(v) => set(x.id, { show: v })}>{L.show[lang]}</Check>{x.custom && <button type="button" className="inline-flex items-center gap-1.5 text-sm" style={{ color: "#A3271F" }} onClick={() => put(list.filter((y) => y.id !== x.id))}><Trash2 size={14} /> {L.del[lang]}</button>}</div>
      </div>
    </div>)}
  </div>;
}

export function AdminStudio({ lang, config, onSaved, canEdit, canRequests, normalize }) {
  const [tab, setTab] = useState(canRequests ? "requests" : "fonts");
  const [cat, setCat] = useState(() => buildCatalog(config)), [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false), [msg, setMsg] = useState(null), [sample, setSample] = useState(lang === "ar" ? "سارة" : "Sarah");
  const change = (c) => { setMsg(null); setDirty(true); setCat(c); };
  const save = async () => {
    setSaving(true); setMsg(null);
    const studio = compactCatalog(buildCatalog(cat));
    // نقرأ أحدث إعدادات أولًا حتى لا نمحو ما حُفظ من تبويب واجهة المتجر
    const cur = await supabase.from("site_settings").select("storefront").eq("id", 1).maybeSingle();
    const next = !cur.error && cur.data ? { ...(cur.data.storefront || {}), studio } : null;
    const res = next ? await supabase.from("site_settings").update({ storefront: next, updated_at: new Date().toISOString() }).eq("id", 1).select("id") : { error: true };
    setSaving(false);
    if (res.error || !res.data?.length) return setMsg({ bad: T.updateFailed[lang] });
    setCat(buildCatalog(studio)); setDirty(false); onSaved(normalize(next)); setMsg({ ok: L.saved[lang] });
  };
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap gap-2">{[canRequests && "requests", ...(canEdit ? ["fonts", "shapes", "pieces", "metals", "templates"] : [])].filter(Boolean).map((k) => <Pill key={k} on={tab === k} onClick={() => setTab(k)}>{L[k][lang]}</Pill>)}</div>
      {tab === "requests" ? <Requests lang={lang} cat={cat} /> : <StudioSettings lang={lang} kind={tab} cat={cat} setCat={change} sample={sample} setSample={setSample} />}
      {canEdit && (tab !== "requests" || dirty) && <div className="sticky bottom-0 p-3 flex flex-wrap items-center gap-3" style={{ ...card, zIndex: 5 }}>
        <button type="button" onClick={save} disabled={saving || !dirty} className="px-8 py-2.5 text-sm dr-btn-gold disabled:opacity-50 inline-flex items-center gap-2"><Tick size={15} /> {(saving ? L.saving : L.save)[lang]}</button>
        {msg ? (msg.bad ? <Bad>{msg.bad}</Bad> : <p role="status" className="text-sm" style={{ color: "#20734A" }}>{msg.ok}</p>) : dirty && <Hint>{L.unsaved[lang]}</Hint>}
      </div>}
    </div>
  );
}
