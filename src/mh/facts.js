// حقائق المنتج تُستنتج من بياناته الفعلية فقط (الحقول ثم نص الخامة/الوصف) — لا شيء يُفترض.
// ما لا يذكره المنتج نفسه يبقى null ولا يظهر للزبون.

// kw كلمات البحث بنص الاسم والخامة بأي لغة
export const STONES = [
  { key: "yellow-agate", match: ["عقيق أصفر", "عقيق يماني أصفر", "yellow agate", "yellow yemeni agate", "agate jaune"], name: { ar: "عقيق أصفر", en: "Yellow agate", fr: "Agate jaune" }, g: ["#F4C66A", "#C9861E", "#6E430A"] },
  { key: "yemeni-agate", match: ["عقيق يماني", "العقيق اليماني", "yemeni agate", "agate yéménite"], name: { ar: "عقيق يماني", en: "Yemeni agate", fr: "Agate yéménite" }, g: ["#E0604A", "#8E2A1F", "#4A120C"] },
  { key: "yusr", match: ["يسر", "yusr", "black coral", "corail noir"], name: { ar: "يسر", en: "Yusr (black coral)", fr: "Yusr (corail noir)" }, g: ["#555", "#1A1A1A", "#000"] },
  { key: "topaz", match: ["توباز", "topaz", "topaze"], name: { ar: "توباز", en: "Topaz", fr: "Topaze" }, g: ["#8FD0FF", "#2F7DD1", "#123E73"] },
  { key: "kuk", match: ["كوك", "kuk", "kook", "kouk"], name: { ar: "كوك", en: "Kuk", fr: "Kuk" }, g: ["#8B6A4A", "#5A3A22", "#2B1A0E"] },
  { key: "bayzahr", match: ["باي زهر", "bayzahr", "bezoar"], name: { ar: "باي زهر", en: "Bayzahr", fr: "Bayzahr" }, g: ["#B9B3A6", "#7D776B", "#3E3A33"] },
  { key: "chinese-iron", match: ["حديد صيني", "chinese iron", "fer chinois"], name: { ar: "حديد صيني", en: "Chinese iron", fr: "Fer chinois" }, g: ["#9AA0A6", "#4B5157", "#1E2225"] },
];

export const COLORS = [
  { key: "red", hex: "#9E2B25", name: { ar: "أحمر", en: "Red", fr: "Rouge" } },
  { key: "orange", hex: "#C96A2E", name: { ar: "برتقالي", en: "Orange", fr: "Orange" } },
  { key: "yellow", hex: "#D9A02E", name: { ar: "أصفر", en: "Yellow", fr: "Jaune" } },
  { key: "green", hex: "#6F9B62", name: { ar: "أخضر", en: "Green", fr: "Vert" } },
  { key: "blue", hex: "#3B7FC4", name: { ar: "أزرق", en: "Blue", fr: "Bleu" } },
  { key: "brown", hex: "#6B4A2F", name: { ar: "بنّي", en: "Brown", fr: "Marron" } },
  { key: "black", hex: "#1A1A1A", name: { ar: "أسود", en: "Black", fr: "Noir" } },
  { key: "grey", hex: "#8A8F94", name: { ar: "رمادي", en: "Grey", fr: "Gris" } },
  { key: "white", hex: "#F2EFE9", name: { ar: "أبيض", en: "White", fr: "Blanc" } },
];

export function colorKeyOf(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l < 0.1) return "black";
  if (sat < 0.12) return l > 0.85 ? "white" : l < 0.18 ? "black" : "grey";
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h >= 170 && h < 270) return "blue";
  if (h >= 70 && h < 170) return "green";
  if (h >= 12 && h < 48 && l < 0.4 && sat < 0.62) return "brown";
  if (h >= 36 && h < 70) return "yellow";
  if (h >= 14 && h < 36) return "orange";
  return "red";
}

const textOf = (p) => [p.name, p.mat].flatMap((o) => [o?.ar, o?.en, o?.fr]).filter(Boolean).join(" ").toLowerCase();
const cache = new WeakMap();

export function factsOf(p) {
  if (cache.has(p)) return cache.get(p);
  const text = textOf(p);
  const all = text + " " + [p.desc?.ar, p.desc?.en].filter(Boolean).join(" ").toLowerCase();
  const mat = [p.mat?.ar, p.mat?.en, p.mat?.fr].filter(Boolean).join(" ").toLowerCase();
  const metal = p.metalType || (/فضة|silver|argent/.test(mat) ? "silver" : /(^|\s)ذهب(\s|$)|\bgold\b/.test(mat) ? "gold" : null);
  const has925 = /925/.test(mat);
  const purity = metal === "gold" && p.goldKarat ? String(p.goldKarat) : metal === "silver" && has925 ? "925" : null;
  const stone = STONES.find((s) => s.match.some((m) => text.includes(m))) || null;
  const natural = /طبيعي|natural|naturel/.test(mat);
  const gender = /نسائي|للنساء|women/.test(all) ? "women" : /رجالي|رجال|\bmen'?s\b/.test(all) ? "men" : null;
  const out = { metal, purity, stone, natural, gender, color: colorKeyOf(p.color), text: all };
  cache.set(p, out);
  return out;
}

// جنس القطعة: ما يذكره المنتج أولًا، ثم اسم تصنيفه
export function genderOf(p, category) {
  const own = factsOf(p).gender;
  if (own) return own;
  const n = [category?.name?.ar, category?.name?.en].filter(Boolean).join(" ").toLowerCase();
  return /نسائي|women/.test(n) ? "women" : /رجال|\bmen/.test(n) ? "men" : null;
}

const DAY = 86400000;
export const isRecent = (p, days = 45) => !!p.createdAt && Date.now() - new Date(p.createdAt).getTime() < days * DAY;

// تطبيع عربي للبحث: الهمزات والتاء المربوطة والتشكيل و"ال" التعريف
export const normalizeSearch = (s) =>
  (s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u064B-\u0655\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/(^|\s)ال(?=\S{2})/g, "$1").trim();

export function searchProducts(list, categories, query) {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return list
    .map((p) => {
      const name = normalizeSearch([p.name?.ar, p.name?.en, p.name?.fr].join(" ")) + " " + (p.searchText || ""); // مع أسماء الخيارات
      const cat = categories.find((c) => c.id === p.cat);
      const rest = normalizeSearch([factsOf(p).text, p.mat?.fr, cat?.name?.ar, cat?.name?.en, cat?.name?.fr, p.barcode].join(" "));
      let score = 0;
      for (const t of terms) {
        if (name.includes(t)) score += name.startsWith(t) ? 4 : 3;
        else if (rest.includes(t)) score += 1;
        else return null;
      }
      return { p, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}
