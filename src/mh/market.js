// أسعار السوق الحيّة. كل رقم هنا من مصدر حقيقي أو محسوب منه؛ عند غياب المصدر يختفي السطر بدل رقم مفترض.
//  - المعادن: gold-api.com (لحظي، كل دقيقة)، والبديل currency-api (يومي).
//  - إغلاق اليوم السابق لنسبة التغيّر: currency-api بتاريخ الأمس.
//  - اليورو/الدولار: Frankfurter (البنك المركزي الأوروبي، يومي أيام العمل).
//  - الفرنك الإفريقي: سعره مثبّت رسميًا على اليورو (1 يورو = 655.957) لكل من XAF وXOF، فيُحسب منه.
import { useEffect, useRef, useState } from "react";

export const OZ_GRAMS = 31.1034768;
export const CFA_PER_EUR = 655.957;

const getJson = async (url) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally { clearTimeout(t); }
};
const isoDay = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

async function dailyMetals(tag) {
  const base = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/`;
  const [g, s] = await Promise.all([getJson(base + "xau.min.json"), getJson(base + "xag.min.json")]);
  const gold = Number(g.xau?.usd), silver = Number(s.xag?.usd);
  if (!(gold > 0) || !(silver > 0)) throw new Error("bad data");
  return { gold, silver, at: new Date(g.date + "T00:00:00Z").toISOString(), day: g.date };
}
async function liveMetals() {
  const [g, s] = await Promise.all([getJson("https://api.gold-api.com/price/XAU"), getJson("https://api.gold-api.com/price/XAG")]);
  const gold = Number(g.price), silver = Number(s.price);
  if (!(gold > 0) || !(silver > 0)) throw new Error("bad data");
  return { gold, silver, at: g.updatedAt || new Date().toISOString(), live: true };
}
async function fetchFx() {
  const j = await getJson(`https://api.frankfurter.dev/v1/${isoDay(-9)}..?base=EUR&symbols=USD`);
  const days = Object.keys(j.rates || {}).sort();
  const last = days[days.length - 1], prev = days[days.length - 2];
  const eurusd = Number(j.rates?.[last]?.USD);
  if (!(eurusd > 0)) throw new Error("bad data");
  return { eurusd, eurusdPrev: Number(j.rates?.[prev]?.USD) || null, day: last };
}

// source: live | daily | manual — المشرف يختاره. manual = الأسعار المحفوظة بتبويب "أسعار المعادن"
export function useMarket({ source, stored, enabled = true, onLive }) {
  const [metals, setMetals] = useState(null);
  const [prev, setPrev] = useState(null);
  const [fx, setFx] = useState(null);
  const cb = useRef(onLive);
  cb.current = onLive;

  useEffect(() => {
    if (!enabled) return;
    let dead = false;
    const loadMetals = async () => {
      if (document.hidden) return;
      if (source === "manual") return;
      for (const fn of source === "daily" ? [() => dailyMetals("latest")] : [liveMetals, () => dailyMetals("latest")]) {
        try {
          const m = await fn();
          if (!dead) { setMetals(m); if (m.live) cb.current?.(m); }
          return;
        } catch { /* المصدر التالي */ }
      }
    };
    setMetals(null);
    loadMetals();
    const id = setInterval(loadMetals, source === "daily" ? 3600000 : 60000);
    const onVisible = () => { if (!document.hidden) loadMetals(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { dead = true; clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [source, enabled]);

  useEffect(() => {
    if (!enabled) return;
    let dead = false;
    const load = () => {
      dailyMetals(isoDay(-1)).then((p) => !dead && setPrev(p), () => {});
      fetchFx().then((f) => !dead && setFx(f), () => {});
    };
    load();
    const id = setInterval(load, 3600000);
    return () => { dead = true; clearInterval(id); };
  }, [enabled]);

  const fallback = stored?.goldOunce > 0 && stored?.updatedAt ? { gold: stored.goldOunce, silver: stored.silverOunce, at: stored.updatedAt } : null;
  const m = metals || fallback;
  return { metals: m, prev: m && (m.live || m.day) && prev && prev.day !== m.day ? prev : null, fx };
}

const pct = (now, before) => (now > 0 && before > 0 ? (now / before - 1) * 100 : null);

// يبني كل الأسطر. value بالدولار للمعادن، و rate رقم صرف للعملات
export function marketRows({ metals, prev, fx }, ticker) {
  const rows = [];
  const show = (id) => !ticker.hidden.includes(id);
  if (metals) {
    const gCh = prev ? pct(metals.gold, prev.gold) : null;
    const sCh = prev ? pct(metals.silver, prev.silver) : null;
    const g = metals.gold / OZ_GRAMS, s = metals.silver / OZ_GRAMS;
    const coins = (metal, gram, change) => ticker.coins
      .filter((c) => c.metal === metal && c.show && c.weight > 0 && c.purity > 0)
      .forEach((c) => rows.push({ id: "coin-" + c.id, group: metal, coin: c, usd: gram * c.weight * (c.purity / 1000), change }));
    if (show("gold-oz")) rows.push({ id: "gold-oz", group: "gold", usd: metals.gold, change: gCh, decimals: 2 });
    if (show("coins-gold")) coins("gold", g, gCh);
    [24, 22, 21, 18].forEach((k) => show("gold-" + k) && rows.push({ id: "gold-" + k, group: "gold", karat: k, usd: (g * k) / 24, change: gCh, decimals: 2 }));
    if (show("silver-oz")) rows.push({ id: "silver-oz", group: "silver", usd: metals.silver, change: sCh, decimals: 2 });
    if (show("coins-silver")) coins("silver", s, sCh);
    [999, 925].forEach((f) => show("silver-" + f) && rows.push({ id: "silver-" + f, group: "silver", fineness: f, usd: s * (f / 1000), change: sCh, decimals: 2 }));
  }
  if (fx) {
    const usdCfa = CFA_PER_EUR / fx.eurusd;
    const usdCh = fx.eurusdPrev ? pct(1 / fx.eurusd, 1 / fx.eurusdPrev) : null;
    if (show("usd-xaf")) rows.push({ id: "usd-xaf", group: "fx", pair: "USD / XAF", rate: usdCfa, change: usdCh, decimals: 2 });
    if (show("usd-xof")) rows.push({ id: "usd-xof", group: "fx", pair: "USD / XOF", rate: usdCfa, change: usdCh, decimals: 2 });
    if (show("eur-usd")) rows.push({ id: "eur-usd", group: "fx", pair: "EUR / USD", rate: fx.eurusd, change: fx.eurusdPrev ? pct(fx.eurusd, fx.eurusdPrev) : null, decimals: 4 });
    if (show("eur-xaf")) rows.push({ id: "eur-xaf", group: "fx", pair: "EUR / CFA", rate: CFA_PER_EUR, change: null, fixed: true, decimals: 3 });
  }
  return rows;
}

// تحويل سعر المعدن الخام للعملة المختارة بسعر السوق (وليس سعر صرف المتجر)
export const marketRateFor = (currency, fx) => (currency === "USD" ? 1 : fx ? CFA_PER_EUR / fx.eurusd : null);
