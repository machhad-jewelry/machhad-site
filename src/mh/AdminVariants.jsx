// محرّر المنتج متعدد الخيارات داخل نموذج المنتج. لا يحفظ شيئًا بنفسه: الحفظ مع زر حفظ المنتج (save_product_variants)
import React, { useMemo, useState } from "react";
import { ArrowUp, ArrowDown, ChevronDown, ChevronUp, Copy, Plus, Search, Trash2, Wand2, X } from "lucide-react";
import { THEME } from "./theme";
import { OPTION_TYPES, labelOf, pick, valueId } from "./variants";
import { normalizeSearch } from "./facts";
import { latinDigits } from "./strings";
import { threeNames } from "./names";

const t = (ar, en, fr) => ({ ar, en, fr });
const L = {
  type: t("نوع المنتج", "Product type", "Type de produit"), simple: t("منتج عادي", "Simple product", "Produit simple"), variable: t("منتج متعدد الخيارات", "Variable product", "Produit à options"),
  options: t("ما الذي يختاره الزبون؟", "What does the customer choose?", "Que choisit le client ?"),
  custom: t("خيار آخر", "Other option", "Autre option"), optName: t("اسم الخيار", "Option name", "Nom de l'option"), addOpt: t("إضافة", "Add", "Ajouter"),
  values: t("أضف عدة قيم معًا، بينها فاصلة", "Add several values at once, separated by commas", "Ajoutez plusieurs valeurs, séparées par des virgules"),
  valuesPh: t("علي، محمد، حسن، زينب", "Ali, Mohamed, Hassan", "Ali, Mohamed, Hassan"),
  make: t("أضف إلى القائمة", "Add to the list", "Ajouter à la liste"), makeAll: t("ولّد كل التركيبات", "Create all combinations", "Créer toutes les combinaisons"),
  prefix: t("بداية كود الصنف (SKU)", "Item code prefix (SKU)", "Préfixe du code (SKU)"),
  list: t("قائمة الخيارات", "Options list", "Liste des options"), total: t("إجمالي المخزون", "Total stock", "Stock total"), activeTotal: t("المعروض للبيع", "On sale", "En vente"),
  search: t("ابحث بالاسم أو الكود أو الباركود", "Search by name, code or barcode", "Rechercher par nom, code ou code-barres"),
  empty: t("لا توجد خيارات بعد. اكتب الأسماء في الخانة أعلاه ثم أضفها.", "No options yet. Type the names above, then add them.", "Aucune option. Saisissez les noms ci-dessus puis ajoutez-les."),
  stock: t("المخزون", "Stock", "Stock"), price: t("السعر ($)", "Price ($)", "Prix ($)"), was: t("السعر قبل الخصم ($)", "Price before discount ($)", "Prix avant remise ($)"), weight: t("الوزن (غرام)", "Weight (g)", "Poids (g)"),
  parent: t("سعر المنتج", "Product price", "Prix du produit"), parentW: t("وزن المنتج", "Product weight", "Poids du produit"), barcode: t("الباركود (اختياري)", "Barcode (optional)", "Code-barres (facultatif)"), sku: t("كود الصنف (SKU)", "Item code (SKU)", "Code article (SKU)"),
  gen: t("توليد", "Generate", "Générer"), photos: t("صور هذا الخيار", "Photos of this option", "Photos de cette option"), noPhoto: t("بلا صورة: تظهر صورة المنتج العامة", "No photo: the product's main photo is shown", "Sans photo : la photo principale s'affiche"),
  main: t("الرئيسية", "Main", "Principale"), makeMain: t("اجعلها أولى", "Make main", "En premier"), active: t("مفعّل", "Active", "Actif"), off: t("معطّل", "Disabled", "Désactivé"), out: t("نفد المخزون", "Out of stock", "Épuisé"),
  up: t("تقديم", "Move up", "Monter"), down: t("تأخير", "Move down", "Descendre"), copy: t("نسخ", "Duplicate", "Dupliquer"), del: t("حذف", "Delete", "Supprimer"), sure: t("تأكيد الحذف", "Confirm delete", "Confirmer"), open: t("تعديل التفاصيل", "Edit details", "Modifier"), close: t("إغلاق التفاصيل", "Close details", "Fermer"),
  bulk: t("تعديل جماعي", "Bulk edit", "Modification groupée"), all: t("تحديد الكل", "Select all", "Tout sélectionner"), chosen: t("المحدد", "Selected", "Sélection"), apply: t("تطبيق", "Apply", "Appliquer"),
  setStock: t("المخزون يصبح", "Set stock to", "Fixer le stock à"), addStock: t("زيادة المخزون (أو إنقاصه بـ -)", "Add to stock (or use -)", "Ajouter au stock (ou -)"), setPrice: t("السعر يصبح ($)", "Set price to ($)", "Fixer le prix à ($)"), useParent: t("اعتماد سعر المنتج", "Use the product price", "Utiliser le prix du produit"), setWeight: t("الوزن يصبح (غرام)", "Set weight to (g)", "Fixer le poids à (g)"), enable: t("تفعيل", "Enable", "Activer"), disable: t("تعطيل", "Disable", "Désactiver"),
  copyOf: t("نسخة", "copy", "copie"),
  wholesale: t("سعر الجملة المحدد للمنتج يُطبّق على الخيارات التي تعتمد سعر المنتج فقط.", "The product's wholesale price applies only to options that use the product price.", "Le prix de gros s'applique uniquement aux options au prix du produit."),
};
export const E = {
  noOption: t("اختر نوع خيار واحدًا على الأقل (مثل الاسم).", "Pick at least one option type (such as Name).", "Choisissez au moins un type d'option."),
  none: t("أضف خيارًا واحدًا على الأقل.", "Add at least one option.", "Ajoutez au moins une option."),
  name: t("أكمل الاسم بالعربية والإنجليزية والفرنسية", "Fill in the Arabic, English and French names", "Complétez les noms en arabe, anglais et français"),
  dupName: t("هذا الخيار مكرر", "This option is repeated", "Option en double"),
  sku: t("كود الصنف مطلوب: أحرف إنجليزية وأرقام فقط", "Item code required: Latin letters and digits only", "Code requis : lettres latines et chiffres"),
  dupSku: t("كود الصنف مستخدم من قبل", "This item code is already used", "Code article déjà utilisé"),
  barcode: t("الباركود: أرقام أو أحرف إنجليزية فقط", "Barcode: digits or Latin letters only", "Code-barres : chiffres ou lettres latines"),
  dupBarcode: t("الباركود مستخدم من قبل", "This barcode is already used", "Code-barres déjà utilisé"),
  stock: t("المخزون يجب أن يكون عددًا صحيحًا، صفرًا أو أكثر", "Stock must be a whole number, zero or more", "Le stock doit être un entier positif"),
  price: t("السعر يجب أن يكون أكبر من صفر، وأقل من السعر قبل الخصم", "Price must be above zero and below the price before discount", "Le prix doit être positif et inférieur au prix avant remise"),
  weight: t("الوزن يجب أن يكون أكبر من صفر", "Weight must be above zero", "Le poids doit être positif"),
  forbidden: t("حسابك لا يملك صلاحية تعديل هذا المنتج.", "Your account can't edit this product.", "Votre compte ne peut pas modifier ce produit."),
  failed: t("حُفظ المنتج، لكن تعذّر حفظ الخيارات. اضغط حفظ مرة أخرى.", "The product was saved, but its options weren't. Press save again.", "Produit enregistré, mais pas ses options. Réessayez."),
};
// خطأ الخادم ← رسالة مفهومة
export const serverError = (m, lang) => (/sku/.test(m) ? E.dupSku : /barcode/.test(m) ? E.dupBarcode : /combo/.test(m) ? E.dupName : /forbidden/.test(m) ? E.forbidden : E.failed)[lang];

const uid = () => "v-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
const LANGS = ["ar", "en", "fr"];
const up = (s) => latinDigits(s || "").toUpperCase().replace(/\s+/g, "");
const str = (x) => (x == null ? "" : String(x));

export const toForm = (v) => ({ ...v, stock: String(v.stock), stockBase: v.stock, price: str(v.price), originalPrice: str(v.originalPrice), weightGrams: str(v.weightGrams) });
export const toRow = (v) => ({
  id: v.id, values: v.values, sku: up(v.sku), barcode: latinDigits(v.barcode || "").trim(), images: v.images, thumbnails: v.thumbnails.map((x) => x || ""), originals: v.originals.map((x) => x || ""),
  stock: Number(v.stock) || 0, ...(v.stockBase != null ? { stock_base: v.stockBase } : {}), price: v.price, original_price: v.originalPrice, weight_grams: v.weightGrams, active: v.active,
});
const blank = (values, sku) => ({ id: uid(), values, sku, barcode: "", images: [], thumbnails: [], originals: [], stock: "0", price: "", originalPrice: "", weightGrams: "", active: true });

function codePart(x) {
  const s = (x?.en || x?.fr || x?.ar || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s;
}
// WB01 + Ali ← WB01-ALI. الاسم الطويل يُختصر لثلاثة أحرف، ويطول أو يأخذ رقمًا إن تكرر
export function makeSku(prefix, options, values, taken) {
  const parts = options.map((o) => codePart(values[o.key]) || "X"), head = up(prefix).replace(/[^A-Z0-9._-]/g, "").replace(/^[^A-Z0-9]+/, "").slice(0, 16) || "MH";
  for (let n = 3; n <= 8; n++) { const c = [head, ...parts.map((x) => x.slice(0, n))].join("-").slice(0, 38); if (!taken.has(c)) return c; }
  for (let i = 2; ; i++) { const c = [head, ...parts.map((x) => x.slice(0, 6))].join("-").slice(0, 35) + "-" + i; if (!taken.has(c)) return c; }
}

// others: أكواد وباركودات كل المنتجات والخيارات الأخرى
export function checkVariants(form, others, lang) {
  if (!form.variantOptions.length) return E.noOption[lang];
  if (!form.variants.length) return E.none[lang];
  const names = new Set(), codes = new Map();
  const clash = (code, id) => { if (others.has(code) || (codes.has(code) && codes.get(code) !== id)) return true; codes.set(code, id); return false; };
  if (form.barcode) codes.set(up(form.barcode), "parent");
  for (const v of form.variants) {
    const at = (e) => `${labelOf(form.variantOptions, v.values, lang) || v.sku || "—"}: ${e[lang]}`;
    if (form.variantOptions.some((o) => LANGS.some((l) => !v.values[o.key]?.[l]?.trim()))) return at(E.name);
    const combo = form.variantOptions.map((o) => valueId(v.values[o.key])).join("|");
    if (names.has(combo)) return at(E.dupName); names.add(combo);
    const sku = up(v.sku), bar = up(v.barcode);
    if (!/^[A-Z0-9][A-Z0-9._-]{0,39}$/.test(sku)) return at(E.sku);
    if (clash(sku, v.id)) return at(E.dupSku);
    if (bar && !/^[0-9A-Z-]{1,40}$/.test(bar)) return at(E.barcode);
    if (bar && clash(bar, v.id)) return at(E.dupBarcode);
    if (!/^\d{1,6}$/.test(String(v.stock).trim())) return at(E.stock);
    if ((v.price !== "" && !(Number(v.price) > 0)) || (v.originalPrice !== "" && !(v.price !== "" && Number(v.originalPrice) > Number(v.price)))) return at(E.price);
    if (v.weightGrams !== "" && !(Number(v.weightGrams) > 0)) return at(E.weight);
  }
  return "";
}
export const codesOf = (products, exceptId) => new Set(products.filter((p) => p.id !== exceptId).flatMap((p) => [p.barcode, ...(p.allVariants || []).flatMap((v) => [v.sku, v.barcode])]).filter(Boolean).map(up));

export function TypeSwitch({ lang, on, onChange, title = L.type, off = L.simple, yes = L.variable, hint }) {
  return (
    <fieldset className="mb-5">
      <legend className="text-sm mb-2" style={{ color: THEME.ivory }}>{title[lang]}</legend>
      <div className="flex gap-2">
        {[[false, off], [true, yes]].map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={on === v} onClick={() => onChange(v)} className="flex-1 px-3 py-2.5 rounded-lg text-sm border"
            style={on === v ? { background: THEME.gold, borderColor: THEME.gold, color: "#fff" } : { borderColor: THEME.surfaceLine, color: THEME.ivory }}>{l[lang]}</button>
        ))}
      </div>
      {hint && <p className="text-xs mt-2" style={{ color: THEME.ivoryDim }}>{hint[lang]}</p>}
    </fieldset>
  );
}

export function VariantEditor({ lang, form, setForm, products, productId, readPhotos, basePrice, weightSale }) {
  const options = form.variantOptions, rows = form.variants, onDemand = !!form.madeToOrder; // على الطلب: لا مخزون
  const [draft, setDraft] = useState({});
  const [prefix, setPrefix] = useState(() => rows[0]?.sku?.split("-")[0] || "");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);
  const [delId, setDelId] = useState(null);
  const [marked, setMarked] = useState(() => new Set());
  const [bulk, setBulk] = useState({ op: form.madeToOrder ? "setWeight" : "setStock", v: "" });
  const [custom, setCustom] = useState(null);
  const others = useMemo(() => codesOf(products, productId), [products, productId]);

  const setRows = (fn) => setForm((f) => ({ ...f, variants: fn(f.variants) }));
  const patch = (id, x) => setRows((l) => l.map((v) => (v.id === id ? { ...v, ...x } : v)));
  const taken = (except) => new Set([...others, ...rows.filter((v) => v.id !== except).flatMap((v) => [up(v.sku), up(v.barcode)]), up(form.barcode || "")]);
  const head = () => prefix || form.barcode || (form.nameEn || "").split(/\s+/).map((w) => w[0] || "").join("") || "MH";

  const toggleOption = (o) => setForm((f) => (f.variantOptions.some((x) => x.key === o.key)
    ? { ...f, variantOptions: f.variantOptions.filter((x) => x.key !== o.key) }
    : f.variantOptions.length < 5 ? { ...f, variantOptions: [...f.variantOptions, { key: o.key, name: o.name }] } : f));
  const addCustom = () => {
    const text = custom.trim(); if (!text) return;
    toggleOption({ key: "c" + Date.now().toString(36), name: Object.fromEntries(LANGS.map((l) => [l, threeNames(text)[l] || text])) });
    setCustom(null);
  };
  const list = (key) => (draft[key] || "").split(/[,،;؛\n]+/).map((x) => latinDigits(x).trim()).filter(Boolean).slice(0, 200);
  const ready = options.length > 0 && options.every((o) => list(o.key).length);
  const generate = () => {
    if (!ready) return;
    const combos = options.reduce((acc, o) => acc.flatMap((c) => list(o.key).map((x) => ({ ...c, [o.key]: threeNames(x) }))), [{}]).slice(0, 500);
    setForm((f) => {
      const have = new Set(f.variants.map((v) => options.map((o) => valueId(v.values[o.key])).join("|"))), codes = taken();
      const fresh = [];
      combos.forEach((values) => {
        const id = options.map((o) => valueId(values[o.key])).join("|");
        if (have.has(id)) return; have.add(id);
        const sku = makeSku(head(), options, values, codes); codes.add(sku);
        fresh.push(blank(values, sku));
      });
      return { ...f, variants: [...f.variants, ...fresh].slice(0, 500) };
    });
    setDraft({});
  };
  const duplicate = (v) => {
    const values = Object.fromEntries(options.map((o, i) => [o.key, i === 0 ? { ar: "", en: "", fr: "" } : { ...v.values[o.key] }]));
    const { stockBase, ...rest } = v;
    // بلا صور ولا مخزون: صورة اسم آخر أو كمية غير موجودة خطأ يصل للزبون
    const copy = { ...rest, id: uid(), values, sku: "", barcode: "", images: [], thumbnails: [], originals: [], stock: "0" };
    setRows((l) => { const i = l.findIndex((x) => x.id === v.id); return [...l.slice(0, i + 1), copy, ...l.slice(i + 1)]; });
    setQuery(""); setOpenId(copy.id);
  };
  const move = (id, by) => setRows((l) => { const i = l.findIndex((x) => x.id === id), j = i + by; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const setValue = (v, key, l, text) => {
    const cur = v.values[key] || {}, next = { ...cur, [l]: text };
    // كتابة العربية تقترح اللاتينية ما دامت الخانتان فارغتين أو من اقتراح سابق
    if (l === "ar") { const was = threeNames(cur.ar || ""), now = threeNames(text); ["en", "fr"].forEach((k) => { if (!cur[k] || cur[k] === was[k]) next[k] = now[k]; }); }
    if (l === "en" && (!cur.fr || cur.fr === cur.en)) next.fr = text;
    patch(v.id, { values: { ...v.values, [key]: next } });
  };
  const addPhotos = async (v, files) => {
    const got = await readPhotos(files, 10 - v.images.length);
    if (got.length) setRows((l) => l.map((x) => (x.id === v.id ? { ...x, images: [...x.images, ...got.map((g) => g.full)], thumbnails: [...x.thumbnails, ...got.map((g) => g.thumbnail)], originals: [...x.originals, ...got.map((g) => g.original)] } : x)));
  };
  const rephoto = (v, fn) => patch(v.id, { images: fn(v.images), thumbnails: fn(v.images.map((_, i) => v.thumbnails[i] || null)), originals: fn(v.images.map((_, i) => v.originals[i] || null)) });

  const needle = normalizeSearch(query);
  const shown = needle ? rows.filter((v) => normalizeSearch([...Object.values(v.values).flatMap((x) => [x.ar, x.en, x.fr]), v.sku, v.barcode].join(" ")).includes(needle)) : rows;
  const total = rows.reduce((n, v) => n + (Number(v.stock) || 0), 0), live = rows.reduce((n, v) => n + (v.active ? Number(v.stock) || 0 : 0), 0);
  const picked = rows.filter((v) => marked.has(v.id));
  const needsValue = ["setStock", "addStock", "setPrice", "setWeight"].includes(bulk.op);
  const value = Number(latinDigits(bulk.v)), bulkOk = picked.length > 0 && (!needsValue || (bulk.v !== "" && Number.isFinite(value) && (bulk.op === "addStock" ? Number.isInteger(value) : bulk.op === "setStock" ? Number.isInteger(value) && value >= 0 : value > 0)));
  const applyBulk = () => {
    if (!bulkOk) return;
    const act = {
      setStock: () => ({ stock: String(value) }), addStock: (v) => ({ stock: String(Math.max(0, (Number(v.stock) || 0) + value)) }), setPrice: (v) => ({ price: String(value), ...(Number(v.originalPrice) > value ? {} : { originalPrice: "" }) }),
      useParent: () => ({ price: "", originalPrice: "" }), setWeight: () => ({ weightGrams: String(value) }), enable: () => ({ active: true }), disable: () => ({ active: false }),
    }[bulk.op];
    setRows((l) => l.map((v) => (marked.has(v.id) ? { ...v, ...act(v) } : v)));
    setBulk((b) => ({ ...b, v: "" }));
  };

  const input = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const line = { border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const btn = "px-3 py-2 rounded-lg text-sm inline-flex items-center justify-center gap-2 disabled:opacity-40";
  const icon = "w-9 h-9 rounded-lg inline-flex items-center justify-center disabled:opacity-30";
  const field = (label, node, cls = "") => <label className={"block " + cls}><span className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{label}</span>{node}</label>;
  const box = (props) => <input {...props} className={"w-full px-3 py-2 rounded-lg text-sm " + (props.className || "")} style={input} />;

  return (
    <section className="mb-5 p-4 rounded-lg" style={{ border: `1px solid ${THEME.gold}` }} data-variant-editor>
      <p className="text-sm mb-2" style={{ color: THEME.ivory }}>{L.options[lang]}</p>
      <div className="flex flex-wrap gap-2 mb-4">
        {[...OPTION_TYPES, ...options.filter((o) => !OPTION_TYPES.some((x) => x.key === o.key))].map((o) => {
          const on = options.some((x) => x.key === o.key);
          return <button key={o.key} type="button" aria-pressed={on} onClick={() => toggleOption(o)} className="px-3 py-1.5 rounded-lg text-sm border" style={on ? { background: THEME.gold, borderColor: THEME.gold, color: "#fff" } : line}>{pick(o.name, lang)}</button>;
        })}
        {custom === null ? <button type="button" onClick={() => setCustom("")} className="px-3 py-1.5 rounded-lg text-sm inline-flex items-center gap-1" style={{ border: `1px dashed ${THEME.surfaceLine}`, color: THEME.ivoryDim }}><Plus size={14} /> {L.custom[lang]}</button>
          : <span className="inline-flex gap-2"><input autoFocus dir="auto" maxLength={30} value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} aria-label={L.optName[lang]} placeholder={L.optName[lang]} className="px-3 py-1.5 rounded-lg text-sm w-36" style={input} /><button type="button" onClick={addCustom} className={btn} style={line}>{L.addOpt[lang]}</button></span>}
      </div>

      {options.length > 0 && <>
        <div className="grid gap-3 mb-2">
          {options.map((o) => <React.Fragment key={o.key}>{field(`${pick(o.name, lang)} — ${L.values[lang]}`, <textarea dir="auto" rows={options.length > 1 ? 1 : 2} value={draft[o.key] || ""} onChange={(e) => setDraft({ ...draft, [o.key]: e.target.value })} placeholder={o.key === "name" ? L.valuesPh[lang] : ""} className="w-full px-3 py-2 rounded-lg text-sm" style={input} />)}</React.Fragment>)}
        </div>
        <div className="flex flex-wrap items-end gap-3 mb-5">
          {field(L.prefix[lang], box({ dir: "ltr", value: prefix, maxLength: 16, placeholder: "WB01", onChange: (e) => setPrefix(up(e.target.value)) }), "w-44")}
          <button type="button" disabled={!ready} onClick={generate} className={btn} style={{ background: THEME.gold, color: "#fff" }}><Plus size={15} /> {(options.length > 1 ? L.makeAll : L.make)[lang]}</button>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
          <p className="text-sm font-semibold" style={{ color: THEME.ivory }}>{L.list[lang]} ({rows.length})</p>
          {!onDemand && <p className="text-sm" style={{ color: THEME.ivory }}>{L.total[lang]}: <b>{total}</b>{live !== total && <> · {L.activeTotal[lang]}: <b>{live}</b></>}</p>}
        </div>
        {rows.length === 0 ? <p className="text-sm py-4" style={{ color: THEME.ivoryDim }}>{L.empty[lang]}</p> : <>
          <label className="relative block mb-3"><Search size={15} className="absolute top-1/2 -translate-y-1/2 start-3" color={THEME.ivoryDim} />{box({ type: "search", dir: "auto", value: query, onChange: (e) => setQuery(e.target.value), placeholder: L.search[lang], "aria-label": L.search[lang], className: "ps-9" })}</label>
          <div className="flex flex-wrap items-center gap-2 mb-3 p-3 rounded-lg" style={{ background: THEME.bgSoft }}>
            <label className="text-sm inline-flex items-center gap-2" style={{ color: THEME.ivory }}><input type="checkbox" checked={shown.length > 0 && shown.every((v) => marked.has(v.id))} onChange={(e) => setMarked((m) => { const n = new Set(m); shown.forEach((v) => (e.target.checked ? n.add(v.id) : n.delete(v.id))); return n; })} /> {L.all[lang]}</label>
            <span className="text-xs" style={{ color: THEME.ivoryDim }}>{L.chosen[lang]}: {picked.length}</span>
            <select value={bulk.op} aria-label={L.bulk[lang]} onChange={(e) => setBulk({ op: e.target.value, v: "" })} className="px-2 py-2 rounded-lg text-sm" style={{ ...input, background: THEME.surface }}>{["setStock", "addStock", "setPrice", "useParent", "setWeight", "enable", "disable"].filter((k) => !onDemand || !/Stock/.test(k)).map((k) => <option key={k} value={k}>{L[k][lang]}</option>)}</select>
            {needsValue && <input inputMode="decimal" dir="ltr" value={bulk.v} aria-label={L[bulk.op][lang]} onChange={(e) => setBulk({ ...bulk, v: latinDigits(e.target.value) })} className="w-20 px-2 py-2 rounded-lg text-sm" style={{ ...input, background: THEME.surface }} />}
            <button type="button" disabled={!bulkOk} onClick={applyBulk} className={btn} style={{ ...line, background: THEME.surface }}>{L.apply[lang]}</button>
          </div>

          <ul className="flex flex-col gap-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {shown.map((v) => {
              const i = rows.indexOf(v), isOpen = openId === v.id, name = labelOf(options, v.values, lang) || "—";
              return (
                <li key={v.id} className="rounded-lg p-3" style={{ border: `1px solid ${isOpen ? THEME.gold : THEME.surfaceLine}`, opacity: v.active ? 1 : 0.65 }}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <input type="checkbox" checked={marked.has(v.id)} aria-label={name} onChange={() => setMarked((m) => { const n = new Set(m); n.has(v.id) ? n.delete(v.id) : n.add(v.id); return n; })} />
                    <span className="w-11 h-11 rounded overflow-hidden flex-shrink-0" style={{ background: THEME.bgSoft }}>{v.images[0] && <img src={v.thumbnails[0] || v.images[0]} alt="" className="w-full h-full object-cover" />}</span>
                    <button type="button" className="flex-1 min-w-[120px] text-start" onClick={() => setOpenId(isOpen ? null : v.id)}>
                      <b className="text-sm block" style={{ color: THEME.ivory }}>{name}</b>
                      <span className="text-xs block" style={{ color: THEME.ivoryDim }}><bdi>{v.sku || "—"}</bdi></span>
                      {!v.active ? <span className="text-xs" style={{ color: "#A3271F" }}>{L.off[lang]}</span> : !onDemand && !(Number(v.stock) > 0) && <span className="text-xs" style={{ color: "#A3271F" }}>{L.out[lang]}</span>}
                    </button>
                    {!onDemand && <label className="text-xs" style={{ color: THEME.ivoryDim }}>{L.stock[lang]}<input inputMode="numeric" dir="ltr" value={v.stock} onChange={(e) => patch(v.id, { stock: latinDigits(e.target.value) })} className="block w-16 mt-0.5 px-2 py-1.5 rounded-lg text-sm" style={input} /></label>}
                    <label className="text-xs" style={{ color: THEME.ivoryDim }}>{L.price[lang]}<input inputMode="decimal" dir="ltr" value={v.price} placeholder={basePrice > 0 ? String(basePrice) : ""} onChange={(e) => patch(v.id, { price: latinDigits(e.target.value) })} className="block w-20 mt-0.5 px-2 py-1.5 rounded-lg text-sm" style={input} /></label>
                    <span className="inline-flex gap-1">
                      <button type="button" className={icon} style={line} disabled={i === 0 || !!needle} onClick={() => move(v.id, -1)} aria-label={`${L.up[lang]} ${name}`} title={L.up[lang]}><ArrowUp size={15} /></button>
                      <button type="button" className={icon} style={line} disabled={i === rows.length - 1 || !!needle} onClick={() => move(v.id, 1)} aria-label={`${L.down[lang]} ${name}`} title={L.down[lang]}><ArrowDown size={15} /></button>
                      <button type="button" className={icon} style={line} onClick={() => duplicate(v)} aria-label={`${L.copy[lang]} ${name}`} title={L.copy[lang]}><Copy size={15} /></button>
                      {delId === v.id ? <button type="button" className={btn} style={{ background: "#A3271F", color: "#fff" }} onBlur={() => setDelId(null)} autoFocus onClick={() => { setRows((l) => l.filter((x) => x.id !== v.id)); setDelId(null); }}>{L.sure[lang]}</button>
                        : <button type="button" className={icon} style={line} onClick={() => setDelId(v.id)} aria-label={`${L.del[lang]} ${name}`} title={L.del[lang]}><Trash2 size={15} /></button>}
                      <button type="button" className={icon} style={line} aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : v.id)} aria-label={`${(isOpen ? L.close : L.open)[lang]} ${name}`} title={(isOpen ? L.close : L.open)[lang]}>{isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
                    </span>
                  </div>
                  {isOpen && (
                    <div className="mt-4 grid gap-3">
                      {options.map((o) => <div key={o.key} className="grid grid-cols-1 sm:grid-cols-3 gap-3">{LANGS.map((l) => <React.Fragment key={l}>{field(`${pick(o.name, lang)} (${l.toUpperCase()})`, box({ dir: l === "ar" ? "rtl" : "ltr", maxLength: 60, value: v.values[o.key]?.[l] || "", onChange: (e) => setValue(v, o.key, l, e.target.value) }))}</React.Fragment>)}</div>)}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {field(L.sku[lang], <span className="flex gap-2">{box({ dir: "ltr", maxLength: 40, value: v.sku, onChange: (e) => patch(v.id, { sku: up(e.target.value) }) })}<button type="button" className={btn} style={line} onClick={(e) => { e.preventDefault(); patch(v.id, { sku: makeSku(head(), options, v.values, taken(v.id)) }); }}><Wand2 size={14} /> {L.gen[lang]}</button></span>)}
                        {field(L.barcode[lang], <span className="flex gap-2">{box({ dir: "ltr", maxLength: 40, value: v.barcode, onChange: (e) => patch(v.id, { barcode: latinDigits(e.target.value) }) })}<button type="button" className={btn} style={line} onClick={(e) => { e.preventDefault(); const used = taken(v.id); let c; do { c = String(Math.floor(100000 + Math.random() * 900000)); } while (used.has(c)); patch(v.id, { barcode: c }); }}><Wand2 size={14} /> {L.gen[lang]}</button></span>)}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {field(L.was[lang], box({ inputMode: "decimal", dir: "ltr", value: v.originalPrice, disabled: v.price === "", onChange: (e) => patch(v.id, { originalPrice: latinDigits(e.target.value) }) }))}
                        {field(L.weight[lang], box({ inputMode: "decimal", dir: "ltr", value: v.weightGrams, placeholder: form.weightGrams || L.parentW[lang], onChange: (e) => patch(v.id, { weightGrams: latinDigits(e.target.value) }) }))}
                      </div>
                      <label className="text-sm inline-flex items-center gap-2" style={{ color: THEME.ivory }}><input type="checkbox" checked={v.active} onChange={(e) => patch(v.id, { active: e.target.checked })} /> {L.active[lang]}</label>
                      <div>
                        <p className="text-xs mb-2" style={{ color: THEME.ivoryDim }}>{L.photos[lang]}{!v.images.length && ` — ${L.noPhoto[lang]}`}</p>
                        <div className="flex flex-wrap gap-3">
                          {v.images.map((src, k) => (
                            <div key={k} className="relative w-20 h-20">
                              <img src={v.thumbnails[k] || src} alt="" className="w-full h-full object-cover rounded-lg" style={line} />
                              <button type="button" aria-label={`${L.del[lang]} ${k + 1}`} onClick={() => rephoto(v, (a) => a.filter((_, x) => x !== k))} className="absolute -top-2 -right-2 w-6 h-6 rounded-full flex items-center justify-center" style={{ background: THEME.garnet }}><X size={12} color="#fff" /></button>
                              {k === 0 ? <span className="absolute inset-x-0 bottom-0 text-center text-[10px] rounded-b-lg" style={{ background: THEME.gold, color: "#fff" }}>{L.main[lang]}</span>
                                : <button type="button" onClick={() => rephoto(v, (a) => [a[k], ...a.filter((_, x) => x !== k)])} className="absolute inset-x-0 bottom-0 text-center text-[10px] rounded-b-lg" style={{ background: "rgba(28,28,28,0.72)", color: "#fff" }}>{L.makeMain[lang]}</button>}
                            </div>
                          ))}
                          {v.images.length < 10 && <label className="w-20 h-20 rounded-lg flex items-center justify-center cursor-pointer focus-within:ring-2" style={{ border: `1px dashed ${THEME.surfaceLine}`, color: THEME.ivoryDim }}><Plus size={18} /><input type="file" accept="image/*" multiple className="sr-only" aria-label={L.photos[lang]} onChange={(e) => { const files = [...e.target.files]; e.target.value = ""; addPhotos(v, files); }} /></label>}
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs mt-3" style={{ color: THEME.ivoryDim }}>{L.wholesale[lang]}</p>
        </>}
      </>}
    </section>
  );
}
