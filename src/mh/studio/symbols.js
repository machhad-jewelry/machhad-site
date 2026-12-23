// رموز وزخارف مرسومة كمسارات داخل مربع 100×100، فتُقص من المعدن مثل الحروف تمامًا
const t = (ar, en, fr) => ({ ar, en, fr });
const petals = (n, R, r) => Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n - Math.PI / 2, x = 50 + R * Math.cos(a), y = 50 + R * Math.sin(a); return `M${(x + r).toFixed(1)} ${y.toFixed(1)} A${r} ${r} 0 1 1 ${(x - r).toFixed(1)} ${y.toFixed(1)} A${r} ${r} 0 1 1 ${(x + r).toFixed(1)} ${y.toFixed(1)} Z`; }).join(" ");
export const HEART = "M50 92 C20 70 4 52 4 31 C4 15 16 6 28 6 C38 6 46 11 50 21 C54 11 62 6 72 6 C84 6 96 15 96 31 C96 52 80 70 50 92 Z";
export const INFINITY_D = "M50 50 C40 33 31 26 21 26 C9 26 2 37 2 50 C2 63 9 74 21 74 C31 74 40 67 50 50 C60 33 69 26 79 26 C91 26 98 37 98 50 C98 63 91 74 79 74 C69 74 60 67 50 50 Z";
// line: يُرسم كخط بسماكة، لا كمساحة ممتلئة. ch: حرف يُكتب داخل النص نفسه
export const SYMBOLS = [
  { id: "heart", ch: "♥", d: HEART, name: t("قلب", "Heart", "Cœur") },
  { id: "star", ch: "★", d: "M50 4 L63 35 L96 38 L71 60 L79 93 L50 75 L21 93 L29 60 L4 38 L37 35 Z", name: t("نجمة", "Star", "Étoile") },
  { id: "infinity", ch: "∞", d: INFINITY_D, line: 12, name: t("لانهاية", "Infinity", "Infini") },
  { id: "crown", ch: "♛", d: "M10 88 L4 30 L28 54 L50 12 L72 54 L96 30 L90 88 Z", name: t("تاج", "Crown", "Couronne") },
  { id: "dot", ch: "•", d: "M50 32 A18 18 0 1 1 49.9 32 Z", name: t("نقطة", "Dot", "Point") },
  { id: "pulse", ch: "⌁", d: "M2 56 L28 56 L36 40 L45 82 L55 12 L65 70 L71 56 L98 56", line: 8, name: t("نبض القلب", "Heartbeat", "Battement") },
  { id: "butterfly", d: "M50 32 C44 8 14 2 8 20 C4 36 20 50 44 52 C24 54 14 70 24 84 C34 94 48 78 50 62 C52 78 66 94 76 84 C86 70 76 54 56 52 C80 50 96 36 92 20 C86 2 56 8 50 32 Z", name: t("فراشة", "Butterfly", "Papillon") },
  { id: "rose", d: petals(6, 25, 19), name: t("وردة", "Flower", "Fleur") },
  { id: "cedar", d: "M50 5 L60 18 L55 19 L72 32 L62 33 L84 48 L70 49 L95 66 L56 66 L58 92 L42 92 L44 66 L5 66 L30 49 L16 48 L38 33 L28 32 L45 19 L40 18 Z", name: t("شجرة الأرز", "Cedar", "Cèdre") },
  { id: "divider", d: "M4 47 H38 L50 30 L62 47 H96 V53 H62 L50 70 L38 53 H4 Z", name: t("فاصل زخرفي", "Ornament", "Ornement") },
  { id: "pearl", pearl: true, d: "M50 20 A30 30 0 1 1 49.9 20 Z", name: t("لؤلؤة", "Pearl", "Perle") },
];
export const INLINE = SYMBOLS.filter((s) => s.ch);
export const SYM_CHARS = INLINE.map((s) => s.ch);
export const SYM_RE = /[♥★∞♛•⌁]/;
export const ZODIAC = [
  ["♈", "الحمل", "Aries", "Bélier"], ["♉", "الثور", "Taurus", "Taureau"], ["♊", "الجوزاء", "Gemini", "Gémeaux"], ["♋", "السرطان", "Cancer", "Cancer"],
  ["♌", "الأسد", "Leo", "Lion"], ["♍", "العذراء", "Virgo", "Vierge"], ["♎", "الميزان", "Libra", "Balance"], ["♏", "العقرب", "Scorpio", "Scorpion"],
  ["♐", "القوس", "Sagittarius", "Sagittaire"], ["♑", "الجدي", "Capricorn", "Capricorne"], ["♒", "الدلو", "Aquarius", "Verseau"], ["♓", "الحوت", "Pisces", "Poissons"],
].map(([ch, ar, en, fr]) => ({ ch, name: t(ar, en, fr) }));
export const ZODIAC_FONT = { family: "Noto Sans Symbols" };
