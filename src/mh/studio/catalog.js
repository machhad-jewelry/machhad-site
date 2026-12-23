// كتالوج استوديو التصميم: القيم الافتراضية + تعديلات لوحة الإدارة (تُحفظ داخل site_settings.storefront.studio)
import { latinDigits } from "../strings";
import { HEART, INFINITY_D, SYMBOLS, SYM_CHARS, ZODIAC } from "./symbols";
import { TEMPLATES } from "./templates";

const t = (ar, en, fr) => ({ ar, en, fr });

export const AUDIENCES = [
  { id: "women", name: t("نسائي", "For her", "Femme") }, { id: "men", name: t("رجالي", "For him", "Homme") },
  { id: "girls", name: t("أطفال – بنات", "Girls", "Filles") }, { id: "boys", name: t("أطفال – أولاد", "Boys", "Garçons") },
  { id: "unisex", name: t("للجنسين", "Unisex", "Mixte") }, { id: "couples", name: t("للأزواج", "Couples", "Couples") },
];
export const SETTINGS = [
  { id: "sides", name: t("حلقتان جانبيتان", "Two side rings", "Deux anneaux latéraux") },
  { id: "bail", name: t("حلقة علوية واحدة", "One top ring", "Un anneau supérieur") },
  { id: "twin", name: t("حلقتان علويتان", "Two top rings", "Deux anneaux supérieurs") },
  { id: "hidden", name: t("تثبيت مخفي", "Hidden fixing", "Fixation cachée") },
  { id: "direct", name: t("متصل بالقطعة مباشرة", "Joined to the piece", "Soudée à la pièce") },
  { id: "slide", name: t("ممر خلفي ينزلق على السوار", "Slides onto the strap", "Passant coulissant") },
  { id: "stud", name: t("مسمار يُثبّت في ثقب السوار", "Stud through a strap hole", "Clou dans un trou du bracelet") },
  { id: "pin", name: t("دبوس خلفي", "Pin at the back", "Épingle au dos") },
];

// base: الرسم المستخدم بالمعاينة. mm: [أصغر عرض، أكبر عرض، الافتراضي] حسب قدرة الورشة
const pc = (id, name, base, settings, link, unit, lengths, mm) => ({ id, name, base, settings, link, unit, lengths, mm });
export const PIECES = [
  pc("necklace", t("قلادة مع سنسال", "Necklace with chain", "Collier avec chaîne"), "necklace", ["sides", "twin", "bail", "hidden", "direct"], "chain", "cm", [40, 42, 45, 50, 55, 60], [15, 60, 35]),
  pc("pendant", t("بلاك أو تعليقة دون سنسال", "Pendant without chain", "Pendentif sans chaîne"), "pendant", ["bail", "twin", "sides", "hidden"], "", "", [], [12, 60, 32]),
  pc("namechain", t("سنسال اسم متصل من الطرفين", "Name necklace, joined both ends", "Collier prénom soudé"), "necklace", ["direct", "sides"], "chain", "cm", [38, 40, 42, 45, 50], [20, 70, 42]),
  pc("bracelet", t("سوار بسلسلة معدنية", "Chain bracelet", "Bracelet chaîne"), "bracelet", ["sides", "hidden", "direct"], "chain", "cm", [14, 15, 16, 17, 18, 19, 20, 21, 22], [12, 50, 32]),
  pc("cord", t("سوار بخيط أسود مجدول", "Black braided cord bracelet", "Bracelet cordon noir tressé"), "cord", ["sides", "direct"], "cord", "cm", [14, 15, 16, 17, 18, 19, 20, 21, 22], [10, 45, 30]),
  pc("cordcolor", t("سوار بخيط ملون", "Coloured cord bracelet", "Bracelet cordon coloré"), "cord", ["sides", "direct"], "cord", "cm", [12, 13, 14, 15, 16, 17, 18, 19, 20], [10, 45, 28]),
  pc("ring", t("خاتم مخصص", "Custom ring", "Bague personnalisée"), "ring", [], "", "mm", [46, 48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68], [8, 28, 18]),
  pc("anklet", t("خلخال", "Anklet", "Bracelet de cheville"), "anklet", ["sides", "hidden", "direct"], "chain", "cm", [20, 21, 22, 23, 24, 25, 26], [10, 40, 25]),
  pc("watch", t("تعليقة لسوار الساعة الذكية", "Smartwatch strap charm", "Bijou de bracelet de montre"), "watch", ["slide", "stud"], "", "mm", [18, 20, 22, 24], [8, 40, 24]),
  pc("keychain", t("تعليقة مفاتيح", "Keychain", "Porte-clés"), "keychain", ["bail"], "", "", [], [20, 70, 40]),
  pc("brooch", t("بروش", "Brooch", "Broche"), "brooch", ["pin"], "", "", [], [20, 70, 40]),
  pc("special", t("تصميم خاص غير موجود هنا", "Something not listed here", "Autre création"), "pendant", ["bail", "hidden"], "", "", [], [8, 120, 40]),
];

// solid: سطح معدني كامل. rect: مستطيل [نسبة الارتفاع، نصف قطر الزاوية]. kind: تركيب خاص بالمحرك
const W1 = ["women"], ALL = AUDIENCES.map((a) => a.id);
const CIRCLE = "M50 4 A46 46 0 1 1 49.99 4 Z", DROP = "M50 3 C60 25 87 42 87 64 A37 33 0 0 1 13 64 C13 42 40 25 50 3 Z";
const scallop = (n, R, r) => { let d = ""; for (let i = 0; i <= n; i++) { const a = (i * 2 * Math.PI) / n - Math.PI / 2; d += (i ? ` A${r} ${r} 0 0 1 ` : "M") + `${(50 + R * Math.cos(a)).toFixed(2)} ${(50 + R * Math.sin(a)).toFixed(2)}`; } return d + " Z"; };
const smaller = "M50 12 A38 38 0 1 1 49.99 12 Z";
const sh = (id, name, x) => ({ id, name, for: [], ...x });
export const SHAPES = [
  sh("none", t("بدون إطار", "No frame", "Sans cadre"), { for: ALL }),
  sh("contour", t("شكل حر يتبع الاسم", "Outline following the name", "Contour du prénom"), { kind: "contour", solid: true, for: ["women", "unisex"] }),
  sh("disc", t("دائرة مصمتة", "Solid circle", "Cercle plein"), { d: CIRCLE, box: [50, 50, 78, 44], solid: true, for: ["men", "unisex", "boys"] }),
  sh("circle", t("إطار دائري", "Circle frame", "Cadre rond"), { d: CIRCLE, box: [50, 50, 84, 38], for: ["men", "unisex", "women"] }),
  sh("family", t("دائرة مفتوحة من المنتصف بأسماء حولها", "Open circle with names around", "Anneau ouvert, prénoms autour"), { kind: "family", solid: true, for: ["women", "couples", "unisex"] }),
  sh("double", t("دائرة بإطار مزدوج", "Double circle", "Double cercle"), { d: CIRCLE + " " + smaller, box: [50, 50, 70, 33], for: ["women"] }),
  sh("oval", t("بيضاوي", "Oval", "Ovale"), { d: "M50 17 A47 33 0 1 1 49.99 17 Z", box: [50, 50, 84, 30], for: ["women", "unisex"] }),
  sh("ovaldisc", t("بيضاوي مصمت", "Solid oval", "Ovale plein"), { d: "M50 17 A47 33 0 1 1 49.99 17 Z", box: [50, 50, 76, 34], solid: true }),
  sh("heartdisc", t("قلب مصمت", "Solid heart", "Cœur plein"), { d: HEART, box: [50, 41, 70, 32], solid: true, for: ["women", "couples", "girls"] }),
  sh("heart", t("قلب مفرغ", "Open heart", "Cœur ajouré"), { d: HEART, box: [50, 41, 80, 34], for: ["women", "couples", "girls"] }),
  sh("hearts", t("قلبان متداخلان", "Two linked hearts", "Deux cœurs entrelacés"), { kind: "hearts", d: HEART, box: [50, 50, 74, 26], for: ["couples", "women"] }),
  sh("frame", t("إطار مستطيل مفرغ", "Open rectangle frame", "Cadre rectangulaire ajouré"), { rect: [0.36, 0.3], for: ["women", "men", "girls"] }),
  sh("rect", t("مستطيل", "Rectangle", "Rectangle"), { rect: [0.3, 0.02], solid: true, for: ["men"] }),
  sh("horizontal", t("مستطيل بحواف دائرية", "Rounded bar", "Barre arrondie"), { rect: [0.26, 0.3], solid: true, for: ["men", "unisex", "boys"] }),
  sh("vertical", t("لوحة عمودية", "Vertical bar", "Barre verticale"), { rect: [0.27, 0.16], turn: true, solid: true, for: ["men", "unisex"] }),
  sh("square", t("مربع", "Square", "Carré"), { rect: [1, 0.06], solid: true, for: ["men"] }),
  sh("drop", t("دمعة", "Teardrop", "Goutte"), { d: DROP, box: [50, 64, 70, 28], for: W1 }),
  sh("moon", t("هلال", "Crescent", "Croissant"), { d: "M62 5 A46 46 0 1 0 90 72 A38 38 0 1 1 62 5 Z", box: [60, 47, 66, 26], over: true, for: ["women", "girls"] }),
  sh("infinity", t("رمز اللانهاية", "Infinity", "Infini"), { d: INFINITY_D, box: [50, 50, 72, 25], over: true, for: ["women", "couples"] }),
  sh("ornate", t("إطار زخرفي", "Ornate frame", "Cadre orné"), { d: scallop(14, 43, 10.5) + " " + smaller.replace("12", "13").replace("38 38", "37 37").replace("12", "13"), box: [50, 50, 66, 32], for: W1 }),
  sh("rays", t("أشعة مرصعة", "Jewelled rays", "Rayons sertis"), { kind: "rays", for: W1 }),
  sh("monogram", t("حرفان متداخلان", "Interlaced letters", "Lettres entrelacées"), { kind: "monogram", for: ["women", "men", "couples"] }),
  sh("woven", t("أسماء متداخلة", "Interwoven names", "Prénoms entrelacés"), { kind: "woven", for: ["women", "couples"] }),
  sh("zodiac", t("دائرة الأبراج", "Zodiac circle", "Cercle du zodiaque"), { kind: "zodiac", solid: true, for: ["unisex", "women", "men"] }),
  sh("star", t("نجمة", "Star", "Étoile"), { d: "M50 4 L63.5 34 L96 37.5 L71.5 59 L79 91 L50 74 L21 91 L28.5 59 L4 37.5 L36.5 34 Z", box: [50, 51, 56, 20], for: ["girls", "boys"] }),
  sh("hexagon", t("سداسي", "Hexagon", "Hexagone"), { d: "M27 8 L73 8 L97 50 L73 92 L27 92 L3 50 Z", box: [50, 50, 86, 36], for: ["men"] }),
  sh("custom", t("حسب صورة مرجعية", "From a reference photo", "D'après une photo"), {}),
];
export const TECHS = [
  { id: "cut", name: t("مفرغ بالقص", "Cut out", "Ajouré") }, { id: "engraved", name: t("محفور", "Engraved", "Gravé") }, { id: "raised", name: t("بارز", "Raised", "En relief") },
];
export const HAND = [
  { id: "jali", name: t("ديواني جلي", "Jali Diwani", "Diwani Jali") }, { id: "tangled", name: t("خط عربي متداخل", "Interlaced Arabic calligraphy", "Calligraphie entrelacée") }, { id: "free", name: t("تكوين حر", "Free composition", "Composition libre") },
];

const F = "https://fontlibrary.org/assets/fonts/";
const g = (id, family, name, forWho, ar) => ({ id, family, name, for: forWho, ar: !!ar, la: !ar });
const TASHKEEL = "[\\u064B-\\u0652]";
export const FONTS = [
  g("ruqaa", "Aref Ruqaa", t("رقعة", "Ruqaa", "Ruqaa"), ["women", "men", "unisex", "couples"], 1),
  // خط ديواني حر (OFL). ينقصه رسم لفظ الجلالة، وألفه المنفصلة تُقرأ لامًا، فيُستبعد من النصوص التي تحتويهما
  { ...g("diwani", "Layla Diwani", t("ديواني", "Diwani", "Diwani"), ["women", "unisex", "couples"], 1), url: F + "layla-diwani/c8115b19527ebf9046e14bdcdcca11a5/1f718f17d400fdbd955bcb864099d46e/LaylaDiwaniRegular.ttf", avoid: "لله|" + TASHKEEL + "|(^|[\\s♥★∞♛•⌁اأإآدذرزوؤءةى])[اأإآ]" },
  { ...g("thuluth", "Layla Thuluth", t("ثلث", "Thuluth", "Thuluth"), ["women", "men", "unisex"], 1), url: F + "layla-thuluth/51787362b708714d8a4b97fc9eff3c1d/1b94da2b3fe635bf74c41479142a68d7/LaylaThuluthRegular.ttf", avoid: "لله|" + TASHKEEL },
  g("naskh", "Amiri", t("نسخ", "Naskh", "Naskh"), ["unisex", "women"], 1),
  g("persian", "Gulzar", t("فارسي (نستعليق)", "Persian (Nastaliq)", "Persan (Nastaliq)"), ["women", "unisex", "couples"], 1),
  g("nastaliq", "Noto Nastaliq Urdu", t("نستعليق كلاسيكي", "Classic Nastaliq", "Nastaliq classique"), W1, 1),
  g("kufi", "Reem Kufi", t("كوفي هندسي", "Geometric Kufi", "Koufi géométrique"), ["men", "unisex", "boys"], 1),
  g("kufi-square", "Handjet", t("كوفي مربّع", "Square Kufi", "Koufi carré"), ["men", "boys"], 1),
  g("kufi-cairo", "Qahiri", t("كوفي قاهري", "Cairene Kufi", "Koufi du Caire"), ["men"], 1),
  g("katibeh", "Katibeh", t("كتيبة", "Katibeh", "Katibeh"), ["men", "women"], 1),
  g("rakkas", "Rakkas", t("فني سميك للقص", "Thick artistic", "Artistique épais"), ["men", "women"], 1),
  g("lalezar", "Lalezar", t("عريض", "Bold", "Gras"), ["men", "boys"], 1),
  g("jomhuria", "Jomhuria", t("عريض مزخرف", "Bold display", "Gras décoratif"), ["men"], 1),
  g("messiri", "El Messiri", t("عصري", "Contemporary", "Contemporain"), ["women", "unisex"], 1),
  g("modern", "Alexandria", t("حديث بسيط", "Clean modern", "Moderne épuré"), ["men", "unisex", "boys"], 1),
  g("free", "Playpen Sans Arabic", t("حر بخط اليد", "Freehand", "Main libre"), ["girls", "boys", "unisex"], 1),
  g("lemonada", "Lemonada", t("ناعم مائل", "Soft slanted", "Doux incliné"), ["women", "girls"], 1),
  g("marhey", "Marhey", t("مرح", "Playful", "Ludique"), ["girls", "boys"], 1),
  g("mirza", "Mirza", t("رشيق", "Graceful", "Élancé"), ["women", "girls"], 1),
  g("script", "Great Vibes", t("متصل أنيق", "Elegant script", "Anglaise élégante"), ["women", "unisex", "couples"]),
  g("parisienne", "Parisienne", t("باريسي متصل", "Parisian cursive", "Cursive parisienne"), W1),
  g("romantic", "Italianno", t("رومانسي", "Romantic", "Romantique"), ["women", "couples"]),
  g("allura", "Allura", t("ناعم نسائي", "Soft feminine", "Doux féminin"), ["women", "girls"]),
  g("alex", "Alex Brush", t("فرشاة ناعمة", "Soft brush", "Pinceau doux"), W1),
  g("pinyon", "Pinyon Script", t("خط الدعوات", "Copperplate", "Calligraphie"), W1),
  g("signature", "Mr De Haviland", t("توقيع", "Signature", "Signature"), ["men", "unisex"]),
  g("signature2", "Herr Von Muellerhoff", t("توقيع أنيق", "Elegant signature", "Signature élégante"), ["women", "unisex"]),
  g("hand", "Caveat", t("بخط اليد", "Handwritten", "Manuscrite"), ["unisex", "boys", "girls"]),
  g("cursive", "Playball", t("متصل حيوي", "Lively cursive", "Cursive vive"), ["men", "women"]),
  g("serif", "Cormorant Garamond", t("كلاسيكي", "Classic serif", "Classique"), ["unisex", "women"]),
  g("playfair", "Playfair Display", t("كلاسيكي بارز", "Strong classic", "Classique affirmé"), ["men", "unisex", "couples"]),
  g("roman", "Cinzel", t("روماني", "Roman", "Romain"), ["men", "unisex"]),
  g("ornate", "Cinzel Decorative", t("مزخرف", "Decorative", "Décoratif"), ["women", "unisex"]),
  g("swash", "Berkshire Swash", t("مزخرف عريض", "Bold swash", "Orné gras"), W1),
  g("vintage", "Limelight", t("قديم الطراز", "Vintage", "Rétro"), ["women", "men"]),
  g("gothic", "Pirata One", t("قوطي", "Gothic", "Gothique"), ["men"]),
  g("modernla", "Montserrat", t("حديث", "Modern", "Moderne"), ["men", "unisex", "boys"]),
  g("minimal", "Raleway", t("بسيط ناعم", "Minimalist", "Minimaliste"), ["unisex", "women"]),
  g("geo", "Josefin Sans", t("هندسي", "Geometric", "Géométrique"), ["men", "unisex"]),
  g("deco", "Poiret One", t("آرت ديكو", "Art deco", "Art déco"), ["women", "unisex"]),
  g("bold", "Bebas Neue", t("عريض", "Bold", "Gras"), ["men", "boys"]),
  g("strong", "Oswald", t("عريض حديث", "Strong modern", "Moderne fort"), ["men"]),
  g("dancing", "Dancing Script", t("متصل خفيف", "Light script", "Cursive légère"), ["women", "girls"]),
  g("pacifico", "Pacifico", t("مرح", "Playful", "Ludique"), ["girls", "boys"]),
];

// تدرّجات اللون: [لمعة، فاتح، أساسي، غامق، ظل]
export const COLORS = [
  { id: "yellow", name: t("ذهبي أصفر", "Yellow gold", "Or jaune"), tone: ["#FFF6D6", "#F3D48A", "#D9A941", "#A6752A", "#5A3A10"] },
  { id: "rose", name: t("ذهبي وردي", "Rose gold", "Or rose"), tone: ["#FFEDE4", "#F1C2AB", "#D99478", "#A8634B", "#5C2E20"] },
  { id: "white", name: t("ذهبي أبيض", "White gold", "Or blanc"), tone: ["#FFFFFF", "#ECE9E1", "#C6C1B6", "#8E897E", "#474339"] },
  { id: "silver", name: t("فضي", "Silver", "Argent"), tone: ["#FFFFFF", "#E6EAEE", "#B9C0C8", "#7D858E", "#383E45"] },
  { id: "oxidized", name: t("فضي مؤكسد", "Oxidised silver", "Argent oxydé"), tone: ["#EDF0F2", "#A4ABB2", "#6B7279", "#383D43", "#0F1114"] },
];
const mt = (id, metal, purity, name, colors, show = true) => ({ id, metal, purity, name, colors, ...(show ? {} : { show: false }) });
export const METALS = [
  mt("silver-925", "silver", "925", t("فضة 925", "Silver 925", "Argent 925"), ["silver"]),
  mt("silver-gilt", "silver", "925", t("فضة 925 مطلية بالذهب", "Gold-plated silver 925", "Argent 925 doré"), ["yellow", "rose"]),
  mt("silver-ox", "silver", "925", t("فضة 925 مؤكسدة", "Oxidised silver 925", "Argent 925 oxydé"), ["oxidized"]),
  mt("gold-18", "gold", "18", t("ذهب عيار 18", "18k gold", "Or 18 carats"), ["yellow", "white", "rose"]),
  mt("gold-21", "gold", "21", t("ذهب عيار 21", "21k gold", "Or 21 carats"), ["yellow"]),
  mt("gold-22", "gold", "22", t("ذهب عيار 22", "22k gold", "Or 22 carats"), ["yellow"], false),
];
export const PURITIES = { gold: ["18", "21", "22", "24"], silver: ["925", "999"] };
// الذهب الأصفر يزداد دفئًا مع العيار
const WARM = { 21: ["#FFF3C4", "#F2CB6C", "#D79A2B", "#9F691A", "#55340A"], 22: ["#FFEFB0", "#F0C152", "#D08D1B", "#98600F", "#512F05"], 24: ["#FFECA0", "#EFBB40", "#CC8512", "#93590A", "#4C2A02"] };

// السلاسل والخيوط. style: طريقة الرسم
const lk = (id, kind, style, name, color) => ({ id, kind, style, name, ...(color ? { color } : {}) });
export const LINK_STYLES = { chain: ["fine", "classic", "wide", "box"], cord: ["braid", "smooth"] };
export const LINKS = [
  lk("classic", "chain", "classic", t("سلسلة كلاسيكية", "Classic chain", "Chaîne classique")), lk("fine", "chain", "fine", t("سلسلة ناعمة", "Fine chain", "Chaîne fine")),
  lk("wide", "chain", "wide", t("سلسلة عريضة", "Wide chain", "Chaîne large")), lk("box", "chain", "box", t("حلقات مستطيلة", "Rectangular links", "Maillons rectangulaires")),
  lk("cord-black", "cord", "braid", t("خيط أسود مجدول", "Black braided cord", "Cordon noir tressé"), "#1B1A1A"), lk("cord-wine", "cord", "braid", t("خيط عنابي", "Burgundy cord", "Cordon bordeaux"), "#6E1F30"),
  lk("cord-red", "cord", "braid", t("خيط أحمر", "Red cord", "Cordon rouge"), "#B3202C"), lk("cord-navy", "cord", "braid", t("خيط كحلي", "Navy cord", "Cordon marine"), "#1D2C52"),
  lk("cord-pink", "cord", "braid", t("خيط وردي", "Pink cord", "Cordon rose"), "#D98CA4"), lk("cord-turq", "cord", "braid", t("خيط فيروزي", "Turquoise cord", "Cordon turquoise"), "#2C9AA0"),
  lk("cord-beige", "cord", "smooth", t("خيط بيج أملس", "Smooth beige cord", "Cordon beige lisse"), "#C7AE87"),
];
const st = (id, name, c, type = "zircon") => ({ id, name, c, type });
export const STONE_TYPES = [{ id: "zircon", name: t("زركون", "Zircon", "Zircon") }, { id: "natural", name: t("حجر طبيعي", "Natural stone", "Pierre naturelle") }];
export const STONES = [
  st("clear", t("زركون أبيض", "White zircon", "Zircon blanc"), ["#FFFFFF", "#DDE8F0", "#93A6B5"]), st("red", t("زركون أحمر", "Red zircon", "Zircon rouge"), ["#FFB3B8", "#C4162D", "#5E0614"]),
  st("green", t("زركون أخضر", "Green zircon", "Zircon vert"), ["#B6F2D2", "#12855A", "#043A28"]), st("blue", t("زركون أزرق", "Blue zircon", "Zircon bleu"), ["#BFD6FF", "#1F4FB4", "#0A1E55"]),
  st("pink", t("زركون وردي", "Pink zircon", "Zircon rose"), ["#FFE3EE", "#EE86AE", "#9A3560"]), st("black", t("زركون أسود", "Black zircon", "Zircon noir"), ["#9A9AA2", "#26262B", "#050506"]),
  st("mix", t("ألوان متعددة", "Mixed colours", "Multicolore"), ["#FFE3EE", "#1F4FB4", "#5E0614"]),
];
export const MIX = [["#FFB3B8", "#C4162D", "#5E0614"], ["#BFD6FF", "#1F4FB4", "#0A1E55"], ["#B6F2D2", "#12855A", "#043A28"], ["#FFF0BF", "#E0A322", "#7A4C05"], ["#EAD3FF", "#8A45C2", "#3C1263"]];
export const STONE_PLACES = [
  { id: "ends", name: t("عند طرفي القطعة", "At both ends", "Aux extrémités") }, { id: "letters", name: t("على الحروف", "On the letters", "Sur les lettres") },
  { id: "frame", name: t("الإطار بالكامل", "Whole frame", "Tout le cadre") }, { id: "half", name: t("نصف الإطار العلوي", "Upper half of the frame", "Moitié haute du cadre") },
];
export const ENAMELS = [["black", "#17171A", "أسود", "Black", "Noir"], ["navy", "#1B2F63", "كحلي", "Navy", "Marine"], ["red", "#9E1B2C", "أحمر", "Red", "Rouge"], ["green", "#0F5C46", "أخضر", "Green", "Vert"], ["turq", "#2A9AA3", "فيروزي", "Turquoise", "Turquoise"], ["ivory", "#F2EADB", "عاجي", "Ivory", "Ivoire"]].map(([id, c, ar, en, fr]) => ({ id, c, name: t(ar, en, fr) }));
export const BACKDROPS = [
  { id: "noir", name: t("أسود فاخر", "Luxury black", "Noir luxe"), c: ["#3B3530", "#141312"], dark: true },
  { id: "white", name: t("أبيض نظيف", "Clean white", "Blanc pur"), c: ["#FFFFFF", "#EDEBE7"] },
  { id: "wine", name: t("مخمل علبة مشهد", "Machhad box velvet", "Velours écrin Machhad"), c: ["#8E2A38", "#3A0C14"], dark: true, box: true },
  { id: "emerald", name: t("أخضر ملكي", "Royal green", "Vert royal"), c: ["#22574A", "#071F19"], dark: true },
  { id: "marble", name: t("رخام", "Marble", "Marbre"), c: ["#FBFAF8", "#DAD6D0"] },
  { id: "silk", name: t("حرير عاجي", "Ivory silk", "Soie ivoire"), c: ["#FBF5EA", "#D9CAB1"] },
  { id: "stand", name: t("على حامل مجوهرات", "On a jewellery stand", "Sur un buste"), c: ["#EFE7DA", "#CDBFA9"], bases: ["necklace"], dark: true, scene: true },
  { id: "wrist", name: t("على المعصم (رسم توضيحي)", "On a wrist (illustration)", "Au poignet (illustration)"), c: ["#F3ECE1", "#D8CBB8"], bases: ["bracelet", "cord"], scene: true },
  { id: "ringbox", name: t("داخل علبة", "In a box", "Dans un écrin"), c: ["#EFE7DA", "#CFC1AB"], bases: ["ring"], dark: true, scene: true },
];
export const LIMITS = { thick: [1, 1.2, 1.5, 2], minStroke: 0.6, minLetter: 2, maxNames: 8 };
export const TEMPLATE_CATS = [
  { id: "names", name: t("أسماء", "Names", "Prénoms") }, { id: "letters", name: t("حروف", "Letters", "Lettres") }, { id: "family", name: t("العائلة", "Family", "Famille") },
  { id: "bracelets", name: t("أساور", "Bracelets", "Bracelets") }, { id: "art", name: t("فنية ورمزية", "Art and symbols", "Art et symboles") }, { id: "watch", name: t("الساعة الذكية", "Smartwatch", "Montre connectée") },
];

/* ---------- تنظيف البيانات ---------- */
const LANGS = ["ar", "en", "fr"];
const str = (v, n) => latinDigits(typeof v === "string" ? v.trim().slice(0, n) : "");
const tri = (o) => { const x = Object.fromEntries(LANGS.map((l) => [l, str(o?.[l], 60)])); const any = x.ar || x.en || x.fr; return any ? Object.fromEntries(LANGS.map((l) => [l, x[l] || any])) : null; };
const pick = (v, allowed) => (Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : null);
// "kids" فئة قديمة انقسمت إلى أولاد وبنات
const pickWho = (v) => (Array.isArray(v) ? pick(v.flatMap((x) => (x === "kids" ? ["boys", "girls"] : [x])), ALL) : null);
const ident = (v) => (typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v) ? v : null);
export const PATH_RE = /^[\sMmLlHhVvCcSsQqTtAaZz0-9eE.,+-]{5,6000}$/;
export const FAMILY_RE = /^[A-Za-z0-9 ]{2,50}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
export const httpsUrl = (v) => { try { const u = new URL(v); return u.protocol === "https:" && !/["'()\\\s]/.test(u.href) ? u.href.slice(0, 500) : ""; } catch { return ""; } };
const num = (v, a, b, d) => (v !== "" && v != null && Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);
const nums = (v, a, b, max) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => n >= a && n <= b))].sort((x, y) => x - y).slice(0, max) : null);

export const DRAFT = {
  who: "women", piece: "necklace", kind: "name", text: "", names: ["", ""], sep: "★", mid: "", back: "", demo: "", fontAr: "ruqaa", fontLa: "script", weight: 0, tsize: 100, lines: 0, hand: "",
  shape: "none", ratio: 0, tech: "engraved", enamel: "", zodiac: 0, metal: "gold-18", color: "yellow", setting: "sides", link: "classic", chainTone: "", adjust: true,
  stoneMode: "", stone: "clear", stoneCount: 0, stoneSize: 2, decor: [], mm: 0, thick: 1.2, length: 0, wrist: 0, backdrop: "noir",
};
const KINDS = ["name", "one", "two", "names", "phrase", "date"];
// يقبل أي مصدر (رابط مشاركة، تخزين المتصفح، قالب من الإدارة) ولا يمرّر إلا قيمًا معروفة الشكل
export function cleanDesign(raw) {
  const x = raw && typeof raw === "object" ? raw : {}, o = {};
  for (const k of ["who", "piece", "fontAr", "fontLa", "hand", "shape", "tech", "enamel", "metal", "color", "setting", "link", "chainTone", "stoneMode", "stone", "backdrop"]) if (x[k] === "" || ident(x[k])) o[k] = x[k];
  if (o.who === "kids") o.who = "girls";
  if (KINDS.includes(x.kind)) o.kind = x.kind;
  for (const k of ["sep", "mid"]) if (x[k] === "" || SYM_CHARS.includes(x[k])) o[k] = x[k];
  for (const [k, n] of [["text", 60], ["back", 40], ["demo", 60], ["full", 60]]) if (typeof x[k] === "string") o[k] = latinDigits(x[k].replace(/[\u0000-\u001F]/g, " ").slice(0, n));
  if (Array.isArray(x.names)) o.names = x.names.slice(0, 12).map((n) => (typeof n === "string" ? latinDigits(n.slice(0, 24)) : ""));
  for (const [k, a, b] of [["weight", 0, 4], ["tsize", 60, 100], ["lines", 0, 3], ["ratio", 0, 1], ["zodiac", 0, 11], ["mm", 0, 200], ["thick", 0.3, 5], ["length", 0, 200], ["wrist", 0, 40], ["stoneCount", 0, 40], ["stoneSize", 1, 3]]) { const n = num(x[k], a, b, null); if (n != null) o[k] = n; }
  if (typeof x.adjust === "boolean") o.adjust = x.adjust;
  if (x.touched) o.touched = 1;
  if (Array.isArray(x.decor)) o.decor = x.decor.slice(0, 6).filter((q) => ident(q?.t)).map((q) => ({ t: q.t, x: num(q.x, -0.6, 0.6, 0), y: num(q.y, -0.6, 0.6, 0), s: num(q.s, 0.4, 2.2, 1), ...(q.gem ? { gem: true } : {}), at: ["before", "after", "above", "below", "center"].includes(q.at) ? q.at : "after" }));
  // تصاميم النسخة السابقة
  if (x.stones === true && !o.stoneMode) o.stoneMode = "frame";
  if (typeof x.size === "string" && !o.mm) o.mm = { s: 20, m: 30, l: 40 }[x.size] || 0;
  return o;
}

// base = العنصر الأصلي إن وُجد (null للعناصر التي أضافها المشرف)
const CLEAN = {
  fonts: (x, base) => {
    const url = base ? base.url : httpsUrl(x.url), family = base ? base.family : str(x.family, 50);
    if (!base && !FAMILY_RE.test(family)) return null;
    return { family, ...(url ? { url } : {}), ...(base?.avoid ? { avoid: base.avoid } : {}), ar: base ? base.ar : !!x.ar, la: base ? base.la : !!x.la || !x.ar, for: pickWho(x.for) || base?.for || [] };
  },
  shapes: (x, base) => {
    if (base) { const { name, show, ...b } = base; return { ...b, for: pickWho(x.for) || base.for }; }
    const d = str(x.d, 6000), b = x.box || [];
    return PATH_RE.test(d) ? { d, box: [num(b[0], 0, 100, 50), num(b[1], 0, 100, 50), num(b[2], 10, 100, 70), num(b[3], 8, 90, 30)], ...(x.solid ? { solid: true } : {}), for: pickWho(x.for) || [] } : null;
  },
  pieces: (x, base) => {
    const from = base || PIECES.find((p) => p.id === x.like) || PIECES.find((p) => p.id === x.base);
    if (!from) return null;
    const settings = pick(x.settings, from.settings) || from.settings, m = Array.isArray(x.mm) ? x.mm : from.mm;
    const lo = num(m[0], 3, 190, from.mm[0]), hi = Math.max(lo + 1, num(m[1], 4, 200, from.mm[1]));
    return { ...(base ? {} : { like: from.id }), base: from.base, link: from.link, unit: from.unit, settings: settings.length ? settings : from.settings, lengths: nums(x.lengths, 1, 199, 24) || from.lengths, mm: [lo, hi, num(m[2], lo, hi, Math.min(hi, Math.max(lo, from.mm[2])))] };
  },
  metals: (x, base) => {
    const metal = base ? base.metal : x.metal === "silver" ? "silver" : "gold", purity = base ? base.purity : PURITIES[metal].includes(x.purity) ? x.purity : PURITIES[metal][0];
    const colors = pick(x.colors, COLORS.map((c) => c.id));
    return { metal, purity, colors: colors?.length ? colors : base?.colors || ["yellow"] };
  },
  links: (x, base) => {
    const kind = base ? base.kind : x.kind === "cord" ? "cord" : "chain", style = LINK_STYLES[kind].includes(x.style) ? x.style : base?.style || LINK_STYLES[kind][0];
    return { kind, style, ...(kind === "cord" ? { color: HEX.test(x.color || "") ? x.color : base?.color || "#1B1A1A" } : {}) };
  },
  stones: (x, base) => {
    const c = Array.isArray(x.c) && x.c.length === 3 && x.c.every((v) => HEX.test(v)) ? x.c : base?.c;
    return c ? { c, type: x.type === "natural" ? "natural" : "zircon" } : null;
  },
  decor: (x, base) => {
    if (base) { const { name, show, ...b } = base; return b; }
    const d = str(x.d, 6000); return PATH_RE.test(d) ? { d } : null;
  },
  templates: (x, base) => {
    const design = cleanDesign(x.design || (x.piece ? { piece: x.piece, shape: x.shape, metal: x.metal, color: x.color, fontAr: x.fontAr, fontLa: x.fontLa } : base?.design));
    delete design.text; delete design.full; delete design.who; delete design.touched;
    if (!design.piece) design.piece = "necklace";
    return x.design || x.piece || base ? { cat: TEMPLATE_CATS.some((c) => c.id === x.cat) ? x.cat : base?.cat || "names", design, for: pickWho(x.for) || base?.for || [] } : null;
  },
  gallery: (x) => {
    const url = httpsUrl(x.url), design = cleanDesign(x.design);
    delete design.full; delete design.touched;
    return url ? { url, type: x.type === "video" ? "video" : "image", piece: ident(x.piece) || "necklace", design, note: tri(x.note) } : null;
  },
};
export const DEFAULTS = { fonts: FONTS, shapes: SHAPES, pieces: PIECES, metals: METALS, links: LINKS, stones: STONES, decor: SYMBOLS, templates: TEMPLATES, gallery: [] };
export const LISTS = Object.keys(DEFAULTS);
const inSaved = (list, order) => { if (!Array.isArray(order)) return list; const at = new Map(order.map((id, i) => [id, i])); return [...list].map((x, i) => [x, at.has(x.id) ? at.get(x.id) : order.length + i]).sort((a, b) => a[1] - b[1]).map((x) => x[0]); };

// كل قائمة = الافتراضي مع تعديلات المشرف + ما أضافه، بترتيبه
export function buildCatalog(raw) {
  const out = {};
  for (const k of LISTS) {
    const saved = new Map((Array.isArray(raw?.[k]) ? raw[k] : []).slice(0, 150).filter((x) => ident(x?.id)).map((x) => [x.id, x]));
    const make = (x, base) => { const c = CLEAN[k](x, base), name = tri(x.name) || base?.name; return c && name ? { ...c, id: x.id, name, show: typeof x.show === "boolean" ? x.show : base ? base.show !== false : true } : null; };
    const list = DEFAULTS[k].map((d) => make(saved.get(d.id) || d, d));
    for (const x of saved.values()) if (!DEFAULTS[k].some((d) => d.id === x.id)) { const m = make(x, null); if (m) list.push({ ...m, custom: true }); }
    out[k] = inSaved(list, raw?.order?.[k]);
  }
  const l = raw?.limits || {};
  out.limits = { thick: nums(l.thick, 0.3, 5, 8)?.length ? nums(l.thick, 0.3, 5, 8) : LIMITS.thick, minStroke: num(l.minStroke, 0.3, 2, LIMITS.minStroke), minLetter: num(l.minLetter, 1, 6, LIMITS.minLetter), maxNames: num(l.maxNames, 2, 12, LIMITS.maxNames) };
  return out;
}
// لا يُحفظ إلا ما يختلف عن الافتراضي، فتبقى إعدادات الموقع خفيفة
export function compactCatalog(cat) {
  const base = buildCatalog(null), out = {}, order = {};
  for (const k of LISTS) {
    const list = cat[k].filter((x) => x.custom || JSON.stringify(x) !== JSON.stringify(base[k].find((b) => b.id === x.id))).map(({ custom, ...x }) => x);
    if (list.length) out[k] = list;
    const natural = [...base[k].map((x) => x.id), ...cat[k].filter((x) => x.custom).map((x) => x.id)], now = cat[k].map((x) => x.id);
    if (now.join() !== natural.join()) order[k] = now;
  }
  if (Object.keys(order).length) out.order = order;
  if (JSON.stringify(cat.limits) !== JSON.stringify(base.limits)) out.limits = cat.limits;
  return out;
}

/* ---------- التصميم ---------- */
export const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);
export const hasLatin = (s) => /[A-Za-z\u00C0-\u024F]/.test(s);
export const forWho = (x, who) => !!x.for?.includes(who);
const inOrder = (list, who) => [...list.filter((x) => forWho(x, who)), ...list.filter((x) => !forWho(x, who))];
// خطوط لا ترسم بعض الحروف بشكل مقروء
export const cannot = (f, text) => !!f.avoid && new RegExp(f.avoid).test(text);
export const fontsFor = (cat, text, who, script) => inOrder(cat.fonts.filter((f) => f.show && f[script] && !cannot(f, text)), who);
export const shapesFor = (cat, who) => inOrder(cat.shapes.filter((s) => s.show), who);
export function settingsFor(piece, shape) {
  const s = piece.settings;
  // اللوحة العمودية لا تتوازن من جانبيها على السنسال
  const ok = shape.turn && s.includes("bail") ? s.filter((x) => x === "bail" || x === "hidden") : s;
  return SETTINGS.filter((x) => ok.includes(x.id));
}
export const linksFor = (cat, piece) => cat.links.filter((l) => l.show && l.kind === piece.link);
export const placesFor = (shape) => STONE_PLACES.filter((p) => ({ ends: !shape.d && !shape.rect && !["family", "zodiac", "rays"].includes(shape.kind), letters: !["family", "zodiac"].includes(shape.kind), frame: !!(shape.d || shape.rect || ["family", "zodiac", "rays"].includes(shape.kind)), half: !!(shape.d || shape.kind === "family" || shape.kind === "zodiac") && shape.kind !== "hearts" })[p.id]);
export const techsFor = (shape) => (!shape.solid ? [] : TECHS.filter((x) => (shape.kind === "contour" || shape.kind === "zodiac" ? x.id !== "cut" : true)));
export const canBack = (shape) => !!shape.solid;

export function textOf(d) {
  if (d.kind === "names") return d.names.map((n) => n.trim()).filter(Boolean).join(d.sep ? ` ${d.sep} ` : " ");
  if (d.kind === "two" && d.mid) return d.text.trim().split(/\s+/).filter(Boolean).join(` ${d.mid} `);
  return d.text.trim();
}
// يصحّح أي خيار غير متاح ويرجع التصميم مع كائناته الكاملة
export function resolve(cat, raw, sample) {
  const d = { ...DRAFT, ...raw };
  const find = (list, id) => { const on = list.filter((x) => x.show !== false); return on.find((x) => x.id === id) || on[0] || list[0]; };
  const typed = textOf(d), text = typed || (d.demo && (d.kind === "two" && d.mid ? d.demo.split(/\s+/).join(` ${d.mid} `) : d.demo)) || sample || "Machhad";
  const piece = find(cat.pieces, d.piece), shape = find(cat.shapes, d.shape), metal = find(cat.metals, d.metal);
  const color = COLORS.find((c) => c.id === (metal.colors.includes(d.color) ? d.color : metal.colors[0]));
  const settings = settingsFor(piece, shape), setting = settings.find((s) => s.id === d.setting) || settings[0] || null;
  const every = text + d.back, ar = hasArabic(every), la = hasLatin(every) || !ar;
  const one = (script, id) => { const l = fontsFor(cat, every, d.who, script); return l.find((f) => f.id === id) || l[0] || null; };
  const fontAr = ar ? one("ar", d.fontAr) : null, fontLa = la ? one("la", d.fontLa) : null;
  const length = piece.lengths.length ? (piece.lengths.includes(+d.length) ? +d.length : piece.lengths[Math.floor((piece.lengths.length - 1) / 2)]) : null;
  const links = linksFor(cat, piece), link = links.find((l) => l.id === d.link) || (piece.id === "cordcolor" && links.find((l) => l.color && l.id !== "cord-black")) || links[0] || null;
  const places = placesFor(shape), stoneMode = d.stoneMode ? (places.find((p) => p.id === d.stoneMode) || places[0]).id : "";
  const techs = techsFor(shape), tech = shape.solid ? (techs.find((x) => x.id === d.tech) || techs[0]).id : "cut";
  const backdrops = BACKDROPS.filter((b) => !b.bases || b.bases.includes(piece.base)), warm = color.id === "yellow" && metal.metal === "gold" && WARM[metal.purity];
  const [lo, hi, def] = piece.mm, mm = Math.round(num(d.mm || def, lo, hi, def) * 10) / 10;
  const tone = warm || color.tone;
  return {
    ...d, typed, text, piece, base: piece.base, shape, metal, color, tone, setting, settings, fontAr, fontLa, length, links, link, places, stoneMode, techs, tech,
    chainTone: (COLORS.find((c) => c.id === d.chainTone) || { tone }).tone, stone: find(cat.stones, d.stone), enamel: shape.solid && tech !== "cut" ? ENAMELS.find((e) => e.id === d.enamel) || null : null,
    mm, k: 0.8 + (0.38 * (mm - lo)) / Math.max(1, hi - lo), thick: cat.limits.thick.includes(+d.thick) ? +d.thick : cat.limits.thick[Math.min(1, cat.limits.thick.length - 1)], limits: cat.limits,
    decor: d.decor.map((q) => ({ x: 0, y: 0, s: 1, at: "after", ...q, sym: cat.decor.find((s) => s.id === q.t) })).filter((q) => q.sym), sign: ZODIAC[d.zodiac] || ZODIAC[0], back: canBack(shape) ? d.back.trim() : "",
    hand: HAND.find((h) => h.id === d.hand) || null, backdrops, backdrop: backdrops.find((b) => b.id === d.backdrop) || backdrops[0],
    css: (la && ar ? [fontLa, fontAr] : [fontAr, fontLa]).filter(Boolean).map((f) => `'${f.family}'`).concat("'Amiri'", "serif").join(", "),
  };
}
