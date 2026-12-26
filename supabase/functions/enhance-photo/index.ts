// Supabase Edge Function: تعيد إخراج صورة منتج حقيقية بأسلوب المتجر الموحّد (خلفية داكنة وقاعدة مخمل سوداء)
// عبر Google Gemini، وترجّع الصورة للوحة الإدارة فقط. لا تحفظ شيئًا: المشرف يقارن ثم يعتمد أو يرفض.
//   • تشترط صلاحية "manage" (نفس صلاحية تعديل المنتجات)
//   • الشعار والمقاس لا يُطلبان من النموذج: ترسمهما اللوحة بنفسها حتى تكون الكتابة صحيحة دائمًا
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// الثاني احتياطي إن لم يكن الأول متاحًا للمفتاح
const MODELS = ["gemini-3.1-flash-image", "gemini-3.1-flash-lite-image"];
const MAX_BASE64 = 6_000_000;

const PLACEMENT: Record<string, string> = {
  ring: "Stand the ring upright on a round, low, matte black velvet pedestal, seen from the same angle as in the photo.",
  masbaha: "Lay the whole strand of prayer beads in a graceful loop on a wide, low, matte black velvet pedestal, with its tassel or end piece fully visible.",
  necklace: "Show the pendant lying on a low, matte black velvet pedestal with its chain arranged neatly around it.",
  bracelet: "Rest the bracelet on a round, low, matte black velvet pedestal, seen from the same angle as in the photo.",
  other: "Place the piece on a round, low, matte black velvet pedestal, seen from the same angle as in the photo.",
};

const buildPrompt = (kind: string) =>
  "Edit this photo of a real piece of jewelry that is for sale. Re-stage it as a luxury studio product photograph.\n\n" +
  "KEEP THE JEWELRY IDENTICAL. Customers buy exactly this piece, so reproduce it faithfully: the same shape and proportions, " +
  "the same stone cut, color, veins and inclusions, the same number and placement of small stones, prongs and beads, the same metal color, " +
  "and the same engraving. Copy any engraved letters or calligraphy stroke for stroke; never invent, complete, translate or correct them. " +
  "Do not add, remove, enlarge or beautify any part of the piece. Correct only the color cast from the original lighting.\n\n" +
  "CHANGE ONLY THE SURROUNDINGS. Remove the hand, box, tray, crystal stand, table and background. " +
  (Object.hasOwn(PLACEMENT, kind) ? PLACEMENT[kind] : PLACEMENT.other) + " " +
  "Background: plain, smooth, very dark charcoal gray with a soft vignette. Lighting: soft neutral studio light with crisp, natural highlights on the metal and stone. " +
  "Sharp focus on the whole piece.\n\n" +
  "FRAMING: vertical 4:5. Center the piece slightly below the middle. Keep the top fifth of the image as empty dark background and leave a small empty margin at the bottom.\n\n" +
  "No text, no logo, no watermark, no hands, no other objects.";

class PublicError extends Error {
  status: number;
  constructor(code: string, status = 400) { super(code); this.status = status; }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }
    );
    const { data: allowed, error: permErr } = await supabaseAuth.rpc("has_permission", { perm: "manage" });
    if (permErr || allowed !== true) throw new PublicError("forbidden", 403);

    const { image, kind } = await req.json();
    const m = typeof image === "string" && image.length <= MAX_BASE64
      ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(image) : null;
    if (!m) throw new PublicError("invalid_image");

    const key = Deno.env.get("GEMINI_API_KEY")?.trim();
    if (!key) throw new Error("GEMINI_API_KEY is not configured");

    for (const model of MODELS) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(100000),
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ inlineData: { mimeType: m[1], data: m[2] } }, { text: buildPrompt(String(kind)) }] }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: "4:5" } },
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        console.error("enhance-photo:", model, res.status, String(body?.error?.message ?? "").slice(0, 300));
        if (res.status === 404) continue;
        // 429 = الحصة أو الفوترة غير مفعّلة لنماذج الصور
        if (res.status === 429) throw new PublicError("quota", 429);
        throw new Error(`Gemini ${res.status}`);
      }
      const part = (body?.candidates?.[0]?.content?.parts ?? []).find((p: any) => p.inlineData?.data && !p.thought);
      if (!part) {
        console.error("enhance-photo: no image", model, body?.candidates?.[0]?.finishReason, body?.promptFeedback?.blockReason);
        throw new PublicError("no_image", 502);
      }
      return json({ image: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`, model });
    }
    throw new Error("no image model available");
  } catch (err) {
    if (err instanceof PublicError) return json({ error: err.message }, err.status);
    console.error("enhance-photo failed:", err);
    return json({ error: "enhance_failed" }, 500);
  }
});
