import { ZODIAC, ZODIAC_FONT } from "./symbols";

// تحميل خطوط الاستوديو عند الحاجة فقط. يرجع true إذا صار الخط جاهزًا لهذا النص
const sheets = new Map();
function sheet(font) {
  if (sheets.has(font.family)) return sheets.get(font.family);
  const p = font.url
    ? new FontFace(font.family, `url("${font.url}")`, { display: "swap" }).load().then((f) => { document.fonts.add(f); return true; })
    : new Promise((ok, no) => {
        const l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = `https://fonts.googleapis.com/css2?family=${font.family.replace(/ /g, "+")}&display=swap`;
        l.onload = () => ok(true);
        l.onerror = () => { l.remove(); no(new Error("font")); };
        document.head.appendChild(l);
      });
  const safe = p.catch(() => { sheets.delete(font.family); return false; });
  sheets.set(font.family, safe);
  return safe;
}
export async function loadFont(font, text) {
  if (!font) return true;
  if (!(await sheet(font))) return false;
  try { return (await document.fonts.load(`40px '${font.family}'`, text || "A")).length > 0 || !!font.url; } catch { return false; }
}
export const loadFonts = (r) => Promise.all([loadFont(r.fontAr, r.text + (r.back || "")), loadFont(r.fontLa, r.text + (r.back || "")), r.shape.kind === "zodiac" && loadFont(ZODIAC_FONT, ZODIAC.map((z) => z.ch).join(""))]);
