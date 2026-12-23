// Supabase Edge Function: إنشاء وحذف حسابات المشرفين وتغيير كلمات مرورهم (يحتاج صلاحية service_role لإدارة Supabase Auth)
// أمان: فقط المشرف الأعلى (owner) يقدر يستدعي هاي الوظيفة — نتحقق من هوية المتصل عبر الـ JWT الخاص فيه
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PERMISSIONS = ["add", "manage", "sales", "reports", "rates", "inventory", "metals", "metalRates", "reps", "categories", "content", "invoices", "customers", "pos"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    // is_admin() بالقاعدة: حساب المدير نفسه + جلسة إدارة قائمة + التحقق الثنائي إن كان مفعّلًا
    const { data: isOwner, error: ownerErr } = await supabaseAuth.rpc("is_admin");
    if (ownerErr || isOwner !== true) throw new Error("Forbidden");

    // عميل بصلاحية الخادم الكاملة — يتجاوز RLS عمدًا حتى يقدر يدير حسابات Supabase Auth،
    // بس هو الوحيد يلي بيقدر يستخدمه (مفتاح داخلي بالوظيفة، ما يوصل للمتصفح أبدًا)
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { action, email, password, permissions, id } = await req.json();

    if (action === "create") {
      if (typeof email !== "string" || typeof password !== "string" || password.length < 10) throw new Error("invalid_input");
      const perms = Array.isArray(permissions) ? permissions.filter((p: unknown) => PERMISSIONS.includes(p as string)) : [];
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createErr) throw createErr;

      const { error: insertErr } = await supabaseAdmin.from("admin_users").insert({
        id: created.user.id,
        email,
        permissions: perms,
      });
      if (insertErr) {
        // تراجع عن إنشاء حساب الدخول حتى ما يبقى حساب بدون صلاحيات معروفة
        await supabaseAdmin.auth.admin.deleteUser(created.user.id);
        throw insertErr;
      }

      return new Response(JSON.stringify({ ok: true, id: created.user.id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "delete") {
      if (!id) throw new Error("id is required");
      // يحذف حسابات الموظفين فقط — لا يقبل معرّف زبون أو حساب المدير
      const { data: removed, error: removeErr } = await supabaseAdmin.from("admin_users").delete().eq("id", id).select("id");
      if (removeErr) throw removeErr;
      if (!removed?.length) throw new Error("not_staff");
      const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (deleteErr) throw deleteErr;

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "set_password") {
      // bcrypt يقرأ أول 72 بايت فقط، وSupabase يرفض ما زاد عنها
      if (typeof id !== "string" || typeof password !== "string" || password.length < 10 || new TextEncoder().encode(password).length > 72) throw new Error("invalid_input");
      // لموظف مسجّل فقط — لا يقبل معرّف زبون، ولا حساب المدير
      const { data: staff, error: staffErr } = await supabaseAdmin.from("admin_users").select("id").eq("id", id).maybeSingle();
      if (staffErr) throw staffErr;
      const { data: caller, error: callerErr } = await supabaseAuth.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
      if (callerErr) throw callerErr;
      if (!staff || caller.user.id === id) throw new Error("not_staff");

      const { error: passErr } = await supabaseAdmin.auth.admin.updateUserById(id, { password });
      if (passErr) throw passErr;
      const { data: signedOut, error: outErr } = await supabaseAuth.rpc("admin_staff_password_changed", { p_user: id });

      return new Response(JSON.stringify({ ok: true, signed_out: !outErr && signedOut === true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    throw new Error("Unknown action");
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: String(err).includes("Forbidden") ? 403 : 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
