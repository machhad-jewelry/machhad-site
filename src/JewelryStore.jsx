import React, { useMemo, useState, useEffect, useRef } from "react";
import { ShoppingBag, X, Plus, CreditCard, Truck, Landmark, Smartphone, Lock, Package, BarChart3, Coins, Boxes, Users, Eye, ChevronLeft, ChevronRight, Tag, Shield, Mic, MicOff, Gem, Award, Sparkles, Type, Mail, Contact, Heart, Search, Home, LayoutGrid, SlidersHorizontal, ArrowUpDown, Minus, Clock, Store, Printer, Trash2, Gift, Globe } from "lucide-react";
import { supabase } from "./supabaseClient";
import { THEME } from "./mh/theme";
import { T, PAYMENT_METHODS, COUNTRIES, COUNTRY_CURRENCY, productShipsTo, latinDigits, localeFor } from "./mh/strings";
import { ProductVisual, StarRating } from "./mh/visual";
import { S } from "./mh/text";
import { normalizeStorefront, whatsappDigits } from "./mh/config";
import { useMarket } from "./mh/market";
import { useNav } from "./mh/useNav";
import { categoryImage } from "./mh/img";
import { applySeo } from "./mh/seo";
import { STONES, factsOf, isRecent, normalizeSearch } from "./mh/facts";
import { CountryBar, EMPTY_FILTERS, FilterPanel, applyFilters, sortProducts } from "./mh/Filters";
import { MarketTicker, MarketPanel } from "./mh/Ticker";
import { HeroRotator, HeroTitle } from "./mh/Hero";
import { ProductPhoto, Rail, discountOf } from "./mh/ProductCard";
import { ProductPage } from "./mh/ProductPage";
import { Splash, Header, MobileNav, MenuSheet, TrustStrip, CategoryTiles, EditTabs, GenderDuo, Shop, FilterSheet, StoneRow, OfferBanner, Gifts, MakeYours, Story, Reviews, InfoSheet, Footer, SearchPanel } from "./mh/Home";
import { K, LikeButton, VisitorsNote, rowsToStats, statOf } from "./mh/likes";
import { StoryPage, StoryTeaser } from "./mh/StoryPage";
import { W, RETAIL_ONLY, TradeNote, withWholesale } from "./mh/wholesale";
import { TypeSwitch, VariantEditor, checkVariants, codesOf, serverError, toForm, toRow } from "./mh/AdminVariants";
import { TIP_KINDS, TIP_NAMES, TipCard, freeShown, namePlaque, nextTip } from "./mh/tips";
import { V, labelOf, lineVisual, variantRowToApp, withVariants } from "./mh/variants";
import "./mh/store.css";

// __ADMIN__ ثابت وقت البناء (vite.config.js): بناء المتجر false فيُحذف منه كل كود الإدارة
const AdminReports = __ADMIN__ ? React.lazy(() => import("./AdminReports")) : null;
const DesignStudio = React.lazy(() => import("./mh/DesignStudio").then((m) => ({ default: m.DesignStudio })));
const DesignReview = React.lazy(() => import("./mh/DesignStudio").then((m) => ({ default: m.DesignReview })));
const AdminStorefront = __ADMIN__ ? React.lazy(() => import("./mh/AdminStorefront").then((m) => ({ default: m.AdminStorefront }))) : null;
const AdminStudio = __ADMIN__ ? React.lazy(() => import("./mh/AdminStudio").then((m) => ({ default: m.AdminStudio }))) : null;
const PhotoStudio = __ADMIN__ ? React.lazy(() => import("./mh/PhotoStudio").then((m) => ({ default: m.PhotoStudio }))) : null;
const AdminVisitors = __ADMIN__ ? React.lazy(() => import("./mh/AdminVisitors").then((m) => ({ default: m.AdminVisitors }))) : null;
const AdminSecurity = __ADMIN__ ? React.lazy(() => import("./admin/AdminSecurity").then((m) => ({ default: m.AdminSecurity }))) : null;

const formatInvoiceNumber = (n) => (n == null ? "—" : "INV-" + String(n).padStart(6, "0"));
// مكتبة الـ PDF والشعار المضمّن يُحمَّلان فقط عند طلب فاتورة
async function downloadInvoicePdf(args) {
  const [{ downloadInvoicePdf: run }, { LOGO_SRC }] = await Promise.all([import("./invoicePdf"), import("./logoData")]);
  return run({ ...args, logoSrc: LOGO_SRC });
}

const IS_ADMIN_DOMAIN = __ADMIN__;
// معرّفات الأقسام القابلة لمنح صلاحية عليها لمشرف محدود (تطابق أقسام لوحة الإدارة)
const ADMIN_PERMISSION_IDS = ["add", "manage", "sales", "reports", "rates", "inventory", "metals", "metalRates", "reps", "categories", "content", "invoices", "customers", "pos"];
const ADMIN_PERMISSION_LABEL_KEYS = {
  add: "tabAddProduct",
  manage: "tabManageProducts",
  sales: "tabSales",
  reports: "tabReports",
  rates: "tabRates",
  inventory: "tabInventory",
  metals: "tabMetalPrices",
  metalRates: "tabGoldSilverRates",
  reps: "tabReps",
  categories: "tabCategories",
  content: "tabSiteContent",
  invoices: "tabInvoiceRecipients",
  customers: "tabCustomers",
  pos: "tabPos",
};

const CURRENCIES = [
  { id: "USD", symbol: "$", ar: "دولار أمريكي (USD)", en: "US Dollar (USD)", fr: "Dollar Américain (USD)" },
  { id: "XAF", symbol: "FCFA", ar: "فرنك أفريقي وسط — الكونغو (XAF)", en: "Central African CFA — Congo (XAF)", fr: "Franc CFA Centrafricain — Congo (XAF)" },
  { id: "XOF", symbol: "FCFA", ar: "فرنك أفريقي غرب — أبيدجان (XOF)", en: "West African CFA — Abidjan (XOF)", fr: "Franc CFA Ouest-Africain — Abidjan (XOF)" },
];

const DEFAULT_RATES = { USD: 1, XAF: 605, XOF: 605 };

// أسعار المعادن الأساسية (بالدولار) — قابلة للتعديل من لوحة الإدارة
const DEFAULT_METAL_PRICES = { goldOunce: 2650, silverOunce: 30 };

// أسعار الذهب والفضة بالجرام — مصدر مركزي واحد لتسعير الأصناف "المباعة بالوزن"، مستقلة عن مؤشر الأونصة أعلاه
const DEFAULT_METAL_GRAM_PRICES = { gold18: 0, gold21: 0, gold22: 0, silverMale: 0, silverFemale: 0 };
const GOLD_KARATS = [18, 21, 22];
const SILVER_TYPES = ["male", "female"];

function metalGramPricesRowToApp(row) {
  return {
    gold18: Number(row.gold_18) || 0,
    gold21: Number(row.gold_21) || 0,
    gold22: Number(row.gold_22) || 0,
    silverMale: Number(row.silver_male) || 0,
    silverFemale: Number(row.silver_female) || 0,
  };
}

// يرجّع سعر الجرام المرتبط بمعدن/عيار الصنف من الأسعار المركزية، أو null إذا كان الصنف غير مرتبط بمعدن معروف
function metalGramRateFor(product, rates) {
  if (product.metalType === "gold") {
    if (product.goldKarat === 18) return rates.gold18;
    if (product.goldKarat === 21) return rates.gold21;
    if (product.goldKarat === 22) return rates.gold22;
  }
  if (product.metalType === "silver") {
    if (product.silverType === "male") return rates.silverMale;
    if (product.silverType === "female") return rates.silverFemale;
  }
  return null;
}

// السعر النهائي للصنف "المباع بالوزن" = وزنه بالجرام × سعر الجرام المرتبط به حاليًا
function computeWeightPrice(product, rates) {
  const rate = metalGramRateFor(product, rates);
  if (!rate || !product.weightGrams) return 0;
  return Math.round(product.weightGrams * rate * 100) / 100;
}

const DEFAULT_REPS = [];
const DEFAULT_CATEGORIES = [
  { id: "rings", name: { ar: "خواتم", en: "Rings", fr: "Bagues" } },
  { id: "necklaces", name: { ar: "قلائد", en: "Necklaces", fr: "Colliers" } },
  { id: "bracelets", name: { ar: "أساور", en: "Bracelets", fr: "Bracelets" } },
  { id: "masabih", name: { ar: "مسابح", en: "Prayer Beads", fr: "Chapelets" } },
];

function categoryRowToApp(row) {
  return {
    id: row.id,
    name: { ar: latinDigits(row.name_ar || ""), en: row.name_en || "", fr: row.name_fr || "" },
    description: { ar: latinDigits(row.description_ar || ""), en: row.description_en || "", fr: row.description_fr || "" },
    image: row.image || null,
    sortOrder: row.sort_order ?? 0,
    active: row.active !== false,
    saleType: row.sale_type || "piece",
    requiresRingSize: !!row.requires_ring_size,
    requiresBeadCount: !!row.requires_bead_count,
    requiresBeadSize: !!row.requires_bead_size,
  };
}
function categoryAppToRow(c) {
  return {
    id: c.id,
    name_ar: c.name.ar,
    name_en: c.name.en,
    name_fr: c.name.fr,
    description_ar: c.description?.ar || null,
    description_en: c.description?.en || null,
    description_fr: c.description?.fr || null,
    image: c.image || null,
    sort_order: c.sortOrder ?? 0,
    active: c.active !== false,
    sale_type: c.saleType || "piece",
    requires_ring_size: !!c.requiresRingSize,
    requires_bead_count: !!c.requiresBeadCount,
    requires_bead_size: !!c.requiresBeadSize,
  };
}
function slugifyCategoryId(s) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// يولّد باركود مكوّن من ٦ أرقام فقط، مع تفادي التكرار مع الباركودات الموجودة
function generateBarcode(existingBarcodes = []) {
  let code;
  do {
    code = String(Math.floor(100000 + Math.random() * 900000));
  } while (existingBarcodes.includes(code));
  return code;
}

// يولّد رقم طلب فريد، مع تفادي التكرار مع أرقام الطلبات الموجودة
function generateOrderId(existingIds = []) {
  let id;
  do {
    id = "S-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
  } while (existingIds.includes(id));
  return id;
}

const cartKey = (item) => item.id + "__" + (item.size || "") + (item.variantId ? "__" + item.variantId : "");

// معرّف زيارة مجهول محلي (ليس هوية حقيقية) — يُستخدم فقط لتجميع سلوك التصفح لزائر لم يسجّل دخوله
// بعد، حتى يعمل التخصيص/التوصيات قبل إنشاء حساب. يبقى نفسه بين الزيارات على نفس المتصفح/الجهاز.
function getOrCreateAnonSessionId() {
  try {
    const key = "mh_session_id";
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return null;
  }
}

// أعمدة كل صنف لجلب قائمة المنتجات الأساسية. جدول products (لوحة الإدارة) فيه أعمدة إضافية
// (cost/rep/hidden) مش موجودة بعرض products_public. images/thumbnails/originals كلها روابط
// Storage خفيفة (مش base64) فما في داعي لاستثنائها من الجلب الأساسي — راجع خطة الانتقال لـ
// Supabase Storage: كانت هاي الدالة تستثني images عمدًا قبل الانتقال لتفادي جلب ميغابايتات base64
// دفعة وحدة (كان يسبب 57014 statement timeout، تأكّد 2026-08-18)، ما عاد هالتحفّظ لازم.
function PRODUCT_COLUMNS(table) {
  const shared =
    "id,cat,color,name_ar,name_en,name_fr,mat_ar,mat_en,mat_fr,desc_ar,desc_en,desc_fr,price,original_price,stock,sizes,countries,barcode,views,sale_method,weight_grams,metal_type,gold_karat,silver_type,created_at,bead_count,bead_size,featured,images,thumbnails,has_variants,variant_options,made_to_order";
  // originals (الصورة الأصلية بدون أي تصغير) موجودة بجدول products فقط، متعمّد عدم إضافتها
  // لعرض products_public — الزبون ما إله أي داعي يشوفها أو يحمّلها إطلاقًا
  return table === "products" ? "*" : shared; // الإدارة تقرأ الصف كاملًا
}

// تحويل صفوف قاعدة البيانات (Supabase) من/إلى شكل الكائنات المستخدم بالواجهة

const MADE_TO_ORDER_STOCK = 999; // رقم داخلي تثبّته القاعدة (part31) كي لا ينفد الصنف. لا يُعرض ولا يُحسب

function productRowToApp(row) {
  return {
    id: row.id,
    cat: row.cat,
    color: row.color,
    name: { ar: latinDigits(row.name_ar || ""), en: row.name_en || "", fr: row.name_fr || "" },
    mat: { ar: latinDigits(row.mat_ar || ""), en: row.mat_en || "", fr: row.mat_fr || "" },
    desc: { ar: latinDigits(row.desc_ar || ""), en: row.desc_en || "", fr: row.desc_fr || "" },
    price: Number(row.price) || 0,
    originalPrice: Number(row.original_price) || 0,
    cost: Number(row.cost) || 0,
    wholesalePrice: Number(row.wholesale_price) || 0, // للإدارة فقط؛ غير موجود بعرض products_public
    stock: row.stock ?? 0,
    sizes: row.sizes || [],
    images: row.images || [],
    thumbnails: row.thumbnails || [],
    originals: row.originals || [],
    countries: row.countries || [],
    rep: row.rep || "",
    barcode: row.barcode || "",
    hidden: !!row.hidden,
    views: row.views ?? 0,
    saleMethod: row.sale_method || "piece",
    weightGrams: row.weight_grams != null ? Number(row.weight_grams) : null,
    metalType: row.metal_type || null,
    goldKarat: row.gold_karat != null ? Number(row.gold_karat) : null,
    silverType: row.silver_type || null,
    beadCount: row.bead_count != null ? Number(row.bead_count) : null,
    beadSize: row.bead_size || null,
    featured: !!row.featured,
    createdAt: row.created_at || null,
    hasVariants: row.has_variants, // undefined = العمود غير موجود بعد (part30)
    variantOptions: Array.isArray(row.variant_options) ? row.variant_options : [],
    madeToOrder: row.made_to_order, // على الطلب: بلا كمية ولا قيمة بالجردة. undefined = العمود غير موجود بعد (part31)
    aiEdited: row.ai_edited, // للإدارة فقط. undefined = العمود غير موجود بعد (part29) أو قراءة من المتجر
  };
}

function productAppToRow(p) {
  return {
    id: p.id,
    cat: p.cat,
    color: p.color,
    name_ar: p.name?.ar || "", name_en: p.name?.en || "", name_fr: p.name?.fr || "",
    mat_ar: p.mat?.ar || "", mat_en: p.mat?.en || "", mat_fr: p.mat?.fr || "",
    desc_ar: p.desc?.ar || "", desc_en: p.desc?.en || "", desc_fr: p.desc?.fr || "",
    price: p.price || 0,
    original_price: p.originalPrice || null,
    cost: p.cost || 0,
    wholesale_price: p.wholesalePrice || null,
    stock: p.madeToOrder ? MADE_TO_ORDER_STOCK : p.stock || 0,
    sizes: p.sizes || [],
    images: p.images || [],
    thumbnails: p.thumbnails || [],
    originals: p.originals || [],
    countries: p.countries || [],
    rep: p.rep || null,
    barcode: p.barcode || null,
    hidden: !!p.hidden,
    sale_method: p.saleMethod || "piece",
    weight_grams: p.weightGrams || null,
    metal_type: p.saleMethod === "weight" ? p.metalType || null : null,
    gold_karat: p.saleMethod === "weight" && p.metalType === "gold" ? p.goldKarat || null : null,
    silver_type: p.saleMethod === "weight" && p.metalType === "silver" ? p.silverType || null : null,
    bead_count: p.beadCount || null,
    bead_size: p.beadSize || null,
    featured: !!p.featured,
    ...(p.hasVariants === undefined ? {} : { has_variants: !!p.hasVariants, variant_options: p.hasVariants ? p.variantOptions || [] : [] }),
    ...(p.madeToOrder === undefined ? {} : { made_to_order: !!p.madeToOrder }),
    ...(p.aiEdited === undefined ? {} : { ai_edited: !!p.aiEdited }),
  };
}

function orderRowToApp(row, items) {
  return {
    id: row.id,
    invoiceNumber: row.invoice_number ?? null,
    date: row.order_date,
    createdAt: row.created_at,
    country: row.country,
    payment: row.payment,
    customerName: row.customer_name || "",
    customerPhone: row.customer_phone || "",
    customerId: row.customer_id || null,
    status: row.status || "pending",
    source: row.source || "online",
    wholesale: !!row.wholesale,
    discount: Number(row.discount) || 0,
    payments: row.payments || null,
    items: items.map((it) => ({
      id: it.product_id,
      qty: it.qty,
      size: it.size,
      sizeNote: it.size_note || "",
      price: Number(it.price) || 0,
      cost: Number(it.cost) || 0,
      rep: it.rep || "",
      itemId: it.id,
      variantId: it.variant_id || null, variantLabel: it.variant_label || null, sku: it.sku || "", variantImage: it.variant_image || null,
      returnedBy: it.returned_by || null,
    })),
  };
}

async function saveMetalPricesToDb(prices) {
  return supabase
    .from("metal_prices")
    .update({ gold_ounce: prices.goldOunce, silver_ounce: prices.silverOunce, updated_at: new Date().toISOString() })
    .eq("id", 1);
}

const OZ_TO_GRAM = 31.1035;
const LIRA_GRAMS = 7.2; // وزن الليرة الذهبية التقليدية

// ── النافذة الترحيبية التسويقية ────────────────────────────────────────────────────────────────
// تُدار من لوحة الإدارة (تبويب "النافذة التسويقية") وتُحفظ بعمود site_settings.marketing_popup (part20).
// قبل إضافة العمود أو قبل أول حفظ تعمل بهذه القيم الافتراضية.
// التوصيل المجاني: لا يُذكر إطلاقًا إلا إذا فعّله المشرف وحدّد بلدانه من قائمة COUNTRIES المعتمدة، ويُخفى
// عن زائر اختار بلدًا خارجها، وتظهر شروطه دائمًا تحت النص — حتى ما نعلن عرضًا غير معتمد فعليًا.
const DEFAULT_MARKETING_POPUP = {
  enabled: true,
  delaySeconds: 3,
  maxShows: 0, // عدد الزيارات التي تظهر فيها لنفس الزائر (0 = كل زيارة)
  tipsOff: [], // رسائل أوقفها المشرف (TIP_KINDS)
  ctaLink: "#shop",
  freeDelivery: { enabled: false, countries: [], minOrder: 0 },
  title: { ar: "أهلاً بك في عالم مشهد", en: "Welcome to the world of MASHHAD", fr: "Bienvenue dans l’univers MASHHAD" },
  body: {
    ar: "اكتشف مجموعتنا المميزة من المجوهرات والأحجار الكريمة.",
    en: "Discover our exclusive collection of jewelry and precious gemstones.",
    fr: "Découvrez notre collection exclusive de bijoux et de pierres précieuses.",
  },
  bodyFree: {
    ar: "استمتع بالتوصيل المجاني واكتشف مجموعتنا المميزة من المجوهرات والأحجار الكريمة.",
    en: "Enjoy free delivery and discover our exclusive collection of jewelry and precious gemstones.",
    fr: "Profitez de la livraison gratuite et découvrez notre collection exclusive de bijoux et de pierres précieuses.",
  },
  points: {
    ar: "تصاميم مميزة بعناية.\nإمكانية تصميم مجوهرات باسمك الخاص.\nقطع تضيف لمسة من الفخامة إلى إطلالتك.",
    en: "Beautifully crafted designs.\nPersonalized jewelry.\nA unique touch of elegance.",
    fr: "Des créations raffinées.\nDes bijoux personnalisables.\nUne touche d’élégance unique.",
  },
  cta: { ar: "تسوّق الآن", en: "Shop Now", fr: "Découvrir la collection" },
};
const POPUP_LANGS = ["ar", "fr", "en"];
const POPUP_TEXT_FIELDS = ["title", "body", "bodyFree", "points", "cta"];

function normalizeMarketingPopup(raw) {
  const d = DEFAULT_MARKETING_POPUP;
  const r = raw && typeof raw === "object" ? raw : {};
  const int = (v, min, max, fallback) => (v !== "" && v != null && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.round(Number(v)))) : fallback);
  const out = {
    enabled: typeof r.enabled === "boolean" ? r.enabled : d.enabled,
    delaySeconds: int(r.delaySeconds, 0, 120, d.delaySeconds),
    maxShows: int(r.maxShows, 0, 100, d.maxShows),
    tipsOff: TIP_KINDS.filter((k) => Array.isArray(r.tipsOff) && r.tipsOff.includes(k)),
    ctaLink: safePopupLink(r.ctaLink),
    freeDelivery: {
      enabled: r.freeDelivery?.enabled === true,
      countries: COUNTRIES.map((c) => c.id).filter((id) => Array.isArray(r.freeDelivery?.countries) && r.freeDelivery.countries.includes(id)),
      minOrder: Math.max(0, Number(r.freeDelivery?.minOrder) || 0),
    },
  };
  // حقل فارغ بأي لغة يرجع للنص الافتراضي، ما عدا النقاط: تفريغها يعني إخفاءها
  POPUP_TEXT_FIELDS.forEach((f) => {
    out[f] = {};
    POPUP_LANGS.forEach((l) => {
      const v = r[f]?.[l];
      out[f][l] = latinDigits(typeof v === "string" && (v.trim() || f === "points") ? v.trim() : d[f][l]);
    });
  });
  return out;
}

// روابط مسموحة فقط: قسم بالصفحة (#shop) أو مسار داخلي أو https — يمنع javascript: وما شابه
function safePopupLink(link) {
  const v = typeof link === "string" ? link.trim() : "";
  return /^#[\w-]+$/.test(v) || /^\/(?![\/\\])/.test(v) || /^https:\/\/[^\s]+$/i.test(v) ? v : DEFAULT_MARKETING_POPUP.ctaLink;
}

const WELCOME_POPUP_CSS = `
  .mh-popup { position: relative; width: 100%; background: #FDFBF8; color: #1D1A17; border: 1px solid #D8C9A8; border-radius: 4px; padding: 20px 22px 18px; box-shadow: 0 18px 50px rgba(29,26,23,.18); text-align: start; }
  .mh-popup::before { content: ""; position: absolute; inset: 5px; border: 1px solid rgba(184,155,101,.28); border-radius: 2px; pointer-events: none; }
  .mh-popup-icon { width: 42px; height: 42px; flex: none; border: 1px solid #B89B65; border-radius: 50%; display: grid; place-items: center; color: #722B3A; background: #F6EDD9; }
  .mh-popup-points { list-style: none; margin: 0; padding: 10px 0 0; display: grid; gap: 2px; overflow: hidden; min-height: 0; }
  .mh-popup-more { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .5s cubic-bezier(.22,.61,.36,1), opacity .4s ease; }
  .mh-popup-title { font-size: 23px; }
  .mh-popup-body { margin-top: 10px; }
  .mh-popup-points li { display: flex; align-items: baseline; gap: 10px; font-size: 13.5px; line-height: 1.6; }
  .mh-popup-points li::before { content: ""; width: 5px; height: 5px; flex: none; rotate: 45deg; background: #B89B65; translate: 0 -2px; }
  .mh-popup-close { position: absolute; top: 9px; inset-inline-end: 9px; width: 32px; height: 32px; display: grid; place-items: center; border-radius: 50%; color: #6F665B; transition: background .25s, color .25s; }
  .mh-popup-close:hover { background: #F0E5CD; color: #1D1A17; }
  .mh-popup-cta { display: flex; align-items: center; justify-content: center; margin-top: 14px; padding: 9px 18px; font-size: 14px; font-weight: 500; text-align: center; border-radius: 2px; background: #1D1A17; color: #F6F1E8; border: 1px solid #1D1A17; transition: background .35s, border-color .35s; }
  .mh-popup-cta:hover { background: #722B3A; border-color: #722B3A; }
  .mh-popup-news { display: grid; grid-template-columns: 92px 1fr; gap: 16px; align-items: center; } .mh-popup-news .ph { aspect-ratio: 3/4; overflow: hidden; } .mh-popup-news img { width: 100%; height: 100%; object-fit: cover; } .mh-popup-news span { font-size: 13px; color: #722B3A; font-weight: 600; } .mh-popup-news b { display: block; font-size: 15.5px; line-height: 1.5; } .mh-popup-news p { font-weight: 600; } .mh-popup-news s { font-weight: 400; color: #665F57; margin-inline-start: 8px; font-size: 13.5px; }
  .mh-popup-dock { position: fixed; right: 24px; bottom: 24px; width: 340px; z-index: 30; animation: mhPopupIn .8s cubic-bezier(.22,.61,.36,1) both; }
  /* النسخة المختصرة: طالما أزرار الهيرو خلف النافذة */
  @media (min-width: 640px) { .mh-popup-dock.compact { bottom: 12px; } }
  .mh-popup-dock.compact .mh-popup { padding: 13px 20px 13px; }
  .mh-popup-dock.compact .mh-popup-more { grid-template-rows: 0fr; opacity: 0; }
  .mh-popup-dock.compact .mh-popup-points { padding-top: 0; }
  .mh-popup-dock.compact .mh-popup-icon { width: 34px; height: 34px; }
  .mh-popup-dock.compact .mh-popup-title { font-size: 20px; }
  .mh-popup-dock.compact .mh-popup-body { margin-top: 4px; }
  .mh-popup-dock.compact .mh-popup-cta { margin-top: 9px; padding: 6px 18px; }
  .mh-popup-dock.closing { opacity: 0; transform: translateY(12px); transition: opacity .35s ease, transform .35s ease; animation: none; pointer-events: none; }
  @keyframes mhPopupIn { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }
  @media (max-width: 639px) {
    .mh-popup-dock { right: 12px; left: 12px; width: auto; bottom: calc(70px + env(safe-area-inset-bottom)); }
    .mh-popup-dock .mh-popup { padding: 18px 18px 16px; }
    .mh-popup-dock .mh-popup-more { display: none; }
    .mh-popup-dock .mh-popup-cta { margin-top: 12px; }
  }
  @media (prefers-reduced-motion: reduce) { .mh-popup-dock { animation: none; } .mh-popup-more { transition: none; } .mh-popup-dock.closing { transition: none; } }
`;

const POPUP_UI = {
  close: { ar: "إغلاق", en: "Close", fr: "Fermer" },
  freeTo: { ar: "التوصيل المجاني إلى", en: "Free delivery to", fr: "Livraison gratuite vers" },
  minOrder: { ar: "للطلبات من", en: "on orders from", fr: "dès" },
};

// شكل البطاقة فقط — مشترك بين الموقع ومعاينة لوحة الإدارة
function WelcomePopupCard({ config, lang, country = "all", fmtPrice, onClose, onCta }) {
  const isRTL = lang === "ar";
  const fd = config.freeDelivery;
  const showFree = fd.enabled && fd.countries.length > 0 && (country === "all" || fd.countries.includes(country));
  const Icon = showFree ? Truck : Gift;
  const points = config.points[lang].split("\n").map((x) => x.trim()).filter(Boolean);
  const zones = COUNTRIES.filter((c) => fd.countries.includes(c.id)).map((c) => c[lang]).join(isRTL ? "، " : ", ");
  return (
    <div className="mh-popup" dir={isRTL ? "rtl" : "ltr"} lang={lang}>
      <button type="button" className="mh-popup-close" aria-label={POPUP_UI.close[lang]} onClick={onClose}><X size={16} /></button>
      <div className="flex items-center gap-3.5" style={{ paddingInlineEnd: 26 }}>
        <span className="mh-popup-icon"><Icon size={19} strokeWidth={1.4} /></span>
        <p className="mh-popup-title" style={{ fontFamily: isRTL ? "'El Messiri', serif" : "'Cormorant Garamond', serif", fontWeight: 500, lineHeight: isRTL ? 1.45 : 1.15 }}>{config.title[lang]}</p>
      </div>
      <p className="mh-popup-body" style={{ fontSize: isRTL ? 15 : 13.5, lineHeight: isRTL ? 1.75 : 1.55, color: "#4B443C" }}>{(showFree ? config.bodyFree : config.body)[lang]}</p>
      {showFree && (
        <p className="mt-1.5" style={{ fontSize: 12, lineHeight: 1.6, color: "#6B5428" }}>
          {POPUP_UI.freeTo[lang]}: {zones}{fd.minOrder > 0 ? ` · ${POPUP_UI.minOrder[lang]} ${fmtPrice(fd.minOrder)}` : ""}
        </p>
      )}
      {points.length > 0 && <div className="mh-popup-more"><ul className="mh-popup-points">{points.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
      <a className="mh-popup-cta" href={config.ctaLink} onClick={onCta}>{config.cta[lang]}</a>
    </div>
  );
}

// config = null لحد ما تصل الإعدادات من القاعدة، حتى ما تظهر نافذة أوقفها المشرف
// hold: نافذة أخرى أو صفحة منتج مفتوحة، فلا تظهر فوقها. news: قطعة جديدة أو عرض حقيقي من الكتالوج
// أول زيارة ترحيب، ثم رسالة مختلفة كل مرة: الأولى عند الدخول وثانية بعد TIP_GAP لمن بقي يتصفح، ولا أكثر من اثنتين بالزيارة
const TIPS_PER_VISIT = 2, TIP_GAP = 45000;
function WelcomePopup({ config, lang, country, fmtPrice, hold, news, plaque, onLink, onProduct, onCountry, onStudio }) {
  const [phase, setPhase] = useState("idle"); // idle | open | closing | done
  const [tip, setTip] = useState(null); // null = بطاقة الترحيب
  const [item, setItem] = useState(null);
  const live = useRef({});
  live.current = { news, plaque, country, config };
  const [compact, setCompact] = useState(true);
  const enabled = !!config?.enabled;
  const delaySeconds = config?.delaySeconds;
  const maxShows = config?.maxShows;

  useEffect(() => {
    if (!enabled || hold || phase !== "idle") return;
    let shows = 0, inVisit = 0;
    try {
      inVisit = Number(sessionStorage.getItem("mh_popup_session")) || 0;
      if (inVisit >= TIPS_PER_VISIT) return;
      shows = Number(localStorage.getItem("mh_popup_shows")) || 0;
    } catch { /* التخزين غير متاح: تظهر مرة لكل تحميل */ }
    if (maxShows > 0 && shows - (inVisit ? 1 : 0) >= maxShows) return;
    // العدّ من لحظة دخول الموقع (يشمل شاشة التحميل)، مع مهلة قصيرة حتى يستقر المتجر أمام الزائر أولًا
    const wait = inVisit ? TIP_GAP : Math.max(800, delaySeconds * 1000 - performance.now());
    const id = setTimeout(() => {
      const now = live.current;
      let kind = null, log = {};
      if (shows > 0) {
        try { log = JSON.parse(localStorage.getItem("mh_tips")) || {}; } catch { /* متابعة */ }
        const on = (k) => !now.config.tipsOff.includes(k);
        kind = nextTip({ country: on("country") && now.country === "all", free: on("free") && freeShown(now.config.freeDelivery, now.country), names: on("names") && !!now.plaque, design: on("design"), news: on("news") && !!now.news }, log);
        // بنفس الزيارة: لا شيء أفضل من تكرار الرسالة التي ظهرت قبل دقيقة
        if (inVisit && (!kind || log[kind] === Math.max(0, ...Object.values(log)))) return;
      }
      try {
        sessionStorage.setItem("mh_popup_session", String(inVisit + 1));
        if (!inVisit) localStorage.setItem("mh_popup_shows", String(shows + 1));
        if (kind) localStorage.setItem("mh_tips", JSON.stringify({ ...log, [kind]: Math.max(0, ...Object.values(log)) + 1 }));
        if (kind === "news") localStorage.setItem("mh_news_seen", now.news.kind + now.news.product.id);
      } catch { /* متابعة */ }
      setTip(kind);
      setItem(kind === "news" ? now.news : null);
      setPhase("open");
    }, wait);
    return () => clearTimeout(id);
  }, [enabled, delaySeconds, maxShows, phase, hold]);

  // مختصرة ما دامت أزرار الهيرو ضمن المساحة التي تحتاجها النافذة الكاملة، وكاملة بعد تجاوزها
  useEffect(() => {
    if (phase !== "open") return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const cta = document.getElementById("mh-hero-cta")?.getBoundingClientRect();
      setCompact(!!cta && cta.bottom > 0 && cta.bottom > window.innerHeight - 340 && cta.top < window.innerHeight);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [phase]);

  useEffect(() => {
    if (phase !== "closing") return;
    const id = setTimeout(() => setPhase("idle"), 350); // idle: يبدأ انتظار الرسالة الثانية إن بقيت
    return () => clearTimeout(id);
  }, [phase]);

  if (!config || hold || (phase !== "open" && phase !== "closing")) return null;
  const close = () => setPhase("closing");
  const go = (fn) => { setPhase("idle"); fn(); };
  if (tip === "names" && !plaque) return null; // بيعت كلها أو تبدّلت القائمة والرسالة مفتوحة
  const onCta = (e) => {
    if (config.ctaLink.startsWith("#")) {
      e.preventDefault();
      onLink(document.getElementById(config.ctaLink.slice(1)) ? config.ctaLink.slice(1) : "shop");
    }
    close();
  };
  return (
    <aside className={`mh-popup-dock ${compact ? "compact" : ""} ${phase === "closing" ? "closing" : ""}`} aria-label={tip ? "Machhad" : config.title[lang]}
      onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      {item ? (
        <div className="mh-popup mh-popup-news">
          <button type="button" className="mh-popup-close" aria-label={POPUP_UI.close[lang]} onClick={close}><X size={16} /></button>
          <div className="ph"><ProductPhoto product={item.product} lang={lang} sizes="110px" /></div>
          <div>
            <span>{(item.kind === "offer" ? S.newsOffer : S.newsNew)[lang]}</span>
            <b>{item.product.name[lang]}</b>
            <p>{fmtPrice(item.product.price)}{item.kind === "offer" && <s>{fmtPrice(item.product.originalPrice)}</s>}</p>
            <button type="button" className="mh-textlink" onClick={() => go(() => onProduct(item.product))}>{S.see[lang]}</button>
          </div>
        </div>
      ) : tip ? (
        <TipCard kind={tip} lang={lang} config={config} plaque={plaque} fmtPrice={fmtPrice} onClose={close}
          onCountry={(id) => go(() => onCountry(id))} onProduct={(p) => go(() => onProduct(p))} onStudio={() => go(onStudio)} onShop={() => go(() => onLink("shop"))} />
      ) : <WelcomePopupCard config={config} lang={lang} country={country} fmtPrice={fmtPrice} onClose={close} onCta={onCta} />}
    </aside>
  );
}


function ImageLightbox({ product, startIndex, isRTL, onClose, onIndexChange }) {
  const images = product?.images || [];
  const thumbs = product?.thumbnails || [];

  const uniqueIndices = useMemo(() => {
    const seen = new Set();
    const idxs = [];
    images.forEach((src, i) => {
      if (src && !seen.has(src)) {
        seen.add(src);
        idxs.push(i);
      }
    });
    return idxs;
  }, [images]);

  const initialPos = Math.max(0, uniqueIndices.indexOf(startIndex));
  const [pos, setPos] = useState(initialPos);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const imgRef = useRef(null);
  const mouseDragRef = useRef(null);
  const touchDragRef = useRef(null);
  const pinchRef = useRef(null);
  const swipeStartXRef = useRef(null);

  const total = uniqueIndices.length;
  const currentIndex = uniqueIndices[pos] ?? startIndex;

  useEffect(() => {
    onIndexChange?.(currentIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  const goTo = (nextPos) => {
    setPos(((nextPos % total) + total) % total);
    setScale(1);
    setPan({ x: 0, y: 0 });
  };
  const goNext = () => goTo(pos + 1);
  const goPrev = () => goTo(pos - 1);

  // Escape للإغلاق، والأسهم تتنقّل باتجاه القراءة الطبيعي حسب اللغة (معكوسة بالعربي RTL)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") (isRTL ? goPrev : goNext)();
      else if (e.key === "ArrowLeft") (isRTL ? goNext : goPrev)();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, total, isRTL]);

  const getMaxScale = () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.clientWidth) return 3;
    return Math.max(1, Math.min(4, img.naturalWidth / img.clientWidth));
  };

  const onImageClick = () => {
    if (scale > 1) {
      setScale(1);
      setPan({ x: 0, y: 0 });
    } else {
      setScale(Math.min(2, getMaxScale()));
    }
  };

  const onMouseDown = (e) => {
    if (scale <= 1) return;
    mouseDragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
  };
  const onMouseMove = (e) => {
    if (!mouseDragRef.current) return;
    setPan({
      x: mouseDragRef.current.panX + (e.clientX - mouseDragRef.current.startX),
      y: mouseDragRef.current.panY + (e.clientY - mouseDragRef.current.startY),
    });
  };
  const onMouseUp = () => {
    mouseDragRef.current = null;
  };

  const onTouchStart = (e) => {
    if (e.touches.length === 2) {
      const [a, b] = e.touches;
      pinchRef.current = { startDist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), startScale: scale };
      return;
    }
    if (scale > 1) {
      touchDragRef.current = { startX: e.touches[0].clientX, startY: e.touches[0].clientY, panX: pan.x, panY: pan.y };
    } else {
      swipeStartXRef.current = e.touches[0].clientX;
    }
  };
  const onTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const [a, b] = e.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const next = Math.min(getMaxScale(), Math.max(1, pinchRef.current.startScale * (dist / pinchRef.current.startDist)));
      setScale(next);
      return;
    }
    if (touchDragRef.current && scale > 1) {
      setPan({
        x: touchDragRef.current.panX + (e.touches[0].clientX - touchDragRef.current.startX),
        y: touchDragRef.current.panY + (e.touches[0].clientY - touchDragRef.current.startY),
      });
    }
  };
  const onTouchEnd = (e) => {
    pinchRef.current = null;
    touchDragRef.current = null;
    if (swipeStartXRef.current != null && scale === 1) {
      const endX = (e.changedTouches[0] || {}).clientX;
      if (endX != null && Math.abs(endX - swipeStartXRef.current) > 50) {
        const swipedLeft = endX - swipeStartXRef.current < 0;
        (isRTL ? swipedLeft : !swipedLeft) ? goPrev() : goNext();
      }
    }
    swipeStartXRef.current = null;
  };

  if (total === 0) return null;
  const src = images[currentIndex];

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-4"
      style={{ background: "rgba(10,10,10,0.94)" }}
      onClick={onClose}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-5 right-5 p-2 rounded-full"
        style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}
      >
        <X size={20} color={THEME.ivory} />
      </button>

      {total > 1 && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            className="hidden sm:flex absolute top-1/2 -translate-y-1/2 items-center justify-center w-10 h-10 rounded-full"
            style={{ [isRTL ? "right" : "left"]: 16, background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}
          >
            <ChevronLeft size={20} color={THEME.ivory} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            className="hidden sm:flex absolute top-1/2 -translate-y-1/2 items-center justify-center w-10 h-10 rounded-full"
            style={{ [isRTL ? "left" : "right"]: 16, background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}
          >
            <ChevronRight size={20} color={THEME.ivory} />
          </button>
        </>
      )}

      <div
        className="flex-1 flex items-center justify-center w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        <img
          ref={imgRef}
          key={currentIndex}
          src={src}
          alt=""
          draggable={false}
          onMouseDown={onMouseDown}
          onClick={onImageClick}
          style={{
            maxWidth: "92vw", maxHeight: "76vh", objectFit: "contain", borderRadius: 4,
            cursor: scale > 1 ? "grab" : "zoom-in",
            transform: `scale(${scale}) translate(${pan.x / scale}px, ${pan.y / scale}px)`,
            transition: mouseDragRef.current || touchDragRef.current ? "none" : "transform 0.25s ease",
          }}
        />
      </div>

      {total > 1 && (
        <p className="mt-3 text-xs" dir="ltr" style={{ color: "rgba(255,255,255,0.75)" }} onClick={(e) => e.stopPropagation()}>
          {pos + 1} / {total}
        </p>
      )}

      {total > 1 && (
        <div className="flex gap-2 mt-3 flex-wrap justify-center px-4" onClick={(e) => e.stopPropagation()}>
          {uniqueIndices.map((idx, i) => (
            <button
              key={idx}
              onClick={() => goTo(i)}
              className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0"
              style={{ border: `1px solid ${i === pos ? THEME.gold : THEME.surfaceLine}` }}
            >
              <img src={thumbs[idx] || images[idx]} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Quick View: نافذة معاينة سريعة فوق شبكة المنتجات (بدون فتح صفحة التفاصيل الكاملة) — تعيد
// استخدام نفس بيانات المنتج ونفس addToCart/openProduct الممرّرة من الجذر، بدون أي منطق جديد
function QuickViewModal({ product, lang, isRTL, displayFont, bodyFont, fmtPrice, onClose, onViewFull, onAddToCart, favorites, onToggleFavorite, metalGramRateFor, metalGramPrices, ratingSummary, likeCtx }) {
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState(product?.sizes?.[0] || null);
  if (!product) return null;
  const rating = ratingSummary?.(product.id);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.5)" }} onClick={onClose}>
      <div
        className="dr-modal w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 overflow-hidden max-h-[88vh]"
        style={{ background: THEME.surface, borderRadius: 6 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ aspectRatio: "1/1", background: THEME.bgSoft }}>
          <ProductVisual product={product} variant="full" />
        </div>
        <div className="p-6 sm:p-7 overflow-y-auto" style={{ fontFamily: bodyFont }}>
          <button onClick={onClose} className="absolute top-4" style={{ [isRTL ? "left" : "right"]: 16 }} aria-label={T.close?.[lang] || "Close"}>
            <X size={18} color={THEME.ivoryDim} />
          </button>
          <h2 style={{ fontFamily: displayFont, color: THEME.ivory, fontSize: "1.35rem" }}>{product.name[lang]}</h2>
          {rating && (
            <div className="flex items-center gap-1.5 mt-2">
              <StarRating value={rating.avg} size={12} />
              <span className="text-[11px]" style={{ color: THEME.ivoryDim }}>({rating.count})</span>
            </div>
          )}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-lg" style={{ color: THEME.ivory }}>{fmtPrice(product.price)}</span>
            <TradeNote p={product} lang={lang} fmtPrice={fmtPrice} />
            {product.originalPrice > product.price && (
              <>
                <span className="text-sm line-through" style={{ color: THEME.ivoryDim }}>{fmtPrice(product.originalPrice)}</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-lg" style={{ color: "#FFFFFF", background: THEME.garnet }}>-{Math.round((1 - product.price / product.originalPrice) * 100)}%</span>
              </>
            )}
          </div>
          {product.saleMethod === "weight" && product.weightGrams > 0 && (
            <p className="text-xs mt-2" style={{ color: THEME.ivoryDim }}>
              {product.weightGrams}{T.gramLabelShort[lang]} · {T.perGramLabel[lang]}: {fmtPrice(metalGramRateFor(product, metalGramPrices) || 0)}
            </p>
          )}
          {product.desc?.[lang] && (
            <p className="text-xs mt-4 leading-relaxed" style={{ color: THEME.ivoryDim }}>{product.desc[lang]}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-6">
            <VisitorsNote id={product.id} stats={likeCtx.stats} lang={lang} />
            <LikeButton id={product.id} ctx={likeCtx} className="mh-ghost" label size={16} />
          </div>
          {product.sizes && product.sizes.length > 0 && (
            <div className="mt-4">
              <p className="text-[10px] uppercase mb-2" style={{ color: THEME.ivoryDim, letterSpacing: "0.12em" }}>{T.sizeLabel[lang]}</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button key={s} onClick={() => setSize(s)} className="w-9 h-9 rounded-full border text-xs"
                    style={{ borderColor: size === s ? THEME.gold : THEME.surfaceLine, background: size === s ? THEME.gold : "transparent", color: size === s ? "#FFFFFF" : THEME.ivory }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-5 flex items-center gap-3">
            <div className="flex items-center border rounded-full" style={{ borderColor: THEME.surfaceLine }}>
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-8 h-8 flex items-center justify-center" aria-label="-"><Minus size={12} color={THEME.ivory} /></button>
              <span className="w-6 text-center text-sm" style={{ color: THEME.ivory }}>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(product.stock || 99, q + 1))} className="w-8 h-8 flex items-center justify-center" aria-label="+"><Plus size={12} color={THEME.ivory} /></button>
            </div>
            <button
              onClick={() => { onAddToCart(product, size, qty); onClose(); }}
              className="flex-1 py-3 rounded-lg text-xs uppercase dr-btn-gold"
              style={{ letterSpacing: "0.12em" }}
            >
              {T.addToCart[lang]}
            </button>
            <button onClick={() => onToggleFavorite(product.id)} aria-label={T.addToFavorites[lang]} className="w-11 h-11 rounded-full border flex items-center justify-center flex-shrink-0" style={{ borderColor: THEME.surfaceLine }}>
              <Heart size={16} color={favorites.has(product.id) ? THEME.garnet : THEME.ivory} fill={favorites.has(product.id) ? THEME.garnet : "none"} />
            </button>
          </div>
          <button onClick={onViewFull} className="mt-4 text-[11px] underline" style={{ color: THEME.ivoryDim }}>
            {T.viewFullDetails[lang]}
          </button>
        </div>
      </div>
    </div>
  );
}

const NAME_OPTION = { key: "name", name: { ar: "الاسم", en: "Name", fr: "Prénom" } };

function AdminAddProduct({ lang, onSave, reps, products, categories, metalGramPrices, canVary }) {
  const [form, setForm] = useState({
    nameAr: "", nameEn: "", nameFr: "", matAr: "", matEn: "", matFr: "",
    descAr: "", descEn: "", descFr: "", cat: "rings", price: "", originalPrice: "", wholesalePrice: "", cost: "", stock: "",
    color: "#B9A576", countries: [], images: [], thumbnails: [], originals: [], sizesText: "", rep: "", hasVariants: false, madeToOrder: false, variantOptions: [], variants: [],
    saleMethod: "piece", metalType: "gold", goldKarat: 18, silverType: "male", weightGrams: "",
    beadCount: "", beadSize: "", featured: false,
  });
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  // قواعد التصنيف المختار — تحدد الحقول اللي لازم تظهر وتلقّن طريقة البيع الافتراضية (يقدر
  // المشرف يغيّرها يدويًا بعدين، مش قفل صارم — راجع القرار المتفق عليه بخطة نظام قواعد التصنيفات)
  const selectedCategory = categories.find((c) => c.id === form.cat);
  const onCategoryChange = (catId) => {
    const cat = categories.find((c) => c.id === catId);
    setForm((f) => ({ ...f, cat: catId, saleMethod: cat?.saleType || f.saleMethod }));
  };

  const [aiDesc, setAiDesc] = useState("");
  const newId = useRef(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  // يوقف التسجيل الصوتي لو المشرف بدّل التبويب وهو لسا شغال، حتى ما يضل الميكروفون فاتح بالخلفية
  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  const SpeechRecognitionCtor =
    typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const speechSupported = !!SpeechRecognitionCtor;

  const toggleListening = () => {
    if (!speechSupported) return;
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = lang === "ar" ? "ar-SA" : lang === "fr" ? "fr-FR" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (e) => {
      let transcript = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        transcript += (transcript ? " " : "") + e.results[i][0].transcript;
      }
      if (transcript) setAiDesc((prev) => (prev ? prev + " " + transcript : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const generateWithAi = async () => {
    if (!aiDesc.trim()) return;
    setAiLoading(true);
    setAiError("");
    try {
      const { data, error } = await supabase.functions.invoke("generate-product", {
        body: { description: aiDesc.trim(), categories: categories.map((c) => ({ id: c.id, name: c.name })), reps },
      });
      if (error || data?.error) {
        // عند خطأ 500 يكون نص الخطأ الحقيقي داخل error.context (Response) وليس في data
        let detail = data?.error || error?.message || "failed";
        try {
          const body = await error?.context?.json?.();
          if (body?.error) detail = body.error;
        } catch (_) { /* الجسم ليس JSON */ }
        throw new Error(detail);
      }
      // حدود منطقية على الأرقام اللي يرجّعها الذكاء الاصطناعي — لو رقم هلوسة (مثلًا سعر بالملايين)
      // منرفضه ونخلي الحقل فاضي للمشرف يعبيه يدويًا، بدل ما نثق فيه ونطبّقه مباشرة على الموقع الحي
      const MAX_AI_PRICE = 50000;
      const MAX_AI_STOCK = 100000;
      const MAX_AI_WEIGHT_GRAMS = 1000;
      const resolvedPrice = data.price > 0 && data.price <= MAX_AI_PRICE ? Number(data.price) : null;
      const resolvedCost = data.cost > 0 && data.cost <= MAX_AI_PRICE ? Number(data.cost) : null;
      const resolvedStock = data.stock > 0 && data.stock <= MAX_AI_STOCK ? Number(data.stock) : null;
      const resolvedWeight = data.weight_grams > 0 && data.weight_grams <= MAX_AI_WEIGHT_GRAMS ? Number(data.weight_grams) : null;
      setForm((f) => ({
        ...f,
        nameAr: data.name_ar || f.nameAr,
        nameEn: data.name_en || f.nameEn,
        nameFr: data.name_fr || f.nameFr,
        matAr: data.mat_ar || f.matAr,
        matEn: data.mat_en || f.matEn,
        matFr: data.mat_fr || f.matFr,
        descAr: data.desc_ar || f.descAr,
        descEn: data.desc_en || f.descEn,
        descFr: data.desc_fr || f.descFr,
        cat: categories.some((c) => c.id === data.category_id) ? data.category_id : f.cat,
        color: data.color_hex || f.color,
        saleMethod: data.sale_method === "weight" ? "weight" : data.sale_method === "piece" ? "piece" : f.saleMethod,
        price: resolvedPrice != null ? String(resolvedPrice) : f.price,
        cost: resolvedCost != null ? String(resolvedCost) : f.cost,
        stock: resolvedStock != null ? String(resolvedStock) : f.stock,
        weightGrams: resolvedWeight != null ? String(resolvedWeight) : f.weightGrams,
        metalType: data.metal_type === "gold" || data.metal_type === "silver" ? data.metal_type : f.metalType,
        goldKarat: GOLD_KARATS.includes(data.gold_karat) ? data.gold_karat : f.goldKarat,
        silverType: data.silver_type === "male" || data.silver_type === "female" ? data.silver_type : f.silverType,
        rep: data.rep && reps.includes(data.rep) ? data.rep : f.rep,
        countries: Array.isArray(data.countries) && data.countries.length
          ? data.countries.filter((id) => COUNTRIES.some((c) => c.id === id))
          : f.countries,
      }));
      if (resolvedCost != null && resolvedPrice != null && resolvedCost >= resolvedPrice) {
        setAiError(T.aiCostWarning[lang]);
      }
    } catch (err) {
      console.error("generate-product failed:", err);
      setAiError(`${T.aiError[lang]} (${String(err?.message || err).slice(0, 200)})`);
    } finally {
      setAiLoading(false);
    }
  };

  const toggleCountry = (id) =>
    setForm((f) => ({
      ...f,
      countries: f.countries.includes(id) ? f.countries.filter((c) => c !== id) : [...f.countries, id],
    }));

  // تُعالَج الصور بالتتابع (وليس بالتوازي) حتى تبقى images وthumbnails متطابقتين بنفس الترتيب
  // بالضبط حتى لو اختار المشرف عدة صور دفعة وحدة — الصورة الأصلية تُحفظ كما هي دائمًا (بدون أي
  // ضغط)، والنسخة المصغّرة تُنشأ بجانبها فقط لتخفيف حجم التحميل بالبطاقات/الكاروسيلات
  const handleImages = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - form.images.length);
    e.target.value = "";
    for (const file of files) {
      try {
        const { full, thumbnail, original } = await readProductImagePair(file);
        setForm((f) => ({
          ...f,
          images: [...f.images, full],
          thumbnails: [...f.thumbnails, thumbnail],
          originals: [...f.originals, original],
        }));
      } catch {
        // تجاهل ملف فشلت قراءته/فك ترميزه، تابع البقية
      }
    }
  };

  const removeImage = (idx) =>
    setForm((f) => ({
      ...f,
      images: f.images.filter((_, i) => i !== idx),
      thumbnails: f.thumbnails.filter((_, i) => i !== idx),
      originals: f.originals.filter((_, i) => i !== idx),
    }));

  const isWeightSale = form.saleMethod === "weight";
  const weightPricePreview = isWeightSale
    ? computeWeightPrice(
        { metalType: form.metalType, goldKarat: Number(form.goldKarat), silverType: form.silverType, weightGrams: Number(form.weightGrams) },
        metalGramPrices
      )
    : 0;

  const progress = useUploadProgress();
  const submit = async () => {
    if (saving) return;
    if (!form.nameAr && !form.nameEn) {
      setMsg(T.fillRequired[lang]);
      return;
    }
    if (isWeightSale) {
      if (!form.metalType || (form.metalType === "gold" && !form.goldKarat) || (form.metalType === "silver" && !form.silverType)) {
        setMsg(T.metalSelectionRequired[lang]);
        return;
      }
      if (!form.weightGrams || Number(form.weightGrams) <= 0) {
        setMsg(T.weightRequired[lang]);
        return;
      }
      if (weightPricePreview <= 0) {
        setMsg(T.weightPriceMissingRate[lang]);
        return;
      }
    } else {
      if (!form.price) {
        setMsg(T.fillRequired[lang]);
        return;
      }
      if (Number(form.price) <= 0) {
        setMsg(T.invalidPrice[lang]);
        return;
      }
    }
    const wholesaleError = checkWholesale(form.wholesalePrice, isWeightSale ? weightPricePreview : Number(form.price), lang);
    if (wholesaleError) {
      setMsg(wholesaleError);
      return;
    }
    if (form.cost !== "" && Number(form.cost) < 0) {
      setMsg(T.invalidCost[lang]);
      return;
    }
    if (form.stock !== "" && Number(form.stock) < 0) {
      setMsg(T.invalidStock[lang]);
      return;
    }
    const variantError = form.hasVariants && checkVariants(form, codesOf(products), lang);
    if (variantError) {
      setMsg(variantError);
      return;
    }
    if (!form.rep) {
      setMsg(T.repRequired[lang]);
      return;
    }
    if (!form.countries.length) {
      setMsg(T.countriesRequired[lang]);
      return;
    }
    const id = newId.current ||= "custom-" + Date.now(); // إعادة المحاولة بعد فشل حفظ الخيارات تكمل المنتج نفسه
    const barcode = generateBarcode([...codesOf(products), ...form.variants.flatMap((v) => [v.sku, v.barcode])]);
    setSaving(true);
    let uploadedImages, uploadedThumbnails, uploadedOriginals, variantRows = null;
    try {
      if (form.hasVariants) variantRows = await uploadVariantRows(id, form.variants);
      [uploadedImages, uploadedThumbnails, uploadedOriginals] = await Promise.all([
        uploadProductAssetList(id, form.images, "full"),
        uploadProductAssetList(id, form.thumbnails, "thumb"),
        uploadProductAssetList(id, form.originals, "original"),
      ]);
    } catch {
      setSaving(false);
      setMsg(PRODUCT_FORM_T.uploadCut[lang]);
      return;
    }
    const ok = await onSave({
      id,
      cat: form.cat,
      color: form.color,
      images: uploadedImages,
      thumbnails: uploadedThumbnails,
      originals: uploadedOriginals,
      name: { ar: form.nameAr || form.nameEn, en: form.nameEn || form.nameAr, fr: form.nameFr || form.nameEn || form.nameAr },
      mat: { ar: form.matAr, en: form.matEn, fr: form.matFr },
      desc: { ar: form.descAr, en: form.descEn, fr: form.descFr },
      price: isWeightSale ? weightPricePreview : Number(form.price) || 0,
      originalPrice: Number(form.originalPrice) || 0,
      cost: Number(form.cost) || 0,
      stock: form.madeToOrder ? MADE_TO_ORDER_STOCK : Number(form.stock) || 0,
      sizes: form.sizesText.split(",").map((s) => s.trim()).filter(Boolean),
      countries: form.countries,
      rep: form.rep.trim(),
      barcode,
      wholesalePrice: Number(form.wholesalePrice) || 0,
      saleMethod: form.saleMethod,
      weightGrams: isWeightSale ? Number(form.weightGrams) : null,
      metalType: isWeightSale ? form.metalType : null,
      goldKarat: isWeightSale && form.metalType === "gold" ? Number(form.goldKarat) : null,
      silverType: isWeightSale && form.metalType === "silver" ? form.silverType : null,
      beadCount: selectedCategory?.requiresBeadCount && form.beadCount ? Number(form.beadCount) : null,
      beadSize: selectedCategory?.requiresBeadSize ? form.beadSize.trim() || null : null,
      featured: form.featured,
      ...(form.hasVariants ? { hasVariants: true, variantOptions: form.variantOptions } : {}),
      ...(form.madeToOrder ? { madeToOrder: true } : {}),
    }, variantRows);
    setSaving(false);
    if (ok !== true) {
      setMsg(ok ? serverError(ok, lang) : T.updateFailed[lang]);
      return;
    }
    newId.current = null;
    setMsg(T.productSaved[lang]);
    setTimeout(() => setMsg(""), 2000);
    setForm({
      nameAr: "", nameEn: "", nameFr: "", matAr: "", matEn: "", matFr: "",
      descAr: "", descEn: "", descFr: "", cat: "rings", price: "", originalPrice: "", wholesalePrice: "", cost: "", stock: "",
      color: "#B9A576", countries: [], images: [], thumbnails: [], originals: [], sizesText: "", rep: "", hasVariants: false, madeToOrder: false, variantOptions: [], variants: [],
      saleMethod: "piece", metalType: "gold", goldKarat: 18, silverType: "male", weightGrams: "",
      beadCount: "", beadSize: "", featured: false,
    });
  };

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  return (
    <div className="max-w-xl mx-auto">
      {/* توليد الصنف بالذكاء الاصطناعي */}
      <div className="mb-6 p-4 rounded-lg" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
        <p className="text-xs uppercase tracking-widest mb-2" style={{ color: THEME.goldSoft }}>{T.aiGenerate[lang]}</p>
        <div className="flex gap-2 mb-2">
          <textarea
            value={aiDesc}
            onChange={(e) => setAiDesc(e.target.value)}
            placeholder={T.aiDescPlaceholder[lang]}
            rows={2}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
          <button
            type="button"
            onClick={toggleListening}
            disabled={!speechSupported}
            title={speechSupported ? T.aiMicLabel[lang] : T.micNotSupported[lang]}
            className="px-3 rounded-lg border flex-shrink-0"
            style={{
              borderColor: listening ? THEME.gold : THEME.surfaceLine,
              background: listening ? "rgba(140,109,46,0.15)" : "transparent",
              opacity: speechSupported ? 1 : 0.4,
              cursor: speechSupported ? "pointer" : "not-allowed",
            }}
          >
            {speechSupported ? (
              <Mic size={16} color={listening ? THEME.gold : THEME.ivoryDim} />
            ) : (
              <MicOff size={16} color={THEME.ivoryDim} />
            )}
          </button>
        </div>
        {listening && <p className="text-xs mb-2" style={{ color: THEME.goldSoft }}>{T.aiListening[lang]}</p>}
        {aiError && <p className="text-xs mb-2" style={{ color: "#E07A7A" }}>{aiError}</p>}
        <button
          type="button"
          onClick={generateWithAi}
          disabled={aiLoading || !aiDesc.trim()}
          className="px-4 py-2 rounded-lg text-xs uppercase tracking-widest dr-btn-gold"
          style={aiLoading || !aiDesc.trim() ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
        >
          {aiLoading ? T.aiGenerating[lang] : T.aiGenerate[lang]}
        </button>
      </div>

      {canVary && <TypeSwitch lang={lang} on={form.hasVariants} onChange={(on) => setForm((f) => ({ ...f, hasVariants: on, variantOptions: on && !f.variantOptions.length ? [NAME_OPTION] : f.variantOptions }))} />}
      {canVary && <TypeSwitch lang={lang} on={form.madeToOrder} onChange={(on) => setForm((f) => ({ ...f, madeToOrder: on }))} title={PRODUCT_FORM_T.supply} off={PRODUCT_FORM_T.supplyStock} yes={PRODUCT_FORM_T.supplyOrder} hint={form.madeToOrder ? PRODUCT_FORM_T.supplyHint : undefined} />}

      {/* Product images */}
      <div className="mb-5">
        <label className="text-xs block mb-2" style={{ color: THEME.ivoryDim }}>{T.productImages[lang]}</label>
        <div className="flex flex-wrap gap-3 mb-2">
          {form.images.map((src, idx) => (
            <div key={idx} className="relative w-16 h-16">
              <img src={src} alt="" className="w-full h-full object-cover rounded-lg" style={{ border: `1px solid ${THEME.surfaceLine}` }} />
              <button
                type="button"
                onClick={() => removeImage(idx)}
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center"
                style={{ background: THEME.garnet }}
              >
                <X size={11} color={THEME.ivory} />
              </button>
            </div>
          ))}
          {form.images.length < 6 && (
            <label
              className="w-16 h-16 rounded-lg flex items-center justify-center text-xs cursor-pointer"
              style={{ border: `1px dashed ${THEME.surfaceLine}`, color: THEME.ivoryDim }}
            >
              +
              <input type="file" accept="image/*" multiple onChange={handleImages} className="hidden" />
            </label>
          )}
        </div>
        <p className="text-[11px]" style={{ color: THEME.ivoryDim, opacity: 0.7 }}>{T.addImages[lang]} ({form.images.length}/6)</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <input placeholder={T.nameAr[lang]} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input placeholder={T.nameEn[lang]} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input placeholder={T.nameFr[lang]} value={form.nameFr} onChange={(e) => setForm({ ...form, nameFr: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <input placeholder={T.materialLabel[lang] + " (AR)"} value={form.matAr} onChange={(e) => setForm({ ...form, matAr: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input placeholder={T.materialLabel[lang] + " (EN)"} value={form.matEn} onChange={(e) => setForm({ ...form, matEn: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input placeholder={T.materialLabel[lang] + " (FR)"} value={form.matFr} onChange={(e) => setForm({ ...form, matFr: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <textarea placeholder={T.descLabel[lang] + " (AR)"} value={form.descAr} onChange={(e) => setForm({ ...form, descAr: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} rows={2} />
        <textarea placeholder={T.descLabel[lang] + " (EN)"} value={form.descEn} onChange={(e) => setForm({ ...form, descEn: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} rows={2} />
        <textarea placeholder={T.descLabel[lang] + " (FR)"} value={form.descFr} onChange={(e) => setForm({ ...form, descFr: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} rows={2} />
      </div>

      <div className="mb-3">
        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.saleMethodLabel[lang]}</label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setForm({ ...form, saleMethod: "piece" })}
            className="flex-1 px-3 py-2 rounded-lg text-sm border"
            style={{ borderColor: form.saleMethod === "piece" ? THEME.gold : THEME.surfaceLine, color: form.saleMethod === "piece" ? THEME.goldSoft : THEME.ivoryDim }}
          >
            {T.saleByPiece[lang]}
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...form, saleMethod: "weight" })}
            className="flex-1 px-3 py-2 rounded-lg text-sm border"
            style={{ borderColor: form.saleMethod === "weight" ? THEME.gold : THEME.surfaceLine, color: form.saleMethod === "weight" ? THEME.goldSoft : THEME.ivoryDim }}
          >
            {T.saleByWeight[lang]}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
        <div>
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.categoryLabel[lang]}</label>
          <select value={form.cat} onChange={(e) => onCategoryChange(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
            {categories.map((c) => (
              <option key={c.id} value={c.id} style={{ background: THEME.surface }}>{c.name[lang]}</option>
            ))}
          </select>
        </div>
        {!isWeightSale && (
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.priceLabel[lang]}</label>
            <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
        )}
        <div>
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.originalPriceLabel[lang]}</label>
          <input type="number" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.costLabel[lang]}</label>
          <input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        {!form.hasVariants && !form.madeToOrder && <div>
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.stockLabel[lang]}</label>
          <input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>}
      </div>
      {form.hasVariants && <VariantEditor lang={lang} form={form} setForm={setForm} products={products} readPhotos={readPhotoFiles} basePrice={isWeightSale ? weightPricePreview : Number(form.price)} />}
      <WholesaleField lang={lang} form={form} setForm={setForm} inputStyle={inputStyle} retail={isWeightSale ? weightPricePreview : Number(form.price)} weight={isWeightSale} />

      {isWeightSale && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.metalTypeLabel[lang]}</label>
            <select value={form.metalType} onChange={(e) => setForm({ ...form, metalType: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
              <option value="gold" style={{ background: THEME.surface }}>{T.metalTypeGold[lang]}</option>
              <option value="silver" style={{ background: THEME.surface }}>{T.metalTypeSilver[lang]}</option>
            </select>
          </div>
          {form.metalType === "gold" ? (
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.karatLabel[lang]}</label>
              <select value={form.goldKarat} onChange={(e) => setForm({ ...form, goldKarat: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                {GOLD_KARATS.map((k) => (
                  <option key={k} value={k} style={{ background: THEME.surface }}>{k}</option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.silverTypeLabel[lang]}</label>
              <select value={form.silverType} onChange={(e) => setForm({ ...form, silverType: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                <option value="male" style={{ background: THEME.surface }}>{T.silverTypeMale[lang]}</option>
                <option value="female" style={{ background: THEME.surface }}>{T.silverTypeFemale[lang]}</option>
              </select>
            </div>
          )}
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.weightGramsLabel[lang]}</label>
            <input type="number" value={form.weightGrams} onChange={(e) => setForm({ ...form, weightGrams: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.computedPriceLabel[lang]}</label>
            <div className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
              {weightPricePreview > 0 ? `$${weightPricePreview}` : T.weightPriceMissingRate[lang]}
            </div>
          </div>
        </div>
      )}

      <div className="mb-3">
        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.colorLabel[lang]}</label>
        <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-16 h-9 rounded-lg border" style={{ borderColor: THEME.surfaceLine, background: "transparent" }} />
      </div>

      {selectedCategory?.requiresRingSize && (
        <div className="mb-3">
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.sizesLabel[lang]}</label>
          <input
            type="text"
            placeholder="16, 17, 18"
            value={form.sizesText}
            onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
        </div>
      )}

      {(selectedCategory?.requiresBeadCount || selectedCategory?.requiresBeadSize) && (
        <div className="grid grid-cols-2 gap-3 mb-3">
          {selectedCategory?.requiresBeadCount && (
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.beadCountLabel[lang]}</label>
              <input type="number" value={form.beadCount} onChange={(e) => setForm({ ...form, beadCount: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            </div>
          )}
          {selectedCategory?.requiresBeadSize && (
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.beadSizeLabel[lang]}</label>
              <input type="text" placeholder={T.beadSizePlaceholder[lang]} value={form.beadSize} onChange={(e) => setForm({ ...form, beadSize: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            </div>
          )}
        </div>
      )}

      <label className="flex items-center gap-2 text-sm mb-3" style={{ color: THEME.ivory }}>
        <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
        {T.featuredProductLabel[lang]}
      </label>

      <div className="mb-3">
        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.repLabel[lang]} *</label>
        <select
          value={form.rep}
          onChange={(e) => setForm({ ...form, rep: e.target.value })}
          className="w-full px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        >
          <option value="" style={{ background: THEME.surface }}>{T.selectRep[lang]}</option>
          {reps.map((r) => (
            <option key={r} value={r} style={{ background: THEME.surface }}>{r}</option>
          ))}
        </select>
      </div>

      <div className="mb-5">
        <label className="text-xs block mb-2" style={{ color: THEME.ivoryDim }}>{T.countriesLabel[lang]}</label>
        <div className="flex flex-wrap gap-2">
          {COUNTRIES.map((c) => (
            <button
              key={c.id} type="button" onClick={() => toggleCountry(c.id)}
              className="px-3 py-1.5 rounded-lg text-xs border"
              style={{
                borderColor: form.countries.includes(c.id) ? THEME.gold : THEME.surfaceLine,
                color: form.countries.includes(c.id) ? THEME.goldSoft : THEME.ivoryDim,
              }}
            >
              {c[lang]}
            </button>
          ))}
        </div>
      </div>

      {msg && <p className="text-sm mb-3" style={{ color: THEME.goldSoft }}>{msg}</p>}
      <button onClick={submit} disabled={saving} className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold" style={{ opacity: saving ? 0.6 : 1, cursor: saving ? "not-allowed" : "pointer" }}>
        {saving ? T.uploadingImages[lang] + progress : T.saveProduct[lang]}
      </button>
    </div>
  );
}

function AdminReps({ lang, reps, setReps }) {
  const [newRep, setNewRep] = useState("");
  const [editingIdx, setEditingIdx] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [confirmIdx, setConfirmIdx] = useState(null);
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  const addRep = async () => {
    const name = newRep.trim();
    if (!name) return;
    if (reps.includes(name)) {
      setMsgIsError(true);
      setMsg(T.repAlreadyExists[lang]);
      return;
    }
    const { error } = await supabase.from("reps").insert({ name });
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setReps([...reps, name]);
    setNewRep("");
    setMsgIsError(false);
    setMsg(T.repAdded[lang]);
  };

  const startEdit = (idx) => {
    setEditingIdx(idx);
    setEditValue(reps[idx]);
  };

  const saveEdit = async (idx) => {
    const name = editValue.trim();
    if (!name) return;
    const oldName = reps[idx];
    const { error } = await supabase.from("reps").update({ name }).eq("name", oldName);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setReps(reps.map((r, i) => (i === idx ? name : r)));
    setEditingIdx(null);
    setMsgIsError(false);
    setMsg(T.repUpdated[lang]);
  };

  const deleteRep = async (idx) => {
    const name = reps[idx];
    const { error } = await supabase.from("reps").delete().eq("name", name);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      setConfirmIdx(null);
      return;
    }
    setReps(reps.filter((_, i) => i !== idx));
    setConfirmIdx(null);
    setMsgIsError(false);
    setMsg(T.repDeleted[lang]);
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="flex gap-2 mb-6">
        <input
          value={newRep}
          onChange={(e) => setNewRep(e.target.value)}
          placeholder={T.repNamePlaceholder[lang]}
          className="flex-1 px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />
        <button onClick={addRep} className="px-4 py-2 rounded-lg text-xs uppercase tracking-widest dr-btn-gold">
          {T.addRep[lang]}
        </button>
      </div>

      {msg && <p className="text-sm mb-4 text-center" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}

      <div className="flex flex-col gap-2">
        {reps.map((r, idx) => (
          <div
            key={idx}
            className="flex flex-wrap items-center gap-2 p-3 rounded-lg"
            style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}
          >
            {editingIdx === idx ? (
              <>
                <input
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg text-sm"
                  style={inputStyle}
                />
                <button onClick={() => saveEdit(idx)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">
                  {T.saveChanges[lang]}
                </button>
                <button
                  onClick={() => setEditingIdx(null)}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.confirmCancel[lang]}
                </button>
              </>
            ) : confirmIdx === idx ? (
              <>
                <span className="flex-1 text-sm" style={{ color: THEME.ivory }}>{r}</span>
                <span className="text-xs" style={{ color: THEME.ivoryDim }}>{T.confirmDeleteRep[lang]}</span>
                <button onClick={() => deleteRep(idx)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">
                  {T.confirmYes[lang]}
                </button>
                <button
                  onClick={() => setConfirmIdx(null)}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.confirmCancel[lang]}
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm" style={{ color: THEME.ivory }}>{r}</span>
                <button
                  onClick={() => startEdit(idx)}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.editProduct[lang]}
                </button>
                <button
                  onClick={() => setConfirmIdx(idx)}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.deleteProduct[lang]}
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const EMPTY_CATEGORY_FORM = {
  nameAr: "", nameEn: "", nameFr: "",
  descAr: "", descEn: "", descFr: "",
  image: null,
  saleType: "piece",
  requiresRingSize: false,
  requiresBeadCount: false,
  requiresBeadSize: false,
  active: true,
};

function categoryFormToPatch(f) {
  return {
    name_ar: f.nameAr.trim(),
    name_en: f.nameEn.trim(),
    name_fr: f.nameFr.trim(),
    description_ar: f.descAr.trim() || null,
    description_en: f.descEn.trim() || null,
    description_fr: f.descFr.trim() || null,
    image: f.image || null,
    sale_type: f.saleType,
    requires_ring_size: f.requiresRingSize,
    requires_bead_count: f.requiresBeadCount,
    requires_bead_size: f.requiresBeadSize,
    active: f.active,
  };
}

function CategoryRuleFields({ lang, form, setForm, inputStyle }) {
  const handleImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    // كانت تُحفظ بحجم الكاميرا الأصلي (~3 ميغابايت للصورة) — 1400px كافية لأكبر عرض بالموقع
    resizeImageToDataUrl(file, 1400).then((image) => setForm((f) => ({ ...f, image })), () => {});
  };

  return (
    <>
      <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.categoryImageLabel[lang]}</label>
      <div className="flex items-center gap-3 mb-3">
        {form.image ? (
          <img src={form.image} alt="" className="w-14 h-14 rounded-lg object-cover" style={{ border: `1px solid ${THEME.surfaceLine}` }} />
        ) : (
          <div className="w-14 h-14 rounded-lg" style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}` }} />
        )}
        <label className="text-xs px-3 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>
          {T.addImages[lang]}
          <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
        </label>
      </div>

      <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.categoryDescLabel[lang]}</label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
        <input value={form.descAr} onChange={(e) => setForm({ ...form, descAr: e.target.value })} placeholder={T.nameAr[lang]} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input value={form.descEn} onChange={(e) => setForm({ ...form, descEn: e.target.value })} placeholder={T.nameEn[lang]} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input value={form.descFr} onChange={(e) => setForm({ ...form, descFr: e.target.value })} placeholder={T.nameFr[lang]} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      </div>

      <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.saleTypeLabel[lang]}</label>
      <select
        value={form.saleType}
        onChange={(e) => setForm({ ...form, saleType: e.target.value })}
        className="w-full px-3 py-2 rounded-lg text-sm mb-3"
        style={inputStyle}
      >
        <option value="piece" style={{ background: THEME.surface }}>{T.saleTypePiece[lang]}</option>
        <option value="weight" style={{ background: THEME.surface }}>{T.saleTypeWeight[lang]}</option>
      </select>

      <div className="flex flex-col gap-2 mb-3">
        <label className="flex items-center gap-2 text-sm" style={{ color: THEME.ivory }}>
          <input type="checkbox" checked={form.requiresRingSize} onChange={(e) => setForm({ ...form, requiresRingSize: e.target.checked })} />
          {T.requiresRingSizeLabel[lang]}
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: THEME.ivory }}>
          <input type="checkbox" checked={form.requiresBeadCount} onChange={(e) => setForm({ ...form, requiresBeadCount: e.target.checked })} />
          {T.requiresBeadCountLabel[lang]}
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: THEME.ivory }}>
          <input type="checkbox" checked={form.requiresBeadSize} onChange={(e) => setForm({ ...form, requiresBeadSize: e.target.checked })} />
          {T.requiresBeadSizeLabel[lang]}
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: THEME.ivory }}>
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
          {T.categoryActiveLabel[lang]}
        </label>
      </div>
    </>
  );
}

function AdminCategories({ lang, categories, setCategories, products }) {
  const [form, setForm] = useState(EMPTY_CATEGORY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_CATEGORY_FORM);
  const [confirmId, setConfirmId] = useState(null);
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);
  const [translating, setTranslating] = useState(false);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const sorted = categories.slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const translateName = async () => {
    const nameAr = form.nameAr.trim();
    if (!nameAr) {
      setMsgIsError(true);
      setMsg(T.translateNeedsArabic[lang]);
      return;
    }
    setTranslating(true);
    setMsg("");
    try {
      const { data, error } = await supabase.functions.invoke("translate-text", { body: { text: nameAr } });
      if (error || data?.error) throw new Error(data?.error || error?.message || "failed");
      const isArabic = (s) => /[؀-ۿ]/.test(s || "");
      if (isArabic(data.name_en) || isArabic(data.name_fr)) throw new Error("translation returned Arabic text");
      setForm((f) => ({ ...f, nameEn: data.name_en || f.nameEn, nameFr: data.name_fr || f.nameFr }));
      setMsgIsError(false);
    } catch {
      setMsgIsError(true);
      setMsg(T.translateFailed[lang]);
    } finally {
      setTranslating(false);
    }
  };

  const addCategory = async () => {
    const nameAr = form.nameAr.trim();
    const nameEn = form.nameEn.trim();
    const nameFr = form.nameFr.trim();
    if (!nameAr && !nameEn) {
      setMsgIsError(true);
      setMsg(T.fillRequired[lang]);
      return;
    }
    let id = slugifyCategoryId(nameEn || nameAr);
    if (!id || categories.some((c) => c.id === id)) id = "cat-" + Date.now();
    const maxSort = categories.reduce((m, c) => Math.max(m, c.sortOrder ?? 0), 0);
    const row = {
      id,
      ...categoryFormToPatch(form),
      name_ar: nameAr || nameEn,
      name_en: nameEn || nameAr,
      name_fr: nameFr || nameEn || nameAr,
      sort_order: maxSort + 10,
    };
    const { error } = await supabase.from("categories").insert(row);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setCategories([...categories, categoryRowToApp(row)]);
    setForm(EMPTY_CATEGORY_FORM);
    setMsgIsError(false);
    setMsg(T.categoryAdded[lang]);
  };

  const startEdit = (c) => {
    setEditingId(c.id);
    setEditForm({
      nameAr: c.name.ar, nameEn: c.name.en, nameFr: c.name.fr,
      descAr: c.description?.ar || "", descEn: c.description?.en || "", descFr: c.description?.fr || "",
      image: c.image || null,
      saleType: c.saleType || "piece",
      requiresRingSize: !!c.requiresRingSize,
      requiresBeadCount: !!c.requiresBeadCount,
      requiresBeadSize: !!c.requiresBeadSize,
      active: c.active !== false,
    });
  };

  const saveEdit = async (id) => {
    const nameAr = editForm.nameAr.trim();
    const nameEn = editForm.nameEn.trim();
    const nameFr = editForm.nameFr.trim();
    if (!nameAr && !nameEn) return;
    const patch = categoryFormToPatch(editForm);
    const { error } = await supabase.from("categories").update(patch).eq("id", id);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setCategories(categories.map((c) => (c.id === id ? categoryRowToApp({ id, ...patch }) : c)));
    setEditingId(null);
    setMsgIsError(false);
    setMsg(T.categoryUpdated[lang]);
  };

  const deleteCategory = async (id) => {
    if (products.some((p) => p.cat === id)) {
      setMsgIsError(true);
      setMsg(T.categoryLinkedCannotDelete[lang]);
      setConfirmId(null);
      return;
    }
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      setConfirmId(null);
      return;
    }
    setCategories(categories.filter((c) => c.id !== id));
    setConfirmId(null);
    setMsgIsError(false);
    setMsg(T.categoryDeleted[lang]);
  };

  const move = async (id, direction) => {
    const idx = sorted.findIndex((c) => c.id === id);
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapIdx];
    const [{ error: err1 }, { error: err2 }] = await Promise.all([
      supabase.from("categories").update({ sort_order: b.sortOrder ?? 0 }).eq("id", a.id),
      supabase.from("categories").update({ sort_order: a.sortOrder ?? 0 }).eq("id", b.id),
    ]);
    if (err1 || err2) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setCategories(categories.map((c) => {
      if (c.id === a.id) return { ...c, sortOrder: b.sortOrder ?? 0 };
      if (c.id === b.id) return { ...c, sortOrder: a.sortOrder ?? 0 };
      return c;
    }));
  };

  return (
    <div className="max-w-xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
        <input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} placeholder={T.nameAr[lang]} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} placeholder={T.nameEn[lang]} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        <input value={form.nameFr} onChange={(e) => setForm({ ...form, nameFr: e.target.value })} placeholder={T.nameFr[lang]} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      </div>
      <button
        onClick={translateName}
        disabled={translating}
        className="w-full mb-3 px-4 py-2 rounded-lg text-xs uppercase tracking-widest border"
        style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim, opacity: translating ? 0.6 : 1 }}
      >
        {translating ? T.translating[lang] : T.translateBtn[lang]}
      </button>

      <div className="p-3 rounded-lg mb-3" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
        <CategoryRuleFields lang={lang} form={form} setForm={setForm} inputStyle={inputStyle} />
      </div>

      <button onClick={addCategory} className="w-full mb-6 px-4 py-2 rounded-lg text-xs uppercase tracking-widest dr-btn-gold">
        {T.addCategory[lang]}
      </button>

      {msg && <p className="text-sm mb-4 text-center" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}

      <div className="flex flex-col gap-2">
        {sorted.map((c, idx) => (
          <div
            key={c.id}
            className="p-3 rounded-lg"
            style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}`, opacity: c.active === false ? 0.55 : 1 }}
          >
            {editingId === c.id ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                  <input value={editForm.nameAr} onChange={(e) => setEditForm({ ...editForm, nameAr: e.target.value })} placeholder={T.nameAr[lang]} className="px-3 py-1.5 rounded-lg text-sm" style={inputStyle} />
                  <input value={editForm.nameEn} onChange={(e) => setEditForm({ ...editForm, nameEn: e.target.value })} placeholder={T.nameEn[lang]} className="px-3 py-1.5 rounded-lg text-sm" style={inputStyle} />
                  <input value={editForm.nameFr} onChange={(e) => setEditForm({ ...editForm, nameFr: e.target.value })} placeholder={T.nameFr[lang]} className="px-3 py-1.5 rounded-lg text-sm" style={inputStyle} />
                </div>
                <CategoryRuleFields lang={lang} form={editForm} setForm={setEditForm} inputStyle={inputStyle} />
                <div className="flex gap-2 mt-1">
                  <button onClick={() => saveEdit(c.id)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">
                    {T.saveChanges[lang]}
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="text-xs px-3 py-1.5 rounded-lg border"
                    style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                  >
                    {T.confirmCancel[lang]}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {c.image ? (
                  <img src={c.image} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-lg flex-shrink-0" style={{ background: THEME.bgSoft }} />
                )}
                <div className="flex-1 min-w-[100px]">
                  <span className="text-sm block" style={{ color: THEME.ivory }}>{c.name[lang]}</span>
                  <span className="text-[10px]" style={{ color: THEME.ivoryDim }}>
                    {c.saleType === "weight" ? T.saleTypeWeight[lang] : T.saleTypePiece[lang]}
                    {c.active === false ? ` · ${T.categoryActiveLabel[lang]}: ✕` : ""}
                  </span>
                </div>
                <button onClick={() => move(c.id, -1)} disabled={idx === 0} className="text-xs px-2 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim, opacity: idx === 0 ? 0.4 : 1 }}>
                  ↑
                </button>
                <button onClick={() => move(c.id, 1)} disabled={idx === sorted.length - 1} className="text-xs px-2 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim, opacity: idx === sorted.length - 1 ? 0.4 : 1 }}>
                  ↓
                </button>
                {confirmId === c.id ? (
                  <>
                    <span className="text-xs" style={{ color: THEME.ivoryDim }}>{T.confirmDeleteCategory[lang]}</span>
                    <button onClick={() => deleteCategory(c.id)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">
                      {T.confirmYes[lang]}
                    </button>
                    <button
                      onClick={() => setConfirmId(null)}
                      className="text-xs px-3 py-1.5 rounded-lg border"
                      style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                    >
                      {T.confirmCancel[lang]}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => startEdit(c)}
                      className="text-xs px-3 py-1.5 rounded-lg border"
                      style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                    >
                      {T.editProduct[lang]}
                    </button>
                    <button
                      onClick={() => setConfirmId(c.id)}
                      className="text-xs px-3 py-1.5 rounded-lg border"
                      style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                    >
                      {T.deleteProduct[lang]}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const SECURITY_TAB = { ar: "الأمان", en: "Security", fr: "Sécurité" };
const RESET_MFA = { ar: "إعادة ضبط التحقق الثنائي", en: "Reset two-step verification", fr: "Réinitialiser la double authentification" };
const RESET_MFA_Q = { ar: "سيخرج هذا الموظف من كل الأجهزة ويربط هاتفًا جديدًا. متابعة؟", en: "This person will be signed out everywhere and will link a new phone. Continue?", fr: "Cette personne sera déconnectée partout et devra lier un nouveau téléphone. Continuer ?" };
const PASS_MIN = { ar: "أدخل بريدًا صحيحًا وكلمة مرور من 10 أحرف على الأقل.", en: "Enter a valid email and a password of at least 10 characters.", fr: "Saisissez un e-mail valide et un mot de passe d'au moins 10 caractères." };
const STAFF_PASS = {
  open: { ar: "تغيير كلمة المرور", en: "Change password", fr: "Changer le mot de passe" },
  field: { ar: "كلمة المرور الجديدة", en: "New password", fr: "Nouveau mot de passe" },
  hint: { ar: "10 أحرف على الأقل. بعد الحفظ يخرج هذا المستخدم من كل أجهزته ويدخل بالكلمة الجديدة.", en: "At least 10 characters. After saving, this user is signed out everywhere and signs in with the new password.", fr: "Au moins 10 caractères. Après l'enregistrement, cette personne est déconnectée partout et se connecte avec le nouveau mot de passe." },
  short: { ar: "كلمة المرور يجب أن تكون 10 أحرف على الأقل.", en: "The password must be at least 10 characters.", fr: "Le mot de passe doit contenir au moins 10 caractères." },
  long: { ar: "كلمة المرور طويلة جدًا. اختر كلمة أقصر.", en: "The password is too long. Choose a shorter one.", fr: "Le mot de passe est trop long. Choisissez-en un plus court." },
  show: { ar: "إظهار", en: "Show", fr: "Afficher" },
  hide: { ar: "إخفاء", en: "Hide", fr: "Masquer" },
  done: { ar: "تغيّرت كلمة المرور لـ ", en: "Password changed for ", fr: "Mot de passe modifié pour " },
  partial: { ar: "تغيّرت كلمة المرور، لكن تعذّر إخراج المستخدم من أجهزته. ألغِ جلساته من قسم الأمان.", en: "The password was changed, but this user could not be signed out. Revoke their sessions in the Security tab.", fr: "Le mot de passe a été modifié, mais la déconnexion a échoué. Révoquez ses sessions dans l'onglet Sécurité." },
  fail: { ar: "لم يؤكّد الخادم تغيير كلمة المرور. حاول مرة أخرى.", en: "The server did not confirm the password change. Try again.", fr: "Le serveur n'a pas confirmé la modification. Réessayez." },
};

function StaffPasswordForm({ lang, user, onClose, onDone }) {
  const [value, setValue] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async (e) => {
    e.preventDefault();
    if (value.length < 10) return setErr(STAFF_PASS.short[lang]);
    if (new TextEncoder().encode(value).length > 72) return setErr(STAFF_PASS.long[lang]);
    setBusy(true);
    setErr("");
    const { data, error } = await supabase.functions.invoke("manage-admin", { body: { action: "set_password", id: user.id, password: value } });
    setBusy(false);
    if (error || !data?.ok) return setErr(STAFF_PASS.fail[lang]);
    onDone(data.signed_out ? STAFF_PASS.done[lang] + user.email : STAFF_PASS.partial[lang]);
  };

  return (
    <form onSubmit={save} className="mt-3 pt-3" style={{ borderTop: `1px solid ${THEME.surfaceLine}` }}>
      <label htmlFor={`pw-${user.id}`} className="block text-xs mb-1" style={{ color: THEME.ivoryDim }}>{STAFF_PASS.field[lang]}</label>
      <div className="flex gap-2">
        <input
          id={`pw-${user.id}`}
          type={shown ? "text" : "password"}
          dir="ltr"
          autoFocus
          autoComplete="new-password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm"
          style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }}
        />
        <button type="button" onClick={() => setShown((s) => !s)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{STAFF_PASS[shown ? "hide" : "show"][lang]}</button>
      </div>
      <p className="text-xs mt-2" style={{ color: THEME.ivoryDim }}>{STAFF_PASS.hint[lang]}</p>
      {err && <p role="alert" className="text-xs mt-2" style={{ color: THEME.goldSoft }}>{err}</p>}
      <div className="flex gap-2 mt-3">
        <button type="submit" disabled={busy} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold" style={busy ? { opacity: 0.6 } : undefined}>{T.saveChanges[lang]}</button>
        <button type="button" disabled={busy} onClick={onClose} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{T.confirmCancel[lang]}</button>
      </div>
    </form>
  );
}

function AdminUsers({ lang }) {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ email: "", password: "", permissions: [] });
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editPermissions, setEditPermissions] = useState([]);
  const [passId, setPassId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase
      .from("admin_users")
      .select("*")
      .order("created_at")
      .then(({ data }) => {
        setAdmins(data || []);
        setLoading(false);
      });
  }, []);

  const togglePerm = (list, id) => (list.includes(id) ? list.filter((p) => p !== id) : [...list, id]);
  const permLabel = (id) => (ADMIN_PERMISSION_LABEL_KEYS[id] ? T[ADMIN_PERMISSION_LABEL_KEYS[id]][lang] : id);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  const addAdmin = async () => {
    const email = form.email.trim();
    if (!email || form.password.length < 10) {
      setMsg(PASS_MIN[lang]);
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("manage-admin", {
      body: { action: "create", email, password: form.password, permissions: form.permissions },
    });
    setBusy(false);
    if (error || data?.error) {
      setMsg(T.adminError[lang]);
      return;
    }
    setAdmins((prev) => [...prev, { id: data.id, email, permissions: form.permissions, created_at: new Date().toISOString() }]);
    setForm({ email: "", password: "", permissions: [] });
    setMsg(T.adminAdded[lang]);
  };

  const resetMfa = async (id) => {
    if (!window.confirm(RESET_MFA_Q[lang])) return;
    const { data, error } = await supabase.rpc("admin_staff_mfa_reset", { p_user: id });
    setMsg(error || !data ? T.adminError[lang] : T.adminUpdated[lang]);
  };

  const startEdit = (a) => {
    setEditingId(a.id);
    setEditPermissions(a.permissions || []);
  };

  const savePermissions = async (id) => {
    const { error } = await supabase.from("admin_users").update({ permissions: editPermissions }).eq("id", id);
    if (error) return;
    setAdmins((prev) => prev.map((a) => (a.id === id ? { ...a, permissions: editPermissions } : a)));
    setEditingId(null);
    setMsg(T.adminUpdated[lang]);
  };

  const deleteAdmin = async (id) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("manage-admin", { body: { action: "delete", id } });
    setBusy(false);
    if (error || data?.error) return;
    setAdmins((prev) => prev.filter((a) => a.id !== id));
    setConfirmId(null);
    setMsg(T.adminDeleted[lang]);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6 p-4 rounded-lg" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder={T.adminEmailPlaceholder[lang]}
            className="px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder={T.adminPasswordPlaceholder[lang]}
            className="px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
        </div>
        <p className="text-xs mb-2" style={{ color: THEME.ivoryDim }}>{T.permissionsLabel[lang]}</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {ADMIN_PERMISSION_IDS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setForm((f) => ({ ...f, permissions: togglePerm(f.permissions, p) }))}
              className="px-3 py-1.5 rounded-lg text-xs border"
              style={{
                borderColor: form.permissions.includes(p) ? THEME.gold : THEME.surfaceLine,
                color: form.permissions.includes(p) ? THEME.goldSoft : THEME.ivoryDim,
              }}
            >
              {permLabel(p)}
            </button>
          ))}
        </div>
        <button onClick={addAdmin} disabled={busy} className="w-full py-2 rounded-lg text-xs uppercase tracking-widest dr-btn-gold" style={busy ? { opacity: 0.6 } : undefined}>
          {T.addAdmin[lang]}
        </button>
      </div>

      {msg && <p className="text-sm mb-4 text-center" style={{ color: THEME.goldSoft }}>{msg}</p>}

      {!loading && (
        <div className="flex flex-col gap-2">
          {admins.map((a) => (
            <div key={a.id} className="p-3 rounded-lg" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm" style={{ color: THEME.ivory }}>{a.email}</span>
                <div className="flex flex-wrap gap-2">
                  {editingId === a.id ? (
                    <>
                      <button onClick={() => savePermissions(a.id)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">{T.saveChanges[lang]}</button>
                      <button onClick={() => setEditingId(null)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{T.confirmCancel[lang]}</button>
                    </>
                  ) : confirmId === a.id ? (
                    <>
                      <span className="text-xs" style={{ color: THEME.ivoryDim }}>{T.confirmDeleteAdmin[lang]}</span>
                      <button onClick={() => deleteAdmin(a.id)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">{T.confirmYes[lang]}</button>
                      <button onClick={() => setConfirmId(null)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{T.confirmCancel[lang]}</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => { setMsg(""); setPassId(passId === a.id ? null : a.id); }} aria-expanded={passId === a.id} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{STAFF_PASS.open[lang]}</button>
                      <button onClick={() => resetMfa(a.id)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{RESET_MFA[lang]}</button>
                      <button onClick={() => startEdit(a)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{T.editProduct[lang]}</button>
                      <button onClick={() => setConfirmId(a.id)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{T.deleteProduct[lang]}</button>
                    </>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {editingId === a.id
                  ? ADMIN_PERMISSION_IDS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setEditPermissions((prev) => togglePerm(prev, p))}
                        className="px-3 py-1 rounded-lg text-[11px] border"
                        style={{
                          borderColor: editPermissions.includes(p) ? THEME.gold : THEME.surfaceLine,
                          color: editPermissions.includes(p) ? THEME.goldSoft : THEME.ivoryDim,
                        }}
                      >
                        {permLabel(p)}
                      </button>
                    ))
                  : (a.permissions || []).length > 0
                  ? a.permissions.map((p) => (
                      <span key={p} className="px-2 py-0.5 rounded-lg text-[10px]" style={{ background: THEME.bgSoft, color: THEME.ivoryDim }}>
                        {permLabel(p)}
                      </span>
                    ))
                  : <span className="text-[11px]" style={{ color: THEME.ivoryDim, opacity: 0.6 }}>{T.noPermissions[lang]}</span>}
              </div>
              {passId === a.id && (
                <StaffPasswordForm lang={lang} user={a} onClose={() => setPassId(null)} onDone={(m) => { setPassId(null); setMsg(m); }} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminMetalPrices({ lang, metalPrices, setMetalPrices }) {
  const [draft, setDraft] = useState({
    goldOunce: String(metalPrices.goldOunce),
    silverOunce: String(metalPrices.silverOunce),
  });
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);
  const [updating, setUpdating] = useState(false);

  const save = async () => {
    const next = {
      goldOunce: Number(draft.goldOunce) || metalPrices.goldOunce,
      silverOunce: Number(draft.silverOunce) || metalPrices.silverOunce,
    };
    const { error } = await saveMetalPricesToDb(next);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setMetalPrices({ ...next, updatedAt: new Date().toISOString() });
    setMsgIsError(false);
    setMsg(T.metalPricesSaved[lang]);
  };

  const updateFromWeb = async () => {
    setUpdating(true);
    setMsg("");
    try {
      const [goldRes, silverRes] = await Promise.all([
        fetch("https://api.gold-api.com/price/XAU"),
        fetch("https://api.gold-api.com/price/XAG"),
      ]);
      const gold = await goldRes.json();
      const silver = await silverRes.json();
      const goldPrice = Number(gold.price);
      const silverPrice = Number(silver.price);
      if (!goldPrice || !silverPrice) throw new Error("bad data");

      const { error } = await saveMetalPricesToDb({ goldOunce: goldPrice, silverOunce: silverPrice });
      if (error) throw error;

      setMetalPrices({ goldOunce: goldPrice, silverOunce: silverPrice });
      setDraft({ goldOunce: String(goldPrice), silverOunce: String(silverPrice) });
      setMsgIsError(false);
      setMsg(T.livePricesUpdated[lang]);
    } catch (err) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
    } finally {
      setUpdating(false);
    }
  };

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  return (
    <div className="max-w-md mx-auto">
      <div className="mb-6">
        <button
          onClick={updateFromWeb}
          disabled={updating}
          className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
          style={{ opacity: updating ? 0.6 : 1 }}
        >
          {updating ? T.updatingPrices[lang] : T.updateFromWeb[lang]}
        </button>
        <p className="text-[11px] text-center mt-2" style={{ color: THEME.ivoryDim, opacity: 0.8 }}>{T.autoUpdateNote[lang]}</p>
      </div>

      <div className="mb-4">
        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.goldOunceLabel[lang]}</label>
        <input
          type="number"
          value={draft.goldOunce}
          onChange={(e) => setDraft((d) => ({ ...d, goldOunce: e.target.value }))}
          className="w-full px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />
      </div>
      <div className="mb-6">
        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.silverOunceLabel[lang]}</label>
        <input
          type="number"
          value={draft.silverOunce}
          onChange={(e) => setDraft((d) => ({ ...d, silverOunce: e.target.value }))}
          className="w-full px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />
      </div>
      {msg && <p className="text-sm mb-3" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}
      <button onClick={save} className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold">
        {T.saveMetalPrices[lang]}
      </button>
    </div>
  );
}

function AdminGoldSilverRates({ lang, metalGramPrices, setMetalGramPrices }) {
  const [draft, setDraft] = useState({
    gold18: String(metalGramPrices.gold18),
    gold21: String(metalGramPrices.gold21),
    gold22: String(metalGramPrices.gold22),
    silverMale: String(metalGramPrices.silverMale),
    silverFemale: String(metalGramPrices.silverFemale),
  });
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  const save = async () => {
    const next = {
      gold18: Number(draft.gold18) || 0,
      gold21: Number(draft.gold21) || 0,
      gold22: Number(draft.gold22) || 0,
      silverMale: Number(draft.silverMale) || 0,
      silverFemale: Number(draft.silverFemale) || 0,
    };
    const { error } = await supabase
      .from("metal_gram_prices")
      .update({
        gold_18: next.gold18,
        gold_21: next.gold21,
        gold_22: next.gold22,
        silver_male: next.silverMale,
        silver_female: next.silverFemale,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setMetalGramPrices(next);
    setMsgIsError(false);
    setMsg(T.gramPricesSaved[lang]);
  };

  return (
    <div className="max-w-md mx-auto">
      <p className="text-xs mb-6" style={{ color: THEME.ivoryDim, opacity: 0.85 }}>{T.gramRatesIntro[lang]}</p>

      <p className="text-xs uppercase tracking-widest mb-3" style={{ color: THEME.goldSoft }}>{T.goldRatesSection[lang]}</p>
      <div className="grid grid-cols-3 gap-3 mb-6">
        {GOLD_KARATS.map((k) => (
          <div key={k}>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.karatLabel[lang]} {k}</label>
            <input
              type="number"
              value={draft[`gold${k}`]}
              onChange={(e) => setDraft((d) => ({ ...d, [`gold${k}`]: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={inputStyle}
            />
          </div>
        ))}
      </div>

      <p className="text-xs uppercase tracking-widest mb-3" style={{ color: THEME.goldSoft }}>{T.silverRatesSection[lang]}</p>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div>
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.silverMaleLabel[lang]}</label>
          <input
            type="number"
            value={draft.silverMale}
            onChange={(e) => setDraft((d) => ({ ...d, silverMale: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
        </div>
        <div>
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.silverFemaleLabel[lang]}</label>
          <input
            type="number"
            value={draft.silverFemale}
            onChange={(e) => setDraft((d) => ({ ...d, silverFemale: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
        </div>
      </div>

      {msg && <p className="text-sm mb-3" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}
      <button onClick={save} className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold">
        {T.saveGramPrices[lang]}
      </button>
    </div>
  );
}

// تعديل يدوي لجملة الواجهة الرئيسية (تحت شعار الموقع) — بدون الحاجة لأي تعديل بالكود لاحقًا
function AdminSiteContent({ lang, heroTitle, setHeroTitle, storeInfo, setStoreInfo }) {
  const [draft, setDraft] = useState({ ar: heroTitle.ar, en: heroTitle.en, fr: heroTitle.fr });
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);

  const [storeDraft, setStoreDraft] = useState({ phone: storeInfo.phone, address: storeInfo.address });
  const [storeMsg, setStoreMsg] = useState("");
  const [storeMsgIsError, setStoreMsgIsError] = useState(false);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  const save = async () => {
    const next = { ar: draft.ar.trim(), en: draft.en.trim(), fr: draft.fr.trim() };
    const { error } = await supabase
      .from("site_settings")
      .update({ hero_title_ar: next.ar, hero_title_en: next.en, hero_title_fr: next.fr, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setHeroTitle(next);
    setMsgIsError(false);
    setMsg(T.contentSaved[lang]);
  };

  const saveStoreInfo = async () => {
    const next = { phone: storeDraft.phone.trim(), address: storeDraft.address.trim() };
    const { error } = await supabase
      .from("site_settings")
      .update({ store_phone: next.phone, store_address: next.address, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) {
      setStoreMsgIsError(true);
      setStoreMsg(T.updateFailed[lang]);
      return;
    }
    setStoreInfo(next);
    setStoreMsgIsError(false);
    setStoreMsg(T.storeInfoSaved[lang]);
  };

  return (
    <div className="max-w-md mx-auto">
      <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.heroTitleArLabel[lang]}</label>
      <input value={draft.ar} onChange={(e) => setDraft((d) => ({ ...d, ar: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm mb-3" style={inputStyle} />

      <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.heroTitleEnLabel[lang]}</label>
      <input value={draft.en} onChange={(e) => setDraft((d) => ({ ...d, en: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm mb-3" style={inputStyle} />

      <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.heroTitleFrLabel[lang]}</label>
      <input value={draft.fr} onChange={(e) => setDraft((d) => ({ ...d, fr: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm mb-6" style={inputStyle} />

      {msg && <p className="text-sm mb-3" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}
      <button onClick={save} className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold">
        {T.saveContent[lang]}
      </button>

      <div className="mt-8 pt-6" style={{ borderTop: `1px solid ${THEME.surfaceLine}` }}>
        <p className="text-xs mb-3" style={{ color: THEME.ivoryDim }}>{T.storeContactInfoLabel[lang]}</p>

        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.storePhoneLabel[lang]}</label>
        <input value={storeDraft.phone} onChange={(e) => setStoreDraft((d) => ({ ...d, phone: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm mb-3" style={inputStyle} />

        <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.storeAddressLabel[lang]}</label>
        <input value={storeDraft.address} onChange={(e) => setStoreDraft((d) => ({ ...d, address: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-sm mb-6" style={inputStyle} />

        {storeMsg && <p className="text-sm mb-3" style={{ color: storeMsgIsError ? "#E07A7A" : THEME.goldSoft }}>{storeMsg}</p>}
        <button onClick={saveStoreInfo} className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold">
          {T.saveStoreInfo[lang]}
        </button>
      </div>
    </div>
  );
}

const STORE_TABS = {
  visitors: { ar: "القسم الخاص بالزوار", en: "Visitors", fr: "Visiteurs" },
  storefront: { ar: "واجهة المتجر", en: "Storefront", fr: "Vitrine" },
  designs: { ar: "استوديو التصميم", en: "Design studio", fr: "Studio de création" },
};
const POPUP_ADMIN_T = {
  tab: { ar: "النافذة التسويقية", en: "Marketing Pop-up", fr: "Pop-up marketing" },
  enabled: { ar: "تفعيل النافذة", en: "Pop-up enabled", fr: "Pop-up activé" },
  delay: { ar: "مدة الانتظار قبل الظهور (بالثواني)", en: "Delay before showing (seconds)", fr: "Délai avant affichage (secondes)" },
  shows: { ar: "عدد مرات الظهور لنفس الزائر (0 = كل زيارة)", en: "Times shown per visitor (0 = every visit)", fr: "Nombre d'affichages par visiteur (0 = chaque visite)" },
  showsHint: { ar: "أول زيارة ترحيب، ثم رسالة مختلفة كل مرة. رسالتان كحد أقصى في الزيارة الواحدة.", en: "The first visit shows the welcome, then a different message each time. Two at most per visit.", fr: "Première visite : bienvenue, puis un message différent à chaque fois. Deux au maximum par visite." },
  tips: { ar: "الرسائل المتناوبة", en: "Rotating messages", fr: "Messages alternés" },
  link: { ar: "رابط زر التسوق", en: "Shop button link", fr: "Lien du bouton" },
  linkHint: { ar: "#shop للانتقال إلى المنتجات، أو رابط يبدأ بـ https://", en: "#shop goes to the products, or a link starting with https://", fr: "#shop mène aux produits, ou un lien commençant par https://" },
  linkBad: { ar: "الرابط غير صالح: استخدم #shop أو رابطًا يبدأ بـ https://", en: "Invalid link: use #shop or a link starting with https://", fr: "Lien invalide : utilisez #shop ou un lien commençant par https://" },
  free: { ar: "تفعيل عرض التوصيل المجاني", en: "Free delivery offer enabled", fr: "Offre de livraison gratuite activée" },
  freeHint: { ar: "حدّد البلدان المعتمدة فعليًا. تظهر الشروط داخل النافذة، ولا يظهر العرض لمن اختار بلدًا آخر.", en: "Pick the countries you actually cover. The terms are shown in the pop-up, and the offer is hidden from visitors who picked another country.", fr: "Choisissez les pays réellement couverts. Les conditions s'affichent dans le pop-up et l'offre est masquée pour les autres pays." },
  freeNeedsZone: { ar: "اختر بلدًا واحدًا على الأقل للتوصيل المجاني", en: "Pick at least one free delivery country", fr: "Choisissez au moins un pays" },
  minOrder: { ar: "الحد الأدنى للطلب بالدولار (0 = بدون حد)", en: "Minimum order in USD (0 = none)", fr: "Commande minimum en USD (0 = aucune)" },
  texts: { ar: "نصوص النافذة", en: "Pop-up texts", fr: "Textes du pop-up" },
  title: { ar: "العنوان", en: "Title", fr: "Titre" },
  body: { ar: "النص (بدون توصيل مجاني)", en: "Message (no free delivery)", fr: "Message (sans livraison gratuite)" },
  bodyFree: { ar: "النص (عند تفعيل التوصيل المجاني)", en: "Message (with free delivery)", fr: "Message (avec livraison gratuite)" },
  points: { ar: "النقاط (كل نقطة في سطر)", en: "Bullet points (one per line)", fr: "Points (un par ligne)" },
  cta: { ar: "نص الزر", en: "Button text", fr: "Texte du bouton" },
  preview: { ar: "معاينة", en: "Preview", fr: "Aperçu" },
  save: { ar: "حفظ النافذة", en: "Save pop-up", fr: "Enregistrer le pop-up" },
  saving: { ar: "جارٍ الحفظ...", en: "Saving...", fr: "Enregistrement..." },
  saved: { ar: "تم الحفظ. التغيير ظاهر الآن على الموقع.", en: "Saved. The change is live on the site.", fr: "Enregistré. Le changement est en ligne." },
  needsSql: { ar: "لم يُحفظ: شغّل ملف supabase_schema_part20.sql في Supabase أولًا (مرة واحدة فقط).", en: "Not saved: run supabase_schema_part20.sql in Supabase first (one time only).", fr: "Non enregistré : exécutez d'abord supabase_schema_part20.sql dans Supabase (une seule fois)." },
};
const POPUP_LANG_NAMES = { ar: "العربية", fr: "Français", en: "English" };

// إعدادات النافذة الترحيبية — تستخدم صلاحية "content" نفسها لأن سياسة الكتابة على site_settings مبنية عليها
function AdminMarketingPopup({ lang, config, onSaved, fmtPrice }) {
  const [draft, setDraft] = useState(() => normalizeMarketingPopup(config));
  const [textLang, setTextLang] = useState(lang);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null); // { text, error }
  const M = POPUP_ADMIN_T;
  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const inputClass = "w-full px-3 py-2 rounded-lg text-sm";
  const set = (patch) => { setMsg(null); setDraft((d) => ({ ...d, ...patch })); };
  const setFree = (patch) => { setMsg(null); setDraft((d) => ({ ...d, freeDelivery: { ...d.freeDelivery, ...patch } })); };
  const setText = (field, value) => { setMsg(null); setDraft((d) => ({ ...d, [field]: { ...d[field], [textLang]: value } })); };

  const save = async () => {
    if (safePopupLink(draft.ctaLink) !== draft.ctaLink.trim()) return setMsg({ text: M.linkBad[lang], error: true });
    if (draft.freeDelivery.enabled && draft.freeDelivery.countries.length === 0) return setMsg({ text: M.freeNeedsZone[lang], error: true });
    const next = normalizeMarketingPopup(draft);
    setSaving(true);
    const { data, error } = await supabase
      .from("site_settings")
      .update({ marketing_popup: next, updated_at: new Date().toISOString() })
      .eq("id", 1)
      .select("id");
    setSaving(false);
    if (error) {
      const columnMissing = error.code === "PGRST204" || error.code === "42703";
      return setMsg({ text: (columnMissing ? M.needsSql : T.updateFailed)[lang], error: true });
    }
    if (!data || data.length === 0) return setMsg({ text: T.updateFailed[lang], error: true });
    setDraft(next);
    onSaved(next);
    setMsg({ text: M.saved[lang], error: false });
  };

  const check = (checked, onChange, label) => (
    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ accentColor: THEME.gold, width: 16, height: 16 }} />
      {label}
    </label>
  );
  const label = (text) => <span className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{text}</span>;
  const hint = (text) => <p className="text-[11px] mt-1" style={{ color: THEME.ivoryDim }}>{text}</p>;

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_348px] gap-8 items-start">
      <div className="space-y-5 min-w-0">
        {check(draft.enabled, (v) => set({ enabled: v }), <b>{M.enabled[lang]}</b>)}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <label className="block">{label(M.delay[lang])}
            <input type="number" min="0" max="120" value={draft.delaySeconds} onChange={(e) => set({ delaySeconds: e.target.value })} className={inputClass} style={inputStyle} />
          </label>
          <label className="block">{label(M.shows[lang])}
            <input type="number" min="0" max="100" value={draft.maxShows} onChange={(e) => set({ maxShows: e.target.value })} className={inputClass} style={inputStyle} />
          </label>
        </div>
        {hint(M.showsHint[lang])}
        <fieldset className="p-4 rounded-lg space-y-2.5" style={{ border: `1px solid ${THEME.surfaceLine}` }}>
          <legend className="text-sm px-1"><b>{M.tips[lang]}</b></legend>
          {TIP_KINDS.map((k) => <React.Fragment key={k}>{check(!draft.tipsOff.includes(k), (v) => set({ tipsOff: v ? draft.tipsOff.filter((x) => x !== k) : [...draft.tipsOff, k] }), TIP_NAMES[k][lang])}</React.Fragment>)}
        </fieldset>
        <div>
          <label className="block">{label(M.link[lang])}
            <input dir="ltr" value={draft.ctaLink} onChange={(e) => set({ ctaLink: e.target.value })} className={inputClass} style={inputStyle} />
          </label>
          {hint(M.linkHint[lang])}
        </div>

        <div className="p-4 rounded-lg space-y-3" style={{ border: `1px solid ${THEME.surfaceLine}` }}>
          {check(draft.freeDelivery.enabled, (v) => setFree({ enabled: v }), <b>{M.free[lang]}</b>)}
          {hint(M.freeHint[lang])}
          {draft.freeDelivery.enabled && (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {COUNTRIES.map((c) => (
                  <React.Fragment key={c.id}>
                    {check(draft.freeDelivery.countries.includes(c.id),
                      (v) => setFree({ countries: v ? [...draft.freeDelivery.countries, c.id] : draft.freeDelivery.countries.filter((x) => x !== c.id) }), c[lang])}
                  </React.Fragment>
                ))}
              </div>
              <label className="block">{label(M.minOrder[lang])}
                <input type="number" min="0" value={draft.freeDelivery.minOrder} onChange={(e) => setFree({ minOrder: e.target.value })} className={inputClass} style={inputStyle} />
              </label>
            </>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <b className="text-sm">{M.texts[lang]}</b>
            <div className="flex gap-1.5">
              {POPUP_LANGS.map((l) => (
                <button key={l} type="button" onClick={() => setTextLang(l)} className="px-3 py-1 rounded-full text-xs border"
                  style={{ borderColor: textLang === l ? THEME.gold : THEME.surfaceLine, background: textLang === l ? THEME.gold : "transparent", color: textLang === l ? "#fff" : THEME.ivory }}>
                  {POPUP_LANG_NAMES[l]}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {POPUP_TEXT_FIELDS.map((f) => (
              <label key={f} className="block">{label(M[f][lang])}
                {f === "title" || f === "cta"
                  ? <input dir={textLang === "ar" ? "rtl" : "ltr"} maxLength={80} value={draft[f][textLang]} onChange={(e) => setText(f, e.target.value)} className={inputClass} style={inputStyle} />
                  : <textarea dir={textLang === "ar" ? "rtl" : "ltr"} rows={3} maxLength={400} value={draft[f][textLang]} onChange={(e) => setText(f, e.target.value)} className={inputClass} style={inputStyle} />}
              </label>
            ))}
          </div>
        </div>

        {msg && <p role="status" className="text-sm" style={{ color: msg.error ? "#B0322A" : "#2E6B4F" }}>{msg.text}</p>}
        <button onClick={save} disabled={saving} className="w-full py-3 rounded-lg text-sm dr-btn-gold disabled:opacity-60">{(saving ? M.saving : M.save)[lang]}</button>
      </div>
      <div className="lg:sticky lg:top-6">
        <p className="text-xs mb-2" style={{ color: THEME.ivoryDim }}>{M.preview[lang]} — {POPUP_LANG_NAMES[textLang]}</p>
        <div style={{ opacity: draft.enabled ? 1 : 0.45, maxWidth: 348 }}>
          <WelcomePopupCard config={normalizeMarketingPopup(draft)} lang={textLang} fmtPrice={fmtPrice} onClose={() => {}} onCta={(e) => e.preventDefault()} />
        </div>
      </div>
    </div>
  );
}

// إدارة قائمة البريد الإلكتروني اللي بتستلم نسخة فاتورة PDF عند كل طلب جديد — send-invoice
// بتقرأ من نفس الجدول مباشرة (بصلاحية الخادم)، فأي إضافة/حذف هون بينعكس فورًا بدون أي نشر جديد
function AdminInvoiceRecipients({ lang, invoiceRecipients, setInvoiceRecipients }) {
  const [newEmail, setNewEmail] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const addEmail = async () => {
    const email = newEmail.trim().toLowerCase();
    if (!emailRe.test(email)) {
      setMsgIsError(true);
      setMsg(T.invalidEmail[lang]);
      return;
    }
    if (invoiceRecipients.some((r) => r.email === email)) {
      setMsgIsError(true);
      setMsg(T.emailAlreadyExists[lang]);
      return;
    }
    const { data, error } = await supabase.from("invoice_recipients").insert({ email }).select().single();
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setInvoiceRecipients([...invoiceRecipients, data]);
    setNewEmail("");
    setMsgIsError(false);
    setMsg(T.emailAdded[lang]);
  };

  const deleteEmail = async (id) => {
    const { error } = await supabase.from("invoice_recipients").delete().eq("id", id);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setInvoiceRecipients(invoiceRecipients.filter((r) => r.id !== id));
    setConfirmId(null);
    setMsgIsError(false);
    setMsg(T.emailDeleted[lang]);
  };

  return (
    <div className="max-w-md mx-auto">
      <p className="text-xs mb-6" style={{ color: THEME.ivoryDim, opacity: 0.85 }}>{T.invoiceRecipientsIntro[lang]}</p>

      <div className="flex gap-2 mb-6">
        <input
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder={T.emailPlaceholder[lang]}
          type="email"
          className="flex-1 px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />
        <button onClick={addEmail} className="px-4 py-2 rounded-lg text-xs uppercase tracking-widest dr-btn-gold">
          {T.addEmail[lang]}
        </button>
      </div>

      {msg && <p className="text-sm mb-4 text-center" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}

      {invoiceRecipients.length === 0 ? (
        <p className="text-sm text-center" style={{ color: THEME.ivoryDim }}>{T.noEmailsYet[lang]}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {invoiceRecipients.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center gap-2 p-3 rounded-lg"
              style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}
            >
              <span className="flex-1 text-sm" style={{ color: THEME.ivory }}>{r.email}</span>
              {confirmId === r.id ? (
                <>
                  <span className="text-xs" style={{ color: THEME.ivoryDim }}>{T.confirmDeleteEmail[lang]}</span>
                  <button onClick={() => deleteEmail(r.id)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">
                    {T.confirmYes[lang]}
                  </button>
                  <button
                    onClick={() => setConfirmId(null)}
                    className="text-xs px-3 py-1.5 rounded-lg border"
                    style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                  >
                    {T.confirmCancel[lang]}
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setConfirmId(r.id)}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.deleteProduct[lang]}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const USERS_T = {
  all: { ar: "الكل", en: "All", fr: "Tous" },
  traders: { ar: "تجار الجملة", en: "Wholesale", fr: "Grossistes" },
  trader: { ar: "تاجر جملة", en: "Wholesale", fr: "Grossiste" },
  regular: { ar: "زبون عادي", en: "Regular customer", fr: "Client" },
  make: { ar: "تحويل إلى تاجر جملة", en: "Make wholesale", fr: "Passer en grossiste" },
  undo: { ar: "إعادته زبونًا عاديًا", en: "Make regular", fr: "Repasser en client" },
  search: { ar: "ابحث بالاسم أو البريد أو الهاتف", en: "Search by name, email or phone", fr: "Rechercher par nom, e-mail ou téléphone" },
  hint: { ar: "تاجر الجملة وحده يرى أسعار الجملة ويشتري بها. تأكد من هوية صاحب الحساب قبل تحويله.", en: "Only wholesale accounts see and buy at wholesale prices. Confirm who owns the account before switching it.", fr: "Seuls les grossistes voient et paient les prix de gros. Vérifiez l'identité du titulaire avant de changer son compte." },
  none: { ar: "لا توجد حسابات مطابقة.", en: "No matching accounts.", fr: "Aucun compte correspondant." },
  failed: { ar: "تعذّر تنفيذ الطلب. حاول مرة أخرى.", en: "That didn't work. Try again.", fr: "Échec. Réessayez." },
};

function AdminCustomers({ lang, customers, orders, fmtPrice, canEdit }) {
  // البريد هنا هو بريد الدخول الفعلي؛ البريد في ملف الزبون يستطيع هو تغييره
  const [accounts, setAccounts] = useState(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.rpc("admin_customer_accounts").then(({ data, error: err }) => {
      if (err) setError(USERS_T.failed[lang]);
      else setAccounts(new Map(data.map((r) => [r.id, r])));
    });
  }, []);

  const toggle = async (id, on) => {
    setBusyId(id);
    setError("");
    const { error: err } = await supabase.rpc("admin_set_wholesale", { p_user: id, p_on: on });
    setBusyId(null);
    if (err) return setError(USERS_T.failed[lang]);
    setAccounts((prev) => new Map(prev).set(id, { ...prev.get(id), wholesale: on }));
  };

  const orderTotal = (order) =>
    order.items.reduce((sum, it) => sum + (Number(it.price) || 0) * it.qty, 0);

  const statsFor = (customerId) => {
    const own = orders.filter((o) => o.customerId === customerId);
    return { count: own.length, spend: own.reduce((s, o) => s + orderTotal(o), 0) };
  };

  const emailOf = (c) => accounts?.get(c.id)?.login_email || c.email || "";
  const isTrader = (c) => !!accounts?.get(c.id)?.wholesale;
  const q = latinDigits(query).trim().toLowerCase();
  const list = customers.filter((c) => (filter === "all" || isTrader(c)) && (!q || [c.name, emailOf(c), c.phone].some((x) => latinDigits(x || "").toLowerCase().includes(q))));

  if (customers.length === 0) return <p className="text-sm text-center" style={{ color: THEME.ivoryDim }}>{T.noCustomersYet[lang]}</p>;
  return (
    <div className="max-w-3xl mx-auto">
      <p className="text-sm mb-4" style={{ color: THEME.ivoryDim }}>{USERS_T.hint[lang]}</p>
      <div className="flex flex-wrap gap-2 mb-4">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={USERS_T.search[lang]} aria-label={USERS_T.search[lang]} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg text-sm" style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }} />
        {[["all", customers.length], ["traders", customers.filter(isTrader).length]].map(([id, n]) => (
          <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id} className="px-4 py-2 rounded-lg text-sm border" style={{ borderColor: THEME.surfaceLine, background: filter === id ? THEME.gold : "transparent", color: filter === id ? "#FFFFFF" : THEME.ivoryDim }}>
            {USERS_T[id][lang]} ({n})
          </button>
        ))}
      </div>
      {error && <p className="text-sm mb-3" role="alert" style={{ color: "#A3271F" }}>{error}</p>}
      {list.length === 0 && <p className="text-sm text-center" style={{ color: THEME.ivoryDim }}>{USERS_T.none[lang]}</p>}
      <div className="flex flex-col gap-2">
        {list.map((c) => {
          const { count, spend } = statsFor(c.id);
          const trader = isTrader(c);
          return (
            <div
              key={c.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 rounded-lg"
              style={{ background: THEME.surface, border: `1px solid ${trader ? THEME.gold : THEME.surfaceLine}` }}
            >
              <div className="flex-1 min-w-[200px]">
                <p className="text-sm" style={{ color: THEME.ivory }}>
                  {c.name || "—"}{" "}
                  {accounts && <span className="text-xs px-2 py-0.5 rounded-lg" style={trader ? { background: THEME.gold, color: "#FFFFFF" } : { background: THEME.bgSoft, color: THEME.ivoryDim }}>{(trader ? USERS_T.trader : USERS_T.regular)[lang]}</span>}
                </p>
                <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}><bdi>{emailOf(c)}</bdi> · <bdi dir="ltr">{c.phone}</bdi></p>
                <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>{T.customerOrdersCount[lang]}: {count} · {T.customerTotalSpend[lang]}: {fmtPrice(spend)}</p>
              </div>
              {canEdit && accounts?.has(c.id) && (
                <button onClick={() => toggle(c.id, !trader)} disabled={busyId === c.id} className={"text-sm px-4 py-2 rounded-lg " + (trader ? "border" : "dr-btn-gold")} style={{ ...(trader && { borderColor: THEME.surfaceLine, color: THEME.ivoryDim }), opacity: busyId === c.id ? 0.6 : 1 }}>
                  {(trader ? USERS_T.undo : USERS_T.make)[lang]}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminExchangeRates({ lang, rates, setRates }) {
  const [draft, setDraft] = useState({ XAF: String(rates.XAF), XOF: String(rates.XOF) });
  const [msg, setMsg] = useState("");
  const [msgIsError, setMsgIsError] = useState(false);

  const save = async () => {
    const XAF = Number(draft.XAF) || rates.XAF;
    const XOF = Number(draft.XOF) || rates.XOF;
    const { error } = await supabase.from("exchange_rates").upsert([
      { currency: "XAF", rate: XAF },
      { currency: "XOF", rate: XOF },
    ]);
    if (error) {
      setMsgIsError(true);
      setMsg(T.updateFailed[lang]);
      return;
    }
    setRates((prev) => ({ ...prev, XAF, XOF }));
    setMsgIsError(false);
    setMsg(T.ratesSaved[lang]);
  };

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  return (
    <div className="max-w-md mx-auto">
      <div className="flex items-center justify-between mb-4 p-4 rounded-lg" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
        <span className="text-sm" style={{ color: THEME.ivory }}>USD</span>
        <span className="text-xs" style={{ color: THEME.ivoryDim }}>{T.baseCurrencyFixed[lang]} — 1</span>
      </div>

      {CURRENCIES.filter((c) => c.id !== "USD").map((c) => (
        <div key={c.id} className="mb-4">
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>
            {c[lang]} — {T.exchangeRateLabel[lang]}
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xs whitespace-nowrap" style={{ color: THEME.ivoryDim }}>1 USD =</span>
            <input
              type="number"
              value={draft[c.id]}
              onChange={(e) => setDraft((d) => ({ ...d, [c.id]: e.target.value }))}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm"
              style={inputStyle}
            />
            <span className="text-xs whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{c.symbol}</span>
          </div>
        </div>
      ))}

      {msg && <p className="text-sm mb-3" style={{ color: msgIsError ? "#E07A7A" : THEME.goldSoft }}>{msg}</p>}
      <button onClick={save} className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold">
        {T.saveRates[lang]}
      </button>
    </div>
  );
}

const PRODUCT_FORM_T = {
  uploadCut: { ar: "انقطع الإنترنت أثناء رفع الصور. اضغط حفظ مرة ثانية، والصور التي رُفعت لن تُرفع من جديد.", en: "The connection dropped while uploading. Press save again; photos already uploaded are kept.", fr: "Connexion coupée pendant l'envoi. Appuyez à nouveau sur enregistrer ; les photos déjà envoyées sont conservées." },
  supply: { ar: "توفّر الصنف", en: "Availability", fr: "Disponibilité" },
  supplyAny: { ar: "كل الأصناف: بالمخزون وعلى الطلب", en: "All: in stock and made to order", fr: "Tous : en stock et sur commande" },
  supplyStock: { ar: "موجود بالمخزون", en: "In stock", fr: "En stock" },
  supplyOrder: { ar: "على الطلب", en: "Made to order", fr: "Sur commande" },
  supplyHint: { ar: "بلا كمية، ولا يدخل بالجردة. الكلفة للعلم ولحساب ربح كل طلب.", en: "No quantity, and left out of the inventory. The cost is for reference and for each order's profit.", fr: "Sans quantité et exclu de l'inventaire. Le coût sert de repère et au calcul du bénéfice par commande." },
  notCounted: { ar: "خارج الجردة", en: "Not in inventory", fr: "Hors inventaire" },
  leftOut: { ar: "أصناف على الطلب غير محسوبة بالجردة", en: "Made-to-order products left out of this inventory", fr: "Articles sur commande exclus de cet inventaire" },
  shownCount: { ar: "الأصناف", en: "Products", fr: "Articles" },
  shownPieces: { ar: "القطع بالمخزون", en: "Pieces in stock", fr: "Pièces en stock" },
  repIs: { ar: "المندوب", en: "Rep", fr: "Représentant" },
  wholesale: { ar: "سعر الجملة ($)", en: "Wholesale Price ($)", fr: "Prix de Gros ($)" },
  wholesaleHint: { ar: "يظهر لتجار الجملة فقط. اتركه فارغًا إذا كان الصنف لا يُباع بالجملة.", en: "Shown to wholesale accounts only. Leave empty if this item isn't sold wholesale.", fr: "Visible uniquement par les grossistes. Laissez vide si l'article n'est pas vendu en gros." },
  wholesaleWeight: { ar: "سعر ثابت للقطعة، لا يتغير مع سعر الغرام.", en: "Fixed price per piece; it doesn't follow the gram price.", fr: "Prix fixe par pièce, indépendant du prix au gramme." },
  belowCost: { ar: "تنبيه: سعر الجملة أقل من التكلفة.", en: "Warning: the wholesale price is below cost.", fr: "Attention : le prix de gros est inférieur au coût." },
  notLower: { ar: "سعر الجملة يجب أن يكون أكبر من صفر وأقل من سعر المبيع.", en: "The wholesale price must be above zero and lower than the retail price.", fr: "Le prix de gros doit être supérieur à zéro et inférieur au prix de vente." },
  badBarcode: { ar: "الباركود مطلوب: أرقام أو أحرف إنجليزية فقط.", en: "Barcode is required: digits or Latin letters only.", fr: "Code-barres requis : chiffres ou lettres latines uniquement." },
  usedBarcode: { ar: "هذا الباركود مستخدم لصنف آخر.", en: "Another product already uses this barcode.", fr: "Ce code-barres est déjà utilisé par un autre article." },
  find: { ar: "ابحث بالاسم أو الباركود أو كود الصنف (SKU)", en: "Search by name, barcode or item code (SKU)", fr: "Rechercher par nom, code-barres ou code article (SKU)" },
  allStock: { ar: "إجمالي مخزون الخيارات", en: "Total stock of all options", fr: "Stock total des options" },
  aiAll: { ar: "كل صور هذا الصنف معدّلة بالذكاء الاصطناعي", en: "All photos of this item are AI-edited", fr: "Toutes les photos de cet article sont retouchées par IA" },
  aiYes: { ar: "معدّل بالذكاء الاصطناعي", en: "AI-edited", fr: "Retouché par IA" },
  aiNo: { ar: "غير معدّل بالذكاء الاصطناعي", en: "Not AI-edited", fr: "Non retouché par IA" },
  aiAny: { ar: "كل الصور: معدّلة وغير معدّلة", en: "All photos: edited or not", fr: "Toutes les photos : retouchées ou non" },
  visible: { ar: "ظاهر في المتجر", en: "Visible in the store", fr: "Visible dans la boutique" },
  main: { ar: "الرئيسية", en: "Main", fr: "Principale" },
  makeMain: { ar: "اجعلها أولى", en: "Make main", fr: "En premier" },
};

const checkWholesale = (value, retail, lang) =>
  value !== "" && !(Number(value) > 0 && Number(value) < retail) ? PRODUCT_FORM_T.notLower[lang] : "";

function WholesaleField({ lang, form, setForm, inputStyle, retail, weight }) {
  const value = Number(form.wholesalePrice);
  return (
    <div className="mb-3 p-3 rounded-lg" style={{ border: `1px solid ${THEME.gold}` }}>
      <label className="text-sm block mb-1" style={{ color: THEME.ivory }} htmlFor="mh-wholesale">{PRODUCT_FORM_T.wholesale[lang]}</label>
      <input id="mh-wholesale" type="number" min="0" step="any" value={form.wholesalePrice} onChange={(e) => setForm((f) => ({ ...f, wholesalePrice: e.target.value }))} className="w-full sm:w-48 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>{PRODUCT_FORM_T.wholesaleHint[lang]}{weight ? " " + PRODUCT_FORM_T.wholesaleWeight[lang] : ""}</p>
      {retail > 0 && checkWholesale(form.wholesalePrice, retail, lang) && <p className="text-xs mt-1" style={{ color: "#A3271F" }}>{PRODUCT_FORM_T.notLower[lang]}</p>}
      {value > 0 && value < Number(form.cost) && <p className="text-xs mt-1" style={{ color: "#A3271F" }}>{PRODUCT_FORM_T.belowCost[lang]}</p>}
    </div>
  );
}

function AdminEditProduct({ lang, product, products, onSave, onCancel, reps, categories, metalGramPrices }) {
  const [form, setForm] = useState({
    nameAr: product.name.ar, nameEn: product.name.en, nameFr: product.name.fr,
    matAr: product.mat.ar, matEn: product.mat.en, matFr: product.mat.fr,
    descAr: product.desc.ar, descEn: product.desc.en, descFr: product.desc.fr,
    cat: product.cat, price: String(product.price), originalPrice: String(product.originalPrice || ""), cost: String(product.cost || 0), stock: product.madeToOrder ? "" : String(product.stock || 0),
    color: product.color || "#B9A576",
    countries: product.countries || [],
    sizesText: (product.sizes || []).join(", "),
    images: product.images || [],
    // محاذاة thumbnails مع images حسب الفهرس دائمًا — منتجات قديمة بدون نسخ مصغّرة تحصل على null
    // بمكانها (تعتمد على fallback الصورة الأصلية بـ ProductVisual)، حتى ما تنخلط الفهارس لما يُضاف
    // صنف صورة جديدة فوق صور قديمة غير مُحدَّثة
    thumbnails: (product.images || []).map((_, i) => (product.thumbnails && product.thumbnails[i]) || null),
    originals: (product.images || []).map((_, i) => (product.originals && product.originals[i]) || null),
    // لكل صورة: هل هي معدّلة بالذكاء الاصطناعي؟ الصنف يُعلَّم "معدّل" فقط عندما تكون كل صوره كذلك
    aiPhotos: (product.images || []).map(() => !!product.aiEdited),
    rep: product.rep || "",
    saleMethod: product.saleMethod || "piece",
    metalType: product.metalType || "gold",
    goldKarat: product.goldKarat || 18,
    silverType: product.silverType || "male",
    weightGrams: product.weightGrams != null ? String(product.weightGrams) : "",
    beadCount: product.beadCount != null ? String(product.beadCount) : "",
    beadSize: product.beadSize || "",
    featured: !!product.featured,
    wholesalePrice: product.wholesalePrice ? String(product.wholesalePrice) : "",
    barcode: product.barcode || "",
    hidden: !!product.hidden,
    hasVariants: !!product.hasVariants,
    madeToOrder: !!product.madeToOrder,
    variantOptions: product.variantOptions || [],
    variants: (product.allVariants || []).map((v) => (product.madeToOrder ? { ...toForm(v), stock: "0", stockBase: undefined } : toForm(v))), // كمية "على الطلب" رقم داخلي
  });

  // قواعد التصنيف المختار — نفس منطق نموذج إضافة المنتج، بس هون لا نلقّن طريقة البيع عند التحميل
  // الأولي (نحترم القيمة الحالية للمنتج)، فقط عند تغيير التصنيف فعليًا أثناء التعديل
  const selectedCategory = categories.find((c) => c.id === form.cat);
  const onCategoryChange = (catId) => {
    const cat = categories.find((c) => c.id === catId);
    setForm((f) => ({ ...f, cat: catId, saleMethod: cat?.saleType || f.saleMethod }));
  };

  const toggleCountry = (id) =>
    setForm((f) => ({
      ...f,
      countries: f.countries.includes(id) ? f.countries.filter((c) => c !== id) : [...f.countries, id],
    }));

  const handleImages = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - form.images.length);
    e.target.value = "";
    for (const file of files) {
      try {
        const { full, thumbnail, original } = await readProductImagePair(file);
        setForm((f) => ({
          ...f,
          images: [...f.images, full],
          thumbnails: [...f.thumbnails, thumbnail],
          originals: [...f.originals, original],
          aiPhotos: [...f.aiPhotos, false],
        }));
      } catch {
        // تجاهل ملف فشلت قراءته/فك ترميزه، تابع البقية
      }
    }
  };
  const removeImage = (idx) =>
    setForm((f) => ({
      ...f,
      images: f.images.filter((_, i) => i !== idx),
      thumbnails: f.thumbnails.filter((_, i) => i !== idx),
      originals: f.originals.filter((_, i) => i !== idx),
      aiPhotos: f.aiPhotos.filter((_, i) => i !== idx),
    }));

  // ترتيب الصور: الأولى هي الرئيسية. النسخ الثلاث لكل صورة تتحرك معًا
  const makeMain = (idx) =>
    setForm((f) => {
      const front = (l) => [l[idx], ...l.filter((_, i) => i !== idx)];
      return { ...f, images: front(f.images), thumbnails: front(f.thumbnails), originals: front(f.originals), aiPhotos: front(f.aiPhotos) };
    });

  // تعديل الصور بأسلوب المتجر: الصورة الحقيقية تبقى دائمًا في originals (وإن لم تكن محفوظة هناك ننقلها إليها)
  const [photoStudio, setPhotoStudio] = useState(false);
  const photoKind = selectedCategory?.requiresRingSize || /ring/.test(form.cat) ? "ring"
    : /masab|bead/.test(form.cat) || selectedCategory?.requiresBeadCount ? "masbaha"
    : /necklace/.test(form.cat) ? "necklace" : /bracelet/.test(form.cat) ? "bracelet" : "other";
  const photoSizes = form.sizesText.split(",").map((s) => s.trim()).filter(Boolean);
  const aiEdited = form.images.length > 0 && form.aiPhotos.every(Boolean);
  const applyPhoto = (idx, { full, thumbnail }, edited) =>
    setForm((f) => ({
      ...f,
      images: f.images.map((v, i) => (i === idx ? full : v)),
      thumbnails: f.thumbnails.map((v, i) => (i === idx ? thumbnail : v)),
      originals: f.originals.map((v, i) => (i === idx ? v || f.images[idx] : v)),
      aiPhotos: f.aiPhotos.map((v, i) => (i === idx ? edited : v)),
    }));

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  const [repError, setRepError] = useState(false);
  const progress = useUploadProgress();
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const isWeightSale = form.saleMethod === "weight";
  const weightPricePreview = isWeightSale
    ? computeWeightPrice(
        { metalType: form.metalType, goldKarat: Number(form.goldKarat), silverType: form.silverType, weightGrams: Number(form.weightGrams) },
        metalGramPrices
      )
    : 0;

  const submit = async () => {
    if (isWeightSale) {
      if (!form.metalType || (form.metalType === "gold" && !form.goldKarat) || (form.metalType === "silver" && !form.silverType)) {
        setFormError(T.metalSelectionRequired[lang]);
        return;
      }
      if (!form.weightGrams || Number(form.weightGrams) <= 0) {
        setFormError(T.weightRequired[lang]);
        return;
      }
      if (weightPricePreview <= 0) {
        setFormError(T.weightPriceMissingRate[lang]);
        return;
      }
    } else if (!form.price || Number(form.price) <= 0) {
      setFormError(T.invalidPrice[lang]);
      return;
    }
    const wholesaleError = checkWholesale(form.wholesalePrice, isWeightSale ? weightPricePreview : Number(form.price), lang);
    if (wholesaleError) {
      setFormError(wholesaleError);
      return;
    }
    const barcode = latinDigits(form.barcode).trim();
    if (!/^[0-9A-Za-z-]{1,40}$/.test(barcode)) {
      setFormError(PRODUCT_FORM_T.badBarcode[lang]);
      return;
    }
    if (codesOf(products, product.id).has(barcode.toUpperCase())) {
      setFormError(PRODUCT_FORM_T.usedBarcode[lang]);
      return;
    }
    if (form.cost !== "" && Number(form.cost) < 0) {
      setFormError(T.invalidCost[lang]);
      return;
    }
    if (form.stock !== "" && Number(form.stock) < 0) {
      setFormError(T.invalidStock[lang]);
      return;
    }
    const variantError = form.hasVariants && checkVariants({ ...form, barcode }, codesOf(products, product.id), lang);
    if (variantError) {
      setFormError(variantError);
      return;
    }
    if (!form.countries.length) {
      setFormError(T.countriesRequired[lang]);
      return;
    }
    if (!form.rep) {
      setRepError(true);
      return;
    }
    if (saving) return;
    setSaving(true);
    let uploadedImages, uploadedThumbnails, uploadedOriginals, variantRows = null;
    try {
      if (form.hasVariants) variantRows = await uploadVariantRows(product.id, form.variants);
      [uploadedImages, uploadedThumbnails, uploadedOriginals] = await Promise.all([
        uploadProductAssetList(product.id, form.images, "full"),
        uploadProductAssetList(product.id, form.thumbnails, "thumb"),
        uploadProductAssetList(product.id, form.originals, "original"),
      ]);
    } catch {
      setSaving(false);
      setFormError(PRODUCT_FORM_T.uploadCut[lang]);
      return;
    }
    const ok = await onSave({
      ...product,
      cat: form.cat,
      color: form.color,
      images: uploadedImages,
      thumbnails: uploadedThumbnails,
      originals: uploadedOriginals,
      name: { ar: form.nameAr, en: form.nameEn, fr: form.nameFr },
      mat: { ar: form.matAr, en: form.matEn, fr: form.matFr },
      desc: { ar: form.descAr, en: form.descEn, fr: form.descFr },
      price: isWeightSale ? weightPricePreview : Number(form.price) || 0,
      originalPrice: Number(form.originalPrice) || 0,
      cost: Number(form.cost) || 0,
      stock: form.madeToOrder ? MADE_TO_ORDER_STOCK : Number(form.stock) || 0,
      sizes: form.sizesText.split(",").map((s) => s.trim()).filter(Boolean),
      countries: form.countries,
      rep: form.rep.trim(),
      saleMethod: form.saleMethod,
      weightGrams: Number(form.weightGrams) > 0 ? Number(form.weightGrams) : null,
      metalType: isWeightSale ? form.metalType : null,
      goldKarat: isWeightSale && form.metalType === "gold" ? Number(form.goldKarat) : null,
      silverType: isWeightSale && form.metalType === "silver" ? form.silverType : null,
      beadCount: Number(form.beadCount) > 0 ? Number(form.beadCount) : null,
      beadSize: form.beadSize.trim() || null,
      featured: form.featured,
      wholesalePrice: Number(form.wholesalePrice) || 0,
      barcode,
      hidden: form.hidden,
      aiEdited: product.aiEdited === undefined ? undefined : aiEdited,
      hasVariants: product.hasVariants === undefined ? undefined : form.hasVariants,
      madeToOrder: product.madeToOrder === undefined ? undefined : form.madeToOrder,
      variantOptions: form.variantOptions,
    }, variantRows);
    setSaving(false);
    if (ok !== true) {
      setFormError(ok ? serverError(ok, lang) : T.updateFailed[lang]);
      return;
    }
    // بعد نجاح الحفظ فقط: أي رابط Storage كان موجود بالصنف الأصلي وما عاد موجود بالنتيجة النهائية
    // (المشرف أزاله أثناء التعديل) ينحذف فعليًا من التخزين — التنظيف بعد التأكد من نجاح الحفظ
    // فقط، حتى لو فشل الحفظ لأي سبب ما نحذف صور لسا مرتبطة بالصنف
    const kept = new Set([...uploadedImages, ...uploadedThumbnails, ...uploadedOriginals]);
    const removed = [...(product.images || []), ...(product.thumbnails || []), ...(product.originals || [])]
      .filter((url) => !kept.has(url));
    removeProductAssets(removed);
  };

  const textField = (label, key, dir, rows) => {
    const props = { dir, value: form[key], onChange: (ev) => setForm({ ...form, [key]: ev.target.value }), className: "w-full px-3 py-2 rounded-lg text-sm", style: inputStyle };
    return (
      <label className="block">
        <span className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{label}</span>
        {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
      </label>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={{ background: "rgba(28,28,28,0.55)" }} onClick={onCancel}>
      <div className="dr-card dr-modal rounded-lg max-w-3xl w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <p className="text-sm uppercase tracking-widest" style={{ color: THEME.goldSoft }}>{T.editProductTitle[lang]}</p>
          <button onClick={onCancel}><X size={18} color={THEME.ivoryDim} /></button>
        </div>

        {product.hasVariants !== undefined && <TypeSwitch lang={lang} on={form.hasVariants} onChange={(on) => setForm((f) => ({ ...f, hasVariants: on, variantOptions: on && !f.variantOptions.length ? [NAME_OPTION] : f.variantOptions }))} />}
        {product.madeToOrder !== undefined && <TypeSwitch lang={lang} on={form.madeToOrder} onChange={(on) => setForm((f) => ({ ...f, madeToOrder: on }))} title={PRODUCT_FORM_T.supply} off={PRODUCT_FORM_T.supplyStock} yes={PRODUCT_FORM_T.supplyOrder} hint={form.madeToOrder ? PRODUCT_FORM_T.supplyHint : undefined} />}

        <div className="mb-5">
          <label className="text-xs block mb-2" style={{ color: THEME.ivoryDim }}>{T.productImages[lang]}</label>
          <div className="flex flex-wrap gap-3 mb-2">
            {form.images.map((src, idx) => (
              <div key={idx} className="relative w-16 h-16">
                <img src={src} alt="" className="w-full h-full object-cover rounded-lg" style={{ border: `1px solid ${THEME.surfaceLine}` }} />
                <button type="button" onClick={() => removeImage(idx)} className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center" style={{ background: THEME.garnet }}>
                  <X size={11} color="#FFFFFF" />
                </button>
                {idx === 0
                  ? <span className="absolute inset-x-0 bottom-0 text-center text-[10px] rounded-b-lg" style={{ background: THEME.gold, color: "#FFFFFF" }}>{PRODUCT_FORM_T.main[lang]}</span>
                  : <button type="button" onClick={() => makeMain(idx)} className="absolute inset-x-0 bottom-0 text-center text-[10px] rounded-b-lg" style={{ background: "rgba(28,28,28,0.72)", color: "#FFFFFF" }}>{PRODUCT_FORM_T.makeMain[lang]}</button>}
              </div>
            ))}
            {form.images.length < 6 && (
              <label className="w-16 h-16 rounded-lg flex items-center justify-center text-xs cursor-pointer" style={{ border: `1px dashed ${THEME.surfaceLine}`, color: THEME.ivoryDim }}>
                +
                <input type="file" accept="image/*" multiple onChange={handleImages} className="hidden" />
              </label>
            )}
          </div>
          {form.images.length > 0 && (
            <button type="button" onClick={() => setPhotoStudio(true)} className="px-3 py-2 rounded-lg text-sm inline-flex items-center gap-2" style={{ border: `1px solid ${THEME.gold}`, color: THEME.gold }}>
              <Sparkles size={15} />{{ ar: "تعديل الصور بالذكاء الاصطناعي", en: "Edit photos with AI", fr: "Retoucher avec l'IA" }[lang]}
            </button>
          )}
          {product.aiEdited !== undefined && form.images.length > 0 && (
            <label className="flex items-center gap-2 text-sm mt-3" style={{ color: THEME.ivory }}>
              <input type="checkbox" checked={aiEdited} onChange={(e) => { const on = e.target.checked; setForm((f) => ({ ...f, aiPhotos: f.images.map(() => on) })); }} />
              {PRODUCT_FORM_T.aiAll[lang]}
            </label>
          )}
          {photoStudio && (
            <React.Suspense fallback={null}>
              <PhotoStudio lang={lang} kind={photoKind} defaultSize={photoSizes.length === 1 ? latinDigits(photoSizes[0]) : ""}
                photos={form.images.map((image, i) => ({ image, original: form.originals[i] }))} onApply={applyPhoto} onClose={() => setPhotoStudio(false)} />
            </React.Suspense>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          {textField(T.nameAr[lang], "nameAr", "rtl")}
          {textField(T.nameEn[lang], "nameEn", "ltr")}
          {textField(T.nameFr[lang], "nameFr", "ltr")}
          {textField(T.materialLabel[lang] + " (AR)", "matAr", "rtl")}
          {textField(T.materialLabel[lang] + " (EN)", "matEn", "ltr")}
          {textField(T.materialLabel[lang] + " (FR)", "matFr", "ltr")}
          {textField(T.descLabel[lang] + " (AR)", "descAr", "rtl", 4)}
          {textField(T.descLabel[lang] + " (EN)", "descEn", "ltr", 4)}
          {textField(T.descLabel[lang] + " (FR)", "descFr", "ltr", 4)}
        </div>

        <div className="mb-3">
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.saleMethodLabel[lang]}</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, saleMethod: "piece" })}
              className="flex-1 px-3 py-2 rounded-lg text-sm border"
              style={{ borderColor: form.saleMethod === "piece" ? THEME.gold : THEME.surfaceLine, color: form.saleMethod === "piece" ? THEME.goldSoft : THEME.ivoryDim }}
            >
              {T.saleByPiece[lang]}
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, saleMethod: "weight" })}
              className="flex-1 px-3 py-2 rounded-lg text-sm border"
              style={{ borderColor: form.saleMethod === "weight" ? THEME.gold : THEME.surfaceLine, color: form.saleMethod === "weight" ? THEME.goldSoft : THEME.ivoryDim }}
            >
              {T.saleByWeight[lang]}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.categoryLabel[lang]}</label>
            <select value={form.cat} onChange={(e) => onCategoryChange(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
              {categories.map((c) => (
                <option key={c.id} value={c.id} style={{ background: THEME.surface }}>{c.name[lang]}</option>
              ))}
            </select>
          </div>
          {!isWeightSale && (
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.priceLabel[lang]}</label>
              <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            </div>
          )}
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.originalPriceLabel[lang]}</label>
            <input type="number" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.costLabel[lang]}</label>
            <input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          {!form.hasVariants && !form.madeToOrder && <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.stockLabel[lang]}</label>
            <input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>}
          {textField(T.barcodeLabel[lang], "barcode", "ltr")}
          {!isWeightSale && (
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.weightGramsLabel[lang]}</label>
              <input type="number" value={form.weightGrams} onChange={(e) => setForm({ ...form, weightGrams: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            </div>
          )}
        </div>
        {form.hasVariants && <VariantEditor lang={lang} form={form} setForm={setForm} products={products} productId={product.id} readPhotos={readPhotoFiles} basePrice={isWeightSale ? weightPricePreview : Number(form.price)} />}
        <WholesaleField lang={lang} form={form} setForm={setForm} inputStyle={inputStyle} retail={isWeightSale ? weightPricePreview : Number(form.price)} weight={isWeightSale} />

        {isWeightSale && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.metalTypeLabel[lang]}</label>
              <select value={form.metalType} onChange={(e) => setForm({ ...form, metalType: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                <option value="gold" style={{ background: THEME.surface }}>{T.metalTypeGold[lang]}</option>
                <option value="silver" style={{ background: THEME.surface }}>{T.metalTypeSilver[lang]}</option>
              </select>
            </div>
            {form.metalType === "gold" ? (
              <div>
                <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.karatLabel[lang]}</label>
                <select value={form.goldKarat} onChange={(e) => setForm({ ...form, goldKarat: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                  {GOLD_KARATS.map((k) => (
                    <option key={k} value={k} style={{ background: THEME.surface }}>{k}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.silverTypeLabel[lang]}</label>
                <select value={form.silverType} onChange={(e) => setForm({ ...form, silverType: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                  <option value="male" style={{ background: THEME.surface }}>{T.silverTypeMale[lang]}</option>
                  <option value="female" style={{ background: THEME.surface }}>{T.silverTypeFemale[lang]}</option>
                </select>
              </div>
            )}
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.weightGramsLabel[lang]}</label>
              <input type="number" value={form.weightGrams} onChange={(e) => setForm({ ...form, weightGrams: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.computedPriceLabel[lang]}</label>
              <div className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                {weightPricePreview > 0 ? `$${weightPricePreview}` : T.weightPriceMissingRate[lang]}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          {textField(T.sizesLabel[lang], "sizesText", "ltr")}
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.beadCountLabel[lang]}</label>
            <input type="number" value={form.beadCount} onChange={(e) => setForm({ ...form, beadCount: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          <div>
            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.beadSizeLabel[lang]}</label>
            <input type="text" placeholder={T.beadSizePlaceholder[lang]} value={form.beadSize} onChange={(e) => setForm({ ...form, beadSize: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm mb-3" style={{ color: THEME.ivory }}>
          <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
          {T.featuredProductLabel[lang]}
        </label>
        <label className="flex items-center gap-2 text-sm mb-3" style={{ color: THEME.ivory }}>
          <input type="checkbox" checked={!form.hidden} onChange={(e) => setForm({ ...form, hidden: !e.target.checked })} />
          {PRODUCT_FORM_T.visible[lang]}
        </label>

        <div className="mb-3">
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.repLabel[lang]} *</label>
          <select value={form.rep} onChange={(e) => { setForm({ ...form, rep: e.target.value }); setRepError(false); }} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
            <option value="" style={{ background: THEME.surface }}>{T.selectRep[lang]}</option>
            {reps.map((r) => (
              <option key={r} value={r} style={{ background: THEME.surface }}>{r}</option>
            ))}
          </select>
          {repError && <p className="text-xs mt-1" style={{ color: "#E07A7A" }}>{T.repRequired[lang]}</p>}
        </div>

        <div className="mb-3">
          <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.colorLabel[lang]}</label>
          <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-16 h-9 rounded-lg border" style={{ borderColor: THEME.surfaceLine, background: "transparent" }} />
        </div>

        <div className="mb-6">
          <label className="text-xs block mb-2" style={{ color: THEME.ivoryDim }}>{T.countriesLabel[lang]}</label>
          <div className="flex flex-wrap gap-2">
            {COUNTRIES.map((c) => (
              <button
                key={c.id} type="button" onClick={() => toggleCountry(c.id)}
                className="px-3 py-1.5 rounded-lg text-xs border"
                style={{
                  borderColor: form.countries.includes(c.id) ? THEME.gold : THEME.surfaceLine,
                  color: form.countries.includes(c.id) ? THEME.goldSoft : THEME.ivoryDim,
                }}
              >
                {c[lang]}
              </button>
            ))}
          </div>
        </div>

        {formError && <p className="text-xs mb-3" style={{ color: "#E07A7A" }}>{formError}</p>}
        <div className="flex gap-3">
          <button onClick={submit} disabled={saving} className="flex-1 py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold" style={{ opacity: saving ? 0.6 : 1, cursor: saving ? "not-allowed" : "pointer" }}>
            {saving ? T.uploadingImages[lang] + progress : T.saveChanges[lang]}
          </button>
          <button onClick={onCancel} className="px-6 py-3 rounded-lg text-sm border" style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}>{T.confirmCancel[lang]}</button>
        </div>
      </div>
    </div>
  );
}

function AdminManageProducts({ lang, products, fmtPrice, onDelete, onToggleHide, onEdit, reps, categories, metalGramPrices }) {
  const [confirmId, setConfirmId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState("");
  const [filterCountry, setFilterCountry] = useState("all");
  const [filterRep, setFilterRep] = useState("all");
  const [stats, setStats] = useState(null);
  const [sort, setSort] = useState("");
  useEffect(() => {
    supabase.rpc("product_stats").then(({ data }) => { if (data) setStats(rowsToStats(data)); }, () => {});
  }, []);

  const doDelete = async (id) => {
    const ok = await onDelete(id);
    setConfirmId(null);
    setMsg(ok ? T.productDeleted[lang] : T.updateFailed[lang]);
    setTimeout(() => setMsg(""), 2000);
  };

  const doToggleHide = async (id) => {
    const ok = await onToggleHide(id);
    setMsg(ok ? T.changesSaved[lang] : T.updateFailed[lang]);
    setTimeout(() => setMsg(""), 2000);
  };

  const editingProduct = products.find((p) => p.id === editingId);
  const [filterAi, setFilterAi] = useState("");
  const [filterSupply, setFilterSupply] = useState("");
  const hasSupplyFlag = products.some((p) => p.madeToOrder !== undefined);
  const [find, setFind] = useState("");
  const needle = normalizeSearch(find);
  const found = (p) => !needle || normalizeSearch([p.name.ar, p.name.en, p.name.fr, p.barcode, ...(p.allVariants || []).flatMap((v) => [v.sku, v.barcode, ...Object.values(v.values).flatMap((x) => [x.ar, x.en, x.fr])])].filter(Boolean).join(" ")).includes(needle);
  const hasAiFlag = products.some((p) => p.aiEdited !== undefined);
  // مندوبو البلد المختار فقط، مع عدد أصناف كل واحد ("" = أصناف بلا مندوب)
  const inCountry = products.filter((p) => filterCountry === "all" || p.countries.includes(filterCountry));
  const repCounts = new Map();
  inCountry.forEach((p) => repCounts.set(p.rep || "", (repCounts.get(p.rep || "") || 0) + 1));
  const repNames = [...repCounts.keys()].sort((x, y) => !x - !y || x.localeCompare(y, "ar"));
  const rep = repCounts.has(filterRep) ? filterRep : "all"; // مندوب غير موجود بالبلد الجديد = الكل
  const visibleProducts = inCountry.filter((p) => (rep === "all" || (p.rep || "") === rep) && found(p) && (!filterAi || !!p.aiEdited === (filterAi === "yes")) && (!filterSupply || !!p.madeToOrder === (filterSupply === "order")));
  if (stats && sort) visibleProducts.sort((a, b) => statOf(stats, b.id)[sort] - statOf(stats, a.id)[sort]);

  return (
    <div className="max-w-2xl mx-auto">
      {msg && <p className="text-sm mb-4 text-center" style={{ color: THEME.goldSoft }}>{msg}</p>}

      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button
          onClick={() => setFilterCountry("all")}
          className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
          style={{
            borderColor: THEME.surfaceLine,
            background: filterCountry === "all" ? THEME.gold : "transparent",
            color: filterCountry === "all" ? "#FFFFFF" : THEME.ivoryDim,
          }}
        >
          {T.allCountries[lang]}
        </button>
        {COUNTRIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilterCountry(c.id)}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{
              borderColor: THEME.surfaceLine,
              background: filterCountry === c.id ? THEME.gold : "transparent",
              color: filterCountry === c.id ? "#FFFFFF" : THEME.ivoryDim,
            }}
          >
            {c[lang]}
          </button>
        ))}
      </div>

      {repNames.some(Boolean) && (
        <div role="group" aria-label={T.allReps[lang]} data-rep-filter className="flex flex-wrap justify-center gap-2 mb-6">
          {["all", ...repNames].map((r) => (
            <button
              key={r}
              onClick={() => setFilterRep(r)}
              aria-pressed={rep === r}
              className="px-4 py-1.5 rounded-lg text-xs border"
              style={{ borderColor: THEME.surfaceLine, background: rep === r ? THEME.gold : "transparent", color: rep === r ? "#FFFFFF" : THEME.ivoryDim }}
            >
              {r === "all" ? T.allReps[lang] : `${r || T.noRep[lang]} (${repCounts.get(r)})`}
            </button>
          ))}
        </div>
      )}

      <input type="search" dir="auto" value={find} onChange={(e) => setFind(e.target.value)} placeholder={PRODUCT_FORM_T.find[lang]} aria-label={PRODUCT_FORM_T.find[lang]} className="w-full px-3 py-2.5 rounded-lg text-sm mb-3" style={{ background: THEME.surface, color: THEME.ivory, border: `1px solid ${THEME.surfaceLine}` }} />
      {hasSupplyFlag && (
        <select value={filterSupply} onChange={(e) => setFilterSupply(e.target.value)} aria-label={PRODUCT_FORM_T.supply[lang]} className="w-full px-3 py-2 rounded-lg text-sm mb-3" style={{ background: THEME.surface, color: THEME.ivory, border: `1px solid ${THEME.surfaceLine}` }}>
          <option value="">{PRODUCT_FORM_T.supplyAny[lang]}</option>
          <option value="stock">{PRODUCT_FORM_T.supplyStock[lang]}</option>
          <option value="order">{PRODUCT_FORM_T.supplyOrder[lang]}</option>
        </select>
      )}
      {hasAiFlag && (
        <select value={filterAi} onChange={(e) => setFilterAi(e.target.value)} aria-label={PRODUCT_FORM_T.aiAny[lang]} className="w-full px-3 py-2 rounded-lg text-sm mb-4" style={{ background: THEME.surface, color: THEME.ivory, border: `1px solid ${THEME.surfaceLine}` }}>
          <option value="">{PRODUCT_FORM_T.aiAny[lang]}</option>
          <option value="yes">{PRODUCT_FORM_T.aiYes[lang]}</option>
          <option value="no">{PRODUCT_FORM_T.aiNo[lang]}</option>
        </select>
      )}

      {stats && (
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={K.sort[lang]} className="w-full px-3 py-2 rounded-lg text-sm mb-4" style={{ background: THEME.surface, color: THEME.ivory, border: `1px solid ${THEME.surfaceLine}` }}>
          <option value="">{K.byDefault[lang]}</option>
          <option value="likes">{K.byLikes[lang]}</option>
          <option value="visitors">{K.byVisitors[lang]}</option>
        </select>
      )}

      {visibleProducts.length > 0 && (
        <p data-count className="text-xs text-center mb-3" style={{ color: THEME.ivoryDim }}>
          {PRODUCT_FORM_T.shownCount[lang]}: <b>{visibleProducts.length}</b> · {PRODUCT_FORM_T.shownPieces[lang]}: <b>{visibleProducts.reduce((n, p) => n + (p.madeToOrder ? 0 : p.stock || 0), 0)}</b>
        </p>
      )}
      {visibleProducts.length === 0 && (
        <p className="text-sm text-center" style={{ color: THEME.ivoryDim }}>{T.noProductsYet[lang]}</p>
      )}
      <div className="flex flex-col gap-3">
        {visibleProducts.map((p) => (
          <div
            key={p.id}
            className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-3 rounded-lg"
            style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}`, opacity: p.hidden ? 0.55 : 1 }}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-14 h-14 flex-shrink-0"><ProductVisual product={p} /></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate" style={{ color: THEME.ivory }}>{p.name[lang]}</p>
                <p className="text-xs" style={{ color: THEME.ivoryDim }}>{(categories.find((c) => c.id === p.cat)?.name[lang]) || p.cat} · {fmtPrice(p.price)}{p.wholesalePrice > 0 && ` · ${W.price[lang]}: ${fmtPrice(p.wholesalePrice)}`}</p>
                <p className="text-xs mt-0.5" style={{ color: THEME.ivory }}>{PRODUCT_FORM_T.repIs[lang]}: <b>{p.rep || T.noRep[lang]}</b></p>
                {stats && <p className="text-xs mt-0.5" style={{ color: THEME.ivory }}>{K.likes[lang]}: <b>{statOf(stats, p.id).likes}</b> · {K.visitorsShort[lang]}: <b>{statOf(stats, p.id).visitors}</b></p>}
                {p.aiEdited !== undefined && <p className="text-xs mt-0.5" style={{ color: p.aiEdited ? "#256B45" : "#A3271F" }}>{(p.aiEdited ? PRODUCT_FORM_T.aiYes : PRODUCT_FORM_T.aiNo)[lang]}</p>}
                {p.hasVariants && <p className="text-xs mt-0.5" style={{ color: THEME.ivory }}>{V.options[lang]}: <b>{p.allVariants.length}</b>{!p.madeToOrder && <> · {PRODUCT_FORM_T.allStock[lang]}: <b>{p.allVariants.reduce((n, v) => n + v.stock, 0)}</b></>}</p>}
                {p.madeToOrder && <p className="text-xs mt-0.5" style={{ color: "#7A5A12" }}><b>{PRODUCT_FORM_T.supplyOrder[lang]}</b> · {PRODUCT_FORM_T.notCounted[lang]}</p>}
                {p.barcode && <p className="text-[10px] mt-0.5" style={{ color: THEME.ivoryDim, opacity: 0.7 }}>{T.barcodeLabel[lang]}: {p.barcode}</p>}
                {p.hidden && <p className="text-[10px] mt-0.5" style={{ color: THEME.garnet }}>{T.hiddenBadge[lang]}</p>}
              </div>
            </div>

            {confirmId === p.id ? (
              <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
                <span className="text-xs" style={{ color: THEME.ivoryDim }}>{T.confirmDeleteProduct[lang]}</span>
                <button onClick={() => doDelete(p.id)} className="text-xs px-3 py-1.5 rounded-lg dr-btn-gold">
                  {T.confirmYes[lang]}
                </button>
                <button
                  onClick={() => setConfirmId(null)}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.confirmCancel[lang]}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
                <button
                  onClick={() => setEditingId(p.id)}
                  className="flex-1 sm:flex-none text-xs px-3 py-2 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.editProduct[lang]}
                </button>
                <button
                  onClick={() => doToggleHide(p.id)}
                  className="flex-1 sm:flex-none text-xs px-3 py-2 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {p.hidden ? T.showProduct[lang] : T.hideProduct[lang]}
                </button>
                <button
                  onClick={() => setConfirmId(p.id)}
                  className="flex-1 sm:flex-none text-xs px-3 py-2 rounded-lg border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.deleteProduct[lang]}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editingProduct && (
        <AdminEditProduct
          lang={lang}
          product={editingProduct}
          products={products}
          reps={reps}
          categories={categories}
          metalGramPrices={metalGramPrices}
          onCancel={() => setEditingId(null)}
          onSave={async (updated, variantRows) => {
            const ok = await onEdit(updated, variantRows);
            if (ok !== true) return ok;
            setEditingId(null);
            setMsg(T.changesSaved[lang]);
            setTimeout(() => setMsg(""), 2000);
            return true;
          }}
        />
      )}
    </div>
  );
}

function AdminInventory({ lang, products: allProducts, rates }) {
  // ما هو موجود فعلًا فقط: أصناف "على الطلب" لا كمية لها ولا قيمة
  const products = useMemo(() => allProducts.filter((p) => !p.madeToOrder), [allProducts]);
  const today = new Date().toLocaleDateString(localeFor(lang));
  const [filterCountry, setFilterCountry] = useState("all");
  const [invCurrency, setInvCurrency] = useState("USD");
  const [filterRep, setFilterRep] = useState("all");

  const fmtPrice = (usd) => {
    const cur = CURRENCIES.find((c) => c.id === invCurrency) || CURRENCIES[0];
    const rate = rates[cur.id] ?? 1;
    const val = Math.round(usd * rate);
    return `${val.toLocaleString(localeFor(lang))} ${cur.symbol}`;
  };

  const reps = Array.from(new Set(products.map((p) => p.rep).filter(Boolean)));

  const byCountry = COUNTRIES
    .filter((country) => filterCountry === "all" || country.id === filterCountry)
    .map((country) => {
      const items = products.filter(
        (p) => !p.hidden && p.countries.includes(country.id) && (filterRep === "all" || p.rep === filterRep)
      );
      const totalValue = items.reduce((sum, p) => sum + p.stock * (p.cost || 0), 0);
      return { ...country, items, totalValue };
    });

  // الإجمالي العام يُحسب من الأصناف الظاهرة مرّة واحدة لكل صنف — مش بجمع إجماليات كل بلد فوق بعضها،
  // لأنه صنف متوفر بأكتر من بلد بيتكرر بأكتر من "دلو" بلد بالتفصيل أعلاه، وجمعهم كان يضاعف قيمته بالخطأ
  const visibleProducts = products.filter(
    (p) => !p.hidden && (filterRep === "all" || p.rep === filterRep) && (filterCountry === "all" || p.countries.includes(filterCountry))
  );
  const leftOut = allProducts.filter(
    (p) => p.madeToOrder && !p.hidden && (filterRep === "all" || p.rep === filterRep) && (filterCountry === "all" || p.countries.includes(filterCountry))
  ).length;
  const grandTotal = visibleProducts.reduce((sum, p) => sum + p.stock * (p.cost || 0), 0);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="dr-no-print flex flex-wrap justify-center gap-2 mb-4">
        <button
          onClick={() => setFilterCountry("all")}
          className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
          style={{
            borderColor: THEME.surfaceLine,
            background: filterCountry === "all" ? THEME.gold : "transparent",
            color: filterCountry === "all" ? "#FFFFFF" : THEME.ivoryDim,
          }}
        >
          {T.allCountries[lang]}
        </button>
        {COUNTRIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilterCountry(c.id)}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{
              borderColor: THEME.surfaceLine,
              background: filterCountry === c.id ? THEME.gold : "transparent",
              color: filterCountry === c.id ? "#FFFFFF" : THEME.ivoryDim,
            }}
          >
            {c[lang]}
          </button>
        ))}
      </div>

      <div className="dr-no-print flex flex-wrap justify-center gap-2 mb-6">
        {CURRENCIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setInvCurrency(c.id)}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{
              borderColor: THEME.surfaceLine,
              background: invCurrency === c.id ? THEME.garnet : "transparent",
              color: invCurrency === c.id ? "#FFFFFF" : THEME.ivoryDim,
            }}
          >
            {c.id}
          </button>
        ))}
      </div>

      {reps.length > 0 && (
        <div className="dr-no-print flex flex-wrap justify-center gap-2 mb-6">
          <button
            onClick={() => setFilterRep("all")}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{
              borderColor: THEME.surfaceLine,
              background: filterRep === "all" ? THEME.gold : "transparent",
              color: filterRep === "all" ? "#FFFFFF" : THEME.ivoryDim,
            }}
          >
            {T.allReps[lang]}
          </button>
          {reps.map((r) => (
            <button
              key={r}
              onClick={() => setFilterRep(r)}
              className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
              style={{
                borderColor: THEME.surfaceLine,
                background: filterRep === r ? THEME.gold : "transparent",
                color: filterRep === r ? "#FFFFFF" : THEME.ivoryDim,
              }}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      <div className="dr-no-print flex justify-center mb-6">
        <button
          onClick={() => window.print()}
          className="px-6 py-2 rounded-lg text-xs tracking-widest uppercase dr-btn-gold"
        >
          {T.exportPdf[lang]}
        </button>
      </div>

      <div id="dr-inventory-report" className="dr-print-target">
        <div className="text-center mb-6">
          <p style={{ fontFamily: "'Cormorant Garamond', serif", color: THEME.goldSoft, fontSize: "1.4rem" }}>
            {T.brand[lang]} — {T.inventoryTitle[lang]}
          </p>
          <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>{T.generatedOn[lang]}: {today}</p>
        </div>

        {byCountry.map((c) => (
          <div key={c.id} className="mb-8">
            <p className="text-sm uppercase tracking-widest mb-2" style={{ color: THEME.goldSoft }}>{c[lang]}</p>
            {c.items.length === 0 ? (
              <p className="text-xs" style={{ color: THEME.ivoryDim }}>{T.noProductsYet[lang]}</p>
            ) : (
              <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full text-xs" style={{ borderCollapse: "collapse", minWidth: 520 }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${THEME.surfaceLine}` }}>
                    <th className="text-start py-2" style={{ color: THEME.ivoryDim, width: 44 }}></th>
                    <th className="text-start py-2 whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{T.colProduct[lang]}</th>
                    <th className="text-center py-2 whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{T.barcodeLabel[lang]}</th>
                    <th className="text-center py-2 whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{T.colRep[lang]}</th>
                    <th className="text-center py-2 whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{T.colQty[lang]}</th>
                    <th className="text-center py-2 whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{T.colCost[lang]}</th>
                    <th className="text-end py-2 whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{T.colValue[lang]}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.items.map((p) => (
                    <tr key={p.id} style={{ borderBottom: `1px solid ${THEME.surfaceLine}` }}>
                      <td className="py-2">
                        <div className="w-9 h-9"><ProductVisual product={p} /></div>
                      </td>
                      <td className="py-2" style={{ color: THEME.ivory }}>{p.name[lang]}
                        {p.hasVariants && p.allVariants.map((v) => <span key={v.id} className="block text-xs" style={{ color: THEME.ivoryDim }}>{labelOf(p.variantOptions, v.values, lang)} · <bdi>{v.sku}</bdi> · {T.colQty[lang]}: <b style={{ color: v.stock > 0 ? THEME.ivory : "#A3271F" }}>{v.stock}</b></span>)}
                      </td>
                      <td className="py-2 text-center whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{p.barcode || "—"}</td>
                      <td className="py-2 text-center whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{p.rep || T.noRep[lang]}</td>
                      <td className="py-2 text-center" style={{ color: THEME.ivory }}>{p.stock}</td>
                      <td className="py-2 text-center whitespace-nowrap" style={{ color: THEME.ivory }}>{fmtPrice(p.cost || 0)}</td>
                      <td className="py-2 text-end whitespace-nowrap" style={{ color: THEME.ivory }}>{fmtPrice(p.stock * (p.cost || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
            <p className="text-xs mt-2 text-end" style={{ color: THEME.goldSoft }}>
              {T.colValue[lang]}: {fmtPrice(c.totalValue)}
            </p>
          </div>
        ))}

        <div className="flex items-center justify-between pt-4" style={{ borderTop: `1px solid ${THEME.surfaceLine}` }}>
          <span className="text-sm" style={{ color: THEME.ivory }}>{T.grandTotal[lang]}</span>
          <span className="text-sm" style={{ color: THEME.goldSoft }}>{fmtPrice(grandTotal)}</span>
        </div>
        {leftOut > 0 && <p data-left-out className="text-xs mt-3" style={{ color: THEME.ivoryDim }}>{PRODUCT_FORM_T.leftOut[lang]}: {leftOut}</p>}
      </div>
    </div>
  );
}

// ===== نقطة البيع (POS) — بيع حضوري بالمحل =====
// الأسعار هون للعرض والمعاينة فقط: السعر الفعلي وخصم الصنف/الفاتورة والتحقق من الدفع كلها بتنحسب
// وتنفرض بدالة place_pos_order على السيرفر (supabase_schema_part18.sql) — نفس معادلتها محسوبة هون
// بالضبط حتى يتطابق ما يشوفه الكاشير مع ما يُسجَّل. الأسعار بالدولار (العملة الأساسية) بخانتين عشريتين.
const POS_T = {
  search: { ar: "ابحث بالاسم أو امسح الباركود…", en: "Search by name or scan barcode…", fr: "Rechercher ou scanner le code-barres…" },
  all: { ar: "الكل", en: "All", fr: "Tout" },
  noProducts: { ar: "لا توجد أصناف مطابقة", en: "No matching items", fr: "Aucun article" },
  outOfStock: { ar: "نفد", en: "Out", fr: "Épuisé" },
  inStock: { ar: "متوفر", en: "In stock", fr: "En stock" },
  cartEmpty: { ar: "السلة فارغة — امسح باركود أو اختر صنفًا", en: "Cart is empty — scan a barcode or pick an item", fr: "Panier vide — scannez ou choisissez un article" },
  discount: { ar: "خصم", en: "Discount", fr: "Remise" },
  subtotal: { ar: "المجموع", en: "Subtotal", fr: "Sous-total" },
  invoiceDiscount: { ar: "خصم على الفاتورة", en: "Invoice discount", fr: "Remise facture" },
  total: { ar: "الإجمالي", en: "Total", fr: "Total" },
  customer: { ar: "الزبون (اختياري)", en: "Customer (optional)", fr: "Client (facultatif)" },
  name: { ar: "الاسم", en: "Name", fr: "Nom" },
  phone: { ar: "الهاتف", en: "Phone", fr: "Téléphone" },
  payment: { ar: "الدفع", en: "Payment", fr: "Paiement" },
  addPayment: { ar: "تقسيم الدفع", en: "Split payment", fr: "Fractionner" },
  remaining: { ar: "المتبقي", en: "Remaining", fr: "Reste" },
  received: { ar: "المبلغ المستلم (نقدي)", en: "Cash received", fr: "Espèces reçues" },
  change: { ar: "الباقي للزبون", en: "Change due", fr: "Monnaie à rendre" },
  complete: { ar: "إتمام البيع", en: "Complete sale", fr: "Valider la vente" },
  clear: { ar: "تفريغ السلة", en: "Clear cart", fr: "Vider le panier" },
  saleDone: { ar: "تم البيع بنجاح", en: "Sale completed", fr: "Vente effectuée" },
  invoiceNo: { ar: "رقم الفاتورة", en: "Invoice no.", fr: "N° facture" },
  print: { ar: "طباعة إيصال", en: "Print receipt", fr: "Imprimer le reçu" },
  newSale: { ar: "بيع جديد", en: "New sale", fr: "Nouvelle vente" },
  failed: { ar: "تعذّر إتمام البيع", en: "Could not complete the sale", fr: "Échec de la vente" },
  failedStock: { ar: "المخزون لا يكفي لأحد الأصناف", en: "Not enough stock for an item", fr: "Stock insuffisant pour un article" },
  failedPerm: { ar: "ليس لديك صلاحية نقطة البيع", en: "You don't have POS permission", fr: "Pas d'autorisation caisse" },
  thanks: { ar: "شكرًا لزيارتكم", en: "Thank you for your visit", fr: "Merci de votre visite" },
};

const POS_PAYMENT_METHODS = [
  { id: "cash", icon: Coins, ar: "نقدي", en: "Cash", fr: "Espèces" },
  { id: "card", icon: CreditCard, ar: "بطاقة", en: "Card", fr: "Carte" },
  { id: "bank", icon: Landmark, ar: "تحويل", en: "Transfer", fr: "Virement" },
  { id: "whish", icon: Smartphone, ar: "ويش", en: "Whish", fr: "Whish" },
];

const posRound = (n) => Math.round((Number(n) || 0) * 100) / 100;
const posUsd = (n) => "$" + posRound(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const posEscape = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// يحسب صافي أسعار السلة بنفس خطوات place_pos_order: خصم الصنف أولًا، ثم خصم الفاتورة موزّعًا نسبيًا
function posComputeTotals(lines, invDiscType, invDiscValue) {
  const calc = lines.map((l) => {
    const gross = l.product.price * l.qty;
    const v = Math.max(Number(l.discValue) || 0, 0);
    const disc = l.discType === "percent" ? (gross * Math.min(v, 100)) / 100 : Math.min(v, gross);
    return { gross, disc, net: gross - disc };
  });
  const gross = calc.reduce((s, c) => s + c.gross, 0);
  const subtotal = calc.reduce((s, c) => s + c.net, 0);
  const iv = Math.max(Number(invDiscValue) || 0, 0);
  const invDisc = invDiscType === "percent" ? (subtotal * Math.min(iv, 100)) / 100 : Math.min(iv, subtotal);
  const total = subtotal - invDisc;
  const factor = subtotal > 0 ? total / subtotal : 1;
  return { calc, gross, subtotal, invDisc, total, factor };
}

function AdminPOS({ lang, products, categories, onSale }) {
  const isRTL = lang === "ar";
  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [lines, setLines] = useState([]);
  const [invDiscType, setInvDiscType] = useState("amount");
  const [invDiscValue, setInvDiscValue] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [country, setCountry] = useState("lebanon");
  const [payLines, setPayLines] = useState([{ method: "cash", amount: "" }]);
  const [cashReceived, setCashReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const searchRef = useRef(null);

  const pname = (p) => p.name[lang] || p.name.ar || p.name.en || p.id;
  const lineKey = (l) => l.product.id + "__" + (l.size || "");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => cat === "all" || p.cat === cat)
      .filter(
        (p) =>
          !q ||
          (p.barcode && p.barcode.toLowerCase().includes(q)) ||
          p.id.toLowerCase().includes(q) ||
          Object.values(p.name).some((n) => n && n.toLowerCase().includes(q))
      )
      .slice(0, 60);
  }, [products, query, cat]);

  const addProduct = (p) => {
    if ((p.stock ?? 0) <= 0) return;
    const size = (p.sizes && p.sizes[0]) || null;
    setLines((prev) => {
      const inCart = prev.filter((l) => l.product.id === p.id).reduce((s, l) => s + l.qty, 0);
      if (inCart >= p.stock) return prev;
      const found = prev.find((l) => l.product.id === p.id && l.size === size);
      if (found) return prev.map((l) => (l === found ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { product: p, size, qty: 1, discType: "amount", discValue: "" }];
    });
  };

  const onSearchKey = (e) => {
    if (e.key !== "Enter") return;
    const q = query.trim().toLowerCase();
    if (!q) return;
    const exact = products.find((p) => (p.barcode && p.barcode.toLowerCase() === q) || p.id.toLowerCase() === q);
    const target = exact || (visible.length === 1 ? visible[0] : null);
    if (target) {
      addProduct(target);
      setQuery("");
    }
  };

  const patchLine = (idx, patch) => setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const setQty = (idx, qty) =>
    setLines((prev) => {
      const l = prev[idx];
      const others = prev.filter((x, i) => i !== idx && x.product.id === l.product.id).reduce((s, x) => s + x.qty, 0);
      const max = Math.max(1, (l.product.stock ?? 0) - others);
      return prev.map((x, i) => (i === idx ? { ...x, qty: Math.min(Math.max(1, qty || 1), max) } : x));
    });

  const t = posComputeTotals(lines, invDiscType, invDiscValue);
  const total = posRound(t.total);

  // سطر الدفع الوحيد بدون مبلغ مكتوب = كامل الإجمالي (الحالة الأشيع: دفعة وحدة)
  const effPay = payLines.map((pl) => ({
    method: pl.method,
    amount: payLines.length === 1 && pl.amount === "" ? total : posRound(pl.amount),
  }));
  const paid = posRound(effPay.reduce((s, p) => s + p.amount, 0));
  const remaining = posRound(total - paid);
  const cashDue = posRound(effPay.filter((p) => p.method === "cash").reduce((s, p) => s + p.amount, 0));
  const change = cashReceived !== "" ? posRound(Number(cashReceived) - cashDue) : null;
  const canComplete = lines.length > 0 && Math.abs(remaining) < 0.01 && !busy;

  const reset = () => {
    setLines([]);
    setInvDiscValue("");
    setCustomerName("");
    setCustomerPhone("");
    setPayLines([{ method: "cash", amount: "" }]);
    setCashReceived("");
    setError("");
    setReceipt(null);
    setTimeout(() => searchRef.current && searchRef.current.focus(), 50);
  };

  const complete = async () => {
    if (!canComplete) return;
    setBusy(true);
    setError("");
    const snapshot = { lines, t, effPay, customerName: customerName.trim(), customerPhone: customerPhone.trim(), cashDue, change };
    const res = await onSale({
      country,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items: lines.map((l, i) => ({
        id: l.product.id,
        qty: l.qty,
        size: l.size,
        discType: l.discValue !== "" ? l.discType : null,
        discValue: Number(l.discValue) || 0,
        netPrice: (t.calc[i].net / l.qty) * t.factor,
      })),
      discType: invDiscValue !== "" ? invDiscType : null,
      discValue: Number(invDiscValue) || 0,
      discountTotal: t.gross - t.total,
      payments: effPay,
    });
    setBusy(false);
    if (res.error) {
      const m = res.error;
      setError(m.includes("insufficient stock") ? POS_T.failedStock[lang] : m.includes("forbidden") ? POS_T.failedPerm[lang] : `${POS_T.failed[lang]}: ${m}`);
      return;
    }
    setReceipt({ ...snapshot, invoiceNumber: res.invoiceNumber, date: new Date() });
  };

  const printReceipt = (r) => {
    const rows = r.lines
      .map((l, i) => {
        const unit = (r.t.calc[i].net / l.qty) * r.t.factor;
        return `<tr><td>${posEscape(pname(l.product))}${l.size ? " (" + posEscape(l.size) + ")" : ""}<br><small>${l.qty} × ${posUsd(unit)}</small></td><td class="n">${posUsd(unit * l.qty)}</td></tr>`;
      })
      .join("");
    const payRows = r.effPay
      .filter((p) => p.amount > 0)
      .map((p) => `<tr><td>${posEscape((POS_PAYMENT_METHODS.find((m) => m.id === p.method) || {})[lang] || p.method)}</td><td class="n">${posUsd(p.amount)}</td></tr>`)
      .join("");
    const disc = posRound(r.t.gross - r.t.total);
    const html = `<!doctype html><html dir="${isRTL ? "rtl" : "ltr"}"><head><meta charset="utf-8"><style>
      @page{margin:0} body{font-family:Arial,sans-serif;width:72mm;margin:0 auto;padding:4mm 0;font-size:12px;color:#000}
      h1{text-align:center;font-size:18px;margin:0 0 2px} .c{text-align:center} hr{border:0;border-top:1px dashed #000;margin:6px 0}
      table{width:100%;border-collapse:collapse} td{padding:2px 0;vertical-align:top} .n{text-align:end;white-space:nowrap} small{color:#444}
      .t td{font-weight:bold;font-size:14px}</style></head><body>
      <h1>${posEscape(T.brand[lang])}</h1>
      <div class="c">${posEscape(POS_T.invoiceNo[lang])}: ${posEscape(formatInvoiceNumber(r.invoiceNumber))}<br>${r.date.toLocaleString(localeFor(lang))}</div>
      ${r.customerName ? `<div class="c">${posEscape(r.customerName)} ${posEscape(r.customerPhone)}</div>` : ""}
      <hr><table>${rows}</table><hr>
      <table>${disc > 0 ? `<tr><td>${posEscape(POS_T.discount[lang])}</td><td class="n">-${posUsd(disc)}</td></tr>` : ""}
      <tr class="t"><td>${posEscape(POS_T.total[lang])}</td><td class="n">${posUsd(r.t.total)}</td></tr></table><hr>
      <table>${payRows}${r.change != null && r.change >= 0 && r.cashDue > 0 ? `<tr><td>${posEscape(POS_T.change[lang])}</td><td class="n">${posUsd(r.change)}</td></tr>` : ""}</table>
      <hr><div class="c">${posEscape(POS_T.thanks[lang])}</div></body></html>`;
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);
    frame.contentDocument.open();
    frame.contentDocument.write(html);
    frame.contentDocument.close();
    setTimeout(() => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => frame.remove(), 1500);
    }, 200);
  };

  const smallBtn = (active) => ({
    borderColor: active ? THEME.gold : THEME.surfaceLine,
    background: active ? THEME.gold : "transparent",
    color: active ? "#FFFFFF" : THEME.ivory,
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_400px] items-start">
      {/* العمود الأول: البحث + الأصناف */}
      <div className="min-w-0">
        <div className="relative mb-3">
          <Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3" style={{ color: THEME.ivoryDim }} />
          <input
            ref={searchRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKey}
            placeholder={POS_T.search[lang]}
            className="w-full ps-9 pe-3 py-3 rounded-lg text-sm"
            style={inputStyle}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto mb-3 pb-1">
          {[{ id: "all", label: POS_T.all[lang] }, ...categories.map((c) => ({ id: c.id, label: c.name?.[lang] || c.name?.ar || c.id }))].map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} className="px-3 py-1.5 rounded-lg text-xs border whitespace-nowrap" style={smallBtn(cat === c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="text-sm text-center py-10" style={{ color: THEME.ivoryDim }}>{POS_T.noProducts[lang]}</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {visible.map((p) => {
              const out = (p.stock ?? 0) <= 0;
              const img = (p.thumbnails && p.thumbnails[0]) || (p.images && p.images[0]);
              return (
                <button
                  key={p.id}
                  onClick={() => addProduct(p)}
                  disabled={out}
                  className="dr-card rounded-lg overflow-hidden text-start"
                  style={out ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
                >
                  <div className="aspect-square w-full" style={{ background: THEME.bgSoft }}>
                    {img && <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />}
                  </div>
                  <div className="p-2">
                    <p className="text-xs leading-snug" style={{ color: THEME.ivory }}>{pname(p)}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-sm font-semibold" style={{ color: THEME.goldSoft }}>{posUsd(p.price)}</span>
                      <span className="text-[10px]" style={{ color: out ? THEME.garnet : THEME.ivoryDim }}>
                        {out ? POS_T.outOfStock[lang] : p.madeToOrder ? PRODUCT_FORM_T.supplyOrder[lang] : `${POS_T.inStock[lang]} ${p.stock}`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* العمود الثاني: السلة + الدفع */}
      <div className="dr-card rounded-lg p-4 lg:sticky lg:top-4">
        {lines.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: THEME.ivoryDim }}>{POS_T.cartEmpty[lang]}</p>
        ) : (
          <div className="flex flex-col gap-3 max-h-[42vh] overflow-y-auto mb-3 pe-1">
            {lines.map((l, i) => (
              <div key={lineKey(l)} className="pb-3 border-b" style={{ borderColor: THEME.surfaceLine }}>
                <div className="flex justify-between gap-2">
                  <p className="text-xs flex-1" style={{ color: THEME.ivory }}>{pname(l.product)}</p>
                  <button onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))} aria-label="remove" style={{ color: THEME.ivoryDim }}>
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <div className="flex items-center border rounded-lg" style={{ borderColor: THEME.surfaceLine }}>
                    <button className="px-2 py-1" onClick={() => setQty(i, l.qty - 1)}><Minus size={12} /></button>
                    <input
                      type="number" min="1" value={l.qty}
                      onChange={(e) => setQty(i, parseInt(e.target.value, 10))}
                      className="w-10 text-center text-xs bg-transparent" style={{ color: THEME.ivory }}
                    />
                    <button className="px-2 py-1" onClick={() => setQty(i, l.qty + 1)}><Plus size={12} /></button>
                  </div>
                  {l.product.sizes && l.product.sizes.length > 0 && (
                    <select
                      value={l.size || ""}
                      onChange={(e) => patchLine(i, { size: e.target.value })}
                      className="text-xs px-2 py-1 rounded-lg" style={inputStyle}
                    >
                      {l.product.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                  <div className="flex items-center gap-1 ms-auto">
                    <input
                      type="number" min="0" placeholder={POS_T.discount[lang]} value={l.discValue}
                      onChange={(e) => patchLine(i, { discValue: e.target.value })}
                      className="w-16 text-xs px-2 py-1 rounded-lg" style={inputStyle}
                    />
                    <button
                      onClick={() => patchLine(i, { discType: l.discType === "amount" ? "percent" : "amount" })}
                      className="text-xs px-2 py-1 rounded-lg border" style={smallBtn(false)}
                    >
                      {l.discType === "amount" ? "$" : "%"}
                    </button>
                  </div>
                </div>
                <p className="text-xs mt-2 text-end" style={{ color: THEME.goldSoft }}>
                  {t.calc[i].disc > 0 && <span className="line-through me-2" style={{ color: THEME.ivoryDim }}>{posUsd(t.calc[i].gross)}</span>}
                  {posUsd(t.calc[i].net)}
                </p>
              </div>
            ))}
          </div>
        )}

        {lines.length > 0 && (
          <>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs flex-1" style={{ color: THEME.ivoryDim }}>{POS_T.invoiceDiscount[lang]}</span>
              <input
                type="number" min="0" value={invDiscValue}
                onChange={(e) => setInvDiscValue(e.target.value)}
                className="w-20 text-xs px-2 py-1 rounded-lg" style={inputStyle}
              />
              <button onClick={() => setInvDiscType(invDiscType === "amount" ? "percent" : "amount")} className="text-xs px-2 py-1 rounded-lg border" style={smallBtn(false)}>
                {invDiscType === "amount" ? "$" : "%"}
              </button>
            </div>
            <div className="text-xs flex justify-between mb-1" style={{ color: THEME.ivoryDim }}>
              <span>{POS_T.subtotal[lang]}</span><span>{posUsd(t.gross)}</span>
            </div>
            {t.gross - t.total > 0.004 && (
              <div className="text-xs flex justify-between mb-1" style={{ color: THEME.ivoryDim }}>
                <span>{POS_T.discount[lang]}</span><span>-{posUsd(t.gross - t.total)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold mb-4" style={{ color: THEME.goldSoft }}>
              <span>{POS_T.total[lang]}</span><span>{posUsd(total)}</span>
            </div>

            <details className="mb-3">
              <summary className="text-xs cursor-pointer" style={{ color: THEME.ivoryDim }}>{POS_T.customer[lang]}</summary>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder={POS_T.name[lang]} className="px-2 py-1.5 rounded-lg text-xs" style={inputStyle} />
                <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder={POS_T.phone[lang]} className="px-2 py-1.5 rounded-lg text-xs" style={inputStyle} />
              </div>
              <select value={country} onChange={(e) => setCountry(e.target.value)} className="w-full mt-2 px-2 py-1.5 rounded-lg text-xs" style={inputStyle}>
                {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c[lang]}</option>)}
              </select>
            </details>

            <p className="text-xs mb-2" style={{ color: THEME.ivoryDim }}>{POS_T.payment[lang]}</p>
            <div className="flex flex-col gap-2 mb-2">
              {payLines.map((pl, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex gap-1 flex-1 flex-wrap">
                    {POS_PAYMENT_METHODS.map(({ id, icon: Icon, ...labels }) => (
                      <button
                        key={id}
                        onClick={() => setPayLines((prev) => prev.map((x, j) => (j === i ? { ...x, method: id } : x)))}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs border" style={smallBtn(pl.method === id)}
                      >
                        <Icon size={12} />{labels[lang]}
                      </button>
                    ))}
                  </div>
                  {payLines.length > 1 && (
                    <>
                      <input
                        type="number" min="0" value={pl.amount}
                        onChange={(e) => setPayLines((prev) => prev.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))}
                        className="w-20 text-xs px-2 py-1 rounded-lg" style={inputStyle}
                      />
                      <button onClick={() => setPayLines((prev) => prev.filter((_, j) => j !== i))} style={{ color: THEME.ivoryDim }}><X size={14} /></button>
                    </>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={() =>
                setPayLines((prev) => {
                  // أول تقسيم: نثبّت مبلغ السطر الأول الحالي (الإجمالي) ثم نضيف سطرًا جديدًا بالمتبقي
                  const base = prev.length === 1 && prev[0].amount === "" ? [{ ...prev[0], amount: String(total) }] : prev;
                  return [...base, { method: "card", amount: "" }];
                })
              }
              className="text-xs mb-3 underline" style={{ color: THEME.goldSoft }}
            >
              + {POS_T.addPayment[lang]}
            </button>
            {payLines.length > 1 && Math.abs(remaining) >= 0.01 && (
              <p className="text-xs mb-2" style={{ color: THEME.garnet }}>{POS_T.remaining[lang]}: {posUsd(remaining)}</p>
            )}
            {cashDue > 0 && (
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs flex-1" style={{ color: THEME.ivoryDim }}>{POS_T.received[lang]}</span>
                <input type="number" min="0" value={cashReceived} onChange={(e) => setCashReceived(e.target.value)} className="w-24 text-xs px-2 py-1 rounded-lg" style={inputStyle} />
              </div>
            )}
            {change != null && cashDue > 0 && (
              <p className="text-sm mb-3 text-end" style={{ color: change < 0 ? THEME.garnet : THEME.goldSoft }}>
                {POS_T.change[lang]}: {posUsd(change)}
              </p>
            )}
            {error && <p className="text-xs mb-2" style={{ color: THEME.garnet }}>{error}</p>}
            <button
              onClick={complete} disabled={!canComplete}
              className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
              style={!canComplete ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
            >
              {POS_T.complete[lang]}
            </button>
            <button onClick={reset} className="w-full mt-2 text-xs" style={{ color: THEME.ivoryDim }}>{POS_T.clear[lang]}</button>
          </>
        )}
      </div>

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.6)" }}>
          <div className="dr-card dr-modal rounded-lg max-w-sm w-full p-6 text-center">
            <p className="text-lg mb-1" style={{ color: THEME.goldSoft }}>{POS_T.saleDone[lang]}</p>
            <p className="text-xs mb-1" style={{ color: THEME.ivoryDim }}>{POS_T.invoiceNo[lang]}: {formatInvoiceNumber(receipt.invoiceNumber)}</p>
            <p className="text-2xl font-semibold mb-2" style={{ color: THEME.ivory }}>{posUsd(receipt.t.total)}</p>
            {receipt.change != null && receipt.change >= 0 && receipt.cashDue > 0 && (
              <p className="text-sm mb-3" style={{ color: THEME.goldSoft }}>{POS_T.change[lang]}: {posUsd(receipt.change)}</p>
            )}
            <div className="flex flex-col gap-2 mt-4">
              <button onClick={() => printReceipt(receipt)} className="w-full py-2.5 rounded-lg text-xs uppercase tracking-widest border flex items-center justify-center gap-2" style={{ borderColor: THEME.surfaceLine, color: THEME.ivory }}>
                <Printer size={14} />{POS_T.print[lang]}
              </button>
              <button onClick={reset} className="w-full py-2.5 rounded-lg text-xs uppercase tracking-widest dr-btn-gold">{POS_T.newSale[lang]}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];

const RET = {
  back: { ar: "إرجاع القطعة إلى المخزون", en: "Return this item to stock", fr: "Remettre cet article en stock" },
  sure: { ar: "تأكيد: تعود الكمية إلى المخزون", en: "Confirm: put the quantity back in stock", fr: "Confirmer : remettre la quantité en stock" },
  done: { ar: "عادت إلى المخزون", en: "Back in stock", fr: "Remis en stock" },
  noStock: { ar: "لا يمكن إعادة تفعيل الطلب: المخزون لم يعد يكفي.", en: "Can't reactivate this order: not enough stock left.", fr: "Impossible de réactiver : stock insuffisant." },
};

function orderStatusColor(status) {
  switch (status) {
    case "processing":
    case "shipped":
      return THEME.goldSoft;
    case "delivered":
      return THEME.gold;
    case "cancelled":
      return THEME.garnet;
    default:
      return THEME.ivoryDim;
  }
}

function AdminSales({ lang, orders, products, customers, storeInfo, fmtPrice, onStatusChange, onReturn }) {
  const [filterCountry, setFilterCountry] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [invoiceId, setInvoiceId] = useState(null);
  const invoiceOrder = orders.find((o) => o.id === invoiceId) || null; // النسخة الحية: حالة الإرجاع تتحدث فورًا
  const setInvoiceOrder = (o) => { setInvoiceId(o?.id || null); setReturnStep(null); };
  const [statusErrorId, setStatusErrorId] = useState(null);
  const [returnStep, setReturnStep] = useState(null); // {id, state: ask | busy | fail}

  const rows = orders
    .filter((o) => filterCountry === "all" || o.country === filterCountry)
    .filter((o) => filterStatus === "all" || (o.status || "pending") === filterStatus)
    .slice()
    .reverse();

  const countryLabel = (id) => {
    const c = COUNTRIES.find((c) => c.id === id);
    return c ? c[lang] : id;
  };

  const paymentLabel = (id) => {
    const m = PAYMENT_METHODS.find((m) => m.id === id) || POS_PAYMENT_METHODS.find((m) => m.id === id);
    return m ? m[lang] : id;
  };

  // النصوص بالفاتورة نفسها (PDF) دايمًا إنجليزي بغض النظر عن لغة الواجهة الحالية — راجع الملاحظة
  // بأعلى supabase/functions/_shared/invoiceTemplate.js لسبب هالقرار (محدودية jsPDF مع العربي)
  const countryLabelEn = (id) => COUNTRIES.find((c) => c.id === id)?.en || id;
  const paymentLabelEn = (id) => PAYMENT_METHODS.find((m) => m.id === id)?.en || id;

  const downloadInvoice = async (order) => {
    const customer = customers.find((c) => c.id === order.customerId);
    await downloadInvoicePdf({
      order,
      products,
      storeInfo,
      countryLabel: countryLabelEn(order.country),
      paymentLabel: paymentLabelEn(order.payment),
      statusLabel: T[ORDER_STATUS_LABEL_KEYS[order.status] || "statusPending"].en,
      statusColor: orderStatusColor(order.status),
      customerEmail: customer?.email || null,
    });
  };

  const orderTotal = (order) =>
    order.items.reduce((sum, it) => {
      const product = products.find((p) => p.id === it.id);
      const price = it.price != null ? it.price : product ? product.price : 0;
      return sum + price * it.qty;
    }, 0);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button
          onClick={() => setFilterCountry("all")}
          className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
          style={{
            borderColor: THEME.surfaceLine,
            background: filterCountry === "all" ? THEME.gold : "transparent",
            color: filterCountry === "all" ? "#FFFFFF" : THEME.ivoryDim,
          }}
        >
          {T.allCountries[lang]}
        </button>
        {COUNTRIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilterCountry(c.id)}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{
              borderColor: THEME.surfaceLine,
              background: filterCountry === c.id ? THEME.gold : "transparent",
              color: filterCountry === c.id ? "#FFFFFF" : THEME.ivoryDim,
            }}
          >
            {c[lang]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button
          onClick={() => setFilterStatus("all")}
          className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
          style={{
            borderColor: THEME.surfaceLine,
            background: filterStatus === "all" ? THEME.gold : "transparent",
            color: filterStatus === "all" ? "#FFFFFF" : THEME.ivoryDim,
          }}
        >
          {T.allStatuses[lang]}
        </button>
        {ORDER_STATUSES.map((s) => {
          const color = orderStatusColor(s);
          const active = filterStatus === s;
          return (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
              style={{
                borderColor: active ? color : THEME.surfaceLine,
                background: active ? color : "transparent",
                color: active ? "#FFFFFF" : THEME.ivoryDim,
              }}
            >
              {T[ORDER_STATUS_LABEL_KEYS[s]][lang]}
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-center" style={{ color: THEME.ivoryDim }}>{T.noSalesYet[lang]}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg" style={{ border: `1px solid ${THEME.surfaceLine}` }}>
          <table className="w-full border-collapse" style={{ minWidth: 460, tableLayout: "fixed" }}>
            <thead>
              <tr style={{ background: THEME.bgSoft }}>
                <th className="text-start px-2 py-2 text-[11px]" style={{ color: THEME.ivoryDim, width: 110 }}>{T.orderStatusLabel[lang]}</th>
                <th className="text-start px-2 py-2 text-[11px]" style={{ color: THEME.ivoryDim }}>{T.customerName[lang]}</th>
                <th className="text-start px-2 py-2 text-[11px]" style={{ color: THEME.ivoryDim, width: 65 }}>{T.colTotal[lang]}</th>
                <th className="px-2 py-2" style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((order) => {
                const statusColor = orderStatusColor(order.status);
                return (
                  <tr
                    key={order.id}
                    style={{ background: THEME.surface, borderTop: `1px solid ${THEME.surfaceLine}`, borderInlineStart: `4px solid ${statusColor}` }}
                  >
                    <td className="px-2 py-2 whitespace-nowrap">
                      <select
                        value={order.status || "pending"}
                        onChange={async (e) => {
                          const ok = await onStatusChange(order.id, e.target.value);
                          setStatusErrorId(ok === true ? null : { id: order.id, stock: ok === "stock" });
                        }}
                        className="text-[11px] px-1 py-1 rounded-lg"
                        style={{ background: THEME.bgSoft, border: `1px solid ${statusColor}`, color: statusColor, maxWidth: "100%" }}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s} style={{ background: THEME.surface }}>
                            {T[ORDER_STATUS_LABEL_KEYS[s]][lang]}
                          </option>
                        ))}
                      </select>
                      {statusErrorId?.id === order.id && (
                        <div role="alert" className="text-xs mt-1 whitespace-normal" style={{ color: "#A3271F" }}>{statusErrorId.stock ? RET.noStock[lang] : T.updateFailed[lang]}</div>
                      )}
                    </td>
                    <td className="px-2 py-2 text-[11px]" style={{ color: THEME.ivory }}>
                      {order.customerName || "—"}{order.wholesale && <b style={{ color: THEME.gold }}> · {W.wholesaleOrder[lang]}</b>}
                      {order.customerPhone && <span style={{ color: THEME.ivoryDim }}> · {order.customerPhone}</span>}
                    </td>
                    <td className="px-2 py-2 text-[11px] whitespace-nowrap" style={{ color: THEME.goldSoft }}>{fmtPrice(orderTotal(order))}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <button
                        onClick={() => setInvoiceOrder(order)}
                        className="text-[10px] px-2 py-1 rounded-lg border"
                        style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                      >
                        {T.viewInvoice[lang]}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {invoiceOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={{ background: "rgba(28,28,28,0.55)" }} onClick={() => setInvoiceOrder(null)}>
          <div className="dr-card dr-modal rounded-lg max-w-md w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="dr-no-print flex justify-end mb-2">
              <button onClick={() => setInvoiceOrder(null)}><X size={18} color={THEME.ivoryDim} /></button>
            </div>

            <div className="dr-print-target">
              <div className="text-center mb-5">
                <p style={{ fontFamily: "'Cormorant Garamond', serif", color: THEME.goldSoft, fontSize: "1.3rem" }}>
                  {T.brand[lang]} — {T.invoiceTitle[lang]}
                </p>
                <p className="text-xs mt-1" style={{ color: THEME.goldSoft }}>
                  {formatInvoiceNumber(invoiceOrder.invoiceNumber)}
                </p>
                <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>
                  {T.colOrderId[lang]}: {invoiceOrder.id.replace("S-", "")} · {invoiceOrder.date}
                </p>
                {invoiceOrder.customerName && (
                  <p className="text-sm mt-2" style={{ color: THEME.ivory }}>
                    {T.customerName[lang]}: {invoiceOrder.customerName}
                  </p>
                )}
                {invoiceOrder.customerPhone && (
                  <p className="text-xs mt-0.5" style={{ color: THEME.ivoryDim }}>
                    {T.customerPhone[lang]}: {invoiceOrder.customerPhone}
                  </p>
                )}
                <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>
                  {countryLabel(invoiceOrder.country)}
                  {invoiceOrder.payment ? ` · ${paymentLabel(invoiceOrder.payment)}` : ""}
                </p>
              </div>

              <div className="flex flex-col gap-3 mb-4">
                {invoiceOrder.items.map((it, idx) => {
                  const product = products.find((p) => p.id === it.id);
                  const unitPrice = it.price != null ? it.price : product ? product.price : 0;
                  const visual = lineVisual(product, it);
                  return (
                    <div key={idx} className="flex items-center gap-3" style={{ borderBottom: `1px solid ${THEME.surfaceLine}`, paddingBottom: 8 }}>
                      <div className="w-12 h-12 flex-shrink-0">
                        {visual ? <ProductVisual product={visual} /> : <div className="w-full h-full rounded-full" style={{ background: THEME.bgSoft }} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate" style={{ color: THEME.ivory }}>{product ? product.name[lang] : it.id}</p>
                        {it.variantLabel && <p className="text-sm font-semibold" style={{ color: THEME.gold }}>{it.variantLabel[lang] || it.variantLabel.ar}{it.sku && <span className="text-xs font-normal" style={{ color: THEME.ivoryDim }}> · {V.sku[lang]}: <bdi>{it.sku}</bdi></span>}</p>}
                        <p className="text-xs" style={{ color: THEME.ivoryDim }}>
                          {it.size ? `${it.size} · ` : ""}{T.colQty[lang]}: {it.qty} · {T.unitPrice[lang]}: {fmtPrice(unitPrice)}
                        </p>
                        {it.sizeNote && (
                          <p className="text-xs mt-0.5" style={{ color: THEME.goldSoft }}>
                            {T.sizeRequestNoteLabel[lang]}: {it.sizeNote}
                          </p>
                        )}
                        {it.returnedBy ? <p className="text-xs mt-1" style={{ color: "#256B45" }}>{RET.done[lang]}</p> : it.itemId && invoiceOrder.status !== "cancelled" && (
                          <button type="button" className="dr-no-print text-xs mt-1 underline" disabled={returnStep?.state === "busy"} style={{ color: returnStep?.id === it.itemId ? "#A3271F" : THEME.ivoryDim }}
                            onClick={async () => {
                              if (returnStep?.id !== it.itemId || returnStep.state !== "ask") return setReturnStep({ id: it.itemId, state: "ask" });
                              setReturnStep({ id: it.itemId, state: "busy" });
                              const ok = await onReturn(invoiceOrder.id, it.itemId);
                              setReturnStep(ok ? null : { id: it.itemId, state: "fail" });
                            }}>{returnStep?.id !== it.itemId ? RET.back[lang] : returnStep.state === "fail" ? T.updateFailed[lang] : RET.sure[lang]}</button>
                        )}
                      </div>
                      <span className="text-sm" style={{ color: THEME.ivory }}>{fmtPrice(unitPrice * it.qty)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2" style={{ borderTop: `1px solid ${THEME.surfaceLine}` }}>
                <span className="text-sm" style={{ color: THEME.ivory }}>{T.lineTotal[lang]}</span>
                <span className="text-sm" style={{ color: THEME.goldSoft }}>{fmtPrice(orderTotal(invoiceOrder))}</span>
              </div>
            </div>

            <button
              onClick={() => downloadInvoice(invoiceOrder)}
              className="dr-no-print w-full mt-5 py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
            >
              {T.printInvoice[lang]}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// نافذة "تصميم خاص" على الموقع العام — الزبون يكتب حرف/اسم، يختار المعدن والوزن، ويولّد الذكاء
// الاصطناعي معاينة للتصميم؛ عند "أضف للسلة" بيرجع من الخادم صنف حقيقي (مخفي) جاهز يضاف للسلة
// ويمر بنفس مسار الشراء العادي (بما فيه حساب السعر الآمن من السيرفر عند إتمام الطلب)
function CustomDesignModal({ lang, isRTL, displayFont, metalGramPrices, fmtPrice, onClose, onAdded }) {
  const [text, setText] = useState("");
  const [metalType, setMetalType] = useState("gold");
  const [goldKarat, setGoldKarat] = useState(18);
  const [silverType, setSilverType] = useState("male");
  const [weightGrams, setWeightGrams] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  const previewProduct = {
    saleMethod: "weight",
    metalType,
    goldKarat: metalType === "gold" ? Number(goldKarat) : null,
    silverType: metalType === "silver" ? silverType : null,
    weightGrams: Number(weightGrams) || 0,
  };
  const previewRate = metalGramRateFor(previewProduct, metalGramPrices);
  const previewPrice = computeWeightPrice(previewProduct, metalGramPrices);

  const generate = async () => {
    if (!text.trim()) {
      setError(T.customDesignTextRequired[lang]);
      return;
    }
    if (!(Number(weightGrams) >= 1)) {
      setError(T.weightRequired[lang]);
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const { data, error: fnError } = await supabase.functions.invoke("generate-custom-design", {
        body: {
          text: text.trim(),
          metalType,
          goldKarat: metalType === "gold" ? Number(goldKarat) : null,
          silverType: metalType === "silver" ? silverType : null,
          weightGrams: Number(weightGrams),
        },
      });
      if (fnError || data?.error) {
        let code = data?.error || "failed";
        try { const body = await fnError?.context?.json?.(); if (body?.error) code = body.error; } catch (_) {}
        throw new Error(code);
      }
      setResult(productRowToApp(data.product));
    } catch (err) {
      const code = err?.message;
      setError(
        code === "rate_limited" ? T.customDesignRateLimited[lang]
        : code === "login_required" ? T.customDesignLoginRequired[lang]
        : T.customDesignFailed[lang]
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(28,28,28,0.55)" }} onClick={onClose}>
      <div className="dr-card dr-modal rounded-lg max-w-md w-full p-6 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 style={{ fontFamily: displayFont, color: THEME.goldSoft }}>{T.customDesignTitle[lang]}</h2>
          <button onClick={onClose}><X size={18} color={THEME.ivoryDim} /></button>
        </div>

        {!result ? (
          <>
            <p className="text-xs mb-4" style={{ color: THEME.ivoryDim }}>{T.customDesignIntro[lang]}</p>

            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.customDesignTextLabel[lang]}</label>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={T.customDesignTextPlaceholder[lang]}
              maxLength={40}
              className="w-full px-3 py-2 rounded-lg text-sm mb-3"
              style={inputStyle}
            />

            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.metalTypeLabel[lang]}</label>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <button
                onClick={() => setMetalType("gold")}
                className="px-3 py-2 rounded-lg text-sm border"
                style={{ borderColor: metalType === "gold" ? THEME.gold : THEME.surfaceLine, color: metalType === "gold" ? THEME.goldSoft : THEME.ivoryDim }}
              >
                {T.metalTypeGold[lang]}
              </button>
              <button
                onClick={() => setMetalType("silver")}
                className="px-3 py-2 rounded-lg text-sm border"
                style={{ borderColor: metalType === "silver" ? THEME.gold : THEME.surfaceLine, color: metalType === "silver" ? THEME.goldSoft : THEME.ivoryDim }}
              >
                {T.metalTypeSilver[lang]}
              </button>
            </div>

            {metalType === "gold" ? (
              <div className="mb-3">
                <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.karatLabel[lang]}</label>
                <select value={goldKarat} onChange={(e) => setGoldKarat(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                  {GOLD_KARATS.map((k) => (
                    <option key={k} value={k} style={{ background: THEME.surface }}>{k}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="mb-3">
                <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.silverTypeLabel[lang]}</label>
                <select value={silverType} onChange={(e) => setSilverType(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
                  <option value="male" style={{ background: THEME.surface }}>{T.silverTypeMale[lang]}</option>
                  <option value="female" style={{ background: THEME.surface }}>{T.silverTypeFemale[lang]}</option>
                </select>
              </div>
            )}

            <label className="text-xs block mb-1" style={{ color: THEME.ivoryDim }}>{T.weightGramsLabel[lang]}</label>
            <input
              type="number"
              min="0"
              value={weightGrams}
              onChange={(e) => setWeightGrams(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm mb-3"
              style={inputStyle}
            />

            <p className="text-xs mb-4" style={{ color: THEME.ivoryDim }}>
              {T.computedPriceLabel[lang]}: {previewRate ? fmtPrice(previewPrice) : T.weightPriceMissingRate[lang]}
            </p>

            {error && <p className="text-xs mb-3 text-center" style={{ color: "#E07A7A" }}>{error}</p>}

            <button
              onClick={generate}
              disabled={generating}
              className="w-full py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
              style={{ opacity: generating ? 0.6 : 1 }}
            >
              {generating ? T.generatingDesign[lang] : T.generateDesignBtn[lang]}
            </button>
          </>
        ) : (
          <>
            <div className="w-40 mx-auto rounded-lg overflow-hidden">
              <img src={result.images[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <h3 className="text-center mt-4 text-lg" style={{ fontFamily: displayFont, color: THEME.goldSoft }}>{result.name[lang]}</h3>
            <p className="text-center text-xs mt-1" style={{ color: THEME.ivoryDim }}>
              {result.weightGrams}{T.gramLabelShort[lang]} · {T.perGramLabel[lang]}: {fmtPrice(metalGramRateFor(result, metalGramPrices) || 0)}
            </p>
            <p className="text-center mt-2" style={{ color: THEME.goldSoft }}>{fmtPrice(computeWeightPrice(result, metalGramPrices))}</p>
            <button
              onClick={() => {
                onAdded(result);
                onClose();
              }}
              className="w-full mt-5 py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
            >
              {T.addToCart[lang]}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const ORDER_STATUS_LABEL_KEYS = {
  pending: "statusPending",
  processing: "statusProcessing",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
};

function resizeImageToDataUrl(file, maxDim) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// تقرأ ملف صورة منتج مرّة واحدة وترجّع نسخة "كاملة الدقة" بالإضافة لنسخة مصغّرة (thumbnail) لعرضها
// بالبطاقات/الكاروسيلات. النسخة "الكاملة" تبقى بحجمها الأصلي تمامًا (بدون أي إعادة ترميز، صفر
// فقدان جودة) لو كانت أصلًا أصغر من fullMaxDim — تُصغَّر فقط لو أكبر (كاميرات الهواتف تنتج عادة
// ٤٠٠٠-٦٠٠٠+ بكسل، أكبر بكثير مما يحتاجه حتى التكبير الكامل بالـ Lightbox) بجودة عالية جدًا (٠.٩٢)
// ما بتلاحَظ بالعين المجردة، لكنها تقلّص حجم الملف ووقت الحفظ كثير لصور الكاميرا الكبيرة جدًا —
// هاد بالذات هو سبب بطء الحفظ الملحوظ لصنف فيه عدة صور بدقة كاملة (نفس جذر مشكلة تعطّل الموقع
// السابقة، بس بجهة الكتابة/الحفظ مش القراءة). النسخة المصغّرة تبقى المصدر الأساسي لكل الأماكن
// اللي ما تحتاج جودة كاملة أصلًا.
function readProductImagePair(file, thumbMaxDim = 480, fullMaxDim = 2000) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const raw = reader.result;
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        let full = raw;
        const fullScale = Math.min(1, fullMaxDim / Math.max(img.width, img.height));
        if (fullScale < 1 || raw.length > 550000) { // كبيرة بالأبعاد أو بالحجم (نحو 400 كيلوبايت)
          const fullCanvas = document.createElement("canvas");
          fullCanvas.width = Math.round(img.width * fullScale);
          fullCanvas.height = Math.round(img.height * fullScale);
          const ctx = fullCanvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF"; // صورة PNG بخلفية شفافة تصير سوداء عند الحفظ JPEG
          ctx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);
          ctx.drawImage(img, 0, 0, fullCanvas.width, fullCanvas.height);
          const small = fullCanvas.toDataURL("image/jpeg", 0.88);
          if (fullScale < 1 || small.length < raw.length) full = small;
        }

        const thumbScale = Math.min(1, thumbMaxDim / Math.max(img.width, img.height));
        const tw = Math.round(img.width * thumbScale);
        const th = Math.round(img.height * thumbScale);
        const thumbCanvas = document.createElement("canvas");
        thumbCanvas.width = tw;
        thumbCanvas.height = th;
        thumbCanvas.getContext("2d").drawImage(img, 0, 0, tw, th);

        // لا نرفع ملف الكاميرا الخام: كان نحو 85% من حجم كل رفعة (قرابة 2 ميغا للصورة) ويوقف الحفظ دقائق على إنترنت
        // الهاتف، ولا يراه الزبون. original تبقى فارغة، وعند تعديل صورة تُنقل نسختها الكاملة إليها (applyPhoto)
        resolve({ full, thumbnail: thumbCanvas.toDataURL("image/jpeg", 0.82), original: null });
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

// يرفع صورة واحدة (base64 محلي) إلى Supabase Storage ويرجّع رابطها العام، أو يعيد نفس القيمة
// كما هي لو كانت أصلًا رابط Storage (يعني صورة موجودة من قبل ما تغيّرت بهالحفظة — لا داعي لإعادة
// رفعها). productId لازم يكون معروف مسبقًا (الصنف الجديد ياخذ id فور توليده بدالة submit، قبل
// أي رفع) — راجع خطة الانتقال من base64 داخل قاعدة البيانات إلى Storage حقيقي + CDN
// على إنترنت ضعيف: ملفان معًا فقط، وكل ملف يُعاد حتى ثلاث مرات، وما نجح لا يُرفع ثانية إن أُعيد الحفظ
const uploadedAssets = new Map(); // مجلد المنتج + النوع + محتوى الصورة ← رابطها
const uploadQueue = { free: 2, waiting: [], total: 0, done: 0, listeners: new Set() };
const uploadTick = () => uploadQueue.listeners.forEach((fn) => fn({ total: uploadQueue.total, done: uploadQueue.done }));
async function uploadProductAsset(productId, dataUrl, kind, index) {
  if (!dataUrl || !dataUrl.startsWith("data:")) return dataUrl;
  const key = `${productId}|${kind.split("-")[0]}|${dataUrl}`;
  if (uploadedAssets.has(key)) return uploadedAssets.get(key);
  uploadQueue.total++; uploadTick();
  if (uploadQueue.free > 0) uploadQueue.free--;
  else await new Promise((go) => uploadQueue.waiting.push(go));
  try {
    const blob = await (await fetch(dataUrl)).blob();
    for (let attempt = 1; ; attempt++) {
      const path = `${productId}/${kind}-${index}-${Date.now()}.jpg`;
      let timer;
      const { error } = await Promise.race([
        supabase.storage.from("product-images").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" }),
        new Promise((resolve) => { timer = setTimeout(() => resolve({ error: new Error("upload timeout") }), 90000); }),
      ]).catch((error) => ({ error }));
      clearTimeout(timer);
      if (!error) {
        const url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
        uploadedAssets.set(key, url);
        return url;
      }
      if (attempt === 3) throw error;
      await new Promise((go) => setTimeout(go, attempt * 1500));
    }
  } finally {
    uploadQueue.done++;
    const next = uploadQueue.waiting.shift();
    if (next) next(); else uploadQueue.free++;
    if (uploadQueue.done === uploadQueue.total) uploadQueue.done = uploadQueue.total = 0;
    uploadTick();
  }
}
function useUploadProgress() {
  const [p, setP] = useState({ total: 0, done: 0 });
  useEffect(() => { uploadQueue.listeners.add(setP); return () => { uploadQueue.listeners.delete(setP); }; }, []);
  return p.total ? ` ${p.done}/${p.total}` : "";
}

// يرفع مصفوفة كاملة (images أو thumbnails أو originals) بالتوازي — الترتيب مضمون لأن كل نتيجة
// بترجع لنفس فهرسها الأصلي بغض النظر عن ترتيب اكتمال الرفع (Promise.all يحافظ على ترتيب الإدخال)
// صور كل خيار داخل مجلد المنتج نفسه، ونوع الصورة أول الاسم (api/img.js يمنع ملفات original). خيار بعد خيار حتى لا تنطلق مئات الرفعات معًا
async function uploadVariantRows(productId, variants) {
  const rows = [];
  for (const v of variants) {
    const [images, thumbnails, originals] = await Promise.all([["images", "full"], ["thumbnails", "thumb"], ["originals", "original"]].map(([k, kind]) => uploadProductAssetList(productId, v[k], `${kind}-${v.id}`)));
    rows.push(toRow({ ...v, images, thumbnails, originals }));
  }
  return rows;
}
const readPhotoFiles = async (files, max) => {
  const out = [];
  for (const file of files.slice(0, Math.max(0, max))) { try { out.push(await readProductImagePair(file)); } catch { /* ملف تالف: نتابع البقية */ } }
  return out;
};

async function uploadProductAssetList(productId, dataUrls, kind) {
  return Promise.all((dataUrls || []).map((src, i) => uploadProductAsset(productId, src, kind, i)));
}

// يستخرج مسار الملف داخل الـ bucket من رابط Storage العام — يرجّع null لو الرابط مو من هالـ
// bucket أصلًا (مثلًا صنف قديم لسا ما انتقل بعد ولا يزال يحمل base64)
function storagePathFromUrl(url) {
  if (typeof url !== "string") return null;
  const marker = "/object/public/product-images/";
  const i = url.indexOf(marker);
  return i === -1 ? null : url.slice(i + marker.length);
}

// يحذف مجموعة روابط Storage عامة دفعة وحدة (يتجاهل بصمت أي رابط مو من هالـ bucket، مثل صور
// المنتجات القديمة اللي لسا ما انتقلت) — تُستخدم عند حذف صنف كامل أو عند إزالة صور محدّدة بالتعديل
async function removeProductAssets(urls) {
  const paths = (urls || []).map(storagePathFromUrl).filter(Boolean);
  if (paths.length === 0) return;
  uploadedAssets.forEach((url, key) => { if (urls.includes(url)) uploadedAssets.delete(key); });
  await supabase.storage.from("product-images").remove(paths);
}

function CustomerAccountModal({ lang, session, customerProfile, orders, products, storeInfo, fmtPrice, trader, onClose, onAuthed, onProfileUpdate }) {
  const [view, setView] = useState(session ? "orders" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [avatarError, setAvatarError] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const avatarInputRef = useRef(null);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarError(true);
      return;
    }
    setAvatarLoading(true);
    setAvatarError(false);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      const { error: err } = await supabase
        .from("customers")
        .update({ avatar_url: dataUrl })
        .eq("id", session.user.id);
      if (err) throw err;
      onProfileUpdate({ ...customerProfile, avatar_url: dataUrl });
    } catch {
      setAvatarError(true);
    } finally {
      setAvatarLoading(false);
    }
  };

  const countryLabel = (id) => {
    const c = COUNTRIES.find((c) => c.id === id);
    return c ? c[lang] : id;
  };
  const paymentLabel = (id) => {
    const m = PAYMENT_METHODS.find((m) => m.id === id);
    return m ? m[lang] : id;
  };

  // النصوص بالفاتورة نفسها (PDF) دايمًا إنجليزي بغض النظر عن لغة الواجهة الحالية — راجع الملاحظة
  // بأعلى supabase/functions/_shared/invoiceTemplate.js لسبب هالقرار (محدودية jsPDF مع العربي)
  const countryLabelEn = (id) => COUNTRIES.find((c) => c.id === id)?.en || id;
  const paymentLabelEn = (id) => PAYMENT_METHODS.find((m) => m.id === id)?.en || id;

  const downloadInvoice = async (order) => {
    await downloadInvoicePdf({
      order,
      products,
      storeInfo,
      countryLabel: countryLabelEn(order.country),
      paymentLabel: paymentLabelEn(order.payment),
      statusLabel: T[ORDER_STATUS_LABEL_KEYS[order.status] || "statusPending"].en,
      statusColor: orderStatusColor(order.status),
      customerEmail: customerProfile?.email || null,
    });
  };

  useEffect(() => {
    if (session) setView("orders");
  }, [session]);

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };
  const myOrders = session ? orders.filter((o) => o.customerId === session.user.id).slice().reverse() : [];

  const orderTotal = (order) =>
    order.items.reduce((sum, it) => {
      const product = products.find((p) => p.id === it.id);
      const price = it.price != null ? it.price : product ? product.price : 0;
      return sum + price * it.qty;
    }, 0);

  const handleLogin = async () => {
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (err) { setError(true); return; }
    setPassword("");
  };

  const handleSignup = async () => {
    setLoading(true);
    const { data, error: signUpErr } = await supabase.auth.signUp({ email: email.trim(), password });
    if (signUpErr || !data.user) {
      setLoading(false);
      setError(true);
      return;
    }
    const profile = { id: data.user.id, name: name.trim(), email: email.trim(), phone: phone.trim() };
    const { error: profileErr } = await supabase.from("customers").insert(profile);
    // ربط الطلبات القديمة تلقائيًا بالهاتف معطّل مؤقتًا — كان بيربط أي طلب قديم برقم هاتف
    // يكتبه أي مستخدم بنفسه بدون تحقق فعلي إنه رقمه، ما بيمنع حدا من ادّعاء رقم زبون تاني
    setLoading(false);
    if (profileErr) {
      // فشل إنشاء صف customers بعد نجاح تسجيل الدخول Auth — نسجّل خروج فورًا حتى ما تبقى
      // جلسة فعّالة بدون بروفايل زبون مطابق (كان بيسبب فشل صامت لاحقًا برفع الصورة والطلبات)
      await supabase.auth.signOut();
      setError(true);
      return;
    }
    onAuthed(profile);
    setPassword("");
  };

  const signupDisabled = loading || !email.trim() || !password || !name.trim() || !phone.trim();
  const loginDisabled = loading || !email.trim() || !password;

  return (
    <>
      {!session ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(28,28,28,0.55)" }} onClick={onClose}>
          <div className="dr-card dr-modal rounded-lg max-w-xs w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end mb-1">
              <button onClick={onClose} aria-label={T.close[lang]}><X size={18} color={THEME.ivoryDim} /></button>
            </div>
            <div className="text-center">
              <Lock size={26} color={THEME.gold} className="mx-auto mb-3" />
              <p className="text-sm mb-4" style={{ color: THEME.ivory }}>
                {view === "signup" ? T.customerSignupTitle[lang] : T.customerLoginTitle[lang]}
              </p>
              {view === "signup" && (
                <>
                  <input
                    type="text"
                    placeholder={T.customerNamePlaceholder[lang]}
                    value={name}
                    onChange={(e) => { setName(e.target.value); setError(false); }}
                    className="w-full text-center px-3 py-2 rounded-lg text-sm mb-3"
                    style={inputStyle}
                  />
                  <input
                    type="tel"
                    placeholder={T.customerPhonePlaceholder[lang]}
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value); setError(false); }}
                    className="w-full text-center px-3 py-2 rounded-lg text-sm mb-3"
                    style={inputStyle}
                  />
                </>
              )}
              <input
                type="email"
                autoComplete="username"
                placeholder={T.loginEmail[lang]}
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(false); }}
                className="w-full text-center px-3 py-2 rounded-lg text-sm mb-3"
                style={inputStyle}
              />
              <input
                type="password"
                autoComplete={view === "signup" ? "new-password" : "current-password"}
                placeholder={T.loginPassword[lang]}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(false); }}
                className="w-full text-center px-3 py-2 rounded-lg text-sm mb-3"
                style={inputStyle}
              />
              {error && (
                <p className="text-xs mb-3" style={{ color: "#E07A7A" }}>
                  {view === "signup" ? T.signupError[lang] : T.authError[lang]}
                </p>
              )}
              <button
                onClick={view === "signup" ? handleSignup : handleLogin}
                disabled={view === "signup" ? signupDisabled : loginDisabled}
                className="w-full py-2 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
                style={{ opacity: (view === "signup" ? signupDisabled : loginDisabled) ? 0.6 : 1 }}
              >
                {view === "signup" ? T.signupBtn[lang] : T.login[lang]}
              </button>
              <button
                onClick={() => { setView(view === "signup" ? "login" : "signup"); setError(false); }}
                className="w-full text-xs mt-4 underline"
                style={{ color: THEME.ivoryDim, background: "none" }}
              >
                {view === "signup" ? T.switchToLogin[lang] : T.switchToSignup[lang]}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: THEME.bg }}>
          <div
            className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 sm:px-10 py-4 border-b"
            style={{ background: THEME.bg, borderColor: THEME.surfaceLine }}
          >
            <button
              onClick={onClose}
              className="text-[11px] sm:text-xs px-3 sm:px-4 py-2 rounded-lg border tracking-widest uppercase whitespace-nowrap"
              style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
            >
              {T.backBtn[lang]}
            </button>
            <span style={{ fontFamily: "'Cormorant Garamond', serif", color: THEME.goldSoft, fontSize: "1.2rem" }}>
              {T.myOrdersTitle[lang]}
            </span>
            <button
              onClick={() => { supabase.auth.signOut(); onClose(); }}
              className="text-[11px] sm:text-xs px-3 sm:px-4 py-2 rounded-lg border tracking-widest uppercase whitespace-nowrap"
              style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
            >
              {T.logoutAccount[lang]}
            </button>
          </div>

          <div className="max-w-5xl mx-auto px-5 sm:px-10 py-8">
            <div className="flex flex-col items-center mb-8">
              <button
                onClick={() => avatarInputRef.current?.click()}
                disabled={avatarLoading}
                className="relative w-16 h-16 rounded-full overflow-hidden flex items-center justify-center"
                style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, opacity: avatarLoading ? 0.6 : 1 }}
                aria-label={T.changePhoto[lang]}
              >
                {customerProfile?.avatar_url ? (
                  <img src={customerProfile.avatar_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Users size={26} color={THEME.ivoryDim} />
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <button
                onClick={() => avatarInputRef.current?.click()}
                disabled={avatarLoading}
                className="text-[11px] mt-2 underline"
                style={{ color: THEME.ivoryDim, background: "none" }}
              >
                {T.changePhoto[lang]}
              </button>
              {avatarError && (
                <p className="text-xs mt-1" style={{ color: "#E07A7A" }}>{T.photoUploadFailed[lang]}</p>
              )}
              {trader && <p className="mh-trade" style={{ marginTop: 14 }}><b>{W.account[lang]}</b> {W.accountNote[lang]}</p>}
            </div>

            {myOrders.length === 0 ? (
              <p className="text-sm text-center" style={{ color: THEME.ivoryDim }}>{T.noOrdersYet[lang]}</p>
            ) : (
              <div className="overflow-x-auto rounded-lg" style={{ border: `1px solid ${THEME.surfaceLine}` }}>
                <table className="w-full border-collapse" style={{ minWidth: 320, tableLayout: "fixed" }}>
                  <thead>
                    <tr style={{ background: THEME.bgSoft }}>
                      <th className="text-start px-2 py-2 text-[11px]" style={{ color: THEME.ivoryDim, width: 100 }}>{T.orderStatusLabel[lang]}</th>
                      <th className="text-start px-2 py-2 text-[11px]" style={{ color: THEME.ivoryDim, width: 80 }}>{T.colDate[lang]}</th>
                      <th className="text-start px-2 py-2 text-[11px]" style={{ color: THEME.ivoryDim, width: 65 }}>{T.colTotal[lang]}</th>
                      <th className="px-2 py-2" style={{ width: 80 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {myOrders.map((order) => {
                      const statusColor = orderStatusColor(order.status);
                      return (
                        <tr
                          key={order.id}
                          style={{ background: THEME.surface, borderTop: `1px solid ${THEME.surfaceLine}`, borderInlineStart: `4px solid ${statusColor}` }}
                        >
                          <td className="px-2 py-2 whitespace-nowrap">
                            <span
                              className="text-[10px] px-2 py-1 rounded-lg inline-flex items-center gap-1 w-fit"
                              style={{ background: `${statusColor}22`, color: statusColor, border: `1px solid ${statusColor}55` }}
                            >
                              <span style={{ width: 6, height: 6, borderRadius: "50%", background: statusColor, flexShrink: 0 }} />
                              {T[ORDER_STATUS_LABEL_KEYS[order.status] || "statusPending"][lang]}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-[11px] whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{order.date}</td>
                          <td className="px-2 py-2 text-[11px] whitespace-nowrap" style={{ color: THEME.goldSoft }}>{fmtPrice(orderTotal(order))}</td>
                          <td className="px-2 py-2 whitespace-nowrap">
                            <button
                              onClick={() => setInvoiceOrder(order)}
                              className="text-[10px] px-2 py-1 rounded-lg border"
                              style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                            >
                              {T.viewInvoice[lang]}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {myOrders.length > 0 && (
              <div className="flex justify-center mt-8">
                <button
                  onClick={onClose}
                  className="px-6 py-2 rounded-lg text-xs tracking-widest uppercase border"
                  style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
                >
                  {T.backBtn[lang]}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {invoiceOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={{ background: "rgba(28,28,28,0.55)" }} onClick={() => setInvoiceOrder(null)}>
          <div className="dr-card dr-modal rounded-lg max-w-md w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="dr-no-print flex justify-end mb-2">
              <button onClick={() => setInvoiceOrder(null)}><X size={18} color={THEME.ivoryDim} /></button>
            </div>

            <div className="dr-print-target">
              <div className="text-center mb-5">
                <p style={{ fontFamily: "'Cormorant Garamond', serif", color: THEME.goldSoft, fontSize: "1.3rem" }}>
                  {T.brand[lang]} — {T.invoiceTitle[lang]}
                </p>
                <p className="text-xs mt-1" style={{ color: THEME.goldSoft }}>
                  {formatInvoiceNumber(invoiceOrder.invoiceNumber)}
                </p>
                <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>
                  {T.colOrderId[lang]}: {invoiceOrder.id.replace("S-", "")} · {invoiceOrder.date}
                </p>
                {invoiceOrder.customerName && (
                  <p className="text-sm mt-2" style={{ color: THEME.ivory }}>
                    {T.customerName[lang]}: {invoiceOrder.customerName}
                  </p>
                )}
                {invoiceOrder.customerPhone && (
                  <p className="text-xs mt-0.5" style={{ color: THEME.ivoryDim }}>
                    {T.customerPhone[lang]}: {invoiceOrder.customerPhone}
                  </p>
                )}
                <p className="text-xs mt-1" style={{ color: THEME.ivoryDim }}>
                  {countryLabel(invoiceOrder.country)}
                  {invoiceOrder.payment ? ` · ${paymentLabel(invoiceOrder.payment)}` : ""}
                </p>
                <p className="text-xs mt-1" style={{ color: THEME.goldSoft }}>
                  {T.orderStatusLabel[lang]}: {T[ORDER_STATUS_LABEL_KEYS[invoiceOrder.status] || "statusPending"][lang]}
                </p>
              </div>

              <div className="flex flex-col gap-3 mb-4">
                {invoiceOrder.items.map((it, idx) => {
                  const product = products.find((p) => p.id === it.id);
                  const unitPrice = it.price != null ? it.price : product ? product.price : 0;
                  const visual = lineVisual(product, it);
                  return (
                    <div key={idx} className="flex items-center gap-3" style={{ borderBottom: `1px solid ${THEME.surfaceLine}`, paddingBottom: 8 }}>
                      <div className="w-12 h-12 flex-shrink-0">
                        {visual ? <ProductVisual product={visual} /> : <div className="w-full h-full rounded-full" style={{ background: THEME.bgSoft }} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate" style={{ color: THEME.ivory }}>{product ? product.name[lang] : it.id}</p>
                        {it.variantLabel && <p className="text-sm font-semibold" style={{ color: THEME.gold }}>{it.variantLabel[lang] || it.variantLabel.ar}{it.sku && <span className="text-xs font-normal" style={{ color: THEME.ivoryDim }}> · {V.sku[lang]}: <bdi>{it.sku}</bdi></span>}</p>}
                        <p className="text-xs" style={{ color: THEME.ivoryDim }}>
                          {it.size ? `${it.size} · ` : ""}{T.colQty[lang]}: {it.qty} · {T.unitPrice[lang]}: {fmtPrice(unitPrice)}
                        </p>
                        {it.sizeNote && (
                          <p className="text-xs mt-0.5" style={{ color: THEME.goldSoft }}>
                            {T.sizeRequestNoteLabel[lang]}: {it.sizeNote}
                          </p>
                        )}
                      </div>
                      <span className="text-sm" style={{ color: THEME.ivory }}>{fmtPrice(unitPrice * it.qty)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2" style={{ borderTop: `1px solid ${THEME.surfaceLine}` }}>
                <span className="text-sm" style={{ color: THEME.ivory }}>{T.lineTotal[lang]}</span>
                <span className="text-sm" style={{ color: THEME.goldSoft }}>{fmtPrice(orderTotal(invoiceOrder))}</span>
              </div>
            </div>

            <button
              onClick={() => downloadInvoice(invoiceOrder)}
              className="dr-no-print w-full mt-5 py-3 rounded-lg text-sm tracking-widest uppercase dr-btn-gold"
            >
              {T.printInvoice[lang]}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// admin: جواب الخادم admin_me() — يمرّره admin/main.jsx بعد التحقق، وغير موجود بالمتجر
export default function JewelryStore({ admin, onSignOut }) {
  const [lang, setLang] = useState(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    let saved = null;
    try { saved = localStorage.getItem("mh_lang"); } catch { /* متابعة */ }
    return [fromUrl, saved].find((l) => ["ar", "en", "fr"].includes(l)) || "ar";
  });
  const [currency, setCurrency] = useState(() => {
    // زائر جديد يفتح رابط بلد (?country=congo): عملة ذلك البلد. ومن زار الموقع سابقًا تبقى عملته
    const q = new URLSearchParams(window.location.search), first = COUNTRY_CURRENCY[q.get("country") || q.get("ship")] || "USD";
    try { const c = localStorage.getItem("mh_currency"); return CURRENCIES.some((x) => x.id === c) ? c : first; } catch { return first; }
  });
  useEffect(() => { try { localStorage.setItem("mh_lang", lang); localStorage.setItem("mh_currency", currency); } catch { /* متابعة */ } }, [lang, currency]);
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem("mh_recent_searches") || "[]"); } catch { return []; }
  });
  const [cart, setCart] = useState([]);
  const [selectedCartKeys, setSelectedCartKeys] = useState([]);
  const [customerProfile, setCustomerProfile] = useState(null);
  const [favorites, setFavorites] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("mh_favorites") || "[]")); } catch { return new Set(); }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [reviews, setReviews] = useState([]);
  const [reviewRatingInput, setReviewRatingInput] = useState(0);
  const [reviewCommentInput, setReviewCommentInput] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [checkoutStep, setCheckoutStep] = useState("items"); // items | details
  const placing = useRef(false);
  const [toast, setToast] = useState(null);
  const [storefront, setStorefront] = useState(() => normalizeStorefront(null));
  const [productsReady, setProductsReady] = useState(false);
  const [bestRank, setBestRank] = useState(() => new Map());
  const [recentIds, setRecentIds] = useState(() => { try { return JSON.parse(localStorage.getItem("mh_recent") || "[]"); } catch { return []; } });

  useEffect(() => {
    localStorage.setItem("mh_favorites", JSON.stringify(Array.from(favorites)));
  }, [favorites]);

  const toggleFavorite = (id) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // اللايك: الخادم يحفظ لايكًا واحدًا لكل متصفح على كل صنف، والمتصفح يتذكّر ما أعجبه فقط
  const [likes, setLikes] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("mh_likes") || "[]")); } catch { return new Set(); }
  });
  const [stats, setStats] = useState({});
  const likesBusy = useRef(new Set());
  const loadStats = () => supabase.rpc("product_stats").then(({ data }) => { if (data) setStats(rowsToStats(data)); }, () => {});
  useEffect(() => {
    try { localStorage.setItem("mh_likes", JSON.stringify([...likes])); } catch { /* متابعة */ }
  }, [likes]);
  const toggleLike = async (id) => {
    if (likesBusy.current.has(id)) return;
    likesBusy.current.add(id);
    const on = !likes.has(id);
    const mark = (v) => setLikes((prev) => { const next = new Set(prev); if (v) next.add(id); else next.delete(id); return next; });
    const count = (fn) => setStats((s) => ({ ...s, [id]: { ...statOf(s, id), likes: Math.max(0, fn(statOf(s, id).likes)) } }));
    const step = on ? 1 : -1;
    mark(on); count((n) => n + step);
    const { data } = await supabase.rpc("set_product_like", { p_product_id: id, p_visitor: getOrCreateAnonSessionId(), p_on: on }).then((r) => r, () => ({}));
    if (typeof data === "number") count(() => data);
    else { mark(!on); count((n) => n - step); setToast({ text: K.failed, key: Date.now() }); }
    likesBusy.current.delete(id);
  };

  const submitReview = async (productId) => {
    if (!session) return;
    if (reviewRatingInput < 1) { setReviewError(T.reviewSelectRating[lang]); return; }
    setReviewSubmitting(true);
    setReviewError("");
    const { data, error } = await supabase
      .from("reviews")
      .insert({
        product_id: productId,
        customer_id: session.user.id,
        customer_name: customerName || customerProfile?.name || "",
        rating: reviewRatingInput,
        comment: reviewCommentInput.trim() || null,
      })
      .select()
      .single();
    setReviewSubmitting(false);
    if (error || !data) {
      setReviewError(T.reviewSubmitFailed[lang]);
      return;
    }
    setReviews((prev) => [
      { id: data.id, product_id: data.product_id, customer_name: data.customer_name, rating: data.rating, comment: data.comment, created_at: data.created_at },
      ...prev,
    ]);
    setReviewRatingInput(0);
    setReviewCommentInput("");
  };

  const [payment, setPayment] = useState("card");
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [rawProducts, setRawProducts] = useState([]);
  const [metalGramPrices, setMetalGramPrices] = useState(DEFAULT_METAL_GRAM_PRICES);
  const [heroTitle, setHeroTitle] = useState({ ar: T.heroTitle.ar, en: T.heroTitle.en, fr: T.heroTitle.fr });
  const [storeInfo, setStoreInfo] = useState({ phone: "", address: "" });
  const [marketingPopup, setMarketingPopup] = useState(null);
  const [siteVisitCount, setSiteVisitCount] = useState(null);
  const [invoiceRecipients, setInvoiceRecipients] = useState([]);
  const [customers, setCustomers] = useState([]);
  // أسعار الجملة: يعيدها الخادم لحساب التاجر فقط، وتُمسح فور الخروج
  const [wholesale, setWholesale] = useState(RETAIL_ONLY);
  const [pricesChanged, setPricesChanged] = useState(false);
  // الأصناف "المباعة بالوزن" تُحتسب أسعارها هون تلقائيًا من الأسعار المركزية للجرام —
  // أي تعديل على سعر الجرام ينعكس فورًا على كل مكان بالموقع بيستخدم products.price، بدون لمس كل صنف يدويًا
  const [rawVariants, setRawVariants] = useState([]); // أسماء وخيارات المنتجات متعددة الخيارات
  const priceAll = (prices) => {
    const byProduct = {};
    rawVariants.forEach((v) => (byProduct[v.productId] ||= []).push(v));
    return rawProducts.map((p) => {
      const own = p.saleMethod === "weight" ? { ...p, price: computeWeightPrice(p, metalGramPrices) } : p;
      return p.hasVariants
        ? withVariants(own, byProduct[p.id], { admin: __ADMIN__, prices, weightPrice: (v) => computeWeightPrice(v, metalGramPrices) })
        : withWholesale(own, prices);
    });
  };
  const products = useMemo(() => priceAll(wholesale.prices), [rawProducts, rawVariants, metalGramPrices, wholesale]);
  // تُطلب الخيارات فقط إن وُجد منتج متعدد الخيارات، وقبل عرض المنتجات حتى لا يظهر منتج بلا أسمائه
  const loadProducts = async (query, table) => {
    const { data } = await query;
    if (!data) return false;
    const rows = data.some((r) => r.has_variants) ? (await supabase.from(table).select("*").order("sort_order").limit(5000)).data || [] : [];
    setRawVariants(rows.map(variantRowToApp));
    setRawProducts(data.map(productRowToApp));
    return true;
  };
  const saveVariants = async (productId, rows) => {
    const { data, error } = await supabase.rpc("save_product_variants", { p_product_id: productId, p_variants: rows });
    if (error) return error.message || "failed";
    setRawVariants((prev) => [...prev.filter((v) => v.productId !== productId), ...(data || []).map(variantRowToApp)]);
    return true;
  };
  const [orders, setOrders] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [orderCountry, setOrderCountry] = useState(COUNTRIES[0].id);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerInfoError, setCustomerInfoError] = useState(false);
  const [stockError, setStockError] = useState(false);
  const [countryError, setCountryError] = useState(false);
  const [rateLimitError, setRateLimitError] = useState(false);
  // اختصار أيقونة التطبيق (مثلًا /?tab=pos) يفتح مباشرة على التبويب المطلوب؛ لو المشرف ما عنده
  // صلاحيته، الـ effect تحت بيحوّله تلقائيًا لأول تبويب مسموح
  const [adminTab, setAdminTab] = useState(() => {
    const t = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    return ADMIN_PERMISSION_IDS.includes(t) ? t : "add";
  });
  const [rates, setRates] = useState(DEFAULT_RATES);
  const [metalPrices, setMetalPrices] = useState(DEFAULT_METAL_PRICES);
  const [reps, setReps] = useState(DEFAULT_REPS);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [session, setSession] = useState(null);

  const currentAdminEmail = session?.user?.email || "";
  const isSuperAdmin = __ADMIN__ && admin.owner;
  const myPermissions = !__ADMIN__ ? [] : admin.owner ? ADMIN_PERMISSION_IDS : admin.permissions;

  // تحميل الجلسة الحالية (إن وجدت) ومتابعة تغيّرات تسجيل الدخول
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // تحميل بروفايل الزبون (اسم/هاتف) لتعبئة نموذج الشراء تلقائيًا — فقط على دومين المتجر العام،
  // ما إلها علاقة بجلسات لوحة الإدارة
  useEffect(() => {
    if (IS_ADMIN_DOMAIN || !session) {
      setCustomerProfile(null);
      // تفريغ حقلي الاسم/الهاتف عند تسجيل الخروج — يمنع بقاء بيانات الزبون السابق ظاهرة
      // بنموذج الشراء لو جهاز مشترك دخل عليه زبون تاني بعده مباشرة
      setCustomerName("");
      setCustomerPhone("");
      return;
    }
    supabase
      .from("customers")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setCustomerProfile(data);
      });
  }, [session]);

  const customerId = session?.user?.id;
  useEffect(() => {
    setWholesale(RETAIL_ONLY);
    if (IS_ADMIN_DOMAIN || !customerId) return;
    let off = false;
    supabase.rpc("wholesale_catalog").then(({ data }) => { if (!off && data) setWholesale(data); });
    return () => { off = true; };
  }, [customerId]);

  // تعبئة حقلي الاسم/الهاتف بنموذج الشراء تلقائيًا من بروفايل الزبون (تبقى قابلة للتعديل يدويًا)
  useEffect(() => {
    if (!customerProfile) return;
    setCustomerName(customerProfile.name || "");
    setCustomerPhone(customerProfile.phone || "");
  }, [customerProfile]);

  // إعادة تحميل الطلبات فور تسجيل الدخول/إنشاء الحساب — التحميل الأولي (قبل الدخول) ما بيشمل
  // أي طلبات (RLS)، فلازم نجيبها من جديد هلق حتى تظهر بقسم "طلباتي" فورًا
  useEffect(() => {
    if (IS_ADMIN_DOMAIN) return;
    if (!session) {
      setOrders([]);
      return;
    }
    Promise.all([
      supabase.from("orders").select("*").order("created_at"),
      supabase.from("order_items_customer").select("*"),
    ]).then(([ordersRes, itemsRes]) => {
      if (ordersRes.data && itemsRes.data) {
        const itemsByOrder = {};
        itemsRes.data.forEach((it) => {
          if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
          itemsByOrder[it.order_id].push(it);
        });
        setOrders(ordersRes.data.map((row) => orderRowToApp(row, itemsByOrder[row.id] || [])));
      }
    });
  }, [session]);

  // إعادة تحميل بيانات المنتجات الكاملة (تكلفة/أصناف مخفية) بعد تسجيل دخول المشرف —
  // التحميل الأولي (قبل الدخول) يجيب نسخة عامة مقيّدة الأعمدة فقط عبر عرض "products_public".
  // محصور بدومين الإدارة فقط: بعد إضافة حسابات الزبائن، أي جلسة "authenticated" ما عادت تعني مشرف تلقائيًا
  useEffect(() => {
    if (!IS_ADMIN_DOMAIN || !currentAdminEmail) return;
    loadProducts(supabase.from("products").select("*").order("created_at"), "product_variants");
  }, [currentAdminEmail]);

  // قائمة إيميلات الفواتير حساسة (بيانات إدارية) — تُحمَّل فقط لمشرف مسجّل دخوله على دومين
  // الإدارة، مش جزء من التحميل العام. RLS هي الحارس الحقيقي أصلًا، بس هالشرط يمنع حتى محاولة
  // الطلب من جلسة زبون عادي على المتجر العام
  useEffect(() => {
    if (!IS_ADMIN_DOMAIN || !currentAdminEmail) {
      setInvoiceRecipients([]);
      return;
    }
    supabase
      .from("invoice_recipients")
      .select("*")
      .order("created_at")
      .then(({ data }) => {
        if (data) setInvoiceRecipients(data);
      });
  }, [currentAdminEmail]);

  // قائمة الزبائن المسجّلين (بيانات إدارية) — تُحمَّل فقط لمشرف مسجّل دخوله على دومين الإدارة،
  // مش جزء من التحميل العام. RLS هي الحارس الحقيقي أصلًا، بس هالشرط يمنع حتى محاولة الطلب
  // من جلسة زبون عادي على المتجر العام
  useEffect(() => {
    if (!IS_ADMIN_DOMAIN || !currentAdminEmail) {
      setCustomers([]);
      return;
    }
    supabase
      .from("customers")
      .select("*")
      .order("created_at")
      .then(({ data }) => {
        if (data) setCustomers(data);
      });
  }, [currentAdminEmail]);

  // ينقل التبويب الحالي لأول قسم مسموح فيه إذا كان المشرف مش صاحب صلاحية على التبويب الحالي
  useEffect(() => {
    if (!__ADMIN__) return;
    if (!(adminTab === "designs" ? ["sales", "content"] : [{ marketing: "content", storefront: "content", visitors: "reports" }[adminTab] || adminTab]).some((p) => myPermissions.includes(p))) {
      setAdminTab(myPermissions[0] || "security");
    }
  }, []);

  // تحميل البيانات الأساسية من Supabase عند فتح الموقع
  useEffect(() => {
    const loadData = async () => {
      // نتحقق إذا في جلسة مشرف فعّالة أصلًا قبل ما نقرر أي مصدر منتجات نستخدم — لتفادي حالة
      // سباق (race) بين هالتحميل وتحميل بيانات المشرف الكامل (بالأسفل) لو الاثنين صاروا بنفس اللحظة.
      // محصور بدومين الإدارة: جلسة زبون على المتجر العام ما لازم توصّل أبدًا لعمود cost بجدول المنتجات
      const { data: sessionData } = await supabase.auth.getSession();
      const productsTable = IS_ADMIN_DOMAIN && sessionData?.session ? "products" : "products_public";
      // نفس المنطق: order_items الأساسي فيه عمود cost (تكلفة الجملة) — الزبون/الزائر يقرأ من
      // عرض order_items_customer المقيّد الأعمدة فقط، مش الجدول الأساسي
      const orderItemsTable = IS_ADMIN_DOMAIN && sessionData?.session ? "order_items" : "order_items_customer";

      // صور المنتجات مخزّنة بـ Supabase Storage (روابط خفيفة بالأعمدة، مش base64) — الجلب
      // الأساسي بجيب كل الأعمدة دفعة وحدة بأمان (راجع خطة الانتقال لـ Storage).
      loadProducts(supabase.from(productsTable).select(PRODUCT_COLUMNS(productsTable)).order("created_at"), productsTable === "products" ? "product_variants" : "product_variants_public")
        .catch(() => {}).then(() => setProductsReady(true));

      // صور التصنيفات مخزّنة base64 (~11 ميغابايت) وكانت توقف ظهور الموقع. المتجر يجلب البيانات بدونها
      // ويعرض الصور مصغّرة عبر /api/img؛ لوحة الإدارة تحتاج الصف كاملًا لأنها تعيد حفظه
      const loadCategories = async () => {
        if (IS_ADMIN_DOMAIN) return supabase.from("categories").select("*").order("created_at");
        const [res, withImage] = await Promise.all([
          supabase.from("categories").select("id,name_ar,name_en,name_fr,description_ar,description_en,description_fr,sort_order,active,sale_type,requires_ring_size,requires_bead_count,requires_bead_size,created_at").order("created_at"),
          supabase.from("categories").select("id").not("image", "is", null),
        ]);
        const ids = new Set((withImage.data || []).map((r) => r.id));
        return { data: res.data?.map((r) => ({ ...r, image: ids.has(r.id) ? categoryImage(r.id) : null })) };
      };

      const [ordersRes, itemsRes, repsRes, ratesRes, metalsRes, categoriesRes, gramPricesRes, siteSettingsRes, siteVisitsRes, reviewsRes] = await Promise.all([
        supabase.from("orders").select("*").order("created_at"),
        supabase.from(orderItemsTable).select("*"),
        __ADMIN__ ? supabase.from("reps").select("*").order("id") : { data: null },
        supabase.from("exchange_rates").select("*"),
        supabase.from("metal_prices").select("*").eq("id", 1).maybeSingle(),
        loadCategories(),
        supabase.from("metal_gram_prices").select("*").eq("id", 1).maybeSingle(),
        supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("site_visits").select("count").eq("id", 1).maybeSingle(),
        supabase.from("reviews_public").select("*").order("created_at", { ascending: false }),
      ]);
      if (reviewsRes.data) setReviews(reviewsRes.data);

      // عدّاد الزوار: يزيد مرّة واحدة بس لكل متصفح/جهاز (علامة بالـ localStorage تمنع التكرار
      // عند تحديث الصفحة)، وفقط بالمتجر العام (زيارات لوحة الإدارة ما تُحتسب كزوار)
      if (siteVisitsRes.data) setSiteVisitCount(Number(siteVisitsRes.data.count) || 0);
      if (!IS_ADMIN_DOMAIN) {
        // قسم الزوار بالإدارة: الخادم يحدد البلد، ويحتسب زيارة واحدة كل 30 دقيقة
        supabase.rpc("log_visit", { p_visitor: getOrCreateAnonSessionId() }).then(() => {}, () => {});
        try {
          if (!localStorage.getItem("mh_visit_counted")) {
            localStorage.setItem("mh_visit_counted", "1");
            supabase.rpc("increment_site_visit").then(() => {
              setSiteVisitCount((c) => (c == null ? 1 : c + 1));
            }, () => {});
          }
        } catch {
          // متابعة بصمت إذا كان localStorage غير متاح
        }
      }

      if (gramPricesRes.data) setMetalGramPrices(metalGramPricesRowToApp(gramPricesRes.data));
      if (siteSettingsRes.data) {
        setHeroTitle({
          ar: latinDigits(siteSettingsRes.data.hero_title_ar || T.heroTitle.ar),
          en: siteSettingsRes.data.hero_title_en || T.heroTitle.en,
          fr: siteSettingsRes.data.hero_title_fr || T.heroTitle.fr,
        });
        setStoreInfo({
          phone: siteSettingsRes.data.store_phone || "",
          address: siteSettingsRes.data.store_address || "",
        });
        setMarketingPopup(normalizeMarketingPopup(siteSettingsRes.data.marketing_popup));
        setStorefront(normalizeStorefront(siteSettingsRes.data.storefront));
      }
      if (ordersRes.data && itemsRes.data) {
        const itemsByOrder = {};
        itemsRes.data.forEach((it) => {
          if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
          itemsByOrder[it.order_id].push(it);
        });
        setOrders(ordersRes.data.map((row) => orderRowToApp(row, itemsByOrder[row.id] || [])));
      }
      if (repsRes.data) setReps(repsRes.data.map((r) => r.name));
      if (categoriesRes.data && categoriesRes.data.length) setCategories(categoriesRes.data.map(categoryRowToApp));
      if (ratesRes.data) {
        const map = { USD: 1 };
        ratesRes.data.forEach((r) => { map[r.currency] = Number(r.rate); });
        setRates((prev) => ({ ...prev, ...map }));
      }
      if (metalsRes.data) {
        setMetalPrices({ goldOunce: Number(metalsRes.data.gold_ounce), silverOunce: Number(metalsRes.data.silver_ounce), updatedAt: metalsRes.data.updated_at || null });
      }
      setDataLoading(false);
    };
    loadData();
  }, []);

  // أسعار السوق الحيّة. الحفظ بالقاعدة من جلسة الإدارة فقط (RLS ترفض غيرها أصلًا)
  const market = useMarket({
    source: storefront.ticker.source,
    stored: metalPrices,
    enabled: !dataLoading,
    onLive: (m) => {
      const next = { goldOunce: m.gold, silverOunce: m.silver };
      setMetalPrices({ ...next, updatedAt: m.at });
      if (IS_ADMIN_DOMAIN && currentAdminEmail) saveMetalPricesToDb(next).then(() => {}, () => {});
    },
  });

  const isRTL = lang === "ar";
  const bodyFont = isRTL ? "'IBM Plex Sans Arabic', sans-serif" : "'Manrope', sans-serif";
  const displayFont = bodyFont;
  const brandFont = bodyFont;

  // ── التنقّل: عناوين حقيقية وزر رجوع يعمل (انظر mh/useNav.js) ──
  const nav = useNav({ enabled: !IS_ADMIN_DOMAIN, ready: !dataLoading && productsReady, lang, findProduct: (id) => products.find((p) => p.id === id) });
  const { route, overlay } = nav;
  const category = route.category;
  const filters = useMemo(() => ({ ...EMPTY_FILTERS, ...route.filters }), [route.filters]);
  const shipTo = COUNTRIES.some((c) => c.id === filters.ship) ? filters.ship : "all";
  const country = COUNTRIES.some((c) => c.id === filters.country) ? filters.country : shipTo;
  const selected = route.product ? products.find((p) => p.id === route.product && !p.hidden) || null : null;
  const activeVariant = selected?.variants?.find((v) => v.variantId === route.variant) || (selected?.variants?.length === 1 ? selected.variants[0] : null);
  const overlayIs = (name) => overlay?.name === name;
  const cartOpen = overlayIs("cart"), favoritesOpen = overlayIs("favorites"), customerAuthOpen = overlayIs("account");
  const setOverlayOpen = (name) => (v) => (v ? nav.open(name) : nav.close());
  const setCartOpen = setOverlayOpen("cart"), setFavoritesOpen = setOverlayOpen("favorites"), setCustomerAuthOpen = setOverlayOpen("account");
  const quickViewProduct = overlayIs("quick") ? products.find((p) => p.id === overlay.arg) : null;

  const activeCats = useMemo(() => categories.filter((c) => c.active !== false).slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)), [categories]);
  // كل ما يُعرض خارج المتجر: المتوفر فقط، وضمن بلد الشحن المختار إن وُجد
  const shopList = useMemo(() => products.filter((p) => !p.hidden && p.stock > 0 && (!filters.country || p.countries?.includes(filters.country)) && (shipTo === "all" || productShipsTo(p, shipTo))), [products, shipTo, filters.country]);
  const filterCtx = { category, filters, categories, shipsTo: productShipsTo };
  const filtered = useMemo(() => sortProducts(applyFilters(products, filterCtx), filters.sort, bestRank), [products, category, filters, categories, bestRank]);
  const filterBase = (skip) => applyFilters(products, { ...filterCtx, skip });
  const maxCatalogPrice = useMemo(() => Math.max(5, Math.ceil(products.filter((p) => !p.hidden).reduce((m, p) => Math.max(m, p.price || 0), 0) / 5) * 5), [products]);
  const categoryTree = useMemo(() => {
    const list = applyFilters(products, { category: "all", filters: { ...EMPTY_FILTERS, sold: filters.sold, ship: filters.ship, country: filters.country }, categories, shipsTo: productShipsTo });
    return { total: list.length, cats: activeCats.map((c) => {
      const mine = list.filter((p) => p.cat === c.id);
      return { ...c, count: mine.length, subs: STONES.map((x) => ({ ...x, count: mine.filter((p) => factsOf(p).stone === x).length })).filter((x) => x.count) };
    }) };
  }, [products, activeCats, filters.sold, filters.ship, filters.country]);

  const goHome = () => { if (selected || category !== "all" || route.product || route.page || Object.keys(route.filters).length) nav.go({ category: "all", filters: {} }); else window.scrollTo({ top: 0, behavior: "smooth" }); };
  // بلد الشحن والترتيب يبقيان عند تبديل التصنيف
  const kept = () => Object.fromEntries(["ship", "country", "sort", "sold"].filter((k) => filters[k]).map((k) => [k, filters[k]]));
  const goShop = (cat, extra = {}) => nav.go({ category: cat, filters: { ...kept(), ...extra } }, { scroll: "shop", replace: overlayIs("menu") });
  const pickInShop = (cat, stone) => goShop(cat, stone ? { stone } : {});
  const setFilters = (patch) => { if ("ship" in patch || "country" in patch) { const next = { ...filters, ...patch }; setCurrency(COUNTRY_CURRENCY[next.country || next.ship] || "USD"); } nav.patchFilters(patch); };
  const clearFilters = () => { if (filters.ship || filters.country) setCurrency("USD"); nav.patchFilters({ ...EMPTY_FILTERS, sort: filters.sort }); };
  const goStory = () => nav.go({ page: "story" }, { replace: !!overlay });
  const goSection = (id) => { if (route.product || route.page) nav.go({}, { scroll: id }); else document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); };
  const openStudio = (text = "") => { studioLink.current = null; nav.open("studio", text); };
  // "صمّم اسمك الخاص" من صفحة منتج: طلب تصنيع منفصل عن المخزون، ومعه معلومات الموديل
  const designFrom = (p, text) => { studioLink.current = null; nav.open("studio", { text: text || "", model: `${V.model[lang]}: ${p.name[lang] || p.name.ar}${p.barcode ? ` (${p.barcode})` : ""}` }); };
  // روابط الاستوديو: تصميم مشترك (#design=) أو موافقة على طلب (#review=). تُقرأ مرة واحدة ثم تُحذف من العنوان
  const studioLink = useRef(null), firstHash = useRef(window.location.hash); // التنقّل يعيد كتابة العنوان قبل القراءة
  useEffect(() => {
    if (IS_ADMIN_DOMAIN || dataLoading || !productsReady) return;
    const read = async () => {
      const m = /^#(design|review)=([A-Za-z0-9_-]+)$/.exec(firstHash.current || window.location.hash);
      firstHash.current = "";
      if (!m) return;
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      if (m[1] === "review") { if (/^[0-9a-f-]{36}$/.test(m[2])) nav.open("review", m[2]); return; }
      const design = (await import("./mh/studio/describe")).readShare(m[2]);
      if (design) { studioLink.current = design; nav.open("studio", ""); }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [dataLoading, productsReady]);

  const favoriteProducts = useMemo(
    () => products.filter((p) => favorites.has(p.id)),
    [products, favorites]
  );

  const reviewsByProduct = useMemo(() => {
    const map = {};
    reviews.forEach((r) => {
      if (!map[r.product_id]) map[r.product_id] = [];
      map[r.product_id].push(r);
    });
    return map;
  }, [reviews]);

  const ratingSummary = (productId) => {
    const list = reviewsByProduct[productId];
    if (!list || list.length === 0) return null;
    const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
    return { avg, count: list.length };
  };

  const hasDeliveredOrderFor = (productId) =>
    orders.some((o) => o.status === "delivered" && o.items.some((i) => i.id === productId));

  const [recommendedIds, setRecommendedIds] = useState([]);
  const [trendingIds, setTrendingIds] = useState([]);
  const [viewedIds, setViewedIds] = useState([]);

  // تُجلب مرّة واحدة فقط بعد ما تخلص البيانات الأساسية بالتحميل (ما توقف أول عرض للصفحة)، ومش
  // بتتكرر كل ما يتغيّر سعر الجرام — إعادة حساب السعر عند تغيّره تصير محليًا بـ applyLivePrice تحت
  useEffect(() => {
    if (dataLoading || IS_ADMIN_DOMAIN) return;
    const sessionId = getOrCreateAnonSessionId();
    loadStats();
    supabase.rpc("get_recommended_products", { p_session_id: sessionId, p_limit: 10 })
      .then(({ data }) => setRecommendedIds((data || []).map((r) => r.id)), () => {});
    supabase.rpc("get_trending_products", { p_limit: 10 })
      .then(({ data }) => setTrendingIds((data || []).map((r) => r.id)), () => {});
    supabase.rpc("get_recently_viewed", { p_session_id: sessionId, p_limit: 10 })
      .then(({ data }) => setViewedIds((data || []).map((r) => r.id)), () => {});
    // الأكثر مبيعًا من الطلبات الفعلية (part21). قبل إضافة الدالة لا يظهر القسم ولا الشارة
    supabase.rpc("get_best_sellers", { p_limit: 10 })
      .then(({ data }) => setBestRank(new Map((data || []).map((r) => [r.product_id, Number(r.sold)]))), () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataLoading]);

  const byIds = (ids) => [...new Set(ids)].map((id) => shopList.find((p) => p.id === id)).filter(Boolean);
  const bestIds = useMemo(() => new Set(bestRank.keys()), [bestRank]);

  // تسجيل مشاهدة صنف مرّة واحدة فقط لكل جلسة تصفح، لتفادي تضخيم العداد بفتح نفس الصنف عدة مرات
  const trackView = (productId) => {
    try {
      const key = `mv_${productId}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // متابعة بصمت إذا كان sessionStorage غير متاح (وضع تصفح خاص مثلاً)
    }
    // ملاحظة: builder الاستعلام هون بيطبّق .then() بس (thenable)، مش .catch() مباشرة — لازم .then()
    // أول شي حتى يرجّع Promise حقيقي فيه .catch()، وإلا بيرمي TypeError متزامن قبل ما الطلب ينبعت أصلًا
    supabase.rpc("increment_product_view", { p_id: productId }).then(() => {}, () => {});
    supabase
      .rpc("track_product_view", { p_product_id: productId, p_session_id: getOrCreateAnonSessionId() })
      .then(loadStats, () => {});
  };

  // الصنف الحي لسطر السلة: الخيار نفسه للمنتج متعدد الخيارات، و null إن حُذف أو عُطّل أو تغيّر نوع المنتج
  const findLive = (item, list = products) => {
    const p = list.find((x) => x.id === item.id);
    if (!p) return null;
    if (item.variantId) return p.variants?.find((v) => v.variantId === item.variantId) || null;
    return p.hasVariants ? null : p;
  };
  const openProduct = (product, variant) => nav.go({ product: product.id, variant: typeof variant === "string" ? variant : product.variantId || null }, { replace: overlayIs("quick") });
  useEffect(() => {
    if (!selected) return;
    trackView(selected.id);
    setReviewError("");
    setRecentIds((prev) => {
      const next = [selected.id, ...prev.filter((x) => x !== selected.id)].slice(0, 12);
      try { localStorage.setItem("mh_recent", JSON.stringify(next)); } catch { /* متابعة */ }
      return next;
    });
  }, [selected?.id]);
  const seoCategory = category !== "all" && !route.product ? categories.find((c) => c.id === category) || null : null;
  useEffect(() => { if (!dataLoading && productsReady) applySeo({ lang, product: selected, category: seoCategory, story: route.page === "story", admin: IS_ADMIN_DOMAIN }); }, [route.page, lang, selected?.id, seoCategory?.id, dataLoading, productsReady]);

  // السلة تبقى بعد إغلاق الصفحة: نحفظ المعرّف والكمية، والسعر يُقرأ دائمًا من الكتالوج الحي
  const cartLoaded = useRef(false);
  useEffect(() => {
    if (IS_ADMIN_DOMAIN || !productsReady || cartLoaded.current) return;
    cartLoaded.current = true;
    try {
      const saved = JSON.parse(localStorage.getItem("mh_cart") || "[]");
      const own = saved.filter((i) => i.custom && !products.some((p) => p.id === i.id)).map((i) => i.custom);
      if (own.length) setRawProducts((prev) => [...prev, ...own]);
      const items = saved.map((i) => { const p = findLive(i) || i.custom; return p && p.stock > 0 ? { ...p, size: i.size ?? null, sizeNote: i.sizeNote || null, qty: Math.max(1, Math.min(Number(i.qty) || 1, p.stock)) } : null; }).filter(Boolean);
      if (items.length) setCart((prev) => (prev.length ? prev : items));
    } catch { /* سلة محفوظة تالفة: نبدأ فارغة */ }
  }, [productsReady]);
  useEffect(() => {
    if (IS_ADMIN_DOMAIN || !cartLoaded.current) return;
    try { localStorage.setItem("mh_cart", JSON.stringify(cart.map((i) => ({ id: i.id, variantId: i.variantId, size: i.size, qty: i.qty, sizeNote: i.sizeNote, custom: i.hidden ? { ...i, qty: undefined } : undefined })))); } catch { /* متابعة */ }
  }, [cart]);
  useEffect(() => { if (!cartOpen || cart.length === 0) setCheckoutStep("items"); }, [cartOpen, cart.length]);
  useEffect(() => { setToast(null); }, [overlay?.name, route.product]); // لا يغطي زرًا داخل نافذة فُتحت بعده
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3200); return () => clearTimeout(id); }, [toast]);

  // بحث محفوظ محليًا فقط (localStorage)، بدون أي جدول/استعلام جديد بالخلفية
  const commitSearch = (q) => {
    const query = q.trim();
    if (!query) return;
    setRecentSearches((prev) => {
      const next = [query, ...prev.filter((s) => s.toLowerCase() !== query.toLowerCase())].slice(0, 6);
      try { localStorage.setItem("mh_recent_searches", JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const clearRecentSearches = () => {
    setRecentSearches([]);
    try { localStorage.removeItem("mh_recent_searches"); } catch {}
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  // تُبقي عناصر السلة المحدَّدة متزامنة: عناصر جديدة تُحدَّد تلقائيًا، والمحذوفة تُزال من التحديد
  useEffect(() => {
    setSelectedCartKeys((prev) => {
      const keys = cart.map(cartKey);
      const kept = prev.filter((k) => keys.includes(k));
      const added = keys.filter((k) => !prev.includes(k));
      return [...kept, ...added];
    });
  }, [cart]);

  const toggleCartItem = (key) =>
    setSelectedCartKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const toggleSelectAllCartItems = () =>
    setSelectedCartKeys((prev) => (prev.length === cart.length ? [] : cart.map(cartKey)));

  // يرجّع أحدث نسخة من الصنف (السعر خصوصًا) من الحالة الحيّة بدل النسخة المجمّدة وقت الإضافة للسلة —
  // ضروري لأصناف "البيع بالوزن" اللي سعرها بيتغيّر مع سعر الغرام حتى بعد ما تنضاف للسلة
  const liveProduct = (item) => findLive(item) || item;

  const selectedCart = cart.filter((i) => selectedCartKeys.includes(cartKey(i)));
  const subtotal = selectedCart.reduce((s, i) => s + i.qty * liveProduct(i).price, 0);

  // بلدان الشحن المتوفرة فعليًا لكل القطع المحدَّدة للشراء حاليًا
  const orderCountryOptions = COUNTRIES.filter((c) =>
    selectedCart.every((i) => productShipsTo(liveProduct(i), c.id))
  );

  useEffect(() => {
    if (orderCountryOptions.length && !orderCountryOptions.some((c) => c.id === orderCountry)) {
      setOrderCountry(orderCountryOptions[0].id);
    }
  }, [cart, selectedCartKeys.join(","), orderCountryOptions.map((c) => c.id).join(",")]);

  const fmtPrice = (usd, exact) => {
    const cur = CURRENCIES.find((c) => c.id === currency) || CURRENCIES[0];
    const rate = rates[cur.id] ?? 1;
    // أسعار الجملة تُضرب بالكميات: التاجر ولوحة الإدارة يريان السنتات بالدولار بدل التقريب
    const cents = (exact || IS_ADMIN_DOMAIN || wholesale.member) && cur.id === "USD" ? 100 : 1;
    const val = Math.round(usd * rate * cents) / cents;
    return `${val.toLocaleString(localeFor(lang))} ${cur.symbol}`;
  };

  const addToCart = (product, size, qty = 1, sizeNote = "") => {
    if (product.hasVariants && !product.variantId) { openProduct(product); return false; } // لا شراء قبل اختيار الاسم
    const same = (i) => i.id === product.id && (i.variantId || null) === (product.variantId || null);
    const finalSize = size || (product.sizes && product.sizes[0]) || null;
    const finalSizeNote = sizeNote.trim() || null;
    const inCart = cart.filter(same).reduce((n, i) => n + i.qty, 0);
    const room = (product.stock ?? 0) > inCart;
    setToast({ ok: room, key: Date.now() });
    if (!room) return false;
    setCart((prev) => {
      const alreadyInCart = prev.filter(same).reduce((s, i) => s + i.qty, 0);
      const available = Math.max(0, (product.stock ?? 0) - alreadyInCart);
      const addQty = Math.min(qty, available);
      if (addQty <= 0) return prev;
      const found = prev.find((i) => same(i) && i.size === finalSize);
      if (found) return prev.map((i) => (same(i) && i.size === finalSize ? { ...i, qty: i.qty + addQty, sizeNote: finalSizeNote || i.sizeNote } : i));
      return [...prev, { ...product, size: finalSize, qty: addQty, sizeNote: finalSizeNote }];
    });
    return true;
  };

  if (__ADMIN__) {
    return (
      <div dir={isRTL ? "rtl" : "ltr"} lang={lang} style={{ background: THEME.bg, color: THEME.ivory, fontFamily: bodyFont, minHeight: "100vh" }}>
        <style>{`
          * { box-sizing: border-box; }
          .dr-btn-gold { background: ${THEME.gold}; color: #FFFFFF; border: 1px solid ${THEME.gold}; }
          .dr-btn-gold:hover { background: ${THEME.goldSoft}; border-color: ${THEME.goldSoft}; }
          .dr-card { background: ${THEME.surface}; border: 1px solid ${THEME.surfaceLine}; }
          .dr-modal { box-shadow: 0 20px 60px rgba(28,28,28,0.22); }
          @media print {
            body * { visibility: hidden; }
            .dr-print-target, .dr-print-target * { visibility: visible; }
            .dr-print-target { position: absolute; inset: 0; width: 100%; background: #fff !important; color: #000 !important; padding: 20px; }
            .dr-print-target * { background: #fff !important; color: #000 !important; border-color: #999 !important; }
            .dr-no-print { display: none !important; }
          }
          ${WELCOME_POPUP_CSS}
        `}</style>
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-10 py-4 sm:py-5 border-b" style={{ borderColor: THEME.surfaceLine }}>
          <div className="flex items-center gap-3 min-w-0">
            <img src="/brand/logo.webp" alt={T.brand[lang]} className="h-9 sm:h-12 w-auto object-contain flex-shrink-0" />
            <span className="truncate" style={{ fontFamily: brandFont, color: THEME.goldSoft, fontSize: "1.15rem" }}>
              {T.brand[lang]} — {T.admin[lang]}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { window.location.href = "https://machhadjewelry.com"; }}
              className="text-[11px] sm:text-xs px-3 sm:px-4 py-2 rounded-lg border tracking-widest uppercase whitespace-nowrap"
              style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
            >
              {T.backToStore[lang]}
            </button>
            <button
              onClick={onSignOut}
              className="text-[11px] sm:text-xs px-3 sm:px-4 py-2 rounded-lg border tracking-widest uppercase whitespace-nowrap"
              style={{ borderColor: THEME.surfaceLine, color: THEME.ivoryDim }}
            >
              {T.logout[lang]}
            </button>
          </div>
        </header>
        <div className="px-5 sm:px-10 py-8 flex flex-col sm:flex-row gap-4 sm:gap-6">
          <div
            className="flex flex-row sm:flex-col gap-2 overflow-x-auto sm:overflow-x-visible sm:w-56 flex-shrink-0"
            style={{ scrollbarWidth: "thin", WebkitOverflowScrolling: "touch" }}
          >
            {[
              { id: "add", label: T.tabAddProduct[lang], Icon: Plus },
              { id: "manage", label: T.tabManageProducts[lang], Icon: Package },
              { id: "sales", label: T.tabSales[lang], Icon: ShoppingBag },
              { id: "reports", label: T.tabReports[lang], Icon: BarChart3 },
              { id: "visitors", perm: "reports", label: STORE_TABS.visitors[lang], Icon: Globe },
              { id: "rates", label: T.tabRates[lang], Icon: Coins },
              { id: "inventory", label: T.tabInventory[lang], Icon: Boxes },
              { id: "metals", label: T.tabMetalPrices[lang], Icon: Landmark },
              { id: "metalRates", label: T.tabGoldSilverRates[lang], Icon: Gem },
              { id: "reps", label: T.tabReps[lang], Icon: Users },
              { id: "categories", label: T.tabCategories[lang], Icon: Tag },
              { id: "content", label: T.tabSiteContent[lang], Icon: Type },
              { id: "marketing", perm: "content", label: POPUP_ADMIN_T.tab[lang], Icon: Gift },
              { id: "storefront", perm: "content", label: STORE_TABS.storefront[lang], Icon: LayoutGrid },
              { id: "designs", any: ["sales", "content"], label: STORE_TABS.designs[lang], Icon: Sparkles },
              { id: "invoices", label: T.tabInvoiceRecipients[lang], Icon: Mail },
              { id: "customers", label: T.tabCustomers[lang], Icon: Contact },
              { id: "pos", label: T.tabPos[lang], Icon: Store },
            ]
              .filter((t) => (t.any || [t.perm || t.id]).some((p) => myPermissions.includes(p)))
              .concat(isSuperAdmin ? [{ id: "admins", label: T.tabAdmins[lang], Icon: Shield }] : [])
              .concat({ id: "security", label: SECURITY_TAB[lang], Icon: Lock })
              .map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setAdminTab(id)}
                className="flex-shrink-0 sm:flex-shrink sm:w-full flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs tracking-wide uppercase border whitespace-nowrap sm:justify-start"
                style={{
                  borderColor: THEME.surfaceLine,
                  background: adminTab === id ? THEME.gold : "transparent",
                  color: adminTab === id ? "#FFFFFF" : THEME.ivory,
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
          <div className="flex-1 min-w-0">
          {adminTab === "add" && (
            <AdminAddProduct
              lang={lang}
              canVary={rawProducts.some((p) => p.hasVariants !== undefined)}
              onSave={async (p, variantRows) => {
                // محاولة ثانية بعد فشل حفظ الخيارات: المنتج موجود، فنكمل خياراته فقط
                if (!rawProducts.some((x) => x.id === p.id)) {
                const { error } = await supabase.from("products").insert(productAppToRow(p));
                if (error) return false;
                setRawProducts((prev) => [...prev, { hasVariants: prev.some((x) => x.hasVariants !== undefined) ? false : undefined, variantOptions: [], ...p, aiEdited: prev.some((x) => x.aiEdited !== undefined) ? false : undefined }]);
                }
                return variantRows ? saveVariants(p.id, variantRows) : true;
              }}
              reps={reps}
              products={products}
              categories={categories}
              metalGramPrices={metalGramPrices}
            />
          )}
          {adminTab === "manage" && (
            <AdminManageProducts
              lang={lang}
              products={products}
              fmtPrice={fmtPrice}
              metalGramPrices={metalGramPrices}
              onDelete={async (id) => {
                const { error } = await supabase.from("products").delete().eq("id", id);
                if (error) return false;
                setRawProducts((prev) => prev.filter((p) => p.id !== id));
                // تنظيف Storage بعد نجاح حذف الصف مباشرة — list() بادئة معرّف الصنف بترجع كل
                // ملفاته (thumb/full/original) بغض النظر عن عددها، بدون داعي لمعرفة الروابط نفسها
                const { data: files } = await supabase.storage.from("product-images").list(id, { limit: 1000 });
                if (files && files.length > 0) {
                  await supabase.storage.from("product-images").remove(files.map((f) => `${id}/${f.name}`));
                }
                return true;
              }}
              onToggleHide={async (id) => {
                const target = products.find((p) => p.id === id);
                if (!target) return false;
                const { error } = await supabase.from("products").update({ hidden: !target.hidden }).eq("id", id);
                if (error) return false;
                setRawProducts((prev) => prev.map((p) => (p.id === id ? { ...p, hidden: !p.hidden } : p)));
                return true;
              }}
              onEdit={async (updated, variantRows) => {
                const { error } = await supabase.from("products").update(productAppToRow(updated)).eq("id", updated.id);
                if (error) return /barcode_taken/.test(error.message) ? error.message : false;
                setRawProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                return variantRows ? saveVariants(updated.id, variantRows) : true;
              }}
              reps={reps}
              categories={categories}
            />
          )}
          {adminTab === "sales" && (
            <AdminSales
              lang={lang}
              orders={orders}
              products={products}
              customers={customers}
              storeInfo={storeInfo}
              fmtPrice={fmtPrice}
              onStatusChange={async (orderId, status) => {
                const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
                if (error) return /insufficient stock/.test(error.message) ? "stock" : false;
                const flip = (it) => (status === "cancelled" ? it.returnedBy || "cancel" : it.returnedBy === "cancel" ? null : it.returnedBy);
                const was = orders.find((o) => o.id === orderId)?.status;
                setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status, items: (o.status === "cancelled") === (status === "cancelled") ? o.items : o.items.map((it) => ({ ...it, returnedBy: flip(it) })) } : o)));
                if ((was === "cancelled") !== (status === "cancelled")) loadProducts(supabase.from("products").select("*").order("created_at"), "product_variants"); // المخزون تغيّر على الخادم
                return true;
              }}
              onReturn={async (orderId, itemId) => {
                const { data, error } = await supabase.rpc("return_order_item", { p_item: itemId });
                if (error || !data) return false;
                setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, items: o.items.map((it) => (it.itemId === itemId ? { ...it, returnedBy: "item" } : it)) } : o)));
                loadProducts(supabase.from("products").select("*").order("created_at"), "product_variants");
                return true;
              }}
            />
          )}
          {adminTab === "reports" && (
            <React.Suspense fallback={null}><AdminReports lang={lang} orders={orders} products={products} fmtPrice={fmtPrice} /></React.Suspense>
          )}
          {adminTab === "rates" && (
            <AdminExchangeRates lang={lang} rates={rates} setRates={setRates} />
          )}
          {adminTab === "inventory" && (
            <AdminInventory lang={lang} products={products} rates={rates} />
          )}
          {adminTab === "metals" && (
            <AdminMetalPrices lang={lang} metalPrices={metalPrices} setMetalPrices={setMetalPrices} />
          )}
          {adminTab === "metalRates" && (
            <AdminGoldSilverRates lang={lang} metalGramPrices={metalGramPrices} setMetalGramPrices={setMetalGramPrices} />
          )}
          {adminTab === "reps" && (
            <AdminReps lang={lang} reps={reps} setReps={setReps} />
          )}
          {adminTab === "categories" && (
            <AdminCategories lang={lang} categories={categories} setCategories={setCategories} products={products} />
          )}
          {adminTab === "marketing" && marketingPopup && (
            <AdminMarketingPopup lang={lang} config={marketingPopup} onSaved={setMarketingPopup} fmtPrice={fmtPrice} />
          )}
          {(adminTab === "storefront" || adminTab === "designs") && (
            <React.Suspense fallback={null}>
              {dataLoading ? null : adminTab === "designs" ? <AdminStudio lang={lang} config={storefront.studio} onSaved={setStorefront} normalize={normalizeStorefront} canEdit={myPermissions.includes("content")} canRequests={myPermissions.includes("sales")} /> : <AdminStorefront lang={lang} config={storefront} onSaved={setStorefront} products={products} />}
            </React.Suspense>
          )}
          {adminTab === "visitors" && (
            <React.Suspense fallback={null}><AdminVisitors lang={lang} /></React.Suspense>
          )}
          {adminTab === "content" && (
            <AdminSiteContent lang={lang} heroTitle={heroTitle} setHeroTitle={setHeroTitle} storeInfo={storeInfo} setStoreInfo={setStoreInfo} />
          )}
          {adminTab === "invoices" && (
            <AdminInvoiceRecipients lang={lang} invoiceRecipients={invoiceRecipients} setInvoiceRecipients={setInvoiceRecipients} />
          )}
          {adminTab === "customers" && (
            <AdminCustomers lang={lang} customers={customers} orders={orders} fmtPrice={fmtPrice} canEdit={isSuperAdmin} />
          )}
          {adminTab === "pos" && (
            <AdminPOS
              lang={lang}
              products={products}
              categories={categories}
              onSale={async (sale) => {
                const id = "P-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
                const { data: invoiceNumber, error } = await supabase.rpc("place_pos_order", {
                  p_id: id,
                  p_country: sale.country,
                  p_customer_name: sale.customerName,
                  p_customer_phone: sale.customerPhone,
                  p_items: sale.items.map((i) => ({ id: i.id, qty: i.qty, size: i.size, disc_type: i.discType, disc_value: i.discValue })),
                  p_discount_type: sale.discType,
                  p_discount_value: sale.discValue,
                  p_payments: sale.payments,
                });
                if (error) return { error: error.message || "error" };
                setRawProducts((prev) =>
                  prev.map((p) => {
                    const sold = sale.items.filter((i) => i.id === p.id).reduce((s, i) => s + i.qty, 0);
                    return sold ? { ...p, stock: Math.max(0, p.stock - sold) } : p;
                  })
                );
                setOrders((prev) => [
                  ...prev,
                  {
                    id,
                    invoiceNumber: invoiceNumber ?? null,
                    date: new Date().toISOString().slice(0, 10),
                    createdAt: new Date().toISOString(),
                    country: sale.country,
                    payment: sale.payments.length > 1 ? "split" : sale.payments[0].method,
                    customerName: sale.customerName,
                    customerPhone: sale.customerPhone,
                    customerId: null,
                    status: "delivered",
                    source: "pos",
                    discount: sale.discountTotal,
                    payments: sale.payments,
                    items: sale.items.map((i) => {
                      const prod = products.find((p) => p.id === i.id);
                      return { id: i.id, qty: i.qty, size: i.size, sizeNote: "", price: i.netPrice, cost: prod?.cost || 0, rep: prod?.rep || "" };
                    }),
                  },
                ]);
                return { invoiceNumber };
              }}
            />
          )}
          {adminTab === "admins" && isSuperAdmin && <AdminUsers lang={lang} />}
          {adminTab === "security" && <React.Suspense fallback={null}><AdminSecurity lang={lang} /></React.Suspense>}
          </div>
        </div>
      </div>
    );
  }

  const renderReviews = () => (
                  <div>
                    {(() => {
                      const list = reviewsByProduct[selected.id] || [];
                      const summary = ratingSummary(selected.id);
                      return (
                        <>
                          {summary && (
                            <div className="flex items-center gap-2 mb-5">
                              <StarRating value={summary.avg} size={15} />
                              <span className="text-[14px]" style={{ color: THEME.ivoryDim }}>
                                {summary.avg.toFixed(1)} ({summary.count})
                              </span>
                            </div>
                          )}
                          {list.length === 0 ? (
                            <p className="text-[14px] mb-5" style={{ color: THEME.ivoryDim }}>{T.noReviewsYet[lang]}</p>
                          ) : (
                            <div className="flex flex-col gap-4 mb-6 ">
                              {list.map((r) => (
                                <div key={r.id} className="pb-3 border-b" style={{ borderColor: THEME.surfaceLine }}>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[14px]" style={{ color: THEME.ivory }}>{r.customer_name}</span>
                                    <StarRating value={r.rating} size={11} />
                                  </div>
                                  {r.comment && <p className="text-[14px] mt-1.5" style={{ color: THEME.ivoryDim }}>{r.comment}</p>}
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {(() => {
                      if (!session) return null;
                      const myCustomerId = session.user.id;
                      const alreadyReviewed = (reviewsByProduct[selected.id] || []).some((r) => r.customer_id === myCustomerId);
                      if (alreadyReviewed) {
                        return <p className="text-[14px]" style={{ color: THEME.goldSoft }}>{T.alreadyReviewed[lang]}</p>;
                      }
                      if (!hasDeliveredOrderFor(selected.id)) {
                        return <p className="text-[14px]" style={{ color: THEME.ivoryDim, opacity: 0.75 }}>{T.reviewEligibilityNote[lang]}</p>;
                      }
                      return (
                        <div>
                          <p className="text-[14px] mb-2" style={{ color: THEME.ivoryDim }}>{T.writeReview[lang]}</p>
                          <div className="flex items-center gap-1.5 mb-3">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button key={n} type="button" onClick={() => { setReviewRatingInput(n); setReviewError(""); }} aria-label={`${n} / 5`}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill={n <= reviewRatingInput ? THEME.goldSoft : "none"} stroke={THEME.goldSoft} strokeWidth="1.4">
                                  <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.6 6.6-.9z" />
                                </svg>
                              </button>
                            ))}
                          </div>
                          <textarea
                            value={reviewCommentInput}
                            onChange={(e) => setReviewCommentInput(e.target.value)}
                            placeholder={T.reviewCommentPlaceholder[lang]}
                            maxLength={500}
                            rows={2}
                            className="w-full px-3 py-2 rounded-lg text-sm mb-2"
                            style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }}
                          />
                          {reviewError && <p className="text-[13px] mb-2" style={{ color: "#E07A7A" }}>{reviewError}</p>}
                          <button
                            onClick={() => submitReview(selected.id)}
                            disabled={reviewSubmitting}
                            className="mh-btn dark"
                            style={{ opacity: reviewSubmitting ? 0.6 : 1 }}
                          >
                            {T.submitReview[lang]}
                          </button>
                        </div>
                      );
                    })()}
                  </div>
  );

  if (dataLoading || !productsReady) return IS_ADMIN_DOMAIN ? <div style={{ background: THEME.bg, minHeight: "100vh" }} /> : <Splash />;

  const whatsapp = whatsappDigits(storefront.contact.whatsapp);
  const show = storefront.sections;
  const ctx = { lang, isRTL, fmtPrice, favorites, toggleFavorite, likes, toggleLike, stats, openProduct, addToCart, setQuickView: (p) => (p.hasVariants ? openProduct(p) : nav.open("quick", p.id)), ratingSummary, bestIds, categories };
  const phrases = [heroTitle[lang], ...storefront.hero.slogans.map((x) => x[lang])].filter((x, i, a) => x && a.indexOf(x) === i);
  const recent = byIds([...recentIds, ...viewedIds]).filter((p) => p.id !== selected?.id);
  const storyProduct = shopList.find((p) => p.cat === "rings" && p.images?.length > 1) || shopList.find((p) => p.images?.length);
  const news = (() => {
    let seen = "";
    try { seen = localStorage.getItem("mh_news_seen") || ""; } catch { /* متابعة */ }
    const fresh = shopList.filter((p) => isRecent(p)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((product) => ({ kind: "new", product }));
    const offers = shopList.filter((p) => discountOf(p) > 0).sort((a, b) => discountOf(b) - discountOf(a)).map((product) => ({ kind: "offer", product }));
    return [...fresh.slice(0, 2), ...offers].find((n) => n.kind + n.product.id !== seen) || null;
  })();

  return (
    <div dir={isRTL ? "rtl" : "ltr"} lang={lang} className={"mh-store" + (selected?.stock > 0 ? " has-buybar" : "")}>
      <style>{WELCOME_POPUP_CSS}</style>
      <Splash leaving />
      <MarketTicker market={market} config={storefront.ticker} lang={lang} currency={currency} onOpen={() => nav.open("prices")} />
      <Header lang={lang} setLang={setLang} currency={currency} setCurrency={setCurrency} currencies={CURRENCIES} cats={activeCats} category={route.product || route.page ? null : category}
        onHome={goHome} onCategory={goShop} onStory={goStory} onStoryPage={route.page === "story"} open={nav.open} favCount={favorites.size} cartCount={cartCount} session={session} avatar={session && customerProfile?.avatar_url} />

      {/* الصفحة الرئيسية تبقى محمّلة خلف صفحة المنتج، فيرجع الزبون لنفس المكان فورًا */}
      <main hidden={!!route.product || !!route.page}>
        <section className="mh-wrap mh-hero">
          <div>
            <HeroTitle phrases={phrases} eyebrow={T.heroEyebrow[lang]} />
            <p className="mh-lead">{T.heroSub[lang]}</p>
            <div id="mh-hero-cta" className="mh-hero-cta">
              <button className="mh-btn dark" onClick={() => goSection("shop")}>{T.cta[lang]}</button>
              <button className="mh-btn line" onClick={() => openStudio()}>{S.dsTitle[lang]}</button>
            </div>
          </div>
          <HeroRotator products={products} pinned={storefront.hero.pinned} seconds={storefront.hero.seconds} categories={categories} lang={lang} fmtPrice={fmtPrice} onOpen={openProduct} />
        </section>
        <div className="mh-wrap mh-country-top"><CountryBar lang={lang} value={filters.country} base={filterBase} onPick={(c) => setFilters({ country: c })} /></div>
        <TrustStrip lang={lang} products={shopList} />
        {show.categories && <CategoryTiles lang={lang} cats={activeCats} products={products.filter((p) => !p.hidden)} countOf={(id) => shopList.filter((p) => p.cat === id).length} onCategory={goShop} />}
        {show.heritage && <StoryTeaser lang={lang} onGo={goStory} />}
        {show.edit && <EditTabs lang={lang} products={shopList} bestIds={bestIds} bestRank={bestRank} trending={byIds(trendingIds)} ctx={ctx} />}
        {show.gender && <GenderDuo lang={lang} products={shopList} allProducts={products.filter((p) => !p.hidden)} cats={activeCats} onGender={(gender) => goShop("all", { gender })} onDesign={() => openStudio()} />}
        <Shop lang={lang} list={filtered} tree={categoryTree.cats} total={categoryTree.total} category={category} catObj={seoCategory} filters={filters} setFilters={setFilters} clear={clearFilters}
          base={filterBase} maxPrice={maxCatalogPrice} onPick={pickInShop} open={nav.open} onDesign={() => openStudio()} ctx={ctx} hasBest={bestIds.size > 0} />
        {show.offer && <OfferBanner lang={lang} products={shopList} fmtPrice={fmtPrice} openProduct={openProduct} onAll={() => goShop("all", { sale: "1" })} />}
        {show.stones && <StoneRow lang={lang} products={shopList} onStone={(stone) => goShop("all", { stone })} />}
        {show.custom && <MakeYours lang={lang} onDesign={openStudio} />}
        {show.gifts && <Gifts lang={lang} products={shopList} fmtPrice={fmtPrice} onBudget={(v) => goShop("all", { max: String(v), sort: "price_desc" })} />}
        {show.story && <Story lang={lang} product={storyProduct} />}
        {show.reviews && <Reviews lang={lang} reviews={reviews} products={products.filter((p) => !p.hidden)} openProduct={openProduct} />}
        {show.recent && recent.length > 1 && !route.product && <section className="mh-wrap mh-sec"><h2 className="mh-h2" style={{ marginBottom: 22 }}>{S.recentTitle[lang]}</h2><Rail products={recent} ctx={ctx} label={S.recentTitle[lang]} /></section>}
      </main>

      {route.page === "story" && <StoryPage lang={lang} photo={storefront.story.photo} onShop={() => nav.go({ category: "all", filters: {} }, { scroll: "shop" })} onDesign={() => openStudio()} />}
      {route.product && !selected && (
        <main className="mh-pp" style={{ minHeight: "50vh", display: "grid", placeContent: "center", justifyItems: "center", gap: 18 }}>
          <h1 className="mh-h2">{S.notFound[lang]}</h1><button className="mh-btn dark" onClick={() => nav.go({}, { scroll: "shop", replace: true })}>{T.backToShop[lang]}</button>
        </main>
      )}
      {selected && (() => {
        const shown = activeVariant || selected;
        const sameCat = shopList.filter((p) => p.id !== selected.id && p.cat === selected.cat);
        const stone = factsOf(selected).stone;
        const related = sameCat.slice().sort((a, b) => (factsOf(b).stone === stone) - (factsOf(a).stone === stone)).slice(0, 10);
        const relatedTop = new Set(related.slice(0, 5).map((p) => p.id));
        const mayLike = [...byIds([...recommendedIds, ...trendingIds]), ...shopList.filter((p) => p.featured)].filter((p, i, a) => p.id !== selected.id && !relatedTop.has(p.id) && a.indexOf(p) === i).slice(0, 10);
        return (
          <ProductPage key={selected.id} p={selected} active={activeVariant} onVariant={nav.pickVariant} onDesign={designFrom} ctx={ctx} category={categories.find((c) => c.id === selected.cat)} related={related} mayLike={mayLike}
            reviewsNode={renderReviews()} pages={storefront.pages} whatsapp={whatsapp}
            weightNode={shown.saleMethod === "weight" && shown.weightGrams > 0 && (activeVariant || !selected.priceFrom) ? ( // قبل اختيار الوزن لا معنى للحسبة
              <div className="mh-weight">
                <div><span>{T.weightGramsLabel[lang]}</span><span>{shown.weightGrams}{T.gramLabelShort[lang]}</span></div>
                <div><span>{T.perGramLabel[lang]}</span><span>{fmtPrice(metalGramRateFor(shown, metalGramPrices) || 0, true)}</span></div>
                <div><b>{T.weightTotalLabel[lang]}</b><b>{fmtPrice(shown.retailPrice || shown.price)}</b></div>
              </div>
            ) : null}
            onBack={() => (nav.canBack() ? window.history.back() : nav.go({}, { scroll: "shop", replace: true }))}
            onCategory={(id) => goShop(id)} onZoom={(i) => nav.open("zoom", i)} onBuyNow={() => nav.open("cart")} />
        );
      })()}

      <Footer lang={lang} setLang={setLang} cats={activeCats} onCategory={goShop} onStory={goStory} onDesign={openStudio} open={nav.open} pages={storefront.pages} contact={storefront.contact} whatsapp={whatsapp} storeInfo={storeInfo} visits={siteVisitCount} />

      {overlayIs("prices") && <MarketPanel market={market} config={storefront.ticker} lang={lang} currency={currency} metalGramPrices={metalGramPrices} fmtPrice={fmtPrice} onClose={nav.close} />}
      {overlayIs("menu") && <MenuSheet lang={lang} setLang={setLang} currency={currency} setCurrency={setCurrency} currencies={CURRENCIES} tree={categoryTree.cats} total={categoryTree.total} category={category} filters={filters} onPick={pickInShop} onStory={goStory} onClose={nav.close} />}
      {overlayIs("filters") && <FilterSheet lang={lang} count={filtered.length} onClose={nav.close}><FilterPanel lang={lang} filters={filters} set={setFilters} base={filterBase} maxPrice={maxCatalogPrice} fmtPrice={fmtPrice} onClear={clearFilters} /></FilterSheet>}
      {overlayIs("info") && S.pages[overlay.arg] && <InfoSheet id={overlay.arg} lang={lang} pages={storefront.pages} onClose={nav.close} />}
      {overlayIs("search") && <SearchPanel lang={lang} products={shopList} cats={activeCats} query={searchQuery} setQuery={setSearchQuery} recent={recentSearches} clearRecent={clearRecentSearches} commit={commitSearch} fmtPrice={fmtPrice}
        onOpen={openProduct} onCategory={goShop} onStone={(stone) => goShop("all", { stone })} onClose={() => { setSearchQuery(""); nav.close(); }} />}
      {overlayIs("review") && <React.Suspense fallback={null}><DesignReview lang={lang} token={overlay.arg} onClose={nav.close} /></React.Suspense>}
      {overlayIs("studio") && <React.Suspense fallback={null}><DesignStudio lang={lang} profile={customerProfile} whatsapp={whatsapp} initialText={overlay.arg?.text ?? overlay.arg ?? ""} model={overlay.arg?.model} shared={studioLink.current} config={storefront.studio} onClose={nav.close} onAi={() => nav.swap(session ? "ai" : "account")} /></React.Suspense>}
      {toast && <div className="mh-toast" role="status" key={toast.key}>{(toast.text || (toast.ok ? S.added : S.allInCart))[lang]}{!toast.text && !cartOpen && <button onClick={() => { setToast(null); nav.open("cart"); }}>{S.viewCart[lang]}</button>}</div>}

      {favoritesOpen && (
        <div className="fixed inset-0 z-50" onClick={() => setFavoritesOpen(false)} style={{ background: "rgba(28,28,28,0.5)" }}>
          <div
            className="absolute top-0 h-full w-full sm:w-[440px] p-6 flex flex-col"
            style={{ [isRTL ? "left" : "right"]: 0, background: THEME.surface, borderInlineStart: `1px solid ${THEME.surfaceLine}`, boxShadow: "0 0 40px rgba(28,28,28,0.12)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 style={{ fontFamily: displayFont, color: THEME.goldSoft, fontSize: "1.3rem" }}>{T.favorites[lang]}</h2>
              <button onClick={() => setFavoritesOpen(false)}><X size={20} color={THEME.ivoryDim} /></button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-4">
              {favoriteProducts.length === 0 ? (
                <p className="text-[15px] text-center mt-10" style={{ color: THEME.ivoryDim }}>{T.emptyFavorites[lang]}</p>
              ) : (
                favoriteProducts.map((p) => (
                  <div key={p.id} className="flex items-start gap-4 border-b pb-5" style={{ borderColor: THEME.surfaceLine }}>
                    <div
                      className="w-20 flex-shrink-0 cursor-pointer"
                      onClick={() => openProduct(p)}
                    >
                      <ProductVisual product={p} />
                    </div>
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => openProduct(p)}>
                      <p className="text-[15px]" style={{ fontFamily: displayFont, color: THEME.ivory }}>{p.name[lang]}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className="text-[15px]" style={{ color: THEME.goldSoft }}>{fmtPrice(p.price)}</span>
                        <TradeNote p={p} lang={lang} fmtPrice={fmtPrice} />
                        {p.originalPrice > p.price && (
                          <>
                            <span className="text-[13.5px] line-through" style={{ color: THEME.ivoryDim }}>{fmtPrice(p.originalPrice)}</span>
                            <span className="text-[13.5px]" style={{ color: THEME.garnet }}>-{Math.round((1 - p.price / p.originalPrice) * 100)}%</span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => toggleFavorite(p.id)}
                      aria-label={T.removeFromFavorites[lang]}
                      className="p-1 flex-shrink-0"
                    >
                      <Heart size={16} color={THEME.garnet} fill={THEME.garnet} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {overlayIs("ai") && (
        <CustomDesignModal
          lang={lang}
          isRTL={isRTL}
          displayFont={displayFont}
          metalGramPrices={metalGramPrices}
          fmtPrice={fmtPrice}
          onClose={() => { if (window.history.state?.ov === "ai") nav.close(); }}
          onAdded={(product) => {
            setRawProducts((prev) => [...prev, { ...product, hidden: true }]);
            addToCart({ ...product, hidden: true }, null, 1);
            nav.swap("cart");
          }}
        />
      )}

      {customerAuthOpen && (
        <CustomerAccountModal
          lang={lang}
          session={session}
          customerProfile={customerProfile}
          orders={orders}
          products={products}
          storeInfo={storeInfo}
          fmtPrice={fmtPrice}
          trader={wholesale.member}
          onClose={() => setCustomerAuthOpen(false)}
          onAuthed={(profile) => setCustomerProfile(profile)}
          onProfileUpdate={(profile) => setCustomerProfile(profile)}
        />
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50" onClick={() => setCartOpen(false)} style={{ background: "rgba(28,28,28,0.5)" }}>
          <div
            className="absolute top-0 h-full w-full sm:w-[440px] p-6 flex flex-col"
            style={{ [isRTL ? "left" : "right"]: 0, background: THEME.surface, borderInlineStart: `1px solid ${THEME.surfaceLine}`, boxShadow: "0 0 40px rgba(28,28,28,0.12)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 style={{ fontFamily: displayFont, color: THEME.goldSoft, fontSize: "1.3rem" }}>{T.cart[lang]}</h2>
              <button className="mh-x" aria-label={T.close[lang]} onClick={() => setCartOpen(false)}><X size={20} color={THEME.ivoryDim} /></button>
            </div>
            {(cart.length > 0 || orderPlaced) && (
              <div className="mh-steps-bar">
                {S.steps.map((x, i) => <span key={i} data-on={i <= (orderPlaced ? 2 : checkoutStep === "details" ? 1 : 0)}>{i + 1}. {x[lang]}</span>)}
              </div>
            )}

            <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-4">
              {cart.length === 0 ? (!orderPlaced &&
                <p className="text-[15px] text-center mt-10" style={{ color: THEME.ivoryDim }}>{T.emptyCart[lang]}</p>
              ) : checkoutStep === "details" ? (
                <button className="mh-textlink" style={{ alignSelf: "flex-start" }} onClick={() => setCheckoutStep("items")}>{S.editCart[lang]}</button>
              ) : (
                <>
                  <label className="flex items-center gap-2 pb-2 border-b cursor-pointer" style={{ borderColor: THEME.surfaceLine }}>
                    <input
                      type="checkbox"
                      checked={cart.length > 0 && selectedCartKeys.length === cart.length}
                      onChange={toggleSelectAllCartItems}
                      className="w-4 h-4"
                    />
                    <span className="text-[13.5px]" style={{ color: THEME.ivoryDim }}>{T.selectAll[lang]}</span>
                  </label>
                  {cart.map((item) => {
                    const key = cartKey(item);
                    const isChecked = selectedCartKeys.includes(key);
                    const live = liveProduct(item);
                    const hasDiscount = live.originalPrice > live.price;
                    const discountPct = hasDiscount ? Math.round((1 - live.price / live.originalPrice) * 100) : 0;
                    const maxQty = Math.max(item.qty, live.madeToOrder ? 20 : live.stock ?? item.qty);
                    return (
                      <div key={key} className="flex items-start gap-4 border-b pb-5" style={{ borderColor: THEME.surfaceLine }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCartItem(key)}
                          className="w-4 h-4 mt-1 flex-shrink-0"
                        />
                        <div className="w-24 flex-shrink-0"><ProductVisual product={item} /></div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[15px]" style={{ color: THEME.ivory }}>{item.name[lang]}</p>
                          {item.variantId && <p className="text-[15px] font-semibold" style={{ color: THEME.gold }}>{item.variantLabel[lang]}</p>}
                          {item.variantId && <p className="text-[13.5px]" style={{ color: THEME.ivoryDim }}>{V.sku[lang]}: <bdi>{item.sku}</bdi></p>}
                          {item.size && <p className="text-[13.5px] mt-0.5" style={{ color: THEME.ivoryDim }}>{T.sizeLabel[lang]}: {item.size}</p>}
                          <div className="flex items-center gap-3 mt-2 mb-1 flex-wrap">
                            <span className="text-[15px]" style={{ color: THEME.goldSoft }}>{fmtPrice(live.price)}</span>
                            <TradeNote p={live} lang={lang} fmtPrice={fmtPrice} />
                            {hasDiscount && (
                              <>
                                <span className="text-[13.5px] line-through" style={{ color: THEME.ivoryDim }}>{fmtPrice(live.originalPrice)}</span>
                                <span className="text-[13.5px]" style={{ color: THEME.garnet }}>-{discountPct}%</span>
                              </>
                            )}
                          </div>
                          {live.saleMethod === "weight" && live.weightGrams > 0 && (
                            <p className="text-[13.5px] mb-1" style={{ color: THEME.ivoryDim, opacity: 0.8 }}>
                              {live.weightGrams}{T.gramLabelShort[lang]} · {T.perGramLabel[lang]}: {fmtPrice(metalGramRateFor(live, metalGramPrices) || 0)}
                            </p>
                          )}
                          <div className="mt-3">
                            <select
                              value={item.qty}
                              onChange={(e) =>
                                setCart((prev) =>
                                  prev.map((i) => (cartKey(i) === key ? { ...i, qty: Number(e.target.value) } : i))
                                )
                              }
                              className="px-2 py-1 rounded-lg text-[13.5px]"
                              style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }}
                            >
                              {Array.from({ length: maxQty }, (_, n) => n + 1).map((n) => (
                                <option key={n} value={n} style={{ background: THEME.surface }}>{n}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <button
                            onClick={() => setCart((prev) => prev.filter((i) => cartKey(i) !== key))}
                            aria-label={T.deleteProduct[lang]}
                            className="p-1"
                          >
                            <X size={14} color={THEME.ivoryDim} />
                          </button>
                          <span className="text-[13.5px]" style={{ color: THEME.goldSoft }}>{fmtPrice(live.price * item.qty)}</span>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {cart.length > 0 && !orderPlaced && !session && <p className="text-[15px] text-center mt-2" style={{ color: THEME.ivoryDim }}>{T.loginRequiredNote[lang]}</p>}

              {cart.length > 0 && !orderPlaced && session && checkoutStep === "details" && (
                <div className="mt-2">
                  <p className="text-[13.5px] mb-2" style={{ color: THEME.ivoryDim }}>{T.customerName[lang]}</p>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => { setCustomerName(e.target.value); setCustomerInfoError(false); }}
                    placeholder={T.customerNamePlaceholder[lang]}
                    className="w-full px-3 py-2 rounded-lg text-[15px] mb-4"
                    style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }}
                  />
                  <p className="text-[13.5px] mb-2" style={{ color: THEME.ivoryDim }}>{T.customerPhone[lang]}</p>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => { setCustomerPhone(e.target.value); setCustomerInfoError(false); }}
                    placeholder={T.customerPhonePlaceholder[lang]}
                    className="w-full px-3 py-2 rounded-lg text-[15px] mb-4"
                    style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }}
                  />
                  <p className="text-[13.5px] mb-2" style={{ color: THEME.ivoryDim }}>{T.shippingCountry[lang]}</p>
                  <select
                    value={orderCountry}
                    onChange={(e) => { setOrderCountry(e.target.value); setCountryError(false); }}
                    className="w-full px-3 py-2 rounded-lg text-[15px] mb-4"
                    style={{ background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }}
                  >
                    {(orderCountryOptions.length ? orderCountryOptions : COUNTRIES).map((c) => (
                      <option key={c.id} value={c.id} style={{ background: THEME.surface }}>{c[lang]}</option>
                    ))}
                  </select>
                  {orderCountryOptions.length === 0 && (
                    <p className="text-[13.5px] mb-3" style={{ color: "#A3271F" }}>{T.countryMismatch[lang]}</p>
                  )}
                  <p className="text-[13.5px] mb-2" style={{ color: THEME.ivoryDim }}>{T.paymentMethod[lang]}</p>
                  <div className="flex flex-col gap-2 mb-2">
                    {PAYMENT_METHODS.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          onClick={() => setPayment(m.id)}
                          className="flex items-center gap-3 px-3 py-2 rounded-lg border text-[13.5px]"
                          style={{
                            borderColor: payment === m.id ? THEME.gold : THEME.surfaceLine,
                            background: payment === m.id ? "rgba(114,43,58,0.10)" : "transparent",
                            color: THEME.ivory,
                          }}
                        >
                          <Icon size={16} color={payment === m.id ? THEME.gold : THEME.ivoryDim} />
                          {m[lang]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {orderPlaced && (
                <div className="mt-8 text-center">
                  <p className="text-[15px]" style={{ color: THEME.goldSoft }}>
                    {T.orderPlaced[lang]} {PAYMENT_METHODS.find((m) => m.id === payment)?.[lang]}.
                  </p>
                  <button
                    onClick={() => { setOrderPlaced(false); setCartOpen(false); setCustomerName(""); setCustomerPhone(""); setStockError(false); setCountryError(false); setRateLimitError(false); }}
                    className="mt-5 px-6 py-2 rounded-lg text-[15px] tracking-widest uppercase dr-btn-gold"
                  >
                    {T.backToShop[lang]}
                  </button>
                </div>
              )}
            </div>

            {cart.length > 0 && !orderPlaced && (
              <div className="pt-4 mt-2 border-t flex-shrink-0" style={{ borderColor: THEME.surfaceLine }}>
                <div className="flex items-center justify-between text-[15px] mb-3">
                  <span style={{ color: THEME.ivoryDim }}>{T.subtotal[lang]}</span>
                  <span style={{ color: THEME.goldSoft, fontSize: "1.05rem" }}>{fmtPrice(subtotal)}</span>
                </div>
                {customerInfoError && (
                  <p className="text-[13.5px] mb-3 text-center" style={{ color: "#A3271F" }}>{T.customerInfoRequired[lang]}</p>
                )}
                {stockError && (
                  <p className="text-[13.5px] mb-3 text-center" style={{ color: "#A3271F" }}>{T.insufficientStock[lang]}</p>
                )}
                {rateLimitError && (
                  <p className="text-[13.5px] mb-3 text-center" style={{ color: "#A3271F" }}>{T.orderRateLimited[lang]}</p>
                )}
                {countryError && (
                  <p className="text-[13.5px] mb-3 text-center" style={{ color: "#A3271F" }}>{T.countryMismatch[lang]}</p>
                )}
                {pricesChanged && (
                  <p className="text-[13.5px] mb-3 text-center" role="alert" style={{ color: "#A3271F" }}>{W.changed[lang]}</p>
                )}
                {selectedCart.length === 0 && (
                  <p className="text-[13.5px] mb-3 text-center" style={{ color: "#A3271F" }}>{T.selectItemsNote[lang]}</p>
                )}
                <button
                  onClick={async () => {
                    if (selectedCart.length === 0) return;
                    if (!session) {
                      setCustomerAuthOpen(true);
                      return;
                    }
                    if (checkoutStep === "items") { setCheckoutStep("details"); return; }
                    if (placing.current) return; // نقرة مزدوجة لا تُنشئ طلبين
                    if (!customerName.trim() || !customerPhone.trim()) {
                      setCustomerInfoError(true);
                      return;
                    }
                    const outOfStock = selectedCart.some((i) => {
                      const live = findLive(i);
                      return !live || i.qty > (live.stock ?? 0);
                    });
                    if (outOfStock) {
                      setStockError(true);
                      return;
                    }
                    const outOfCountry = selectedCart.some((i) => {
                      const live = liveProduct(i);
                      return !productShipsTo(live, orderCountry);
                    });
                    if (outOfCountry) {
                      setCountryError(true);
                      return;
                    }

                    // آخر تأكد من سعر الحساب: لو تغيّرت صفة التاجر أو سعر الجملة بعد فتح الصفحة نعرض المجموع الصحيح أولًا
                    placing.current = true;
                    const { data: fresh } = await supabase.rpc("wholesale_catalog").then((r) => r, () => ({}));
                    placing.current = false;
                    setPricesChanged(false);
                    if (fresh && selectedCart.some((i) => { const live = liveProduct(i), retail = live.retailPrice || live.price; return withWholesale({ ...live, price: retail }, fresh.prices).price !== live.price; })) {
                      setWholesale(fresh);
                      setPricesChanged(true);
                      return;
                    }

                    const newOrder = {
                      id: generateOrderId(orders.map((o) => o.id)),
                      date: new Date().toISOString().slice(0, 10),
                      country: orderCountry,
                      payment,
                      customerName: customerName.trim(),
                      customerPhone: customerPhone.trim(),
                      customerId: session.user.id,
                      status: "pending",
                      items: selectedCart.map((i) => {
                        const live = liveProduct(i);
                        return { id: i.id, qty: i.qty, size: i.size, sizeNote: i.sizeNote || "", price: live.price, cost: live.cost || 0, rep: i.rep || "",
                          variantId: i.variantId || null, variantLabel: i.variantLabel || null, sku: i.sku || "", variantImage: i.variantId ? i.thumbnails?.[0] || i.images?.[0] || null : null };
                      }),
                    };

                    placing.current = true;
                    const { data: invoiceNumber, error } = await supabase.rpc("place_order", {
                      p_id: newOrder.id,
                      p_country: newOrder.country,
                      p_payment: newOrder.payment,
                      p_customer_name: newOrder.customerName,
                      p_customer_phone: newOrder.customerPhone,
                      p_items: newOrder.items.map((i) => ({ id: i.id, qty: i.qty, size: i.size, price: i.price, cost: i.cost, rep: i.rep, size_note: i.sizeNote, variant_id: i.variantId || undefined })),
                    });
                    placing.current = false;
                    if (error) {
                      if (error.message && error.message.includes("rate_limited")) {
                        setRateLimitError(true);
                      } else {
                        setStockError(true);
                      }
                      return;
                    }
                    newOrder.invoiceNumber = invoiceNumber ?? null;

                    setRawProducts((prev) =>
                      prev.map((p) => {
                        const orderedQty = selectedCart.filter((i) => i.id === p.id).reduce((s, i) => s + i.qty, 0);
                        return orderedQty ? { ...p, stock: Math.max(0, p.stock - orderedQty) } : p;
                      })
                    );
                    setRawVariants((prev) => prev.map((v) => ({ ...v, stock: Math.max(0, v.stock - selectedCart.filter((i) => i.variantId === v.id).reduce((s, i) => s + i.qty, 0)) })));
                    setOrders((prev) => [...prev, newOrder]);
                    setCart((prev) => prev.filter((i) => !selectedCartKeys.includes(cartKey(i))));
                    setStockError(false);
                    setCountryError(false);
                    setRateLimitError(false);
                    setOrderPlaced(true);

                    // إرسال فاتورة PDF لصاحب المتجر بالإيميل — لا يوقف عملية الشراء إذا فشل.
                    // الفاتورة تُبنى بالكامل داخل الوظيفة الخادمية من بيانات القاعدة نفسها، مش
                    // من ملف يرسله المتصفح — تفاديًا لإمكانية إرسال أي مرفق مزوّر عبر هالمسار
                    supabase.functions
                      .invoke("send-invoice", { body: { orderId: newOrder.id } })
                      .catch((err) => console.error("send-invoice failed:", err));
                  }}
                  disabled={selectedCart.length === 0}
                  className="w-full py-3 rounded-lg text-[15px] tracking-widest uppercase dr-btn-gold"
                  style={selectedCart.length === 0 ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                >
                  {!session ? T.loginToCheckout[lang] : checkoutStep === "items" ? S.toDetails[lang] : T.checkout[lang]}
                </button>
                <p className="text-[13.5px] text-center mt-3" style={{ color: THEME.ivoryDim, opacity: 0.8 }}>{T.checkoutNote[lang]}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {overlayIs("zoom") && selected && (
        <ImageLightbox
          product={activeVariant || selected}
          startIndex={overlay.arg || 0}
          isRTL={isRTL}
          onClose={nav.close}
        />
      )}

      <WelcomePopup config={marketingPopup} lang={lang} country={country} fmtPrice={fmtPrice} hold={!!overlay || !!route.product || !!route.page} news={news} plaque={namePlaque(shopList)} onLink={goSection} onProduct={openProduct} onStudio={() => openStudio()}
        onCountry={(id) => { setFilters({ country: id }); goSection("shop"); }} />

      <MobileNav lang={lang} active={overlay ? overlay.name : route.product || route.page ? "" : "home"} open={(n) => (overlay ? nav.swap(n) : nav.open(n))} onHome={goHome} favCount={favorites.size} cartCount={cartCount} />

      {quickViewProduct && (
        <QuickViewModal
          product={quickViewProduct}
          lang={lang}
          isRTL={isRTL}
          displayFont={displayFont}
          bodyFont={bodyFont}
          fmtPrice={fmtPrice}
          onClose={nav.close}
          onViewFull={() => openProduct(quickViewProduct)}
          onAddToCart={addToCart}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          likeCtx={ctx}
          metalGramRateFor={metalGramRateFor}
          metalGramPrices={metalGramPrices}
          ratingSummary={ratingSummary}
        />
      )}
    </div>
  );
}
