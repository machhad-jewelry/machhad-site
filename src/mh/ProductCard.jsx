import React, { useRef } from "react";
import { Heart, Eye, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { T } from "./strings";
import { S } from "./text";
import { Pic } from "./Pic";
import { Gemstone, BeadString, StarRating } from "./visual";
import { productPath } from "./routes";
import { factsOf, isRecent } from "./facts";
import { TradeNote } from "./wholesale";
import { LikeButton, CardVisitors } from "./likes";
import { V } from "./variants";

export const discountOf = (p) => (p.originalPrice > p.price && p.price > 0 ? Math.round((1 - p.price / p.originalPrice) * 100) : 0);
const photosOf = (p) => (p.thumbnails?.length ? p.thumbnails : p.images || []);

export function ProductPhoto({ product, index = 0, lang = "ar", sizes, eager, className }) {
  const src = photosOf(product)[index];
  const [dead, setDead] = React.useState(false);
  if (!src || dead) {
    return <div className="mh-nophoto">{product.cat === "masabih" || product.cat === "bracelets" ? <BeadString color={product.color} /> : <Gemstone color={product.color} />}</div>;
  }
  // المصغّرات الأصلية 360px؛ الكبيرة تُطلب من الصورة الكاملة عبر المصغّر
  return <Pic src={product.images?.[index] || src} fallback={src} widths={[320, 480, 640]} sizes={sizes || "(min-width:1536px) 260px, (min-width:1024px) 24vw, (min-width:640px) 32vw, 48vw"} alt={product.name?.[lang] || ""} eager={eager} className={className} onFail={() => setDead(true)} />;
}

export function ProductCard({ p, ctx, eager }) {
  const { lang, fmtPrice, favorites, toggleFavorite, openProduct, addToCart, setQuickView, ratingSummary, bestIds } = ctx;
  const sold = !(p.stock > 0);
  const off = discountOf(p);
  const f = factsOf(p);
  const fav = favorites.has(p.id);
  const rating = ratingSummary(p.id);
  const second = photosOf(p).length > 1 && photosOf(p)[1] !== photosOf(p)[0];
  const add = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (p.hasVariants || p.sizes?.length > 1) openProduct(p); else { addToCart(p, p.sizes?.[0]); }
  };
  const badge = bestIds.has(p.id) ? S.best[lang] : isRecent(p) ? S.isNew[lang] : p.stock === 1 ? S.unique[lang] : p.stock > 1 && p.stock <= 3 ? `${S.onlyLeft[lang]} ${p.stock}` : null;
  return (
    <article className="mh-card" data-sold={sold}>
      <a href={productPath(p)} className="mh-card-link" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openProduct(p); }}>
        <div className="mh-card-img">
          <ProductPhoto product={p} lang={lang} eager={eager} />
          {second && <div className="mh-card-alt" aria-hidden="true"><ProductPhoto product={p} index={1} lang={lang} /></div>}
          <div className="mh-badges">
            {sold ? <span className="sold">{S.soldOut[lang]}</span> : <>
              {off > 0 && <span className="off" dir="ltr">−{off}%</span>}
              {badge && <span>{badge}</span>}
            </>}
          </div>
        </div>
        <h3>{p.name[lang] || p.name.ar}</h3>
        <p className="mh-card-mat">{p.variants?.length > 1 ? `${V.options[lang]}: ${p.variants.length}${p.mat[lang] ? " · " + p.mat[lang] : ""}` : p.mat[lang]}</p>
        {rating && <span className="mh-card-rate"><StarRating value={rating.avg} size={11} /> ({rating.count})</span>}
        <p className="mh-card-price">
          {p.priceFrom && <span className="mh-from">{V.from[lang]}</span>}
          <b className={off ? "sale" : ""}>{fmtPrice(p.price)}</b>
          {off > 0 && <s>{fmtPrice(p.originalPrice)}</s>}
          <TradeNote p={p} lang={lang} fmtPrice={fmtPrice} />
        </p>
        <span className={"mh-avail" + (sold ? " no" : "")}>{(sold ? S.soldOut : p.madeToOrder ? S.onOrder : S.inStock)[lang]}{f.purity === "925" && !sold ? " · 925" : ""}</span>
        <CardVisitors id={p.id} stats={ctx.stats} lang={lang} />
      </a>
      <div className="mh-card-over">
      <LikeButton id={p.id} ctx={ctx} className="mh-card-like" />
      <button className="mh-card-fav" aria-pressed={fav} aria-label={(fav ? T.removeFromFavorites : T.addToFavorites)[lang]} onClick={() => toggleFavorite(p.id)}>
        <Heart size={17} strokeWidth={1.6} fill={fav ? "currentColor" : "none"} />
      </button>
      {!sold && <>
        <button className="mh-card-quick" onClick={() => setQuickView(p)}><Eye size={15} /> {S.quick[lang]}</button>
        <button className="mh-card-add" onClick={add} aria-label={T.addToCart[lang] + " — " + p.name[lang]}><Plus size={18} /></button>
      </>}
      </div>
    </article>
  );
}

export function Rail({ products, ctx, label }) {
  const ref = useRef(null);
  const go = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="mh-rail-wrap">
      <div className="mh-rail" ref={ref} role="list" aria-label={label}>
        {products.map((p) => <div role="listitem" key={p.id}><ProductCard p={p} ctx={ctx} /></div>)}
      </div>
      {products.length > 4 && <div className="mh-rail-nav" dir="ltr">
        <button onClick={() => go(-1)} aria-label="←"><ChevronLeft size={18} /></button>
        <button onClick={() => go(1)} aria-label="→"><ChevronRight size={18} /></button>
      </div>}
    </div>
  );
}
