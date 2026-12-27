import { SITE, esc, rest, productUrl, categoryUrl } from "./_store.js";

export default async function handler(req, res) {
  try {
    const [products, cats] = await Promise.all([
      rest("products_public?select=id,name_en,stock&order=created_at.desc"),
      rest("categories?select=id&active=is.true"),
    ]);
    const urls = [SITE + "/", SITE + "/our-story", ...cats.map((c) => categoryUrl(c.id)), ...products.filter((p) => p.stock > 0).map(productUrl)];
    const entry = (u) => `<url><loc>${esc(u)}</loc>${["ar", "en", "fr"].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(u + (l === "ar" ? "" : "?lang=" + l))}"/>`).join("")}</url>`;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map(entry).join("\n")}\n</urlset>`);
  } catch { res.statusCode = 503; res.end(); }
}
