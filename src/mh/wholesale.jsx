import React from "react";

const t = (ar, en, fr) => ({ ar, en, fr });
export const W = {
  price: t("سعر الجملة", "Wholesale price", "Prix de gros"),
  retail: t("سعر المبيع", "Retail price", "Prix de vente"),
  account: t("حساب تاجر جملة", "Wholesale account", "Compte grossiste"),
  accountNote: t("تظهر لك أسعار الجملة على الأصناف المتاحة بالجملة.", "You see wholesale prices on items sold wholesale.", "Vous voyez les prix de gros sur les articles concernés."),
  wholesaleOrder: t("جملة", "Wholesale", "Gros"),
  changed: t("تحدّثت الأسعار. راجع المجموع ثم أكمل الطلب.", "Prices were updated. Check the total, then place the order.", "Les prix ont changé. Vérifiez le total puis validez."),
};

export const RETAIL_ONLY = { member: false, prices: {} };

// السعر الأصلي يبقى في retailPrice. "قبل الخصم" يُصفَّر حتى لا يظهر سعر الجملة كأنه تنزيل للجميع
export const withWholesale = (p, prices) => {
  const w = Number(prices[p.id]);
  return !p.noTrade && w > 0 && w < p.price ? { ...p, price: w, retailPrice: p.price, originalPrice: 0 } : p;
};

export const TradeNote = ({ p, lang, fmtPrice }) =>
  p.retailPrice ? <span className="mh-trade"><b>{W.price[lang]}</b> <span style={{ whiteSpace: "nowrap" }}>{W.retail[lang]}: {fmtPrice(p.retailPrice)}</span></span> : null;
