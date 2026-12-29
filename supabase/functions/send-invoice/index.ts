// Supabase Edge Function: يرسل إيميل لصاحب المتجر مع فاتورة PDF مرفقة عند كل طلب جديد
// أمان: لا نثق بأي بيانات نصية يرسلها المتصفح (اسم الزبون، الهاتف، الإجمالي...) —
// نتحقق أولًا إن الطلب موجود فعليًا بقاعدة البيانات ونستخرج بياناته الحقيقية من هناك،
// حتى ما يقدر حدا يستدعي هاي الوظيفة مباشرة ويرسل إيميلات وهمية بمحتوى مفبرك.
//
// 2026-08-14: كانت الوظيفة توثق بملف PDF يرسله المتصفح كما هو (pdfBase64) وترفقه بالإيميل
// بدون أي تحقق من محتواه — أي زبون عنده طلب حقيقي واحد (حتى أرخص صنف) يقدر يستبدل المرفق
// بأي ملف ويرسله لصندوق بريد صاحب المتجر عبر بنية الموقع نفسها. الآن الفاتورة تُبنى بالكامل
// من داخل الوظيفة اعتمادًا على بيانات الطلب/الأصناف/أسماء المنتجات المقروءة من القاعدة مباشرة —
// المتصفح ما عاد يرسل ولا يتحكم بأي جزء من ملف الـ PDF المرفق إطلاقًا.
//
// 2026-08-15: أعيد تصميم الفاتورة بالكامل (شعار، معلومات المتجر، صور المنتجات، جدول منظم،
// رقم فاتورة حقيقي...) عبر نفس القالب المشترك المستخدم بتنزيل الفاتورة من داخل التطبيق
// (supabase/functions/_shared/invoiceTemplate.js) — حتى يصير عندنا تصميم واحد فقط بكل مكان.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsPDF } from "npm:jspdf@2.5.2";
import { renderInvoiceDoc } from "../_shared/invoiceTemplate.js";
import { LOGO_SRC } from "../_shared/logo.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// نفس قوائم البلدان/طرق الدفع وألوان حالة الطلب الموجودة بالواجهة (src/JewelryStore.jsx) —
// نسخة إنجليزية مختصرة، لأن نص الفاتورة نفسه دايمًا إنجليزي (راجع ملاحظة invoiceTemplate.js)
const COUNTRY_LABELS_EN: Record<string, string> = {
  abidjan: "Abidjan — Côte d'Ivoire",
  congo: "Congo",
  lebanon: "Lebanon",
};
const PAYMENT_LABELS_EN: Record<string, string> = {
  card: "Credit / Debit Card",
  cod: "Cash on Delivery",
  bank: "Bank Transfer",
  mobile: "Mobile Money (Orange / MTN)",
  whish: "Whish Money (Lebanon)",
};
const STATUS_LABELS_EN: Record<string, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const STATUS_COLORS: Record<string, string> = {
  pending: "#A39C92",
  processing: "#7DBFB0",
  shipped: "#7DBFB0",
  delivered: "#2E5D55",
  cancelled: "#C98A73",
};

// 2026-12-12: اسم الزبون/هاتفه/طريقة الدفع/رقم الطلب كلها نص يكتبه المتصفح — لازم تُهرَّب قبل
// وضعها بـ HTML الإيميل، وإلا أي زبون يقدر يزرع رابط تصيّد أو تنسيق مزيّف داخل إيميل يصل للمالك.
function escapeHtml(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function formatInvoiceNumber(n: number | null | undefined) {
  if (n == null) return "—";
  return "INV-" + String(n).padStart(6, "0");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let release: (() => Promise<unknown>) | null = null;
  try {
    const { orderId } = await req.json();
    if (typeof orderId !== "string" || !orderId || orderId.length > 80) {
      throw new Error("orderId is required");
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const OWNER_EMAIL = Deno.env.get("OWNER_EMAIL") ?? "";
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");

    // عميل بصلاحية الخادم الكاملة — يتجاوز RLS عمدًا حتى يقدر يقرأ الطلب،
    // بس هو الوحيد يلي بيقدر يستخدمه (مفتاح داخلي بالوظيفة، ما يوصل للمتصفح أبدًا)
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // قائمة المستلمين تُدار من لوحة الإدارة (جدول invoice_recipients) — لو فاضية لأي سبب،
    // نرجع لإيميل المالك الافتراضي حتى ما تنقطع الإشعارات
    const { data: recipientRows } = await supabaseAdmin.from("invoice_recipients").select("email");
    const recipientEmails = recipientRows && recipientRows.length ? recipientRows.map((r: any) => r.email) : [OWNER_EMAIL];

    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();
    if (orderErr || !order) {
      throw new Error("Order not found — refusing to send email for an unverified order");
    }

    // 2026-12-12: الوظيفة كانت تقبل أي متصل بالمفتاح العام. الآن: صاحب الطلب نفسه فقط (الزبون
    // المسجّل اللي أنشأه)، أو مشرف عنده صلاحية المبيعات/نقطة البيع.
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    const { data: userData } = jwt ? await supabaseAdmin.auth.getUser(jwt) : { data: { user: null } };
    const caller = userData?.user;
    if (!caller) throw new Error("Forbidden");
    if (order.customer_id !== caller.id) {
      const supabaseAuth = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } }
      );
      const [{ data: canSales }, { data: canPos }] = await Promise.all([
        supabaseAuth.rpc("has_permission", { perm: "sales" }),
        supabaseAuth.rpc("has_permission", { perm: "pos" }),
      ]);
      if (!canSales && !canPos) throw new Error("Forbidden");
    }

    // رفض إعادة إرسال إيميل لطلب قديم جدًا (يمنع إعادة استدعاء الوظيفة بنفس رقم طلب حقيقي بشكل متكرر)
    const ageMs = Date.now() - new Date(order.created_at).getTime();
    if (ageMs > 15 * 60 * 1000) {
      throw new Error("Order is too old — refusing to (re-)send invoice email");
    }

    // مرة واحدة لكل طلب: كان الزبون يستطيع تكرار الاستدعاء 15 دقيقة فيُغرق بريد المالك ويستهلك حصة الإيميل
    // (وهي نفسها حصة التنبيهات الأمنية). الحجز ذرّي، ويُلغى إن فشل الإرسال حتى تبقى إعادة المحاولة ممكنة
    const { data: claimed, error: claimErr } = await supabaseAdmin.from("orders")
      .update({ invoice_sent_at: new Date().toISOString() }).eq("id", orderId).is("invoice_sent_at", null).select("id");
    if (claimErr) throw new Error("claim failed: " + claimErr.message);
    if (!claimed?.length) {
      return new Response(JSON.stringify({ ok: true, already: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    release = async () => await supabaseAdmin.from("orders").update({ invoice_sent_at: null }).eq("id", orderId);

    const { data: items } = await supabaseAdmin
      .from("order_items")
      .select("id, order_id, product_id, qty, size, price, size_note, variant_id, variant_label, sku")
      .eq("order_id", orderId);

    const productIds = [...new Set((items ?? []).map((it: any) => it.product_id).filter(Boolean))];
    // نقرأ فقط الأعمدة اللازمة لعرض الفاتورة — بدون cost ولا rep (بيانات إدارية داخلية، ما إلها مكان بفاتورة الزبون)
    const { data: productRows } = productIds.length
      ? await supabaseAdmin
          .from("products")
          .select("id, name_en, name_ar, desc_en, mat_en, barcode, images, sale_method, weight_grams, metal_type, gold_karat, silver_type, bead_count, bead_size")
          .in("id", productIds)
      : { data: [] as any[] };
    const productsById: Record<string, any> = {};
    (productRows ?? []).forEach((p: any) => { productsById[p.id] = p; });

    let customerEmail: string | null = null;
    if (order.customer_id) {
      const { data: customerRow } = await supabaseAdmin
        .from("customers")
        .select("email")
        .eq("id", order.customer_id)
        .maybeSingle();
      customerEmail = customerRow?.email ?? null;
    }

    const { data: siteSettings } = await supabaseAdmin
      .from("site_settings")
      .select("store_phone, store_address")
      .eq("id", 1)
      .maybeSingle();

    // خط الـ PDF لا يرسم العربية: الاسم باللاتينية إن وُجد، والكود (SKU) يحدد القطعة دائمًا
    const latin = (l: any) => [l?.en, l?.fr].find((x: string) => x && !/[\u0600-\u06FF]/.test(x)) || "";
    const variantIds = [...new Set((items ?? []).map((it: any) => it.variant_id).filter(Boolean))];
    const { data: variantRows } = variantIds.length
      ? await supabaseAdmin.from("product_variants").select("id, weight_grams").in("id", variantIds) : { data: [] as any[] };
    const weightOf = Object.fromEntries((variantRows ?? []).map((v: any) => [v.id, v.weight_grams]));

    const invoiceItems = (items ?? []).map((it: any) => {
      const product = productsById[it.product_id] || {};
      const label = latin(it.variant_label);
      const weight = weightOf[it.variant_id] ?? product.weight_grams;
      return {
        name: (product.name_en || product.name_ar || it.product_id || "") + (label ? ` — ${label}` : ""),
        description: product.desc_en || product.mat_en || "",
        sku: it.sku || product.barcode || "",
        qty: it.qty,
        unitPrice: Number(it.price) || 0,
        // لا نُضمّن صور المنتجات الحقيقية بالفاتورة المُرسَلة بالإيميل عمدًا: doc.addImage/getImageProperties
        // بمكتبة jsPDF (فك ترميز PNG/JPEG بجافاسكريبت بحت) يتجاوز حصة موارد Deno Edge Function هون
        // بشكل ثابت — حتى صورة اختبار 1×1 بكسل فشّلت الوظيفة بـ WORKER_RESOURCE_LIMIT، لا علاقة
        // للحجم الفعلي بالأمر. نفس القالب (invoiceTemplate.js) يرسم صندوق بديل أنيق بدل الصورة —
        // نفس الشكل يلي يظهر أصلًا لأي صنف بلا صورة. التنزيل من المتصفح يعرض الصورة الحقيقية طبيعي
        // (لا حصة موارد مشددة هناك) — فرق مقصود ومبرر تقنيًا، مو تصميم مختلف عمدًا.
        image: null,
        size: it.size || null,
        sizeNote: it.size_note || null,
        saleMethod: product.sale_method || "piece",
        weightGrams: weight != null ? Number(weight) : null,
        metalType: product.metal_type || null,
        goldKarat: product.gold_karat != null ? Number(product.gold_karat) : null,
        silverType: product.silver_type || null,
        beadCount: product.bead_count != null ? Number(product.bead_count) : null,
        beadSize: product.bead_size || null,
      };
    });

    const total = invoiceItems.reduce((sum, it) => sum + it.unitPrice * (Number(it.qty) || 0), 0);

    const doc = new jsPDF({ unit: "pt", format: "a4" });
    renderInvoiceDoc(doc, {
      order: {
        invoiceLabel: formatInvoiceNumber(order.invoice_number),
        orderId: order.id,
        orderDate: order.order_date ?? "",
        countryLabel: COUNTRY_LABELS_EN[order.country] || order.country || "",
        paymentLabel: PAYMENT_LABELS_EN[order.payment] || order.payment || "",
        customerName: order.customer_name ?? "",
        customerPhone: order.customer_phone ?? "",
        customerEmail,
        statusLabel: STATUS_LABELS_EN[order.status] || null,
        statusColor: STATUS_COLORS[order.status] || null,
      },
      items: invoiceItems,
      storeInfo: { phone: siteSettings?.store_phone || "", address: siteSettings?.store_address || "" },
      logoSrc: LOGO_SRC,
    });
    const pdfBase64 = doc.output("datauristring").split(",")[1];

    // القطع بنص الرسالة نفسها، حتى تُحضَّر القطعة الصحيحة بدون فتح المرفق
    const rows = (items ?? []).map((it: any) => {
      const product = productsById[it.product_id] || {};
      return `<li>${escapeHtml(product.name_ar || product.name_en || it.product_id)}${it.variant_label ? ` — <b>${escapeHtml(it.variant_label.ar || it.variant_label.en)}</b>` : ""}` +
        `${it.sku ? ` (<bdi>${escapeHtml(it.sku)}</bdi>)` : ""}${it.size ? ` · المقاس: ${escapeHtml(it.size)}` : ""} · الكمية: ${Number(it.qty) || 0} · السعر: ${(Number(it.price) || 0).toFixed(2)} USD</li>`;
    }).join("");

    const html = `
      <div dir="rtl" style="font-family: sans-serif;">
        <h2>طلب جديد — مشهد</h2>
        <p>رقم الطلب: ${escapeHtml(order.id)}</p>
        <p>رقم الفاتورة: ${formatInvoiceNumber(order.invoice_number)}</p>
        <p>الزبون: ${escapeHtml(order.customer_name)} — ${escapeHtml(order.customer_phone)}</p>
        <p>البلد: ${escapeHtml(order.country)}</p>
        <p>طريقة الدفع: ${escapeHtml(order.payment)}</p>
        <p>القطع:</p><ul>${rows}</ul>
        <p>الإجمالي: ${total.toFixed(2)} USD</p>
        <p>الفاتورة الكاملة مرفقة بصيغة PDF.</p>
      </div>
    `;

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Machhad Store <onboarding@resend.dev>",
        to: recipientEmails,
        subject: `طلب جديد #${String(order.id).replace(/[\r\n<>]/g, "").slice(0, 60)} — مشهد`,
        html,
        attachments: [{ filename: `invoice-${formatInvoiceNumber(order.invoice_number)}.pdf`, content: pdfBase64 }],
      }),
    });

    if (!emailRes.ok) throw new Error(`Resend ${emailRes.status}: ${await emailRes.text()}`);
    release = null;

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-invoice failed:", err);
    try { await release?.(); } catch { /* تبقى محجوزة */ }
    return new Response(JSON.stringify({ error: "invoice_failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
