// Supabase Edge Function: تولّد معاينة بصرية لتصميم مجوهرات مخصّص (حرف أو اسم) عبر Google Gemini،
// وتسجّل صنف جديد "مخفي" (hidden) بجدول المنتجات بنفس نظام "البيع بالوزن" الحالي — بهيك السعر
// النهائي بيُحسب دايمًا من نفس المسار الآمن (metal_gram_prices) عند إتمام الشراء عبر place_order،
// بدون ما نحتاج نضيف أي منطق تسعير جديد أو نلمس أمان الطلبات الحالي.
// أمان (2026-12-12): كانت الوظيفة مفتوحة لأي زائر بالمفتاح العام وبلا حد — أي سكربت كان يقدر يستهلك
// حصة Gemini ويملأ جدول المنتجات بصفوف مخفية فيها صور base64 ضخمة. الآن:
//   • تشترط مستخدمًا مسجّل دخوله (JWT حقيقي، مش المفتاح العام)
//   • حد لكل مستخدم بالساعة + سقف يومي عام على مستوى المتجر (جدول custom_design_requests — part19)
//   • الصورة تُرفع إلى Storage (product-images/<id>/full-0.*) ويُخزَّن رابطها فقط بالجدول
//   • رسائل الخطأ للمتصفح عامة؛ التفاصيل الداخلية تُسجَّل بسجلات الوظيفة فقط
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const COUNTRIES = ["abidjan", "congo", "lebanon"];
const PER_USER_PER_HOUR = 5;
const GLOBAL_PER_DAY = 100;

class PublicError extends Error {
  status: number;
  constructor(code: string, status = 400) { super(code); this.status = status; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // هوية المتصل: لازم جلسة مستخدم حقيقية — المفتاح العام وحده ما بيرجّع user
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = jwt ? await supabaseAdmin.auth.getUser(jwt) : { data: { user: null } };
    const user = userData?.user;
    if (!user) throw new PublicError("login_required", 401);

    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [{ count: userCount }, { count: globalCount }] = await Promise.all([
      supabaseAdmin.from("custom_design_requests").select("id", { count: "exact", head: true })
        .eq("user_id", user.id).gte("created_at", hourAgo),
      supabaseAdmin.from("custom_design_requests").select("id", { count: "exact", head: true })
        .gte("created_at", dayAgo),
    ]);
    if ((userCount ?? 0) >= PER_USER_PER_HOUR || (globalCount ?? 0) >= GLOBAL_PER_DAY) {
      throw new PublicError("rate_limited", 429);
    }

    const { text, metalType, goldKarat, silverType, weightGrams } = await req.json();

    if (!text || typeof text !== "string" || !text.trim() || text.trim().length > 40) {
      throw new PublicError("invalid_input");
    }
    if (metalType !== "gold" && metalType !== "silver") {
      throw new PublicError("invalid_input");
    }
    if (metalType === "gold" && ![18, 21, 22].includes(Number(goldKarat))) {
      throw new PublicError("invalid_input");
    }
    if (metalType === "silver" && silverType !== "male" && silverType !== "female") {
      throw new PublicError("invalid_input");
    }
    const weight = Number(weightGrams);
    // أقل من غرام كان يصنع قطعة ذهب بسعر سنتات قابلة للشراء
    if (!Number.isFinite(weight) || weight < 1 || weight > 500) {
      throw new PublicError("invalid_input");
    }
    // النص يدخل في تعليمات التوليد وفي اسم الصنف: بلا أسطر جديدة أو علامات اقتباس أو رموز تحكم
    const cleanText = text.replace(/[\u0000-\u001f\u007f\u2028\u2029"“”<>{}\\]+/g, " ").replace(/\s+/g, " ").trim();
    if (!cleanText) throw new PublicError("invalid_input");

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");

    // نسجّل المحاولة قبل استدعاء Gemini حتى تُحسب ضمن الحد حتى لو فشل التوليد
    await supabaseAdmin.from("custom_design_requests").insert({ user_id: user.id });

    const metalDesc = metalType === "gold" ? `${goldKarat}-karat gold` : "sterling silver";
    const prompt =
      `Professional studio product photograph of a single elegant handmade ${metalDesc} jewelry pendant/nameplate ` +
      `piece featuring the text "${cleanText}" beautifully shaped or engraved into the metal. Clean plain light-gray ` +
      `background, soft even lighting, high detail, realistic jewelry photography, centered composition. ` +
      `The text must be rendered exactly as given, clearly legible, and accurately spelled — do not alter, ` +
      `translate, or omit any character of it.`;

    const geminiResp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
      {
        method: "POST",
        headers: { "x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
        }),
      }
    );
    if (!geminiResp.ok) {
      const errBody = await geminiResp.text();
      throw new Error(`Gemini API error ${geminiResp.status}: ${errBody}`);
    }
    const geminiData = await geminiResp.json();
    const parts = geminiData?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((p: any) => p.inlineData?.data);
    if (!imagePart) throw new Error("No image returned from Gemini");
    const mimeType = imagePart.inlineData.mimeType || "image/png";
    const id = "custom-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    // رفع الصورة إلى Storage بنفس ترتيب صور المنتجات العادية (<id>/full-0.<ext>)
    const ext = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : mimeType.includes("webp") ? "webp" : "png";
    const bytes = Uint8Array.from(atob(imagePart.inlineData.data), (c) => c.charCodeAt(0));
    const path = `${id}/full-0.${ext}`;
    const { error: uploadErr } = await supabaseAdmin.storage.from("product-images")
      .upload(path, bytes, { contentType: mimeType, upsert: false });
    if (uploadErr) throw new Error("storage upload failed: " + uploadErr.message);
    const imageUrl = supabaseAdmin.storage.from("product-images").getPublicUrl(path).data.publicUrl;

    const matAr = metalType === "gold" ? `ذهب عيار ${goldKarat}` : "فضة";
    const matEn = metalType === "gold" ? `${goldKarat}k Gold` : "Silver";
    const matFr = metalType === "gold" ? `Or ${goldKarat}k` : "Argent";

    const row = {
      id,
      cat: "custom",
      color: metalType === "gold" ? "#C9A24B" : "#B7BCC2",
      name_ar: `تصميم خاص: ${cleanText}`,
      name_en: `Custom Design: ${cleanText}`,
      name_fr: `Création Personnalisée: ${cleanText}`,
      mat_ar: matAr,
      mat_en: matEn,
      mat_fr: matFr,
      desc_ar: `تصميم خاص حسب الطلب — ${cleanText}`,
      desc_en: `Custom made-to-order design — ${cleanText}`,
      desc_fr: `Création personnalisée sur commande — ${cleanText}`,
      price: 0,
      cost: 0,
      stock: 1,
      sizes: [],
      images: [imageUrl],
      thumbnails: [imageUrl],
      countries: COUNTRIES,
      barcode: null,
      hidden: true,
      sale_method: "weight",
      weight_grams: weight,
      metal_type: metalType,
      gold_karat: metalType === "gold" ? Number(goldKarat) : null,
      silver_type: metalType === "silver" ? silverType : null,
    };

    const { error: insertErr } = await supabaseAdmin.from("products").insert(row);
    if (insertErr) throw new Error(insertErr.message);

    return new Response(JSON.stringify({ product: row }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    if (err instanceof PublicError) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: err.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.error("generate-custom-design failed:", err);
    return new Response(JSON.stringify({ error: "generation_failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
