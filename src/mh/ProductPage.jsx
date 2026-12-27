import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Heart, Share2, Ruler, Truck, Package, CreditCard, RotateCcw, Search, Minus, Plus, X, Check, Link2, MessageCircle, Gem, Award } from "lucide-react";
import { T, COUNTRIES, PAYMENT_METHODS, productShipsTo } from "./strings";
import { S } from "./text";
import { Pic } from "./Pic";
import { ProductPhoto, Rail, discountOf } from "./ProductCard";
import { StarRating } from "./visual";
import { factsOf } from "./facts";
import { productPath } from "./routes";
import { TradeNote } from "./wholesale";
import { LikeButton, VisitorsNote } from "./likes";

const RING_TABLE = [[49.3, 15.7, 5], [51.9, 16.5, 6], [54.4, 17.3, 7], [57.0, 18.1, 8], [59.5, 18.9, 9], [62.1, 19.8, 10], [64.6, 20.6, 11], [67.2, 21.4, 12], [69.7, 22.2, 13]];

export function SizeGuide({ lang, onClose }) {
  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet narrow" role="dialog" aria-modal="true" aria-label={S.sizeGuide[lang]} onClick={(e) => e.stopPropagation()}>
        <header><h2>{S.guideTitle[lang]}</h2><button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button></header>
        <div className="mh-sheet-body">
          <ol className="mh-steps">{S.guideSteps.map((s, i) => <li key={i}>{s[lang]}</li>)}</ol>
          <table className="mh-table">
            <thead><tr><th>{S.guideCirc[lang]}</th><th>{S.guideDiam[lang]}</th><th>{S.guideUs[lang]}</th></tr></thead>
            <tbody>{RING_TABLE.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i < 2 ? c.toFixed(1) : c}</td>)}</tr>)}</tbody>
          </table>
          <p className="mh-note">{S.guideNote[lang]}</p>
        </div>
      </div>
    </div>
  );
}

function ShareMenu({ product, lang }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = window.location.origin + productPath(product) + (lang === "ar" ? "" : "?lang=" + lang);
  const name = product.name[lang];
  const click = async () => {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: name, url }); } catch { /* أغلق الزبون نافذة المشاركة */ }
    } else setOpen((v) => !v);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt(S.copy[lang], url); } };
  const u = encodeURIComponent(url), n = encodeURIComponent(name + "\n" + url);
  return (
    <div className="mh-share">
      <button className="mh-ghost" onClick={click} aria-expanded={open}><Share2 size={16} /> {S.share[lang]}</button>
      {open && (
        <div className="mh-share-pop">
          <a href={`https://wa.me/?text=${n}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer">Facebook</a>
          <a href={`https://t.me/share/url?url=${u}&text=${encodeURIComponent(name)}`} target="_blank" rel="noopener noreferrer">Telegram</a>
          <a href={`https://x.com/intent/post?url=${u}&text=${encodeURIComponent(name)}`} target="_blank" rel="noopener noreferrer">X</a>
          <button onClick={copy}>{copied ? <Check size={14} /> : <Link2 size={14} />} {(copied ? S.copied : S.copy)[lang]}</button>
        </div>
      )}
    </div>
  );
}

export function ProductPage({ p, ctx, category, related, mayLike, reviewsNode, weightNode, onBack, onCategory, onZoom, onBuyNow, whatsapp, pages }) {
  const { lang, isRTL, fmtPrice, favorites, toggleFavorite, addToCart, ratingSummary, categories } = ctx;
  const [img, setImg] = useState(0);
  const [size, setSize] = useState(p.sizes?.length === 1 ? p.sizes[0] : null);
  const [sizeRequest, setSizeRequest] = useState("");
  const [qty, setQty] = useState(1);
  const [needSize, setNeedSize] = useState(false);
  const [guide, setGuide] = useState(false);
  const [done, setDone] = useState(false);
  const stripRef = useRef(null);
  const headRef = useRef(null);

  useEffect(() => { headRef.current?.focus({ preventScroll: true }); }, []);

  const f = factsOf(p);
  const photos = p.images?.length ? p.images : p.thumbnails || [];
  const sold = !(p.stock > 0);
  const off = discountOf(p);
  const rating = ratingSummary(p.id);
  const Back = isRTL ? ArrowRight : ArrowLeft;
  const fav = favorites.has(p.id);
  const isRing = !!category?.requiresRingSize || /خاتم|خواتم/.test(p.name.ar) || p.cat === "rings";
  const canRequestSize = category?.requiresRingSize && (p.countries || []).includes("lebanon");

  const goTo = (i) => {
    setImg(i);
    const el = stripRef.current;
    // scrollIntoView كان يحرّك الصفحة نفسها أيضًا
    if (el?.children[i]) el.scrollBy({ left: el.children[i].getBoundingClientRect().left - el.getBoundingClientRect().left, behavior: "smooth" });
  };
  const onStripScroll = () => {
    const el = stripRef.current;
    if (el) setImg(Math.min(photos.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  };
  const add = (buy) => {
    if (sold) return;
    if (p.sizes?.length > 1 && !size) { setNeedSize(true); document.getElementById("mh-sizes")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const ok = addToCart(p, size || p.sizes?.[0], qty, sizeRequest);
    if (buy) return onBuyNow();
    if (!ok) return;
    setDone(true); setTimeout(() => setDone(false), 2200);
  };

  const spec = [
    [S.metal[lang], f.metal ? S[f.metal][lang] : null],
    [S.hallmark[lang], f.purity ? (f.metal === "gold" ? `${f.purity}${lang === "ar" ? "" : "K"}` : f.purity) : null],
    [S.stone[lang], f.stone?.name[lang]],
    [T.material[lang], p.mat[lang]],
    [S.weight[lang], p.weightGrams > 0 ? `${p.weightGrams} ${S.gram[lang]}` : null],
    [S.sizes[lang], p.sizes?.length ? p.sizes.join(" · ") : null],
    [T.beadCountLabel[lang], p.beadCount],
    [T.beadSizeLabel[lang], p.beadSize],
    [S.ref[lang], p.barcode],
  ].filter(([, v]) => v);
  const shipCountries = COUNTRIES.filter((c) => productShipsTo(p, c.id)).map((c) => c[lang]).join(lang === "ar" ? "، " : ", ");
  const wa = whatsapp && `https://wa.me/${whatsapp}?text=${encodeURIComponent(`${S.waHello[lang]}\n${p.name[lang]}\n${window.location.origin + productPath(p)}`)}`;

  return (
    <main className="mh-pp">
      <nav className="mh-crumbs" aria-label="breadcrumb">
        <button onClick={onBack} className="mh-back"><Back size={18} /> {S.back[lang]}</button>
        {category && <button onClick={() => onCategory(category.id)}>{category.name[lang]}</button>}
        <span aria-current="page">{p.name[lang]}</span>
      </nav>

      <div className="mh-pp-grid">
        <div className="mh-gallery">
          {photos.length > 1 && (
            <div className="mh-thumbs">
              {photos.map((src, i) => (
                <button key={i} onClick={() => goTo(i)} aria-label={`${S.photo[lang]} ${i + 1}`} aria-current={i === img}>
                  <Pic src={src} fallback={p.thumbnails?.[i]} widths={[160]} sizes="72px" />
                </button>
              ))}
            </div>
          )}
          <div className="mh-stage">
            <div className="mh-strip" ref={stripRef} onScroll={onStripScroll}>
              {(photos.length ? photos : [null]).map((src, i) => (
                <button key={i} onClick={() => photos.length && onZoom(i)} aria-label={T.zoomHint[lang]}>
                  {src ? <Pic src={src} fallback={p.thumbnails?.[i]} widths={[640, 960, 1280]} sizes="(min-width:1024px) 46vw, 100vw" alt={i === 0 ? p.name[lang] : ""} eager={i === 0} /> : <ProductPhoto product={p} lang={lang} />}
                </button>
              ))}
            </div>
            {photos.length > 0 && <span className="mh-zoom"><Search size={13} /> {T.zoomHint[lang]}</span>}
            {photos.length > 1 && <span className="mh-count" dir="ltr">{img + 1} / {photos.length}</span>}
          </div>
        </div>

        <div className="mh-buy">
          {category && <button className="mh-eyebrow" onClick={() => onCategory(category.id)}>{category.name[lang]}</button>}
          <h1 ref={headRef} tabIndex={-1}>{p.name[lang]}</h1>
          {rating && <p className="mh-pp-rate"><StarRating value={rating.avg} size={14} /> {rating.avg.toFixed(1)} ({rating.count})</p>}
          <p className="mh-pp-price">
            <b>{fmtPrice(p.price)}</b>
            {off > 0 && <><s>{fmtPrice(p.originalPrice)}</s><i dir="ltr">−{off}%</i></>}
            <TradeNote p={p} lang={lang} fmtPrice={fmtPrice} />
          </p>
          <div className="mh-facts">
            <span className={"mh-avail" + (sold ? " no" : "")}>{sold ? S.soldOut[lang] : p.stock === 1 ? `${S.inStock[lang]} · ${S.unique[lang]}` : S.inStock[lang]}</span>
            {f.purity === "925" && <span><Award size={14} /> {S.s925[lang]}</span>}
            {f.natural && <span><Gem size={14} /> {S.natural[lang]}</span>}
          </div>
          {weightNode}
          {p.desc[lang] && <p className="mh-pp-desc">{p.desc[lang]}</p>}
          <VisitorsNote id={p.id} stats={ctx.stats} lang={lang} />

          {p.sizes?.length > 0 && (
            <div id="mh-sizes" className="mh-field">
              <div className="mh-field-head"><span>{T.sizeLabel[lang]}</span>{isRing && <button className="mh-textlink" onClick={() => setGuide(true)}><Ruler size={14} /> {S.sizeGuide[lang]}</button>}</div>
              <div className="mh-sizes">
                {p.sizes.map((s) => <button key={s} aria-pressed={size === s} onClick={() => { setSize(s); setNeedSize(false); }}>{s}</button>)}
              </div>
              {needSize && <p className="mh-err" role="alert">{S.chooseSize[lang]}</p>}
            </div>
          )}
          {canRequestSize && (
            <label className="mh-field"><span>{T.requestDifferentSizeLabel[lang]}</span>
              <input value={sizeRequest} onChange={(e) => setSizeRequest(e.target.value)} placeholder={T.sizeRequestPlaceholder[lang]} maxLength={200} />
            </label>
          )}

          {!sold && (
            <div className="mh-cta">
              {p.stock > 1 && (
                <div className="mh-qty" dir="ltr">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="-"><Minus size={14} /></button>
                  <output>{qty}</output>
                  <button onClick={() => setQty((q) => Math.min(p.stock, q + 1))} aria-label="+"><Plus size={14} /></button>
                </div>
              )}
              <button className="mh-btn dark grow" onClick={() => add(false)}>{done ? <><Check size={17} /> {S.addedShort[lang]}</> : T.addToCart[lang]}</button>
              <button className="mh-btn line grow" onClick={() => add(true)}>{T.buyNow[lang]}</button>
            </div>
          )}
          {wa && <a className="mh-btn wa" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> {S.askWa[lang]}</a>}
          <div className="mh-pp-tools">
            <LikeButton id={p.id} ctx={ctx} className="mh-ghost" label size={16} />
            <button className="mh-ghost" aria-pressed={fav} onClick={() => toggleFavorite(p.id)}><Heart size={16} fill={fav ? "currentColor" : "none"} /> {(fav ? T.removeFromFavorites : T.addToFavorites)[lang]}</button>
            <ShareMenu product={p} lang={lang} />
          </div>

          <details open className="mh-acc"><summary>{S.details[lang]}</summary>
            <dl className="mh-spec">{spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </details>
          <details className="mh-acc"><summary><Truck size={16} /> {S.delivery[lang]}</summary>
            <p>{S.shipsTo[lang]}: {shipCountries}.</p>{pages.shipping[lang] && <p className="pre">{pages.shipping[lang]}</p>}
          </details>
          {pages.packaging[lang] && <details className="mh-acc"><summary><Package size={16} /> {S.packaging[lang]}</summary><p className="pre">{pages.packaging[lang]}</p></details>}
          {pages.returns[lang] && <details className="mh-acc"><summary><RotateCcw size={16} /> {S.returns[lang]}</summary><p className="pre">{pages.returns[lang]}</p></details>}
          <details className="mh-acc"><summary><CreditCard size={16} /> {S.payment[lang]}</summary>
            <ul>{PAYMENT_METHODS.map((m) => <li key={m.id}>{m[lang]}</li>)}</ul>
          </details>
        </div>
      </div>

      <section className="mh-pp-reviews"><h2 className="mh-h2">{T.reviewsTitle[lang]}</h2>{reviewsNode}</section>
      {related.length > 0 && <section className="mh-sec"><h2 className="mh-h2">{S.similar[lang]}</h2><Rail products={related} ctx={ctx} label={S.similar[lang]} /></section>}
      {mayLike.length > 0 && <section className="mh-sec"><h2 className="mh-h2">{S.mayLike[lang]}</h2><Rail products={mayLike} ctx={ctx} label={S.mayLike[lang]} /></section>}

      {!sold && (
        <div className="mh-sticky-buy">
          <b>{fmtPrice(p.price)}</b>
          <button className="mh-btn dark grow" onClick={() => add(false)}>{done ? <><Check size={17} /> {S.addedShort[lang]}</> : T.addToCart[lang]}</button>
        </div>
      )}
      {guide && <SizeGuide lang={lang} onClose={() => setGuide(false)} />}
    </main>
  );
}
