// يصغّر صور المتجر ويحوّلها AVIF/WebP، والنتيجة تُخزَّن على شبكة Vercel فلا تُعاد المعالجة لكل زائر.
//   ?p=<مسار داخل product-images>&w=480   صورة منتج
//   ?c=<معرّف تصنيف>&w=960                صورة تصنيف (مخزّنة كـ base64 بحجم كاميرا بقاعدة البيانات)
import sharp from "sharp";
import { env, rest } from "./_store.js";

const WIDTHS = new Set([160, 320, 480, 640, 960, 1280, 1920]);
const MAX_BYTES = 25 * 1024 * 1024;

export default async function handler(req, res) {
  const q = new URL(req.url, "http://x").searchParams;
  const w = Number(q.get("w"));
  const p = q.get("p"), c = q.get("c");
  const fail = (code) => { res.statusCode = code; res.setHeader("Cache-Control", "public, max-age=60"); res.end(); };
  // مسار ملف داخل الـ bucket العام فقط (يمنع استخدام الوظيفة كوسيط لأي رابط)، وبدون الملفات الأصلية الأرشيفية
  if (!WIDTHS.has(w)) return fail(400);
  if (p ? !/^[\w-]+\/(?!original)[\w-]+\.(jpe?g|png|webp)$/i.test(p) : !(c && c.length <= 80)) return fail(400);
  try {
    let input;
    if (p) {
      const r = await fetch(`${env().url}/storage/v1/object/public/product-images/${p}`);
      if (!r.ok) return fail(404);
      if (Number(r.headers.get("content-length")) > MAX_BYTES) return fail(413);
      input = Buffer.from(await r.arrayBuffer());
    } else {
      const [row] = await rest(`categories?select=image&id=eq.${encodeURIComponent(c)}`);
      const m = /^data:image\/[\w+.-]+;base64,(.+)$/s.exec(row?.image || "");
      if (!m) return fail(404);
      input = Buffer.from(m[1], "base64");
    }
    if (input.length > MAX_BYTES) return fail(413);
    const avif = /image\/avif/.test(req.headers.accept || "");
    const img = sharp(input, { limitInputPixels: 60e6 }).rotate().resize({ width: w, withoutEnlargement: true });
    const out = avif ? await img.avif({ quality: 56, effort: 3 }).toBuffer() : await img.webp({ quality: 80 }).toBuffer();
    res.statusCode = 200;
    res.setHeader("Content-Type", avif ? "image/avif" : "image/webp");
    res.setHeader("Vary", "Accept");
    // ملفات المنتجات لا يتغيّر محتواها تحت نفس الاسم؛ صورة التصنيف قد يغيّرها المشرف
    res.setHeader("Cache-Control", p ? "public, max-age=2592000, s-maxage=31536000" : "public, max-age=600, s-maxage=3600, stale-while-revalidate=604800");
    res.end(out);
  } catch {
    fail(502);
  }
}
