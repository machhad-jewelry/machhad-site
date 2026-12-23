import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, X, TrendingUp, TrendingDown, ChevronDown } from "lucide-react";
import { T, localeFor } from "./strings";
import { S } from "./text";
import { marketRows, marketRateFor } from "./market";

const CUR = { USD: "$", XAF: "FCFA", XOF: "FCFA" };

function labelOf(r, lang) {
  if (r.coin) return r.coin.name[lang] || r.coin.name.ar || r.coin.name.en;
  if (r.id === "gold-oz") return S.goldOz[lang];
  if (r.id === "silver-oz") return S.silverOz[lang];
  if (r.karat) return lang === "ar" ? `${S.goldK.ar} ${r.karat}` : `${S.goldK[lang]} ${r.karat}K`;
  if (r.fineness) return `${S.silverF[lang]} ${r.fineness}`;
  return r.pair;
}
const coinSpec = (c, lang) => `${c.weight} ${S.gram[lang]} · ${c.metal === "gold" ? (lang === "ar" ? "عيار " : "") + Math.round((c.purity / 1000) * 24 * 10) / 10 + (lang === "ar" ? "" : "K") : S.purity[lang] + " " + c.purity}`;

function useFormat(lang, currency, fx) {
  return useMemo(() => {
    const n = (v, d) => v.toLocaleString(localeFor(lang), { minimumFractionDigits: d, maximumFractionDigits: d });
    const rate = marketRateFor(currency, fx);
    const cur = rate ? currency : "USD";
    return {
      value: (r) => {
        if (r.rate) return n(r.rate, r.decimals);
        // الأونصة تُتداول بالدولار عالميًا، فتبقى بالدولار؛ الباقي بعملة الزبون
        const usd = r.id.endsWith("-oz") || cur === "USD";
        return `${n(usd ? r.usd : r.usd * rate, usd ? 2 : 0)} ${CUR[usd ? "USD" : cur]}`;
      },
    };
  }, [lang, currency, fx]);
}

function Change({ value }) {
  if (value == null || !Number.isFinite(value)) return null;
  const flat = Math.abs(value) < 0.005;
  const up = value > 0;
  return (
    <span dir="ltr" className={"mh-chg " + (flat ? "" : up ? "up" : "down")}>
      {!flat && (up ? <TrendingUp size={12} /> : <TrendingDown size={12} />)}{flat ? "" : up ? "+" : "−"}{Math.abs(value).toFixed(2)}%
    </span>
  );
}

function timeLabel(iso, lang) {
  const d = new Date(iso);
  const same = d.toDateString() === new Date().toDateString();
  return d.toLocaleString(localeFor(lang), same ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function MarketTicker({ market, config, lang, currency, onOpen }) {
  const rows = useMemo(() => marketRows(market, config), [market.metals, market.prev, market.fx, config]);
  const [paused, setPaused] = useState(() => { try { return localStorage.getItem("mh_ticker_paused") === "1"; } catch { return false; } });
  const trackRef = useRef(null);
  const [copies, setCopies] = useState(2);
  const [seconds, setSeconds] = useState(60);
  const fmt = useFormat(lang, currency, market.fx);
  const moving = config.moving && !paused;

  // السرعة ثابتة بالبكسل/ثانية مهما طال المحتوى، وعدد النسخ يكفي لملء الشاشة بلا فراغ
  useEffect(() => {
    const el = trackRef.current?.firstElementChild;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (!w) return;
      setCopies(Math.max(2, Math.ceil(window.innerWidth / w) + 1));
      setSeconds(w / config.speed);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [rows.length, lang, config.speed]);

  if (!config.enabled || rows.length === 0) return null;
  const toggle = () => { const v = !paused; setPaused(v); try { localStorage.setItem("mh_ticker_paused", v ? "1" : "0"); } catch { /* متابعة */ } };
  const live = !!market.metals?.live;

  return (
    <div className="mh-ticker" data-moving={moving}>
      <button className="mh-ticker-live" onClick={onOpen} aria-label={S.allPrices[lang]}>
        <i className={live ? "on" : ""} />
        <span>{live ? S.live[lang] : S.lastKnown[lang]}</span>
        {market.metals && <time dateTime={market.metals.at}>{timeLabel(market.metals.at, lang)}</time>}
      </button>
      <div className="mh-ticker-view" onClick={onOpen} role="presentation">
        <div className="mh-ticker-track" ref={trackRef} style={{ "--dur": seconds + "s" }}>
          {Array.from({ length: moving ? copies : 1 }, (_, k) => (
            <ul key={k} aria-hidden={k > 0}>
              {rows.map((r) => (
                <li key={r.id}>
                  <span>{labelOf(r, lang)}</span>
                  <b dir="ltr">{fmt.value(r)}</b>
                  <Change value={r.change} />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      {config.moving && (
        <button className="mh-ticker-btn" onClick={toggle} aria-label={(paused ? S.play : S.pause)[lang]} title={(paused ? S.play : S.pause)[lang]}>
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      )}
      <button className="mh-ticker-btn wide" onClick={onOpen}><span>{S.allPrices[lang]}</span><ChevronDown size={14} /></button>
    </div>
  );
}

export function MarketPanel({ market, config, lang, currency, metalGramPrices, fmtPrice, onClose }) {
  const rows = marketRows(market, config);
  const fmt = useFormat(lang, currency, market.fx);
  const groups = [["gold", S.goldGroup], ["silver", S.silverGroup], ["fx", S.fxGroup]];
  const sale = [
    [18, metalGramPrices.gold18], [21, metalGramPrices.gold21], [22, metalGramPrices.gold22],
  ].filter(([, v]) => v > 0).map(([k, v]) => [`${S.goldK[lang]} ${k}${lang === "ar" ? "" : "K"}`, v])
    .concat([[S.silverMen[lang], metalGramPrices.silverMale], [S.silverWomen[lang], metalGramPrices.silverFemale]].filter(([, v]) => v > 0));
  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet mh-market" role="dialog" aria-modal="true" aria-label={S.marketTitle[lang]} onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
            <h2>{S.marketTitle[lang]}</h2>
            {market.metals && <p>{S.updated[lang]}: {timeLabel(market.metals.at, lang)}</p>}
          </div>
          <button onClick={onClose} aria-label={T.close[lang]} className="mh-x"><X size={20} /></button>
        </header>
        <div className="mh-sheet-body">
          {!market.metals && <p className="mh-note">{S.marketDown[lang]}</p>}
          <div className="mh-market-grid">
            {groups.map(([g, title]) => {
              const list = rows.filter((r) => r.group === g);
              if (!list.length) return null;
              return (
                <section key={g} data-metal={g}>
                  <h3>{title[lang]}</h3>
                  <dl>
                    {list.map((r) => (
                      <div key={r.id}>
                        <dt>{labelOf(r, lang)}
                          <small>{r.coin ? coinSpec(r.coin, lang) : r.karat || r.fineness ? S.perGram[lang] : r.fixed ? S.fixedPeg[lang] : ""}</small>
                        </dt>
                        <dd><b dir="ltr">{fmt.value(r)}</b><Change value={r.change} /></dd>
                      </div>
                    ))}
                  </dl>
                </section>
              );
            })}
            {config.showSale && sale.length > 0 && (
              <section data-metal="sale">
                <h3>{S.saleTitle[lang]}</h3>
                <dl>{sale.map(([l, v]) => <div key={l}><dt>{l}<small>{S.perGram[lang]}</small></dt><dd><b dir="ltr">{fmtPrice(v)}</b></dd></div>)}</dl>
              </section>
            )}
          </div>
          <p className="mh-note">{S.rawNote[lang]}</p>
          <p className="mh-note dim">{S.sources[lang]}</p>
        </div>
      </div>
    </div>
  );
}
