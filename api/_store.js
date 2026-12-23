// قراءة عامة فقط بالمفتاح العام نفسه المستخدم بالمتصفح (RLS هي الحارس) — بدون أي مفتاح سرّي.
export const SITE = "https://machhadjewelry.com";
export const env = () => ({ url: process.env.VITE_SUPABASE_URL, key: process.env.VITE_SUPABASE_ANON_KEY });

export async function rest(path) {
  const { url, key } = env();
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key } });
  if (!res.ok) throw new Error("db " + res.status);
  return res.json();
}
export const latin = (s) => (s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const productUrl = (p) => `${SITE}/product/${encodeURIComponent(p.id)}${latin(p.name_en) ? "/" + latin(p.name_en) : ""}`;
export const categoryUrl = (id) => `${SITE}/category/${encodeURIComponent(id)}`;
