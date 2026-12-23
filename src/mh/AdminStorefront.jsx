// تبويب "واجهة المتجر" و"طلبات التصميم" بلوحة الإدارة
import React, { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { supabase } from "../supabaseClient";
import { THEME } from "./theme";
import { T, COUNTRIES, localeFor } from "./strings";
import { S } from "./text";
import { normalizeStorefront, socialUrl, whatsappDigits, LANGS, SECTION_IDS, PAGE_IDS, TICKER_ROWS, DEFAULT_COINS } from "./config";
import { LETTERING } from "./DesignStudio";

const t = (ar, en, fr) => ({ ar, en, fr });
export const A = {
  tab: t("واجهة المتجر", "Storefront", "Vitrine"),
  tabDesigns: t("طلبات التصميم", "Design requests", "Demandes de création"),
  groups: { ticker: t("شريط الأسعار", "Price ticker", "Bandeau des cours"), hero: t("الواجهة الرئيسية", "Hero", "Bannière"), sections: t("أقسام الصفحة", "Page sections", "Sections"), contact: t("التواصل", "Contact", "Contact"), pages: t("السياسات والصفحات", "Policies and pages", "Politiques et pages") },
  save: t("حفظ", "Save", "Enregistrer"), saving: t("جارٍ الحفظ...", "Saving...", "Enregistrement..."),
  saved: t("تم الحفظ، والتغييرات ظاهرة بالموقع الآن.", "Saved. Changes are live on the site.", "Enregistré. Les changements sont en ligne."),
  needsSql: t("لم يُحفظ: قاعدة البيانات تحتاج تشغيل ملف supabase_schema_part21.sql مرة واحدة.", "Not saved: run supabase_schema_part21.sql once in the database first.", "Non enregistré : exécutez d'abord supabase_schema_part21.sql."),
  enabled: t("إظهار الشريط", "Show the ticker", "Afficher le bandeau"), moving: t("شريط متحرك", "Moving ticker", "Défilement"), speed: t("سرعة الحركة (20 بطيء، 200 سريع)", "Speed (20 slow, 200 fast)", "Vitesse (20 lent, 200 rapide)"),
  source: t("مصدر أسعار المعادن", "Metal price source", "Source des cours"),
  sources: { live: t("لحظي من gold-api.com، كل دقيقة (موصى به)", "Live from gold-api.com, every minute (recommended)", "Temps réel gold-api.com (recommandé)"), daily: t("يومي من currency-api", "Daily from currency-api", "Quotidien currency-api"), manual: t("يدوي: ما أحفظه بتبويب أسعار المعادن", "Manual: what I save in the metal prices tab", "Manuel : onglet des cours des métaux") },
  showSale: t("إظهار سعر البيع للغرام (شامل المصنعية) داخل نافذة الأسعار", "Show selling price per gram (making included) in the prices window", "Afficher le prix de vente au gramme (façon comprise)"),
  showSaleHint: t("انتبه: إظهاره بجانب السعر الخام يكشف هامش المصنعية للزبائن.", "Note: next to the raw price, this reveals your making margin.", "Attention : révèle votre marge de façon."),
  rows: t("الأسعار المعروضة", "Prices shown", "Cours affichés"), coins: t("أنواع الليرات", "Coin types", "Types de pièces"), coinsHint: t("القيمة = الوزن × النقاوة ÷ 1000 × سعر الغرام الخام. تأكد من الوزن والنقاوة كما تتعامل بها.", "Value = weight × fineness ÷ 1000 × raw gram price. Check weight and fineness match what you trade.", "Valeur = poids × titre ÷ 1000 × cours du gramme."),
  weight: t("الوزن (غ)", "Weight (g)", "Poids (g)"), addCoin: t("إضافة نوع", "Add a type", "Ajouter"), reset: t("استعادة الافتراضي", "Restore defaults", "Rétablir"),
  seconds: t("تبديل الصورة كل (30 إلى 40 ثانية)", "Change image every (30 to 40 seconds)", "Changer l'image toutes les (30 à 40 s)"),
  slogans: t("العبارات المتبدّلة", "Rotating phrases", "Phrases tournantes"), slogansHint: t("تظهر بالتناوب بعد عنوان الواجهة (العنوان نفسه من تبويب الجملة الرئيسية).", "Shown in turn after the main title (edited in Site content).", "Affichées après le titre principal."),
  pinned: t("قطع الواجهة", "Hero pieces", "Pièces de la bannière"), pinnedHint: t("اختر القطع التي تريد صورها بالواجهة. بدون اختيار: كل القطع المتوفرة بالتناوب.", "Pick the pieces to feature. None picked: all available pieces rotate.", "Sans sélection : toutes les pièces disponibles."),
  sections: { edit: S.editTitle, categories: S.categories, gender: t("رجالي ونسائي", "For him / for her", "Homme / femme"), stones: t("تسوّق حسب الحجر", "Shop by stone", "Par pierre"), offer: S.tabOffers, gifts: S.giftsEyebrow, custom: S.dsTitle, story: S.about, reviews: S.reviewsTitle, recent: S.recentTitle },
  sectionsHint: t("كل قسم يختفي تلقائيًا إذا لم تكن له بيانات حقيقية (عروض، تقييمات، مبيعات).", "A section hides itself when it has no real data (offers, reviews, sales).", "Une section sans données réelles se masque."),
  whatsapp: t("رقم واتساب مع رمز البلد", "WhatsApp number with country code", "Numéro WhatsApp avec indicatif"), whatsappBad: t("رقم واتساب غير صحيح. اكتبه مع رمز البلد، مثل 961...", "Invalid WhatsApp number. Include the country code, e.g. 961...", "Numéro WhatsApp invalide."), socialBad: t("رابط إنستغرام أو تيك توك غير صحيح. اكتب اسم الحساب فقط.", "Invalid Instagram or TikTok. Enter just the account name.", "Compte Instagram ou TikTok invalide."),
  account: t("اسم الحساب", "account name", "nom du compte"), contactHint: t("ما تتركه فارغًا لا يظهر بالموقع.", "Anything left empty doesn't appear on the site.", "Un champ vide n'apparaît pas."),
  pagesHint: t("اكتب سياستك الفعلية. الصفحة الفارغة لا تظهر للزبائن (ما عدا الشحن: يعرض بلدان الشحن الحالية دائمًا).", "Write your actual policy. Empty pages stay hidden (except shipping, which always lists current countries).", "Une page vide reste masquée (sauf la livraison)."),
  status: { new: t("جديد", "New", "Nouveau"), quoted: t("أُرسل السعر", "Quoted", "Devis envoyé"), done: t("مكتمل", "Done", "Terminé"), cancelled: t("ملغى", "Cancelled", "Annulé") },
  none: t("لا توجد طلبات تصميم بعد.", "No design requests yet.", "Aucune demande."), loadFail: t("تعذّر تحميل الطلبات. إذا لم تشغّل ملف supabase_schema_part21.sql بعد، فشغّله أولًا.", "Couldn't load requests. If you haven't run supabase_schema_part21.sql yet, run it first.", "Chargement impossible. Exécutez d'abord supabase_schema_part21.sql."),
};
const LN = { ar: "العربية", en: "English", fr: "Français" };
const ROW_LABEL = { "gold-oz": S.goldOz, "coins-gold": t("ليرات الذهب", "Gold coins", "Pièces d'or"), "silver-oz": S.silverOz, "coins-silver": t("ليرة الفضة", "Silver coin", "Pièce d'argent") };
const rowLabel = (id, l) => ROW_LABEL[id]?.[l] || (id.startsWith("gold-") ? `${S.gold[l]} ${id.slice(5)}` : id.startsWith("silver-") ? `${S.silver[l]} ${id.slice(7)}` : id === "eur-xaf" ? "EUR / CFA" : id.toUpperCase().replace("-", " / "));
const input = { background: THEME.surface, border: "1px solid #BDB3A4", color: THEME.ivory };
const cls = "w-full px-3 py-2 text-sm";
const Hint = ({ children }) => <p className="text-xs mt-1" style={{ color: THEME.ivoryDim, lineHeight: 1.7 }}>{children}</p>;
const Check = ({ on, set, children }) => <label className="flex items-center gap-2.5 text-sm cursor-pointer py-1"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ accentColor: THEME.gold, width: 17, height: 17 }} />{children}</label>;
const Field = ({ label, children }) => <label className="block"><span className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{label}</span>{children}</label>;
const Pill = ({ on, onClick, children }) => <button type="button" aria-pressed={on} onClick={onClick} className="px-4 py-2 text-sm border" style={{ borderColor: on ? THEME.gold : THEME.surfaceLine, background: on ? THEME.gold : "transparent", color: on ? "#fff" : THEME.ivory }}>{children}</button>;

export function AdminStorefront({ lang, config, onSaved, products }) {
  const [d, setD] = useState(() => normalizeStorefront(config));
  const [group, setGroup] = useState("ticker");
  const [tl, setTl] = useState(lang);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k, patch) => { setMsg(null); setD((x) => ({ ...x, [k]: Array.isArray(patch) ? patch : { ...x[k], ...patch } })); };
  const coins = d.ticker.coins, slogans = d.hero.slogans;
  const setCoin = (i, patch) => set("ticker", { coins: coins.map((c, k) => (k === i ? { ...c, ...patch } : c)) });

  const save = async () => {
    const c = d.contact;
    if (c.whatsapp.trim() && !whatsappDigits(c.whatsapp)) { setGroup("contact"); return setMsg({ bad: true, text: A.whatsappBad[lang] }); }
    if (["instagram", "tiktok"].some((k) => c[k].trim() && !socialUrl(k, c[k]))) { setGroup("contact"); return setMsg({ bad: true, text: A.socialBad[lang] }); }
    const next = normalizeStorefront(d);
    setSaving(true);
    const { data, error } = await supabase.from("site_settings").update({ storefront: next, updated_at: new Date().toISOString() }).eq("id", 1).select("id");
    setSaving(false);
    if (error || !data?.length) return setMsg({ bad: true, text: (error && ["PGRST204", "42703"].includes(error.code) ? A.needsSql : T.updateFailed)[lang] });
    setD(next); onSaved(next); setMsg({ text: A.saved[lang] });
  };
  const langPills = <div className="flex gap-1.5">{LANGS.map((l) => <Pill key={l} on={tl === l} onClick={() => setTl(l)}>{LN[l]}</Pill>)}</div>;
  const dir = tl === "ar" ? "rtl" : "ltr";
  const pool = products.filter((p) => !p.hidden && p.stock > 0 && (p.thumbnails?.length || p.images?.length));

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex flex-wrap gap-2 mb-6">{Object.keys(A.groups).map((g) => <Pill key={g} on={group === g} onClick={() => setGroup(g)}>{A.groups[g][lang]}</Pill>)}</div>
      <div className="space-y-5">
        {group === "ticker" && <>
          <div><Check on={d.ticker.enabled} set={(v) => set("ticker", { enabled: v })}>{A.enabled[lang]}</Check><Check on={d.ticker.moving} set={(v) => set("ticker", { moving: v })}>{A.moving[lang]}</Check></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={A.source[lang]}><select className={cls} style={input} value={d.ticker.source} onChange={(e) => set("ticker", { source: e.target.value })}>{Object.keys(A.sources).map((k) => <option key={k} value={k}>{A.sources[k][lang]}</option>)}</select></Field>
            <Field label={A.speed[lang]}><input type="number" min="20" max="200" className={cls} style={input} value={d.ticker.speed} onChange={(e) => set("ticker", { speed: e.target.value })} /></Field>
          </div>
          <div><b className="text-sm">{A.rows[lang]}</b><div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 mt-1">{TICKER_ROWS.map((id) => <Check key={id} on={!d.ticker.hidden.includes(id)} set={(v) => set("ticker", { hidden: v ? d.ticker.hidden.filter((x) => x !== id) : [...d.ticker.hidden, id] })}>{rowLabel(id, lang)}</Check>)}</div></div>
          <div><b className="text-sm">{A.coins[lang]}</b><Hint>{A.coinsHint[lang]}</Hint>
            <div className="space-y-3 mt-3">{coins.map((c, i) => (
              <div key={c.id} className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-3" style={{ border: `1px solid ${THEME.surfaceLine}` }}>
                {LANGS.map((l) => <Field key={l} label={LN[l]}><input dir={l === "ar" ? "rtl" : "ltr"} maxLength={60} className={cls} style={input} value={c.name[l]} onChange={(e) => setCoin(i, { name: { ...c.name, [l]: e.target.value } })} /></Field>)}
                <Field label={S.metal[lang]}><select className={cls} style={input} value={c.metal} onChange={(e) => setCoin(i, { metal: e.target.value })}><option value="gold">{S.gold[lang]}</option><option value="silver">{S.silver[lang]}</option></select></Field>
                <Field label={A.weight[lang]}><input type="number" step="0.001" min="0" className={cls} style={input} value={c.weight} onChange={(e) => setCoin(i, { weight: e.target.value })} /></Field>
                <Field label={S.purity[lang] + " / 1000"}><input type="number" step="0.1" min="0" max="1000" className={cls} style={input} value={c.purity} onChange={(e) => setCoin(i, { purity: e.target.value })} /></Field>
                <Check on={c.show} set={(v) => setCoin(i, { show: v })}>{A.rows[lang]}</Check>
                <button type="button" className="flex items-center gap-1.5 text-sm" style={{ color: "#A3271F" }} onClick={() => set("ticker", { coins: coins.filter((_, k) => k !== i) })}><Trash2 size={14} /> {T.deleteProduct[lang]}</button>
              </div>))}</div>
            <div className="flex gap-2 mt-3"><Pill onClick={() => set("ticker", { coins: [...coins, { id: "coin-" + Date.now(), metal: "gold", weight: "", purity: 916.7, show: true, name: { ar: "", en: "", fr: "" } }] })}><Plus size={14} style={{ display: "inline" }} /> {A.addCoin[lang]}</Pill><Pill onClick={() => set("ticker", { coins: DEFAULT_COINS })}>{A.reset[lang]}</Pill></div>
          </div>
          <div><Check on={d.ticker.showSale} set={(v) => set("ticker", { showSale: v })}>{A.showSale[lang]}</Check><Hint>{A.showSaleHint[lang]}</Hint></div>
        </>}
        {group === "hero" && <>
          <Field label={A.seconds[lang]}><input type="number" min="30" max="40" className={cls} style={{ ...input, maxWidth: 140 }} value={d.hero.seconds} onChange={(e) => set("hero", { seconds: e.target.value })} /></Field>
          <div><div className="flex flex-wrap items-center justify-between gap-3"><b className="text-sm">{A.slogans[lang]}</b>{langPills}</div><Hint>{A.slogansHint[lang]}</Hint>
            <div className="space-y-2 mt-3">{slogans.map((s, i) => <div key={i} className="flex gap-2"><input dir={dir} maxLength={90} className={cls} style={input} value={s[tl]} onChange={(e) => set("hero", { slogans: slogans.map((x, k) => (k === i ? { ...x, [tl]: e.target.value } : x)) })} /><button type="button" className="px-3" aria-label={T.deleteProduct[lang]} onClick={() => set("hero", { slogans: slogans.filter((_, k) => k !== i) })}><X size={16} /></button></div>)}</div>
            {slogans.length < 10 && <div className="mt-3"><Pill onClick={() => set("hero", { slogans: [...slogans, { ar: "", en: "", fr: "" }] })}><Plus size={14} style={{ display: "inline" }} /></Pill></div>}
          </div>
          <div><b className="text-sm">{A.pinned[lang]} {d.hero.pinned.length > 0 && `(${d.hero.pinned.length})`}</b><Hint>{A.pinnedHint[lang]}</Hint>
            <div className="grid gap-2 mt-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(92px,1fr))" }}>{pool.map((p) => { const on = d.hero.pinned.includes(p.id); return <button key={p.id} type="button" aria-pressed={on} title={p.name[lang]} onClick={() => set("hero", { pinned: on ? d.hero.pinned.filter((x) => x !== p.id) : [...d.hero.pinned, p.id] })} style={{ outline: on ? `3px solid ${THEME.gold}` : `1px solid ${THEME.surfaceLine}` }}><img src={p.thumbnails[0] || p.images[0]} alt={p.name[lang]} loading="lazy" style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", opacity: on ? 1 : 0.7 }} /></button>; })}</div>
          </div>
        </>}
        {group === "sections" && <><Hint>{A.sectionsHint[lang]}</Hint><div>{SECTION_IDS.map((id) => <Check key={id} on={d.sections[id]} set={(v) => set("sections", { [id]: v })}>{A.sections[id][lang]}</Check>)}</div></>}
        {group === "contact" && <><Hint>{A.contactHint[lang]}</Hint>
          <Field label={A.whatsapp[lang]}><input dir="ltr" type="tel" maxLength={40} className={cls} style={input} value={d.contact.whatsapp} onChange={(e) => set("contact", { whatsapp: e.target.value })} /></Field>
          {["instagram", "tiktok"].map((k) => <Field key={k} label={`${k === "tiktok" ? "TikTok" : "Instagram"} (${A.account[lang]})`}><input dir="ltr" maxLength={200} className={cls} style={input} value={d.contact[k]} onChange={(e) => set("contact", { [k]: e.target.value })} /></Field>)}</>}
        {group === "pages" && <><div className="flex flex-wrap items-center justify-between gap-3"><Hint>{A.pagesHint[lang]}</Hint>{langPills}</div>
          {PAGE_IDS.map((id) => <Field key={id} label={S.pages[id][lang]}><textarea dir={dir} rows={5} maxLength={4000} className={cls} style={input} value={d.pages[id][tl]} onChange={(e) => set("pages", { [id]: { ...d.pages[id], [tl]: e.target.value } })} /></Field>)}</>}
        {msg && <p role="status" className="text-sm" style={{ color: msg.bad ? "#A3271F" : "#20734A" }}>{msg.text}</p>}
        <button onClick={save} disabled={saving} className="w-full py-3 text-sm dr-btn-gold disabled:opacity-60">{(saving ? A.saving : A.save)[lang]}</button>
      </div>
    </div>
  );
}

export function AdminDesignRequests({ lang }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    supabase.from("design_requests").select("*").order("created_at", { ascending: false }).limit(200).then(({ data, error }) => { if (error) setErr(true); else setRows(data); });
  }, []);
  const setStatus = async (id, status) => {
    const { data, error } = await supabase.from("design_requests").update({ status }).eq("id", id).select("id");
    if (error || !data?.length) return window.alert(T.updateFailed[lang]);
    setRows((r) => r.map((x) => (x.id === id ? { ...x, status } : x)));
  };
  if (err) return <p className="text-sm">{A.loadFail[lang]}</p>;
  if (!rows) return null;
  if (!rows.length) return <p className="text-sm">{A.none[lang]}</p>;
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {rows.map((r) => (
        <article key={r.id} className="p-4 flex flex-wrap gap-4" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
          {/^data:image\/(jpeg|png|webp);base64,/.test(r.image || "") && <img src={r.image} alt="" style={{ width: 130, objectFit: "contain", alignSelf: "flex-start" }} />}
          <div className="flex-1 text-sm space-y-1.5" style={{ minWidth: 220 }}>
            <p dir="auto" style={{ fontSize: 22, fontFamily: LETTERING.find((x) => x.id === r.font)?.css }}>{r.engraving}</p>
            <p>{S.pieces[r.piece]?.[lang]} · {S[r.metal]?.[lang]} {r.purity} · {S.dsFont[lang]}: {LETTERING.find((x) => x.id === r.font)?.name[lang] || "—"}</p>
            {r.notes && <p style={{ whiteSpace: "pre-line" }}>{r.notes}</p>}
            <p>{r.customer_name} · <a dir="ltr" href={"https://wa.me/" + r.customer_phone.replace(/\D/g, "")} target="_blank" rel="noopener noreferrer" style={{ color: THEME.gold, textDecoration: "underline" }}>{r.customer_phone}</a> · {COUNTRIES.find((c) => c.id === r.country)?.[lang]}</p>
            <p style={{ color: THEME.ivoryDim }}>{new Date(r.created_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short" })}</p>
          </div>
          <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} className="px-3 py-2 text-sm self-start" style={input}>{Object.keys(A.status).map((k) => <option key={k} value={k}>{A.status[k][lang]}</option>)}</select>
        </article>
      ))}
    </div>
  );
}
