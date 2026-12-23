// تنبيه المدير بالبريد عند حدث أمني مشبوه. قاعدة البيانات توقظها (part24)، وهي ترسل فقط ما لم يُرسل بعد:
// لا تقبل أي نص من المتصل، فلا يمكن استخدامها لإرسال رسائل مزوّرة، واستدعاؤها بلا أحداث جديدة لا يفعل شيئًا.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const LABEL: Record<string, string> = {
  login_blocked: "إيقاف مؤقت بعد محاولات دخول فاشلة متكررة",
  many_failures: "محاولات فاشلة كثيرة على حساب واحد",
  mfa_blocked: "كلمة مرور صحيحة مع رموز تحقق خاطئة متكررة",
  recovery_failed: "محاولة برمز استرداد خاطئ",
  recovery_used: "استُخدم رمز استرداد، وأُلغي تطبيق التحقق القديم",
  mfa_reset: "أُعيد ضبط التحقق الثنائي لموظف",
  password_changed: "تغيّرت كلمة مرور موظف",
  mfa_required: "صار التحقق الثنائي إلزاميًا للجميع",
  mfa_optional: "أُلغي إلزام التحقق الثنائي",
};
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

Deno.serve(async () => {
  const done = (ok: boolean) => new Response(JSON.stringify({ ok }), { headers: { "Content-Type": "application/json" } });
  try {
    const key = Deno.env.get("RESEND_API_KEY"), to = Deno.env.get("OWNER_EMAIL");
    if (!key || !to) return done(false);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    // رسالة واحدة كل 5 دقائق على الأكثر، تجمع كل ما حدث
    const { data: recent } = await db.from("admin_security_events").select("id").gte("alerted_at", new Date(Date.now() - 5 * 60000).toISOString()).limit(1);
    if (recent?.length) return done(true);
    const { data: rows } = await db.from("admin_security_events").update({ alerted_at: new Date().toISOString() })
      .eq("alert", true).is("alerted_at", null).gte("at", new Date(Date.now() - 24 * 3600000).toISOString()).select("id, at, kind, email, ip");
    if (!rows?.length) return done(true);
    const list = rows.map((r) => `<li>${esc(LABEL[r.kind] ?? r.kind)}<br>الحساب: ${esc(r.email)}<br>عنوان الشبكة: ${esc(r.ip)}<br>الوقت (UTC): ${esc(String(r.at).slice(0, 16).replace("T", " "))}</li>`).join("");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Machhad Store <onboarding@resend.dev>", to: [to], subject: "تنبيه أمني: لوحة إدارة مشهد",
        html: `<div dir="rtl" style="font-family:sans-serif"><h2>نشاط يحتاج انتباهك</h2><ul>${list}</ul><p>راجع قسم «الأمان» في لوحة الإدارة. إن لم تكن أنت أو أحد موظفيك، غيّر كلمة المرور وألغِ الجلسات الأخرى.</p></div>`,
      }),
    });
    if (!res.ok) await db.from("admin_security_events").update({ alerted_at: null }).in("id", rows.map((r) => r.id));
    return done(res.ok);
  } catch (err) {
    console.error("admin-alert:", err);
    return done(false);
  }
});
