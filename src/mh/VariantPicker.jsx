import React, { useMemo, useState } from "react";
import { Search, PenTool } from "lucide-react";
import { V, askFor, pick, valueId } from "./variants";
import { normalizeSearch } from "./facts";
import { sized } from "./img";

const SEARCH_FROM = 12;
const preload = (v) => { if (v?.ownPhotos) new Image().src = sized(v.images[0], 960); };

// sel: {مفتاح الخيار: القيمة المختارة}. الخيار مكتمل عندما تُختار قيمة لكل نوع
export const matchVariant = (p, sel) => (p.variantOptions.every((o) => sel[o.key]) && p.variants.find((v) => p.variantOptions.every((o) => valueId(v.variantValues[o.key]) === sel[o.key]))) || null;
export const selectionOf = (p, v) => (v ? Object.fromEntries(p.variantOptions.map((o) => [o.key, valueId(v.variantValues[o.key])])) : {});

function Group({ p, option, sel, onPick, lang, need, onQuery }) {
  const [q, setQ] = useState("");
  const isName = option.key === "name";
  const values = useMemo(() => [...new Map(p.variants.map((v) => [valueId(v.variantValues[option.key]), v.variantValues[option.key]])).entries()].map(([id, x]) => ({ id, x })), [p.variants, option.key]);
  const needle = normalizeSearch(q);
  const shown = needle ? values.filter(({ x }) => normalizeSearch([x.ar, x.en, x.fr].join(" ")).includes(needle)) : values;
  const chosen = values.find((v) => v.id === sel[option.key]);
  const missing = need && !sel[option.key];
  const of = (id) => p.variants.filter((v) => valueId(v.variantValues[option.key]) === id);
  return (
    <div className="mh-field mh-variants" id={"mh-opt-" + option.key} role="group" aria-label={askFor(option, lang)}>
      <div className="mh-field-head"><span>{askFor(option, lang)}</span>{chosen && <b>{pick(chosen.x, lang)}</b>}</div>
      {values.length > SEARCH_FROM && (
        <label className="mh-variant-search"><Search size={16} /><input type="search" dir="auto" value={q} maxLength={40} onChange={(e) => { setQ(e.target.value); onQuery?.(e.target.value.trim()); }} placeholder={(isName ? V.search : V.searchOther)[lang]} aria-label={(isName ? V.search : V.searchOther)[lang]} /></label>
      )}
      <div className="mh-variant-list">
        {shown.map(({ id, x }) => {
          const mine = of(id), fits = mine.filter((v) => p.variantOptions.every((o) => o.key === option.key || !sel[o.key] || valueId(v.variantValues[o.key]) === sel[o.key]));
          // تركيبة غير موجودة تبقى قابلة للاختيار: نختارها ونُسقط الاختيار المتعارض
          const out = !(fits.length ? fits : mine).some((v) => v.stock > 0);
          return (
            <button key={id} type="button" aria-pressed={sel[option.key] === id} data-out={out || undefined} data-off={!fits.length || undefined}
              onPointerEnter={() => preload(fits[0])} onClick={() => onPick(option.key, id, fits.length > 0)}>
              <span>{pick(x, lang)}</span>{out && <small>{V.soldOut[lang]}</small>}
            </button>
          );
        })}
      </div>
      {needle && !shown.length && <p className="mh-note" role="status">{(isName ? V.noResult : V.noResultOther)[lang]}</p>}
      {missing && <p className="mh-err" role="alert">{askFor(option, lang)}</p>}
    </div>
  );
}

export function VariantPicker({ p, sel, onSel, lang, need, onDesign }) {
  const [query, setQuery] = useState("");
  const named = p.variantOptions.some((o) => o.key === "name");
  const choose = (key, id, fits) => {
    if (sel[key] === id && p.variantOptions.length > 1) { const { [key]: _, ...rest } = sel; return onSel(rest); }
    if (fits) return onSel({ ...sel, [key]: id });
    onSel({ [key]: id });
  };
  return (
    <>
      {p.variantOptions.map((o) => <Group key={o.key} p={p} option={o} sel={sel} onPick={choose} lang={lang} need={need} onQuery={o.key === "name" ? setQuery : undefined} />)}
      <div className="mh-variant-own">
        <button type="button" className="mh-textlink" onClick={() => onDesign(query)}><PenTool size={15} /> {(named ? V.designName : V.designOther)[lang]}</button>
        {named && <p>{V.readyNote[lang]}</p>}
      </div>
    </>
  );
}
