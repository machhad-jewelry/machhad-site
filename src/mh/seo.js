// عنوان ووصف وروابط اللغات حسب الصفحة الحالية (الخادم يضع نفسها للزواحف: api/page.js)
import { T } from "./strings";
import { productPath, categoryPath } from "./routes";
import { ST, STORY_PATH } from "./story";

const SITE = "https://machhadjewelry.com";
const BRAND = { ar: "مشهد للمجوهرات", en: "Machhad Jewelry", fr: "Machhad Joaillerie" };
const HOME = {
  ar: "خواتم ومسابح وقلائد وأساور مصنوعة يدويًا من الفضة والأحجار الطبيعية.",
  en: "Rings, prayer beads, necklaces and bracelets, handmade in silver and natural stones.",
  fr: "Bagues, chapelets, colliers et bracelets faits main en argent et pierres naturelles.",
};
const put = (sel, make, attrs) => {
  let el = document.head.querySelector(sel);
  if (!el) { el = document.createElement(make); document.head.appendChild(el); }
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
};
export function applySeo({ lang, product, category, story, admin }) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  if (admin) { put('meta[name="robots"]', "meta", { name: "robots", content: "noindex" }); return; }
  const title = story ? `${ST.seoTitle[lang]} | ${BRAND[lang]}` : product ? `${product.name[lang]} | ${BRAND[lang]}` : category ? `${category.name[lang]} | ${BRAND[lang]}` : `${BRAND[lang]} | ${T.brand[lang === "ar" ? "en" : "ar"]}`;
  const desc = story ? ST.seoDesc[lang] : (product ? product.desc[lang] || product.mat[lang] : category?.description?.[lang]) || HOME[lang];
  const base = SITE + (story ? STORY_PATH : product ? productPath(product) : category ? categoryPath(category.id) : "/");
  const url = (l) => base + (l === "ar" ? "" : "?lang=" + l);
  document.title = title;
  put('meta[name="description"]', "meta", { name: "description", content: desc.slice(0, 160) });
  put('link[rel="canonical"]', "link", { rel: "canonical", href: url(lang) });
  ["ar", "en", "fr"].forEach((l) => put(`link[hreflang="${l}"]`, "link", { rel: "alternate", hreflang: l, href: url(l) }));
  put('meta[property="og:title"]', "meta", { property: "og:title", content: title });
}
