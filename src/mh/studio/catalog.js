// كتالوج استوديو التصميم: القيم الافتراضية + تعديلات لوحة الإدارة (تُحفظ داخل site_settings.storefront.studio)
import { latinDigits } from "../strings";

const t = (ar, en, fr) => ({ ar, en, fr });

export const AUDIENCES = [
  { id: "women", name: t("نسائي", "For her", "Femme") },
  { id: "men", name: t("رجالي", "For him", "Homme") },
  { id: "kids", name: t("أطفال", "Kids", "Enfant") },
  { id: "unisex", name: t("للجنسين", "Unisex", "Mixte") },
];

export const SETTINGS = [
  { id: "bail", name: t("حلقة علوية", "Top ring", "Anneau supérieur") },
  { id: "sides", name: t("حلقتان جانبيتان", "Two side rings", "Deux anneaux latéraux") },
  { id: "hidden", name: t("تثبيت مخفي", "Hidden fixing", "Fixation cachée") },
  { id: "direct", name: t("سلسلة متصلة بالاسم", "Chain joined to the name", "Chaîne soudée au prénom") },
];

// base: الرسم المستخدم بالمعاينة. الأنواع التي يضيفها المشرف تعتمد على أحد هذه الرسوم
export const PIECES = [
  { id: "necklace", name: t("سنسال للرقبة", "Necklace", "Collier"), settings: ["sides", "bail", "hidden", "direct"], unit: "cm", lengths: [40, 42, 45, 50, 55, 60] },
  { id: "bracelet", name: t("سوار لليد", "Bracelet", "Bracelet"), settings: ["sides", "hidden", "direct"], unit: "cm", lengths: [15, 16, 17, 18, 19, 20, 21] },
  { id: "ring", name: t("خاتم", "Ring", "Bague"), settings: [], unit: "mm", lengths: [48, 50, 52, 54, 56, 58, 60, 62, 64, 66] },
  { id: "anklet", name: t("خلخال", "Anklet", "Bracelet de cheville"), settings: ["sides", "hidden", "direct"], unit: "cm", lengths: [21, 22, 23, 24, 25, 26] },
  { id: "keychain", name: t("تعليقة مفاتيح", "Keychain", "Porte-clés"), settings: ["bail"], unit: "", lengths: [] },
  { id: "pendant", name: t("تعليقة دون سنسال", "Pendant only", "Pendentif seul"), settings: ["bail", "sides", "hidden"], unit: "", lengths: [] },
];
export const PIECE_BASES = PIECES.map((p) => p.id);

// d: مسار داخل مربع 100×100، وbox: مكان الاسم داخله [مركز س، مركز ص، عرض، ارتفاع]
export const SHAPES = [
  { id: "none", name: t("الاسم دون إطار", "Name only", "Prénom seul"), for: ["women", "men", "kids", "unisex"] },
  { id: "heart", name: t("داخل قلب", "In a heart", "Dans un cœur"), for: ["women", "kids"], d: "M50 92 C20 70 4 52 4 31 C4 15 16 6 28 6 C38 6 46 11 50 21 C54 11 62 6 72 6 C84 6 96 15 96 31 C96 52 80 70 50 92 Z", box: [50, 41, 80, 34] },
  { id: "circle", name: t("داخل دائرة", "In a circle", "Dans un cercle"), for: ["men", "unisex", "kids"], d: "M50 4 A46 46 0 1 1 49.99 4 Z", box: [50, 50, 84, 38] },
  { id: "oval", name: t("داخل إطار بيضاوي", "In an oval", "Dans un ovale"), for: ["women", "unisex"], d: "M50 17 A47 33 0 1 1 49.99 17 Z", box: [50, 50, 84, 30] },
  { id: "infinity", name: t("داخل اللانهاية", "In an infinity sign", "Dans un infini"), for: ["women", "unisex"], d: "M50 50 C40 33 31 26 21 26 C9 26 2 37 2 50 C2 63 9 74 21 74 C31 74 40 67 50 50 C60 33 69 26 79 26 C91 26 98 37 98 50 C98 63 91 74 79 74 C69 74 60 67 50 50 Z", box: [50, 50, 72, 25], over: true },
  { id: "monogram", name: t("حرفان متداخلان", "Interlaced letters", "Lettres entrelacées"), for: ["women", "men", "unisex"] },
  { id: "vertical", name: t("تصميم عمودي", "Vertical bar", "Barre verticale"), for: ["men", "unisex"] },
  { id: "horizontal", name: t("تصميم أفقي", "Horizontal bar", "Barre horizontale"), for: ["men", "unisex"] },
  { id: "star", name: t("داخل نجمة", "In a star", "Dans une étoile"), for: ["kids"], d: "M50 4 L63.5 34 L96 37.5 L71.5 59 L79 91 L50 74 L21 91 L28.5 59 L4 37.5 L36.5 34 Z", box: [50, 51, 56, 20] },
  { id: "moon", name: t("مع هلال", "With a crescent", "Avec un croissant"), for: ["women", "kids"], d: "M62 5 A46 46 0 1 0 90 72 A38 38 0 1 1 62 5 Z", box: [60, 47, 66, 26], over: true },
  { id: "drop", name: t("داخل قطرة", "In a drop", "Dans une goutte"), for: ["women"], d: "M50 3 C60 25 87 42 87 64 A37 33 0 0 1 13 64 C13 42 40 25 50 3 Z", box: [50, 64, 70, 28] },
  { id: "hexagon", name: t("داخل سداسي", "In a hexagon", "Dans un hexagone"), for: ["men"], d: "M27 8 L73 8 L97 50 L73 92 L27 92 L3 50 Z", box: [50, 50, 86, 36] },
  { id: "custom", name: t("حسب صورة مرجعية", "From a reference photo", "D'après une photo"), for: [] },
];

const g = (id, family, name, forWho, ar) => ({ id, family, name, for: forWho, ar: !!ar, la: !ar });
export const FONTS = [
  // العربية
  g("ruqaa", "Aref Ruqaa", t("رقعة", "Ruqaa", "Ruqaa"), ["women", "men", "unisex"], 1),
  // خط ديواني حر (OFL). ينقصه رسم لفظ الجلالة، وألفه المنفصلة تُقرأ لامًا، فيُستبعد من النصوص التي تحتويهما
  { ...g("diwani", "Layla Diwani", t("ديواني", "Diwani", "Diwani"), ["women", "unisex"], 1), url: "https://fontlibrary.org/assets/fonts/layla-diwani/c8115b19527ebf9046e14bdcdcca11a5/1f718f17d400fdbd955bcb864099d46e/LaylaDiwaniRegular.ttf", avoid: "لله|(^|[\\s♥★∞اأإآدذرزوؤءةى])[اأإآ]" },
  { ...g("thuluth", "Layla Thuluth", t("ثلث", "Thuluth", "Thuluth"), ["women", "men", "unisex"], 1), url: "https://fontlibrary.org/assets/fonts/layla-thuluth/51787362b708714d8a4b97fc9eff3c1d/1b94da2b3fe635bf74c41479142a68d7/LaylaThuluthRegular.ttf", avoid: "لله" },
  g("naskh", "Amiri", t("نسخ", "Naskh", "Naskh"), ["unisex", "women"], 1),
  g("persian", "Gulzar", t("فارسي (نستعليق)", "Persian (Nastaliq)", "Persan (Nastaliq)"), ["women", "unisex"], 1),
  g("nastaliq", "Noto Nastaliq Urdu", t("نستعليق كلاسيكي", "Classic Nastaliq", "Nastaliq classique"), ["women"], 1),
  g("kufi", "Reem Kufi", t("كوفي", "Kufi", "Koufi"), ["men", "unisex"], 1),
  g("kufi-cairo", "Qahiri", t("كوفي قاهري", "Cairene Kufi", "Koufi du Caire"), ["men"], 1),
  g("katibeh", "Katibeh", t("كتيبة", "Katibeh", "Katibeh"), ["men", "women"], 1),
  g("rakkas", "Rakkas", t("رقعة عريض", "Bold Ruqaa", "Ruqaa gras"), ["men"], 1),
  g("lalezar", "Lalezar", t("عريض رجالي", "Bold", "Gras"), ["men"], 1),
  g("messiri", "El Messiri", t("عصري", "Contemporary", "Contemporain"), ["women", "unisex"], 1),
  g("modern", "Alexandria", t("حديث بسيط", "Clean modern", "Moderne épuré"), ["men", "unisex"], 1),
  g("lemonada", "Lemonada", t("ناعم مائل", "Soft slanted", "Doux incliné"), ["women", "kids"], 1),
  g("marhey", "Marhey", t("مرح للأطفال", "Playful", "Ludique"), ["kids"], 1),
  g("mirza", "Mirza", t("رشيق", "Graceful", "Élancé"), ["women", "kids"], 1),
  // اللاتينية
  g("script", "Great Vibes", t("فرنسي متصل", "French script", "Anglaise"), ["women", "unisex"]),
  g("parisienne", "Parisienne", t("باريسي", "Parisian", "Parisienne"), ["women"]),
  g("allura", "Allura", t("ناعم نسائي", "Soft feminine", "Doux féminin"), ["women", "kids"]),
  g("alex", "Alex Brush", t("فرشاة ناعمة", "Soft brush", "Pinceau doux"), ["women"]),
  g("pinyon", "Pinyon Script", t("خط الدعوات", "Copperplate", "Calligraphie"), ["women"]),
  g("signature", "Mr De Haviland", t("توقيع", "Signature", "Signature"), ["men", "unisex"]),
  g("signature2", "Herr Von Muellerhoff", t("توقيع أنيق", "Elegant signature", "Signature élégante"), ["women", "unisex"]),
  g("serif", "Cormorant Garamond", t("كلاسيكي", "Classic", "Classique"), ["unisex", "women"]),
  g("playfair", "Playfair Display", t("كلاسيكي بارز", "Bold classic", "Classique affirmé"), ["men", "unisex"]),
  g("roman", "Cinzel", t("روماني", "Roman", "Romain"), ["men", "unisex"]),
  g("ornate", "Cinzel Decorative", t("مزخرف", "Decorative", "Décoratif"), ["women", "unisex"]),
  g("swash", "Berkshire Swash", t("مزخرف عريض", "Bold swash", "Orné gras"), ["women"]),
  g("geo", "Josefin Sans", t("هندسي", "Geometric", "Géométrique"), ["men", "unisex"]),
  g("deco", "Poiret One", t("هندسي رفيع", "Art deco", "Art déco"), ["women", "unisex"]),
  g("bold", "Bebas Neue", t("عريض رجالي", "Bold masculine", "Gras masculin"), ["men"]),
  g("strong", "Oswald", t("عريض حديث", "Strong modern", "Moderne fort"), ["men"]),
  g("dancing", "Dancing Script", t("متصل خفيف", "Light script", "Cursive légère"), ["women", "kids"]),
  g("pacifico", "Pacifico", t("مرح للأطفال", "Playful", "Ludique"), ["kids"]),
];

// تدرّجات اللون: [لمعة، فاتح، أساسي، غامق، ظل]
export const COLORS = [
  { id: "yellow", name: t("ذهبي أصفر", "Yellow gold", "Or jaune"), tone: ["#FFF6D6", "#F3D48A", "#D9A941", "#A6752A", "#5A3A10"] },
  { id: "rose", name: t("ذهبي وردي", "Rose gold", "Or rose"), tone: ["#FFEDE4", "#F1C2AB", "#D99478", "#A8634B", "#5C2E20"] },
  { id: "white", name: t("ذهبي أبيض", "White gold", "Or blanc"), tone: ["#FFFFFF", "#ECE9E1", "#C6C1B6", "#8E897E", "#474339"] },
  { id: "silver", name: t("فضي", "Silver", "Argent"), tone: ["#FFFFFF", "#E6EAEE", "#B9C0C8", "#7D858E", "#383E45"] },
];
export const METALS = [
  { id: "silver-925", metal: "silver", purity: "925", name: t("فضة عيار 925", "Silver 925", "Argent 925"), colors: ["silver"] },
  { id: "gold-18", metal: "gold", purity: "18", name: t("ذهب عيار 18", "18k gold", "Or 18 carats"), colors: ["yellow", "rose", "white"] },
  { id: "gold-21", metal: "gold", purity: "21", name: t("ذهب عيار 21", "21k gold", "Or 21 carats"), colors: ["yellow"] },
  { id: "gold-22", metal: "gold", purity: "22", name: t("ذهب عيار 22", "22k gold", "Or 22 carats"), colors: ["yellow"] },
];
// الذهب الأصفر يزداد دفئًا مع العيار
export const WARM = { "gold-21": ["#FFF3C4", "#F2CB6C", "#D79A2B", "#9F691A", "#55340A"], "gold-22": ["#FFEFB0", "#F0C152", "#D08D1B", "#98600F", "#512F05"] };

export const STONES = [
  { id: "clear", name: t("شفاف", "Clear", "Transparent"), c: ["#FFFFFF", "#DDE8F0", "#93A6B5"] },
  { id: "red", name: t("أحمر", "Red", "Rouge"), c: ["#FFB3B8", "#C4162D", "#5E0614"] },
  { id: "green", name: t("أخضر", "Green", "Vert"), c: ["#B6F2D2", "#12855A", "#043A28"] },
  { id: "blue", name: t("أزرق", "Blue", "Bleu"), c: ["#BFD6FF", "#1F4FB4", "#0A1E55"] },
  { id: "pink", name: t("وردي", "Pink", "Rose"), c: ["#FFE3EE", "#EE86AE", "#9A3560"] },
  { id: "black", name: t("أسود", "Black", "Noir"), c: ["#9A9AA2", "#26262B", "#050506"] },
];
export const SIZES = [
  { id: "s", k: 0.8, mm: 20, name: t("صغير", "Small", "Petit") },
  { id: "m", k: 1, mm: 30, name: t("متوسط", "Medium", "Moyen") },
  { id: "l", k: 1.18, mm: 40, name: t("كبير", "Large", "Grand") },
];
export const THICKNESS = [1, 1.2, 1.5, 2];
export const BACKDROPS = [
  { id: "noir", name: t("مخمل أسود", "Black velvet", "Velours noir"), c: ["#3B3530", "#141312"], dark: true },
  { id: "wine", name: t("مخمل خمري", "Burgundy velvet", "Velours bordeaux"), c: ["#7A3040", "#2C0E16"], dark: true },
  { id: "emerald", name: t("أخضر ملكي", "Royal green", "Vert royal"), c: ["#22574A", "#071F19"], dark: true },
  { id: "marble", name: t("رخام", "Marble", "Marbre"), c: ["#FBFAF8", "#DAD6D0"] },
  { id: "silk", name: t("حرير عاجي", "Ivory silk", "Soie ivoire"), c: ["#FBF5EA", "#D9CAB1"] },
];
export const SYMBOLS = ["♥", "★", "∞"];

// اقتراحات جاهزة لكل فئة
const tp = (id, forWho, name, x) => ({ id, for: [forWho], name, ...x });
export const TEMPLATES = [
  tp("w1", "women", t("اسم معلّق", "Floating name", "Prénom suspendu"), { piece: "necklace", shape: "none", metal: "gold-18", color: "yellow", fontAr: "ruqaa", fontLa: "script" }),
  tp("w2", "women", t("قلب وردي", "Rose heart", "Cœur rose"), { piece: "necklace", shape: "heart", metal: "gold-18", color: "rose", fontAr: "persian", fontLa: "allura" }),
  tp("w3", "women", t("سوار اللانهاية", "Infinity bracelet", "Bracelet infini"), { piece: "bracelet", shape: "infinity", metal: "gold-18", color: "white", fontAr: "messiri", fontLa: "parisienne" }),
  tp("m1", "men", t("لوحة عمودية", "Vertical bar", "Barre verticale"), { piece: "necklace", shape: "vertical", metal: "silver-925", color: "silver", fontAr: "kufi", fontLa: "bold" }),
  tp("m2", "men", t("سوار بلوحة", "Bar bracelet", "Gourmette"), { piece: "bracelet", shape: "horizontal", metal: "silver-925", color: "silver", fontAr: "lalezar", fontLa: "roman" }),
  tp("m3", "men", t("مفاتيح بالأحرف", "Monogram keychain", "Porte-clés monogramme"), { piece: "keychain", shape: "monogram", metal: "silver-925", color: "silver", fontAr: "kufi", fontLa: "playfair" }),
  tp("k1", "kids", t("نجمة صغيرة", "Little star", "Petite étoile"), { piece: "necklace", shape: "star", metal: "gold-18", color: "yellow", fontAr: "marhey", fontLa: "pacifico" }),
  tp("k2", "kids", t("سوار الاسم", "Name bracelet", "Bracelet prénom"), { piece: "bracelet", shape: "none", metal: "gold-18", color: "yellow", fontAr: "lemonada", fontLa: "dancing" }),
  tp("k3", "kids", t("قلب صغير", "Little heart", "Petit cœur"), { piece: "pendant", shape: "heart", metal: "gold-18", color: "rose", fontAr: "mirza", fontLa: "allura" }),
  tp("u1", "unisex", t("دائرة كلاسيكية", "Classic circle", "Cercle classique"), { piece: "necklace", shape: "circle", metal: "gold-18", color: "yellow", fontAr: "naskh", fontLa: "roman" }),
  tp("u2", "unisex", t("خاتم الاسم", "Name ring", "Bague prénom"), { piece: "ring", shape: "none", metal: "gold-18", color: "yellow", fontAr: "ruqaa", fontLa: "script" }),
  tp("u3", "unisex", t("حرفان متداخلان", "Two letters", "Deux lettres"), { piece: "necklace", shape: "monogram", metal: "gold-18", color: "white", fontAr: "thuluth", fontLa: "ornate" }),
];

/* ---------- تعديلات لوحة الإدارة ---------- */
const LANGS = ["ar", "en", "fr"];
const AUD = AUDIENCES.map((a) => a.id);
const str = (v, n) => latinDigits(typeof v === "string" ? v.trim().slice(0, n) : "");
const tri = (o) => { const x = Object.fromEntries(LANGS.map((l) => [l, str(o?.[l], 60)])); const any = x.ar || x.en || x.fr; return any ? Object.fromEntries(LANGS.map((l) => [l, x[l] || any])) : null; };
const pick = (v, allowed) => (Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : null);
const ident = (v) => (/^[a-z0-9-]{1,40}$/.test(v || "") ? v : null);
export const PATH_RE = /^[\sMmLlHhVvCcSsQqTtAaZz0-9eE.,+-]{5,6000}$/;
export const FAMILY_RE = /^[A-Za-z0-9 ]{2,50}$/;
const httpsUrl = (v) => { try { const u = new URL(v); return u.protocol === "https:" && !/["'()\\\s]/.test(u.href) ? u.href.slice(0, 500) : ""; } catch { return ""; } };
const num = (v, a, b, d) => (v !== "" && v != null && Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);

// تنظيف عنصر محفوظ. base = العنصر الأصلي إن وُجد (null للعناصر التي أضافها المشرف)
const CLEAN = {
  fonts: (x, base) => {
    const url = base ? base.url : httpsUrl(x.url), family = base ? base.family : str(x.family, 50);
    if (!base && !FAMILY_RE.test(family)) return null;
    return { family, ...(url ? { url } : {}), ...(base?.avoid ? { avoid: base.avoid } : {}), ar: base ? base.ar : !!x.ar, la: base ? base.la : !!x.la || !x.ar, for: pick(x.for, AUD) || base?.for || [] };
  },
  shapes: (x, base) => {
    const d = base ? base.d : str(x.d, 6000);
    if (!base && !PATH_RE.test(d)) return null;
    const b = x.box || [];
    return { ...(base || {}), ...(d ? { d, box: base ? base.box : [num(b[0], 0, 100, 50), num(b[1], 0, 100, 50), num(b[2], 10, 100, 70), num(b[3], 8, 90, 30)] } : {}), for: pick(x.for, AUD) || base?.for || [] };
  },
  pieces: (x, base) => {
    const from = base || PIECES.find((p) => p.id === x.base);
    if (!from) return null;
    const settings = pick(x.settings, from.settings) || from.settings;
    const lengths = Array.isArray(x.lengths) ? [...new Set(x.lengths.map(Number).filter((n) => n > 0 && n < 200))].sort((a, b) => a - b).slice(0, 24) : from.lengths;
    return { base: from.id, unit: from.unit, settings: settings.length ? settings : from.settings, lengths };
  },
  metals: (x, base) => {
    if (!base) return null; // العيارات محصورة بما تقبله قاعدة البيانات
    const colors = pick(x.colors, COLORS.map((c) => c.id));
    return { metal: base.metal, purity: base.purity, colors: colors?.length ? colors : base.colors };
  },
  templates: (x, base) => {
    const o = {};
    for (const k of ["piece", "shape", "metal", "color", "fontAr", "fontLa"]) o[k] = ident(x[k]) || base?.[k] || "";
    return o.piece && o.shape ? { ...o, for: pick(x.for, AUD) || base?.for || [] } : null;
  },
};
export const DEFAULTS = { fonts: FONTS, shapes: SHAPES, pieces: PIECES, metals: METALS, templates: TEMPLATES };
export const LISTS = Object.keys(DEFAULTS);

// كل قائمة = الافتراضي مع تعديلات المشرف + ما أضافه
export function buildCatalog(raw) {
  const out = {};
  for (const k of LISTS) {
    const saved = new Map((Array.isArray(raw?.[k]) ? raw[k] : []).slice(0, 120).filter((x) => ident(x?.id)).map((x) => [x.id, x]));
    const make = (x, base) => { const c = CLEAN[k](x, base), name = tri(x.name) || base?.name; return c && name ? { ...c, id: x.id, name, show: x.show !== false } : null; };
    out[k] = DEFAULTS[k].map((d) => make(saved.get(d.id) || d, d));
    for (const x of saved.values()) if (!DEFAULTS[k].some((d) => d.id === x.id)) { const m = make(x, null); if (m) out[k].push({ ...m, custom: true }); }
  }
  return out;
}
// لا يُحفظ إلا ما يختلف عن الافتراضي، فتبقى إعدادات الموقع خفيفة
export function compactCatalog(cat) {
  const base = buildCatalog(null), out = {};
  for (const k of LISTS) {
    const list = cat[k].filter((x) => x.custom || JSON.stringify(x) !== JSON.stringify(base[k].find((b) => b.id === x.id))).map(({ custom, ...x }) => x);
    if (list.length) out[k] = list;
  }
  return out;
}

/* ---------- التصميم ---------- */
export const DRAFT = { who: "women", piece: "necklace", kind: "name", text: "", fontAr: "ruqaa", fontLa: "script", shape: "none", metal: "gold-18", color: "yellow", setting: "sides", stones: false, stone: "clear", size: "m", thick: 1.2, length: 45, backdrop: "noir" };

export const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);
export const hasLatin = (s) => /[A-Za-z\u00C0-\u024F]/.test(s);
const inOrder = (list, who) => [...list.filter((x) => x.for?.includes(who)), ...list.filter((x) => !x.for?.includes(who))];

// خطوط لا ترسم بعض الحروف بشكل مقروء
export const cannot = (f, text) => !!f.avoid && new RegExp(f.avoid).test(text);
export function fontsFor(cat, text, who, script) {
  return inOrder(cat.fonts.filter((f) => f.show && f[script] && !cannot(f, text)), who);
}
export const shapesFor = (cat, who) => inOrder(cat.shapes.filter((s) => s.show), who);
export function settingsFor(piece, shape) {
  const s = piece.settings;
  // اللوحة العمودية لا تتوازن من جانبيها على السنسال
  const ok = shape.id === "vertical" && s.includes("bail") ? s.filter((x) => x === "bail" || x === "hidden") : s;
  return SETTINGS.filter((x) => ok.includes(x.id));
}

// يصحّح أي خيار غير متاح ويرجع التصميم مع كائناته الكاملة
export function resolve(cat, raw, sample) {
  const d = { ...DRAFT, ...raw };
  const find = (list, id) => { const on = list.filter((x) => x.show !== false); return on.find((x) => x.id === id) || on[0] || list[0]; };
  const text = d.text.trim() || sample || "Machhad";
  const piece = find(cat.pieces, d.piece), shape = find(cat.shapes, d.shape), metal = find(cat.metals, d.metal);
  const colorId = metal.colors.includes(d.color) ? d.color : metal.colors[0];
  const color = COLORS.find((c) => c.id === colorId);
  const settings = settingsFor(piece, shape);
  const setting = settings.find((s) => s.id === d.setting) || settings[0] || null;
  const ar = hasArabic(text), la = hasLatin(text) || !ar;
  const one = (script, id) => { const l = fontsFor(cat, text, d.who, script); return l.find((f) => f.id === id) || l[0] || null; };
  const fontAr = ar ? one("ar", d.fontAr) : null, fontLa = la ? one("la", d.fontLa) : null;
  const length = piece.lengths.length ? (piece.lengths.includes(+d.length) ? +d.length : piece.lengths[Math.floor((piece.lengths.length - 1) / 2)]) : null;
  return {
    ...d, text, piece, shape, metal, color, setting, settings, fontAr, fontLa, length,
    tone: (colorId === "yellow" && WARM[metal.id]) || color.tone,
    size: SIZES.find((s) => s.id === d.size) || SIZES[1], stone: STONES.find((s) => s.id === d.stone) || STONES[0],
    thick: THICKNESS.includes(+d.thick) ? +d.thick : 1.2, backdrop: BACKDROPS.find((b) => b.id === d.backdrop) || BACKDROPS[0],
    css: [fontLa, fontAr].filter(Boolean).map((f) => `'${f.family}'`).concat("'Amiri'", "serif").join(", "),
  };
}
