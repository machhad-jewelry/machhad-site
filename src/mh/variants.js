// المنتجات متعددة الخيارات: تحويل الصفوف، حساب سعر كل خيار، والبحث داخل الأسماء. (قاعدة البيانات: part30)
import { normalizeSearch } from "./facts";
import { withWholesale } from "./wholesale";

const t = (ar, en, fr) => ({ ar, en, fr });
export const V = {
  from: t("ابتداءً من", "From", "À partir de"),
  options: t("الخيارات", "Options", "Options"),
  soldOut: t("نفد المخزون", "Out of stock", "Rupture de stock"),
  search: t("ابحث عن الاسم", "Search for the name", "Rechercher le prénom"),
  searchOther: t("ابحث", "Search", "Rechercher"),
  noResult: t("لا يوجد هذا الاسم ضمن القطع الجاهزة.", "This name isn't among the ready pieces.", "Ce prénom n'est pas parmi les pièces prêtes."),
  noResultOther: t("لا توجد نتيجة.", "No match.", "Aucun résultat."),
  notMade: t("هذه التركيبة غير متوفرة", "This combination isn't available", "Cette combinaison n'est pas disponible"),
  readyNote: t("القطع أعلاه جاهزة في المخزون. الاسم الخاص يُصنع بالطلب بعد الاتفاق على التصميم والسعر.", "The pieces above are ready in stock. A custom name is made to order once the design and price are agreed.", "Les pièces ci-dessus sont en stock. Un prénom personnalisé est fabriqué sur commande, après accord sur le design et le prix."),
  designName: t("لم تجد اسمك؟ صمّم اسمك الخاص", "Can't find your name? Design your own", "Vous ne trouvez pas votre prénom ? Créez le vôtre"),
  designOther: t("لم تجد ما يناسبك؟ صمّم قطعتك", "Can't find what you need? Design your piece", "Vous ne trouvez pas ? Créez votre pièce"),
  model: t("الموديل المطلوب", "Requested model", "Modèle souhaité"),
  sku: t("كود الصنف", "Item code", "Code article"),
};

// أنواع الخيارات الجاهزة. ask = عنوان القسم عند الزبون، وأي نوع آخر يكتبه المشرف بنفسه
export const OPTION_TYPES = [
  { key: "name", name: t("الاسم", "Name", "Prénom"), ask: t("اختر الاسم", "Choose the name", "Choisissez le prénom") },
  { key: "letter", name: t("الحرف", "Letter", "Lettre"), ask: t("اختر الحرف", "Choose the letter", "Choisissez la lettre") },
  { key: "size", name: t("المقاس", "Size", "Taille"), ask: t("اختر المقاس", "Choose the size", "Choisissez la taille") },
  { key: "color", name: t("اللون", "Color", "Couleur"), ask: t("اختر اللون", "Choose the color", "Choisissez la couleur") },
  { key: "chain", name: t("طول السلسلة", "Chain length", "Longueur de chaîne"), ask: t("اختر طول السلسلة", "Choose the chain length", "Choisissez la longueur de chaîne") },
  { key: "stone", name: t("لون الحجر", "Stone color", "Couleur de la pierre"), ask: t("اختر لون الحجر", "Choose the stone color", "Choisissez la couleur de la pierre") },
];
export const pick = (x, lang) => x?.[lang] || x?.en || x?.ar || x?.fr || "";
export const askFor = (o, lang) => OPTION_TYPES.find((x) => x.key === o.key)?.ask[lang] || `${t("اختر", "Choose", "Choisissez")[lang]}: ${pick(o.name, lang)}`;
export const valueId = (v) => (v?.ar || v?.en || v?.fr || "").trim().toLowerCase();
export const labelOf = (options, values, lang) => (options || []).map((o) => pick(values?.[o.key], lang)).filter(Boolean).join(" · ");
export const labelsOf = (options, values) => ({ ar: labelOf(options, values, "ar"), en: labelOf(options, values, "en"), fr: labelOf(options, values, "fr") });

const num = (x) => (x == null ? null : Number(x));
export const variantRowToApp = (r) => ({
  id: r.id, productId: r.product_id, values: r.values || {}, sku: r.sku, barcode: r.barcode || "", images: r.images || [],
  thumbnails: (r.thumbnails || []).map((x) => x || null), originals: (r.originals || []).map((x) => x || null), stock: r.stock ?? 0,
  weightGrams: num(r.weight_grams), price: num(r.price), originalPrice: num(r.original_price), active: r.active !== false, sortOrder: r.sort_order ?? 0,
});

// الخيار كما يظهر للزبون: المنتج نفسه مع صور وسعر ووزن ومخزون الاسم المختار
function viewOf(p, v, weightPrice, prices) {
  const weight = p.saleMethod === "weight", own = v.price != null;
  const view = {
    ...p, variantId: v.id, sku: v.sku, barcode: v.barcode, stock: v.stock, weightGrams: v.weightGrams ?? p.weightGrams,
    variantValues: v.values, variantLabel: labelsOf(p.variantOptions, v.values), ownPhotos: v.images.length > 0,
    images: v.images.length ? v.images : p.images, thumbnails: v.images.length ? v.thumbnails : p.thumbnails,
    originalPrice: own ? v.originalPrice || 0 : p.originalPrice,
    noTrade: own || (weight && v.weightGrams != null), // نفس شرط place_order: سعر الجملة محسوب على قطعة الموديل نفسها
  };
  view.price = own ? v.price : weight ? weightPrice(view) : p.price;
  return withWholesale(view, prices);
}

// admin: السعر الأساسي يبقى كما هو بلوحة الإدارة. بالمتجر تعرض البطاقة أقل سعر متوفر
export function withVariants(p, rows, { admin, weightPrice, prices }) {
  const all = (rows || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
  if (!all.length) return { ...withWholesale(p, prices), variants: [], allVariants: [] };
  const variants = all.filter((v) => v.active).map((v) => viewOf(p, v, weightPrice, prices));
  const out = { ...withWholesale(p, prices), variants, allVariants: all, searchText: variants.map(textOf).join(" "), stock: variants.reduce((n, v) => n + v.stock, 0) };
  if (admin || !variants.length) return out;
  const open = variants.some((v) => v.stock > 0) ? variants.filter((v) => v.stock > 0) : variants;
  const low = open.reduce((a, b) => (b.price < a.price ? b : a));
  return { ...out, price: low.price, originalPrice: low.originalPrice, retailPrice: low.retailPrice, priceFrom: open.some((v) => v.price !== low.price) };
}

const textOf = (v) => normalizeSearch([...Object.values(v.variantValues || v.values || {}).flatMap((x) => [x.ar, x.en, x.fr]), v.sku, v.barcode].filter(Boolean).join(" "));
// الاسم الذي يقصده البحث: التطابق الكامل أولًا (حسن قبل حسنين)، ثم المتوفر
export function variantFor(p, query) {
  if (!p.variants?.length) return null;
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  let best = null, top = 0;
  p.variants.forEach((v) => {
    const words = textOf(v).split(/\s+/);
    let s = 0;
    terms.forEach((x) => { s += words.includes(x) ? 10 : x.length > 1 && words.some((w) => w.startsWith(x)) ? 3 : 0; });
    if (s && v.stock > 0) s += 1;
    if (s > top) { top = s; best = v; }
  });
  return best;
}
// صورة السطر بالطلب أو الفاتورة: صورة الاسم وقت الشراء
export const lineVisual = (product, it) => (it.variantImage ? { ...(product || { cat: "", color: "#B9A576", name: {} }), images: [it.variantImage], thumbnails: [it.variantImage] } : product);
