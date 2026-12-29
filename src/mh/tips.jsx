// رسائل قصيرة تتناوب داخل النافذة التسويقية: كل زيارة رسالة مختلفة. كل رسالة تعتمد على شيء موجود فعلًا بالمتجر، وإلا لا تظهر.
import React from "react";
import { Gem, MapPin, PenTool, Truck, X } from "lucide-react";
import { COUNTRIES } from "./strings";
import { Flag } from "./Filters";
import { pick } from "./variants";

const t = (ar, en, fr) => ({ ar, en, fr });
const M = {
  close: t("إغلاق", "Close", "Fermer"),
  countryTitle: t("في أي بلد أنت؟", "Which country are you in?", "Dans quel pays êtes-vous ?"),
  countryBody: t("اختر بلدك لترى القطع الموجودة فيه بعملته. وتجد هذا الاختيار دائمًا في أعلى الصفحة الرئيسية.", "Pick your country to see the pieces available there, in its currency. You'll always find this choice near the top of the home page.", "Choisissez votre pays pour voir les pièces qui s'y trouvent, dans sa devise. Ce choix reste en haut de la page d'accueil."),
  freeTitle: t("التوصيل مجاني", "Free delivery", "Livraison gratuite"),
  freeTo: t("نوصل طلبك مجانًا إلى", "We deliver your order free of charge to", "Votre commande est livrée gratuitement vers"),
  freeMin: t("للطلبات من", "on orders from", "dès"),
  freeCta: t("ابدأ التسوق", "Start shopping", "Voir la boutique"),
  namesTitle: t("بلاكات جاهزة بالأسماء", "Name plaques, ready now", "Plaques prénom, prêtes"),
  namesBody: t("هل اسمك بينها؟", "Is yours one of them?", "Le vôtre y est-il ?"),
  namesCta: t("ابحث عن اسمك", "Find your name", "Trouver un prénom"),
  designTitle: t("قطعة تحمل اسمك", "A piece with your name", "Une pièce à votre nom"),
  designBody: t("اكتب الاسم واختر الشكل والمعدن، وشاهد التصميم قبل أن ترسل طلبك.", "Type the name, choose the shape and metal, and see the design before you send your request.", "Écrivez le prénom, choisissez la forme et le métal, et voyez le design avant d'envoyer votre demande."),
  designCta: t("صمّم قطعتك", "Design your piece", "Créer votre pièce"),
};
// أسماء الرسائل بلوحة الإدارة
export const TIP_NAMES = {
  country: t("اختيار البلد", "Choose your country", "Choix du pays"),
  free: t("التوصيل المجاني (يظهر فقط عند تفعيل العرض أدناه)", "Free delivery (only when the offer below is on)", "Livraison gratuite (si l'offre ci-dessous est activée)"),
  names: t("البلاكات الجاهزة بالأسماء", "Ready name plaques", "Plaques prénom prêtes"),
  design: t("صمّم قطعتك", "Design your piece", "Créer votre pièce"),
  news: t("أحدث القطع والعروض", "New pieces and offers", "Nouveautés et offres"),
};
export const TIP_KINDS = Object.keys(TIP_NAMES);

export const freeShown = (fd, country) => fd.enabled && fd.countries.length > 0 && (country === "all" || fd.countries.includes(country));
export const namePlaque = (products) => products.find((p) => p.stock > 0 && p.variantOptions?.some((o) => o.key === "name") && p.variants?.filter((v) => v.stock > 0).length > 2) || null;

// الرسالة التالية: ما لم يره الزائر بعد، ثم الأقدم ظهورًا. log: {الرسالة: رقم آخر ظهور}
export function nextTip(can, log) {
  const open = TIP_KINDS.filter((k) => can[k]);
  return open.sort((a, b) => (log[a] || 0) - (log[b] || 0))[0] || null;
}

export function TipCard({ kind, lang, config, plaque, fmtPrice, onClose, onCountry, onProduct, onStudio, onShop }) {
  const rtl = lang === "ar", sep = rtl ? "، " : ", ";
  const fd = config.freeDelivery;
  const names = kind === "names" ? plaque.variants.filter((v) => v.stock > 0).slice(0, 5).map((v) => pick(v.variantValues.name, lang)).join(sep) : "";
  const [Icon, title, body, cta, act] = {
    country: [MapPin, M.countryTitle, M.countryBody[lang]],
    free: [Truck, M.freeTitle, `${M.freeTo[lang]} ${COUNTRIES.filter((c) => fd.countries.includes(c.id)).map((c) => c[lang].split(" — ")[0]).join(sep)}${fd.minOrder > 0 ? ` ${M.freeMin[lang]} ${fmtPrice(fd.minOrder)}` : ""}.`, M.freeCta, onShop],
    names: [Gem, M.namesTitle, `${names}… ${M.namesBody[lang]}`, M.namesCta, () => onProduct(plaque)],
    design: [PenTool, M.designTitle, M.designBody[lang], M.designCta, onStudio],
  }[kind];
  return (
    <div className="mh-popup" dir={rtl ? "rtl" : "ltr"} lang={lang}>
      <button type="button" className="mh-popup-close" aria-label={M.close[lang]} onClick={onClose}><X size={16} /></button>
      <div className="flex items-center gap-3.5" style={{ paddingInlineEnd: 26 }}>
        <span className="mh-popup-icon"><Icon size={19} strokeWidth={1.4} /></span>
        <p className="mh-popup-title" style={{ fontFamily: rtl ? "'El Messiri', serif" : "'Cormorant Garamond', serif", fontWeight: 500, lineHeight: rtl ? 1.45 : 1.15 }}>{title[lang]}</p>
      </div>
      <p className="mh-popup-body" style={{ fontSize: 15, lineHeight: rtl ? 1.75 : 1.55, color: "#4B443C" }}>{body}</p>
      {kind === "country"
        ? <div className="mh-popup-lands">{COUNTRIES.map((c) => <button key={c.id} type="button" onClick={() => onCountry(c.id)}><Flag id={c.id} />{c[lang].split(" — ")[0]}</button>)}</div>
        : <button type="button" className="mh-popup-cta w-full" onClick={act}>{cta[lang]}</button>}
    </div>
  );
}
