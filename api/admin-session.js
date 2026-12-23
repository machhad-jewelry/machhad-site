// بعد الدخول يرسل المتصفح رمز الجلسة هنا؛ نتحقق منه لدى Supabase ونضعه بكوكي لا يقرأها JavaScript،
// ليستخدمها middleware.js قبل إرسال كود اللوحة. DELETE يمسحها عند الخروج.
import { COOKIE, isAdminToken } from "../middleware.js";

export default async function handler(req, res) {
  const done = (code, cookie) => {
    res.statusCode = code;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (cookie) res.setHeader("Set-Cookie", cookie);
    res.end();
  };
  const set = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
  // طلب من موقع آخر: مرفوض
  const origin = req.headers.origin, host = req.headers["x-forwarded-host"] || req.headers.host;
  try { if (!origin || new URL(origin).host !== host) return done(403); } catch { return done(403); }
  if (req.method === "DELETE") return done(204, set("", 0));
  if (req.method !== "POST") return done(405);
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1];
  return (await isAdminToken(token)) ? done(204, set(token, 3600)) : done(403, set("", 0));
}
