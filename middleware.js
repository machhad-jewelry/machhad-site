// حارس كود لوحة الإدارة: ملفات /assets/admin لا تُرسل إلا لجلسة إدارة صالحة (يتحقق منها Supabase نفسه).
// لا يعمل على صفحات المتجر إطلاقًا. حارس البيانات الحقيقي يبقى قاعدة البيانات (RLS)، وهذا طبقة قبلها.
export const config = { matcher: ["/assets/admin/:path*"] };

export const COOKIE = "__Host-mh_admin";
const seen = new Map(); // بصمة الرمز ← وقت انتهاء الثقة (30 ثانية، حتى لا نسأل القاعدة لكل ملف)

export async function isAdminToken(token) {
  if (!token || token.length > 4000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return false;
  if ((seen.get(token) || 0) > Date.now()) return true;
  try {
    const res = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/rpc/is_any_admin`, {
      method: "POST",
      headers: { apikey: process.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
    });
    if (!res.ok || (await res.json()) !== true) return false;
  } catch { return false; }
  if (seen.size > 200) seen.clear();
  seen.set(token, Date.now() + 30000);
  return true;
}

export const tokenFrom = (cookie) => (cookie || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);

export default async function middleware(request) {
  if (await isAdminToken(tokenFrom(request.headers.get("cookie")))) return new Response(null, { headers: { "x-middleware-next": "1" } });
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/plain" } });
}
