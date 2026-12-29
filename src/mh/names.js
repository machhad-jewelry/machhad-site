// كتابة الأسماء الشائعة باللاتينية (إنجليزي، فرنسي) لتسريع إضافة البلاكات. اقتراح يستطيع المشرف تعديله دائمًا
const RAW = `علي|Ali|Ali;محمد|Mohamed|Mohamed;احمد|Ahmad|Ahmad;حسن|Hassan|Hassan;حسين|Hussein|Hussein;عباس|Abbas|Abbas;جعفر|Jaafar|Jaafar;مهدي|Mahdi|Mahdi;كاظم|Kazem|Kazem;صادق|Sadek|Sadek;باقر|Baqer|Baqer;رضا|Reda|Réda;هادي|Hadi|Hadi;جواد|Jawad|Jawad;موسي|Moussa|Moussa;عيسي|Issa|Issa;ابراهيم|Ibrahim|Ibrahim;اسماعيل|Ismail|Ismaïl;يوسف|Youssef|Youssef;يعقوب|Yaacoub|Yaacoub;داود|Daoud|Daoud;سليمان|Sleiman|Souleymane;ادم|Adam|Adam;نوح|Nouh|Nouh;يحيي|Yahya|Yahya;زكريا|Zakaria|Zakaria;عمر|Omar|Omar;خالد|Khaled|Khaled;حمزه|Hamza|Hamza;حيدر|Haidar|Haidar;مصطفي|Mustafa|Moustapha;محمود|Mahmoud|Mahmoud;كريم|Karim|Karim;رامي|Rami|Rami;سامر|Samer|Samer;زين|Zein|Zein;قاسم|Kassem|Kassem;عبدالله|Abdallah|Abdallah;طه|Taha|Taha;ياسين|Yassine|Yassine;بلال|Bilal|Bilal;سجاد|Sajjad|Sajjad;زينب|Zeinab|Zeinab;فاطمه|Fatima|Fatima;مريم|Mariam|Mariam;زهراء|Zahraa|Zahraa;خديجه|Khadija|Khadija;عائشه|Aisha|Aïcha;رقيه|Roukaya|Roukaya;سكينه|Sakina|Sakina;امنه|Amina|Amina;هدي|Houda|Houda;نور|Nour|Nour;ساره|Sara|Sarah;ليلي|Leila|Leïla;رنا|Rana|Rana;ريم|Reem|Rim;حوراء|Hawraa|Hawraa;بتول|Batoul|Batoul;كوثر|Kawthar|Kawthar;اسراء|Israa|Israa;ملاك|Malak|Malak;جنى|Jana|Jana;لارا|Lara|Lara;ايه|Aya|Aya;اسماء|Asmaa|Asma;حنان|Hanan|Hanane;سلمي|Salma|Salma;ياسمين|Yasmine|Yasmine;احمر|Red|Rouge;ازرق|Blue|Bleu;اخضر|Green|Vert;اسود|Black|Noir;ابيض|White|Blanc;اصفر|Yellow|Jaune;بني|Brown|Marron;برتقالي|Orange|Orange;ذهبي|Gold|Doré;فضي|Silver|Argenté`;
const plain = (s) => (s || "").trim().replace(/[\u064B-\u0655\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/^عبد\s+الله$/, "عبدالله");
const BOOK = new Map(RAW.split(";").map((r) => { const [ar, en, fr] = r.split("|"); return [plain(ar), { en, fr }]; }));

const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);
// نص يكتبه المشرف مرة واحدة ← القيمة باللغات الثلاث. الأرقام والحروف اللاتينية تُستعمل كما هي في كل اللغات
export function threeNames(text) {
  const s = text.trim().replace(/\s+/g, " ");
  if (!hasArabic(s)) {
    const known = [...BOOK].find(([, v]) => v.en.toLowerCase() === s.toLowerCase());
    return { ar: s, en: known ? known[1].en : s, fr: known ? known[1].fr : s };
  }
  const hit = BOOK.get(plain(s));
  return { ar: s, en: hit?.en || "", fr: hit?.fr || "" };
}
