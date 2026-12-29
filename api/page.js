// صفحات المنتج والتصنيف: نفس تطبيق الموقع، لكن مع عنوان ووصف وصورة وبيانات منظّمة خاصة بها داخل الـ HTML،
// حتى تظهر صحيحة بغوغل وعند مشاركة الرابط على واتساب. عند أي فشل تُرجع الصفحة العادية.
import { SITE, esc, rest, productUrl, categoryUrl } from "./_store.js";
import { latinDigits } from "./_text.js";
import { ST, FOUNDER, STORY_PATH } from "../src/mh/story.js";

const LANGS = ["ar", "en", "fr"];
const BRAND = { ar: "مشهد للمجوهرات", en: "Machhad Jewelry", fr: "Machhad Joaillerie" };
let shell = null;

// الصفحة الأساسية تُجلب من نطاقاتنا فقط، حتى لا يستطيع ترويس مزوّر توجيه الخادم إلى موقع آخر
const OWN = /^((www\.)?machhadjewelry\.(com|site)|[\w-]+\.vercel\.app|(localhost|127\.0\.0\.1)(:\d+)?)$/;

async function getShell(from) {
  const host = OWN.test(from || "") ? from : new URL(SITE).host;
  if (shell && Date.now() - shell.at < 60000) return shell.html;
  const proto = /^(localhost|127\.)/.test(host) ? "http" : "https";
  const r = await fetch(`${proto}://${host}/index.html`);
  const html = await r.text();
  if (!r.ok || !html.includes('id="root"')) throw new Error("shell");
  shell = { html, at: Date.now() };
  return html;
}

export function injectHead(html, { lang, title, desc, url, image, type, jsonld }) {
  const alt = (l) => url + (l === "ar" ? "" : "?lang=" + l);
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${esc(alt(lang))}">`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(alt(l))}">`),
    `<link rel="alternate" hreflang="x-default" href="${esc(url)}">`,
    `<meta property="og:site_name" content="${esc(BRAND[lang])}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(alt(lang))}">`,
    image && `<meta property="og:image" content="${esc(image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    jsonld && `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>`,
  ].filter(Boolean).join("\n    ");
  return html
    .replace(/<html[^>]*>/, `<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">`)
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, () => `<!--seo-->\n    ${tags}\n    <!--/seo-->`);
}

export default async function handler(req, res) {
  const u = new URL(req.url, "http://x");
  const q = u.searchParams;
  const lang = LANGS.includes(q.get("lang")) ? q.get("lang") : "ar";
  let html;
  try { html = await getShell(req.headers["x-forwarded-host"] || req.headers.host); }
  catch { res.statusCode = 302; res.setHeader("Location", "/"); return res.end(); }
  let status = 200;
  try {
    const type = q.get("type"), id = q.get("id") || "";
    if (type === "story") {
      const url = SITE + STORY_PATH, org = { "@type": "Organization", name: BRAND[lang], url: SITE + "/", logo: `${SITE}/icons/icon-512.png`, founder: { "@type": "Person", name: FOUNDER[lang], jobTitle: ST.founderRole[lang] } };
      html = injectHead(html, {
        lang, url, image: `${SITE}/story/og.jpg`, type: "article",
        title: `${ST.seoTitle[lang]} | ${BRAND[lang]}`, desc: ST.seoDesc[lang],
        jsonld: { "@context": "https://schema.org", "@type": "AboutPage", name: ST.nav[lang], headline: ST.title[lang], description: ST.seoDesc[lang], url, inLanguage: lang, mainEntity: org },
      });
    } else if (type === "product") {
      const [p] = await rest(`products_public?id=eq.${encodeURIComponent(id)}&select=id,name_ar,name_en,name_fr,mat_ar,mat_en,mat_fr,desc_ar,desc_en,desc_fr,price,stock,images,thumbnails,sale_method,barcode,has_variants,variant_options,made_to_order`);
      if (p) {
        const pick = (k) => latinDigits(p[`${k}_${lang}`] || p[`${k}_ar`] || p[`${k}_en`] || "");
        const url = productUrl(p);
        // منتج متعدد الخيارات: رابط اسم معيّن (?v=) يُعرض بصورته واسمه، والسعر مجال من أقل خيار إلى أعلاه
        const variants = p.has_variants ? await rest(`product_variants_public?product_id=eq.${encodeURIComponent(id)}&select=id,values,images,stock,price`) : [];
        const one = variants.find((v) => v.id === q.get("v"));
        const label = one ? (p.variant_options || []).map((o) => one.values?.[o.key]?.[lang] || one.values?.[o.key]?.ar).filter(Boolean).join(" · ") : "";
        const prices = variants.map((v) => Number(v.price ?? p.price)).filter((x) => x > 0);
        const image = one?.images?.[0] || p.images?.[0] || p.thumbnails?.[0];
        html = injectHead(html, {
          lang, url, image, type: "product",
          title: `${pick("name")}${label ? " — " + label : ""} | ${BRAND[lang]}`,
          desc: (pick("desc") || pick("mat")).slice(0, 160),
          jsonld: {
            "@context": "https://schema.org", "@type": "Product", name: pick("name"), description: pick("desc") || pick("mat"),
            image: p.images || [], sku: p.barcode || p.id, material: pick("mat"), brand: { "@type": "Brand", name: "Machhad" },
            // أصناف الوزن يتغيّر سعرها مع سعر الغرام، فلا نثبّت لها سعرًا هنا
            ...(p.sale_method !== "weight" && Number(p.price) > 0 ? { offers: { ...(prices.length ? { "@type": "AggregateOffer", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length } : { "@type": "Offer", price: Number(p.price) }), priceCurrency: "USD", url, availability: `https://schema.org/${p.made_to_order ? "MadeToOrder" : p.stock > 0 ? "InStock" : "OutOfStock"}` } } : {}),
          },
        });
      } else status = 404;
    } else {
      const [c] = await rest(`categories?id=eq.${encodeURIComponent(id)}&select=id,name_ar,name_en,name_fr`);
      if (c) {
        const name = c[`name_${lang}`] || c.name_ar;
        html = injectHead(html, {
          lang, url: categoryUrl(c.id), image: `${SITE}/api/img?c=${encodeURIComponent(c.id)}&w=1280`, type: "website",
          title: `${name} | ${BRAND[lang]}`,
          desc: { ar: `تسوّق ${name} من مشهد: قطع مصنوعة يدويًا من الفضة والأحجار الطبيعية.`, en: `Shop ${name} at Machhad: pieces handcrafted in silver and natural stones.`, fr: `${name} chez Machhad : des pièces faites main en argent et pierres naturelles.` }[lang],
        });
      } else status = 404;
    }
  } catch { /* الصفحة العادية بدون بيانات خاصة */ }
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
  res.end(html);
}
