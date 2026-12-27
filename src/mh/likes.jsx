import React from "react";
import { ThumbsUp, Users } from "lucide-react";

const t = (ar, en, fr) => ({ ar, en, fr });
export const K = {
  like: t("أعجبني", "Like", "J'aime"),
  unlike: t("إلغاء الإعجاب", "Unlike", "Je n'aime plus"),
  likes: t("لايك", "Likes", "J'aime"),
  visitors: t("زوار هذا الصنف", "Visitors to this item", "Visiteurs de cet article"),
  visitorsShort: t("زوار", "Visitors", "Visiteurs"),
  cardVisitors: t("الزوار", "Visitors", "Visiteurs"),
  sort: t("ترتيب الأصناف", "Sort items", "Trier les articles"),
  byDefault: t("الترتيب المعتاد", "Default order", "Ordre habituel"),
  byLikes: t("الأكثر لايك", "Most liked", "Les plus aimés"),
  byVisitors: t("الأكثر زيارة", "Most visited", "Les plus visités"),
  failed: t("تعذّر حفظ اللايك. حاول مرة أخرى.", "Couldn't save your like. Try again.", "Impossible d'enregistrer votre j'aime. Réessayez."),
};

const NONE = { likes: 0, visitors: 0 };
export const statOf = (stats, id) => stats[id] || NONE;
export const rowsToStats = (rows) => Object.fromEntries((rows || []).map((r) => [r.product_id, { likes: r.likes, visitors: r.visitors }]));

export function LikeButton({ id, ctx, className, label, size = 17 }) {
  const { lang, likes, toggleLike, stats } = ctx;
  const on = likes.has(id);
  const n = statOf(stats, id).likes;
  const text = (on ? K.unlike : K.like)[lang];
  return (
    <button className={className} aria-pressed={on} aria-label={n > 0 ? `${text} (${n})` : text} onClick={() => toggleLike(id)}>
      <ThumbsUp size={size} strokeWidth={1.6} fill={on ? "currentColor" : "none"} />
      {label && <span>{(on ? K.unlike : K.like)[lang]}</span>}
      {n > 0 && <b>{n}</b>}
    </button>
  );
}

// على بطاقة الصنف في الصفحة الرئيسية وصفحات التصنيفات
export const CardVisitors = ({ id, stats, lang }) => {
  const n = statOf(stats, id).visitors;
  return n > 0 ? <span className="mh-card-seen"><Users size={14} /> {K.cardVisitors[lang]}: <b>{n}</b></span> : null;
};

export const VisitorsNote = ({ id, stats, lang }) => {
  const n = statOf(stats, id).visitors;
  return n > 0 ? <p className="mh-visitors"><Users size={15} /> {K.visitors[lang]}: <b>{n}</b></p> : null;
};
