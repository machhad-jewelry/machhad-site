// إعدادات واجهة المتجر: تُدار من لوحة الإدارة (تبويب "واجهة المتجر") وتُحفظ بعمود
// site_settings.storefront (part21). قبل إضافة العمود أو أول حفظ، تعمل القيم الافتراضية هنا.
import { latinDigits } from "./strings";

export const LANGS = ["ar", "en", "fr"];

// أوزان وعيارات الليرات المعروضة. القيمة = الوزن × النقاوة × سعر الغرام الخام، بدون مصنعية.
// الأوزان قياسية لهذه العملات، ويمكن للمشرف تعديلها أو إضافة أنواع أخرى.
export const DEFAULT_COINS = [
  { id: "sovereign", metal: "gold", weight: 7.988, purity: 916.7, show: true, name: { ar: "ليرة إنجليزية", en: "English sovereign", fr: "Souverain anglais" } },
  { id: "rashadi", metal: "gold", weight: 7.216, purity: 916.7, show: true, name: { ar: "ليرة رشادية", en: "Rashadi lira", fr: "Livre Rashadi" } },
  { id: "half", metal: "gold", weight: 3.994, purity: 916.7, show: true, name: { ar: "نصف ليرة ذهب", en: "Half gold lira", fr: "Demi-livre or" } },
  { id: "quarter", metal: "gold", weight: 1.997, purity: 916.7, show: true, name: { ar: "ربع ليرة ذهب", en: "Quarter gold lira", fr: "Quart de livre or" } },
  { id: "silver-lira", metal: "silver", weight: 24.055, purity: 830, show: true, name: { ar: "ليرة فضة مجيدية", en: "Medjidie silver lira", fr: "Livre d'argent Medjidie" } },
];

export const TICKER_ROWS = ["gold-oz", "coins-gold", "gold-24", "gold-22", "gold-21", "gold-18", "silver-oz", "coins-silver", "silver-999", "silver-925", "usd-xaf", "usd-xof", "eur-usd", "eur-xaf"];

export const SECTION_IDS = ["edit", "categories", "heritage", "gender", "stones", "offer", "gifts", "custom", "story", "reviews", "recent"];
export const PAGE_IDS = ["shipping", "returns", "packaging", "faq", "privacy", "terms"];

export const DEFAULT_STOREFRONT = {
  ticker: { enabled: true, moving: true, speed: 60, source: "live", showSale: false, hidden: [], coins: DEFAULT_COINS },
  hero: {
    seconds: 35,
    pinned: [],
    slogans: [
      { ar: "مجوهرات تحكي قصتك", en: "Jewelry that tells your story", fr: "Des bijoux qui racontent votre histoire" },
      { ar: "لكل حجر حكاية", en: "Every stone has a tale", fr: "Chaque pierre a son histoire" },
      { ar: "صمّم اسمك الخاص بالذهب أو الفضة", en: "Your name, in gold or silver", fr: "Votre prénom, en or ou en argent" },
      { ar: "اكتشف عالم مشهد", en: "Discover the world of Machhad", fr: "Découvrez l'univers Machhad" },
    ],
  },
  sections: Object.fromEntries(SECTION_IDS.map((id) => [id, true])),
  contact: { whatsapp: "", instagram: "", tiktok: "" },
  pages: Object.fromEntries(PAGE_IDS.map((id) => [id, { ar: "", en: "", fr: "" }])),
};

const str = (v, max = 4000) => latinDigits(typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v, min, max, d) => (v !== "" && v != null && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : d);
const bool = (v, d) => (typeof v === "boolean" ? v : d);
const tri = (o, max) => Object.fromEntries(LANGS.map((l) => [l, str(o?.[l], max)]));

// اسم مستخدم أو رابط كامل → رابط https على النطاق الصحيح فقط
export function socialUrl(kind, value) {
  const v = str(value, 200);
  if (!v) return "";
  const host = { instagram: "instagram.com", tiktok: "tiktok.com" }[kind];
  if (/^https?:\/\//i.test(v)) {
    try {
      const u = new URL(v);
      return u.hostname === host || u.hostname.endsWith("." + host) ? "https://" + u.hostname + u.pathname : "";
    } catch { return ""; }
  }
  const user = v.replace(/^@/, "");
  return /^[\w.]{1,40}$/.test(user) ? `https://www.${host}/${kind === "tiktok" ? "@" : ""}${user}` : "";
}
export const whatsappDigits = (v) => { const d = latinDigits(String(v || "")).replace(/\D/g, "").replace(/^00/, ""); return d.length >= 8 && d.length <= 15 ? d : ""; };

// صورة المؤسس: ملف مرفوع إلى مخزن صور الموقع نفسه فقط
export const storyPhoto = (v) => (typeof v === "string" && /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/product-images\/[\w/-]+\.(jpe?g|png|webp)$/i.test(v) ? v : "");

export function normalizeStorefront(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const d = DEFAULT_STOREFRONT;
  const t = r.ticker || {}, h = r.hero || {}, c = r.contact || {};
  const coins = Array.isArray(t.coins)
    ? t.coins.slice(0, 20).map((x, i) => ({
        id: str(x?.id, 40) || "coin-" + i,
        metal: x?.metal === "silver" ? "silver" : "gold",
        weight: num(x?.weight, 0, 1000, 0),
        purity: num(x?.purity, 0, 1000, 0),
        show: x?.show !== false,
        name: tri(x?.name, 60),
      }))
    : d.ticker.coins;
  const slogans = Array.isArray(h.slogans) ? h.slogans.slice(0, 10).map((x) => tri(x, 90)).filter((x) => x.ar || x.en || x.fr) : d.hero.slogans;
  return {
    ticker: {
      enabled: bool(t.enabled, true),
      moving: bool(t.moving, true),
      speed: num(t.speed, 20, 200, d.ticker.speed),
      source: ["live", "daily", "manual"].includes(t.source) ? t.source : "live",
      showSale: bool(t.showSale, false),
      hidden: Array.isArray(t.hidden) ? t.hidden.filter((x) => TICKER_ROWS.includes(x)) : [],
      coins,
    },
    hero: {
      seconds: num(h.seconds, 30, 40, d.hero.seconds),
      pinned: Array.isArray(h.pinned) ? h.pinned.filter((x) => typeof x === "string").slice(0, 30) : [],
      slogans,
    },
    sections: Object.fromEntries(SECTION_IDS.map((id) => [id, bool(r.sections?.[id], true)])),
    contact: { whatsapp: str(c.whatsapp, 40), instagram: str(c.instagram, 200), tiktok: str(c.tiktok, 200) },
    pages: Object.fromEntries(PAGE_IDS.map((id) => [id, tri(r.pages?.[id])])),
    story: { photo: storyPhoto(r.story?.photo) },
    studio: r.studio && typeof r.studio === "object" ? r.studio : {}, // يُنظَّف داخل الاستوديو نفسه
  };
}
