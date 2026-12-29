// عناوين حقيقية لكل منتج وتصنيف: زر الرجوع يعمل، والرابط قابل للمشاركة والفهرسة.
import { STORY_PATH } from "./story.js";
export const LANG_IDS = ["ar", "en", "fr"];
const enc = encodeURIComponent;

const latin = (s) => (s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export const productPath = (p) => `/product/${enc(p.id)}${latin(p.name?.en) ? "/" + latin(p.name.en) : ""}`;
export const categoryPath = (id) => (id && id !== "all" ? `/category/${enc(id)}` : "/");

const F_KEYS = ["metal", "purity", "stone", "color", "gender", "max", "sale", "sold", "sort", "ship", "country"];

export function parseRoute(loc = window.location) {
  const parts = loc.pathname.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const q = new URLSearchParams(loc.search);
  const filters = {};
  F_KEYS.forEach((k) => { if (q.get(k)) filters[k] = q.get(k); });
  return {
    page: loc.pathname.replace(/\/$/, "") === STORY_PATH ? "story" : null,
    product: parts[0] === "product" ? parts[1] || null : null,
    variant: parts[0] === "product" ? q.get("v") : null, // الاسم المختار داخل صفحة المنتج
    category: parts[0] === "category" ? parts[1] || "all" : "all",
    filters,
    lang: LANG_IDS.includes(q.get("lang")) ? q.get("lang") : null,
  };
}

export function buildUrl({ page, product, variant, category, filters = {}, lang }) {
  const q = new URLSearchParams();
  if (!product && !page) F_KEYS.forEach((k) => { if (filters[k]) q.set(k, String(filters[k])); });
  if (product && variant) q.set("v", variant);
  if (lang && lang !== "ar") q.set("lang", lang);
  const s = q.toString();
  return (page ? STORY_PATH : product ? productPath(product) : categoryPath(category)) + (s ? "?" + s : "");
}
