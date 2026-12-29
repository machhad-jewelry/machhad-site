import React from "react";
import { MapPin, X } from "lucide-react";
import { T, COUNTRIES, productShipsTo } from "./strings";
import { S } from "./text";
import { STONES, COLORS, factsOf, genderOf } from "./facts";

export const EMPTY_FILTERS = { metal: "", purity: "", stone: "", color: "", gender: "", max: "", sale: "", sold: "", sort: "", ship: "", country: "" };
const FACETS = ["metal", "purity", "stone", "color", "gender", "max", "sale", "ship", "country"];
export const activeFilters = (f) => FACETS.filter((k) => f[k]).length + (f.sold ? 1 : 0);

// skip: يتجاهل فلترًا واحدًا، لحساب أعداد خياراته هو نفسه
export function applyFilters(products, { category, filters: f, categories, shipsTo, skip }) {
  const catOf = Object.fromEntries(categories.map((c) => [c.id, c]));
  const on = (k) => k !== skip && f[k];
  return products.filter((p) => {
    if (p.hidden || (!f.sold && !(p.stock > 0))) return false;
    if (skip !== "category" && category !== "all" && p.cat !== category) return false;
    const x = factsOf(p);
    if (on("country") && !p.countries?.includes(f.country)) return false;
    if (on("ship") && !shipsTo(p, f.ship)) return false;
    if (on("metal") && x.metal !== f.metal) return false;
    if (on("purity") && x.purity !== f.purity && p.silverType !== f.purity) return false;
    if (on("stone") && x.stone?.key !== f.stone) return false;
    if (on("color") && x.color !== f.color) return false;
    if (on("gender") && genderOf(p, catOf[p.cat]) !== f.gender) return false;
    if (on("max") && p.price > Number(f.max)) return false;
    if (on("sale") && !(p.originalPrice > p.price)) return false;
    return true;
  });
}

export function sortProducts(list, sort, bestRank) {
  const l = list.slice();
  const by = { newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0), price_asc: (a, b) => a.price - b.price, price_desc: (a, b) => b.price - a.price, popular: (a, b) => (b.views || 0) - (a.views || 0), best: (a, b) => (bestRank.get(b.id) || 0) - (bestRank.get(a.id) || 0) }[sort];
  // المباع دائمًا بالآخر
  l.sort((a, b) => (b.stock > 0) - (a.stock > 0) || (by ? by(a, b) : (b.featured === true) - (a.featured === true)));
  return l;
}

// شجرة التصنيفات: الفرعية هي الأحجار الموجودة فعلًا داخل كل تصنيف
export function CategoryTree({ lang, tree, category, filters, onPick, total }) {
  return (
    <ul className="mh-tree">
      <li><button aria-current={category === "all" && !filters.stone} onClick={() => onPick("all", "")}><span>{T.all[lang]}</span><i>{total}</i></button></li>
      {tree.map((c) => (
        <li key={c.id}>
          <button aria-current={category === c.id && !filters.stone} data-empty={c.count === 0} onClick={() => onPick(c.id, "")}><span>{c.name[lang]}</span><i>{c.count}</i></button>
          {c.subs.length > 1 && (
            <ul>{c.subs.map((s) => (
              <li key={s.key}><button aria-current={category === c.id && filters.stone === s.key} onClick={() => onPick(c.id, s.key)}><span>{s.name[lang]}</span><i>{s.count}</i></button></li>
            ))}</ul>
          )}
        </li>
      ))}
    </ul>
  );
}

// رسوم وليست إيموجي: ويندوز لا يعرض أعلام الإيموجي. الكونغو = برازافيل (عملته XAF بالمتجر)
const FLAGS = {
  abidjan: <><path fill="#F77F00" d="M0 0h10v20H0z" /><path fill="#fff" d="M10 0h10v20H10z" /><path fill="#009E60" d="M20 0h10v20H20z" /></>,
  congo: <><path fill="#009543" d="M0 0h20L0 20z" /><path fill="#FBDE4A" d="M20 0h10L10 20H0z" /><path fill="#DC241F" d="M30 0v20H10z" /></>,
  lebanon: <><path fill="#EE161F" d="M0 0h30v20H0z" /><path fill="#fff" d="M0 5h30v10H0z" /><path fill="#00A651" d="M15 5.4l2.2 2.4-.9-.1 2.6 2.1-1.2 0 3 2.3-4.9-.3.3 2.6h-2.2l.3-2.6-4.9.3 3-2.3-1.2 0 2.6-2.1-.9.1z" /></>,
};
export const Flag = ({ id }) => <svg className="flag" viewBox="0 0 30 20" width="24" height="16" aria-hidden="true">{FLAGS[id]}</svg>;

// بلد وجود القطعة نفسها (وليس البلدان التي تُشحن إليها)
export function CountryBar({ lang, value, base, onPick }) {
  const list = base("country");
  const options = [{ id: "", name: T.all[lang], n: list.length }, ...COUNTRIES.map((c) => ({ id: c.id, name: c[lang].split(" — ")[0], n: list.filter((p) => p.countries?.includes(c.id)).length }))];
  return (
    <div className="mh-country" role="group" aria-label={S.country[lang]}>
      <b><MapPin size={17} strokeWidth={1.6} /> {S.country[lang]}</b>
      <div className="mh-chips">
        {options.map((o) => <button key={o.id || "all"} type="button" aria-pressed={(value || "") === o.id} onClick={() => onPick(o.id)}>{FLAGS[o.id] && <Flag id={o.id} />}{o.name} <i>{o.n}</i></button>)}
      </div>
    </div>
  );
}

export function FilterPanel({ lang, filters: f, set, base, maxPrice, fmtPrice, onClear }) {
  const count = (skip, test) => base(skip).filter(test).length;
  const toggle = (k, v) => set({ [k]: f[k] === v ? "" : v, ...(k === "metal" ? { purity: "" } : {}) });
  const chips = ({ k, title, options }) => {
    const list = options.filter((o) => o.n > 0 || f[k] === o.v);
    if (list.length < 2 && !f[k]) return null;
    return (
      <fieldset key={k}><legend>{title}</legend><div className="mh-chips">
        {list.map((o) => <button key={o.v} type="button" aria-pressed={f[k] === o.v} onClick={() => toggle(k, o.v)}>{o.hex && <span className="dot" style={{ background: o.hex }} />}{o.l} <i>{o.n}</i></button>)}
      </div></fieldset>
    );
  };
  const purities = [...new Set(base("purity").flatMap((p) => [factsOf(p).purity, p.silverType]).filter(Boolean))];
  const puLabel = (v) => (v === "male" ? T.silverTypeMale[lang] : v === "female" ? T.silverTypeFemale[lang] : v);
  return (
    <div className="mh-filters">
      <fieldset>
        <legend>{S.priceTo[lang]} <b>{fmtPrice(Number(f.max) || maxPrice)}</b></legend>
        <input type="range" aria-label={S.priceTo[lang]} min={0} max={maxPrice} step={5} value={Number(f.max) || maxPrice} onChange={(e) => set({ max: Number(e.target.value) >= maxPrice ? "" : String(Math.max(5, Number(e.target.value))) })} />
      </fieldset>
      {chips({ k: "metal", title: S.metal[lang], options: ["gold", "silver"].map((v) => ({ v, l: S[v][lang], n: count("metal", (p) => factsOf(p).metal === v) })) })}
      {chips({ k: "purity", title: S.hallmark[lang], options: purities.map((v) => ({ v, l: puLabel(v), n: count("purity", (p) => factsOf(p).purity === v || p.silverType === v) })) })}
      {chips({ k: "stone", title: S.stone[lang], options: STONES.map((s) => ({ v: s.key, l: s.name[lang], n: count("stone", (p) => factsOf(p).stone?.key === s.key) })) })}
      {chips({ k: "color", title: S.color[lang], options: COLORS.map((c) => ({ v: c.key, l: c.name[lang], hex: c.hex, n: count("color", (p) => factsOf(p).color === c.key) })) })}
      {chips({ k: "ship", title: T.shipsToLabel[lang], options: COUNTRIES.map((c) => ({ v: c.id, l: c[lang], n: count("ship", (p) => productShipsTo(p, c.id)) })) })}
      <fieldset><legend>{S.availability[lang]}</legend>
        <label><input type="checkbox" checked={!!f.sold} onChange={(e) => set({ sold: e.target.checked ? "1" : "" })} /> {S.showSold[lang]}</label>
        <label><input type="checkbox" checked={!!f.sale} onChange={(e) => set({ sale: e.target.checked ? "1" : "" })} /> {T.filterDiscountOnlyLabel[lang]}</label>
      </fieldset>
      {activeFilters(f) > 0 && <button className="mh-textlink" onClick={onClear}><X size={14} /> {S.clearAll[lang]}</button>}
    </div>
  );
}
