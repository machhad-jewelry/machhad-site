import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Gem, Award, Truck, PenTool, SlidersHorizontal, X, Search, Heart, ShoppingBag, User, Menu, Home as HomeIcon, LayoutGrid, Clock, CreditCard, Eye, MessageCircle, Phone, MapPin } from "lucide-react";
import { T, COUNTRIES, PAYMENT_METHODS, localeFor } from "./strings";
import { S, pieces } from "./text";
import { Pic } from "./Pic";
import { ProductCard, ProductPhoto, Rail, discountOf } from "./ProductCard";
import { CategoryTree, CountryBar, FilterPanel, activeFilters } from "./Filters";
import { StarRating } from "./visual";
import { STONES, factsOf, genderOf, isRecent, searchProducts } from "./facts";
import { categoryImage } from "./img";
import { socialUrl, PAGE_IDS } from "./config";
import { StoryLink } from "./StoryPage";
import { V, variantFor } from "./variants";

const Fwd = ({ lang, size = 16 }) => (lang === "ar" ? <ChevronLeft size={size} /> : <ChevronRight size={size} />);
const hasPhoto = (p) => !!(p.thumbnails?.length || p.images?.length);
const comma = (lang) => (lang === "ar" ? "، " : ", ");

export function Splash({ leaving }) {
  const [gone, setGone] = useState(false);
  useEffect(() => { if (!leaving) return; const id = setTimeout(() => setGone(true), 950); return () => clearTimeout(id); }, [leaving]);
  if (gone) return null;
  return <div className={"mh-splash" + (leaving ? " out" : "")} aria-hidden="true"><img src="/brand/logo.webp" width="520" height="293" alt="" /></div>;
}

export const Logo = ({ onClick }) => (
  <a href="/" className="mh-logo" aria-label="مَشهد Machhad" onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onClick(); }}>
    <img src="/brand/mark.webp" width="228" height="188" alt="" />
    <span><b>مَشهد</b><small className="mh-latin">MACHHAD</small></span>
  </a>
);

const LangPick = ({ lang, setLang }) => (
  <select className="mh-pick" value={lang} onChange={(e) => setLang(e.target.value)} aria-label={S.language[lang]}>
    <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option>
  </select>
);
const CurPick = ({ lang, currency, setCurrency, currencies }) => (
  <select className="mh-pick" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label={S.currency[lang]}>
    {currencies.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
  </select>
);

export function Header({ lang, setLang, currency, setCurrency, currencies, cats, category, onHome, onCategory, onStory, onStoryPage, open, favCount, cartCount, session, avatar }) {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    // هامش بين الحدّين حتى لا يهتز الارتفاع عند نقطة واحدة
    const f = () => setSmall((s) => (s ? window.scrollY > 60 : window.scrollY > 140));
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return (<>
    <header className={"mh-header" + (small ? " small" : "")}>
      <div className="mh-wrap mh-header-in">
        <div>
          <button className="mh-icon mh-menu-btn" onClick={() => open("menu")} aria-label={S.menu[lang]}><Menu size={23} strokeWidth={1.6} /><span>{S.menu[lang]}</span></button>
        </div>
        <Logo onClick={onHome} />
        <div className="mh-tools">
          <span className="mh-hide-m" style={{ display: "contents" }}><LangPick lang={lang} setLang={setLang} /><CurPick lang={lang} currency={currency} setCurrency={setCurrency} currencies={currencies} /></span>
          <button className="mh-icon mh-hide-m" onClick={() => open("search")} aria-label={T.search[lang]}><Search size={21} strokeWidth={1.6} /></button>
          <button className="mh-icon mh-hide-m" onClick={() => open("favorites")} aria-label={T.favorites[lang]}><Heart size={21} strokeWidth={1.6} />{favCount > 0 && <span className="mh-dot">{favCount}</span>}</button>
          <button className="mh-icon" onClick={() => open("account")} aria-label={(session ? T.myAccount : T.customerLoginTitle)[lang]}>{avatar ? <img src={avatar} alt="" style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover" }} /> : <User size={21} strokeWidth={1.6} />}</button>
          <button className="mh-icon mh-hide-m" onClick={() => open("cart")} aria-label={T.cart[lang]}><ShoppingBag size={21} strokeWidth={1.6} />{cartCount > 0 && <span className="mh-dot">{cartCount}</span>}</button>
        </div>
      </div>
    </header>
    {/* صف مستقل يتّسع لكل التصنيفات بكل اللغات، ويختفي مع التمرير بينما يبقى زر القائمة */}
    <nav className="mh-nav mh-wrap" aria-label={S.categories[lang]}>
      <button aria-current={category === "all"} onClick={() => onCategory("all")}>{T.all[lang]}</button>
      {cats.map((c) => <button key={c.id} aria-current={category === c.id} onClick={() => onCategory(c.id)}>{c.name[lang]}</button>)}
      <StoryLink lang={lang} onGo={onStory} current={onStoryPage} />
    </nav>
  </>);
}

export function MobileNav({ lang, active, open, onHome, favCount, cartCount }) {
  const items = [["home", HomeIcon, T.navHome, onHome], ["menu", LayoutGrid, T.navCategories, () => open("menu")], ["search", Search, T.search, () => open("search")], ["favorites", Heart, T.favorites, () => open("favorites"), favCount], ["cart", ShoppingBag, T.cart, () => open("cart"), cartCount]];
  return (
    <nav className="mh-mnav" aria-label={S.menu[lang]}>
      {items.map(([id, Icon, label, fn, n]) => <button key={id} onClick={fn} aria-current={active === id}><Icon size={21} strokeWidth={1.7} />{label[lang]}{n > 0 && <span className="mh-dot">{n}</span>}</button>)}
    </nav>
  );
}

export function MenuSheet({ lang, setLang, currency, setCurrency, currencies, tree, category, filters, total, onPick, onStory, onClose }) {
  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet narrow" role="dialog" aria-modal="true" aria-label={S.categories[lang]} onClick={(e) => e.stopPropagation()}>
        <header><h2>{S.categories[lang]}</h2><button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button></header>
        <div className="mh-sheet-body">
          <CategoryTree lang={lang} tree={tree} category={category} filters={filters} total={total} onPick={onPick} />
          <StoryLink lang={lang} onGo={onStory} className="mh-menu-story" />
          <div className="mh-two" style={{ marginTop: 20 }}>
            <label className="mh-field"><span>{S.language[lang]}</span><LangPick lang={lang} setLang={setLang} /></label>
            <label className="mh-field"><span>{S.currency[lang]}</span><CurPick lang={lang} currency={currency} setCurrency={setCurrency} currencies={currencies} /></label>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TrustStrip({ lang, products }) {
  const f = products.map(factsOf);
  const stones = [...new Set(f.filter((x) => x.stone).map((x) => x.stone))].slice(0, 4).map((s) => s.name[lang]).join(comma(lang));
  const items = [
    f.some((x) => x.natural) && [Gem, { ar: "أحجار طبيعية", en: "Natural stones", fr: "Pierres naturelles" }[lang], stones],
    f.some((x) => x.purity === "925") && [Award, S.s925[lang], { ar: "مذكورة على كل قطعة تحملها", en: "Marked on every piece that carries it", fr: "Indiqué sur chaque pièce concernée" }[lang]],
    [Truck, S.deliverTitle[lang], COUNTRIES.map((c) => c[lang].split(" — ")[0]).join(comma(lang))],
    [PenTool, { ar: "تصميم باسمك", en: "Made with your name", fr: "À votre prénom" }[lang], { ar: "ترى السعر قبل أن تلتزم", en: "You see the price before committing", fr: "Prix communiqué avant tout engagement" }[lang]],
    [CreditCard, S.payTitle[lang], { ar: "بطاقة، تحويل أو عند الاستلام", en: "Card, transfer or cash on delivery", fr: "Carte, virement ou à la livraison" }[lang]],
  ].filter(Boolean).slice(0, 4);
  return <div className="mh-trust"><ul className="mh-wrap">{items.map(([Icon, a, b]) => <li key={a}><Icon size={24} strokeWidth={1.4} /><div><b>{a}</b><span>{b}</span></div></li>)}</ul></div>;
}

const CatImage = ({ c, cover, lang, sizes }) => <Pic src={c?.image ? (c.image.startsWith("data:") ? c.image : categoryImage(c.id)) : cover?.images?.[0] || cover?.thumbnails?.[0]} fallback={cover?.images?.[0]} widths={[320, 640, 960]} sizes={sizes} alt={c?.name?.[lang] || ""} />;

export function CategoryTiles({ lang, cats, products, countOf, onCategory }) {
  const list = cats.map((c) => ({ c, cover: products.find((p) => p.cat === c.id && hasPhoto(p)), n: countOf(c.id) })).filter((x) => x.c.image || x.cover);
  if (!list.length) return null;
  return (
    <section id="mh-categories-section" className="mh-wrap mh-sec">
      <div className="mh-sec-head"><h2 className="mh-h2">{{ ar: "اختر ما يشبهك", en: "Find what suits you", fr: "Trouvez ce qui vous ressemble" }[lang]}</h2></div>
      <div className={"mh-cats" + (list.length > 6 ? " many" : "")}>
        {list.map(({ c, cover, n }) => (
          <button key={c.id} className="mh-cat mh-cutbox" onClick={() => onCategory(c.id)}>
            <CatImage c={c} cover={cover} lang={lang} sizes="(min-width:1024px) 34vw, 50vw" />
            <div><h3>{c.name[lang]}</h3>{n > 0 && <p>{pieces(n, lang)}</p>}</div>
          </button>
        ))}
      </div>
    </section>
  );
}

export function EditTabs({ lang, products, bestIds, bestRank, trending, ctx }) {
  const tabs = useMemo(() => {
    const byNew = products.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    const recent = byNew.filter((p) => isRecent(p));
    const ids = new Set(products.map((p) => p.id));
    return [
      { id: "new", t: recent.length ? S.tabNew : S.tabLatest, list: recent.length ? recent : byNew.slice(0, 10) },
      { id: "best", t: S.tabBest, list: products.filter((p) => bestIds.has(p.id)).sort((a, b) => bestRank.get(b.id) - bestRank.get(a.id)) },
      { id: "picks", t: S.tabPicks, list: products.filter((p) => p.featured) },
      { id: "unique", t: S.tabUnique, list: products.filter((p) => p.stock === 1) },
      { id: "offers", t: S.tabOffers, list: products.filter((p) => discountOf(p) > 0).sort((a, b) => discountOf(b) - discountOf(a)) },
      { id: "popular", t: S.tabPopular, list: trending.filter((p) => ids.has(p.id)) },
    ].filter((x) => x.list.length);
  }, [products, bestIds, bestRank, trending]);
  const [tab, setTab] = useState("new");
  const cur = tabs.find((x) => x.id === tab) || tabs[0];
  if (!cur) return null;
  return (
    <section className="mh-wrap mh-sec">
      <h2 className="mh-h2" style={{ marginBottom: 14 }}>{S.editTitle[lang]}</h2>
      <div className="mh-tabs" role="tablist">{tabs.map((x) => <button key={x.id} role="tab" aria-selected={x === cur} onClick={() => setTab(x.id)}>{x.t[lang]}</button>)}</div>
      <Rail key={cur.id} products={cur.list.slice(0, 12)} ctx={ctx} label={cur.t[lang]} />
    </section>
  );
}

export function GenderDuo({ lang, products, allProducts, cats, onGender, onDesign }) {
  const catOf = Object.fromEntries(cats.map((c) => [c.id, c]));
  const side = (g) => {
    const mine = products.filter((p) => genderOf(p, catOf[p.cat]) === g);
    const c = cats.find((x) => x.image && genderOf({ name: {}, mat: {}, desc: {} }, x) === g);
    const cover = [...mine, ...allProducts.filter((p) => genderOf(p, catOf[p.cat]) === g)].find(hasPhoto);
    return c || cover ? { g, n: mine.length, c, cover } : null;
  };
  const sides = [side("men"), side("women")].filter(Boolean);
  if (sides.length < 2) return null;
  return (
    <section className="mh-wrap mh-sec"><div className="mh-duo">
      {sides.map((s) => (
        <button key={s.g} className="mh-cat mh-cutbox" onClick={() => (s.n ? onGender(s.g) : onDesign())}>
          <CatImage c={s.c && { ...s.c, name: {} }} cover={s.cover} lang={lang} sizes="50vw" />
          <div><h3>{(s.g === "men" ? S.menTitle : S.womenTitle)[lang]}</h3><p>{(s.n ? S.shopIt : S.womenEmpty)[lang]} <Fwd lang={lang} /></p></div>
        </button>
      ))}
    </div></section>
  );
}

const SORTS = [["", T.sortFeatured], ["newest", T.sortNewest], ["price_asc", T.sortPriceAsc], ["price_desc", T.sortPriceDesc], ["popular", T.sortPopular]];

export function Shop({ lang, list, tree, total, category, catObj, filters, setFilters, clear, base, maxPrice, onPick, open, onDesign, ctx, hasBest }) {
  const n = activeFilters(filters);
  const panel = <FilterPanel lang={lang} filters={filters} set={setFilters} base={base} maxPrice={maxPrice} fmtPrice={ctx.fmtPrice} onClear={clear} />;
  return (
    <section id="shop" className="mh-wrap mh-sec" style={{ scrollMarginTop: 20 }}>
      <div className="mh-sec-head"><div><h2 className="mh-h2">{catObj ? catObj.name[lang] : S.shopTitle[lang]}</h2>{catObj?.description?.[lang] && <p className="mh-lead">{catObj.description[lang]}</p>}</div></div>
      <CountryBar lang={lang} value={filters.country} base={base} onPick={(country) => setFilters({ country })} />
      <div className="mh-pills">
        <button aria-current={category === "all"} onClick={() => onPick("all", "")}>{T.all[lang]}</button>
        {tree.map((c) => <button key={c.id} aria-current={category === c.id} onClick={() => onPick(c.id, "")}>{c.name[lang]}</button>)}
      </div>
      <div className="mh-shop">
        <aside className="mh-side"><h3>{S.categories[lang]}</h3><CategoryTree lang={lang} tree={tree} category={category} filters={filters} total={total} onPick={onPick} />{panel}</aside>
        <div>
          <div className="mh-bar">
            <span role="status">{pieces(list.length, lang)}</span>
            <button className="mh-ghost mh-only-m" style={{ gridAutoFlow: "column" }} onClick={() => open("filters")}><SlidersHorizontal size={16} /> {T.filtersLabel[lang]}{n > 0 ? ` (${n})` : ""}</button>
            <label><select className="mh-pick" style={{ display: "block" }} value={filters.sort} onChange={(e) => setFilters({ sort: e.target.value })} aria-label={T.sortFeatured[lang]}>
              {[...SORTS, ...(hasBest ? [["best", S.tabBest]] : [])].map(([v, t]) => <option key={v} value={v}>{t[lang]}</option>)}
            </select></label>
          </div>
          <div className="mh-grid">
            {list.map((p) => <ProductCard key={p.id} p={p} ctx={ctx} />)}
            {!list.length && (
              <div className="mh-empty"><b>{S.noMatch[lang]}</b><p className="mh-note">{S.noMatchHint[lang]}</p>
                <div>{n > 0 && <button className="mh-btn line" onClick={clear}>{S.clearAll[lang]}</button>}<button className="mh-btn dark" onClick={onDesign}>{S.dsTitle[lang]}</button></div></div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FilterSheet({ lang, count, onClose, children }) {
  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet narrow" role="dialog" aria-modal="true" aria-label={T.filtersLabel[lang]} onClick={(e) => e.stopPropagation()}>
        <header><h2>{T.filtersLabel[lang]}</h2><button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button></header>
        <div className="mh-sheet-body">{children}</div>
        <footer><button className="mh-btn dark" onClick={onClose}>{S.showResults[lang]} ({count})</button></footer>
      </div>
    </div>
  );
}

export function StoneRow({ lang, products, onStone }) {
  const used = new Set();
  const list = STONES.map((s) => {
    const items = products.filter((p) => factsOf(p).stone === s);
    const cover = items.find((p) => hasPhoto(p) && !used.has(p.id)) || items[0];
    if (cover) used.add(cover.id);
    return { s, n: items.length, cover };
  }).filter((x) => x.n);
  if (!list.length) return null;
  return (
    <section className="mh-wrap mh-sec">
      <div className="mh-sec-head"><h2 className="mh-h2">{{ ar: "تسوّق حسب الحجر", en: "Shop by stone", fr: "Acheter par pierre" }[lang]}</h2></div>
      <div className="mh-stones">{list.map(({ s, n, cover }) => <button key={s.key} onClick={() => onStone(s.key)}><div className="ph"><ProductPhoto product={cover} lang={lang} sizes="220px" /></div><b>{s.name[lang]}</b><span>{pieces(n, lang)}</span></button>)}</div>
    </section>
  );
}

export function OfferBanner({ lang, products, fmtPrice, openProduct, onAll }) {
  const list = products.filter((p) => discountOf(p) > 0).sort((a, b) => discountOf(b) - discountOf(a));
  const p = list[0];
  if (!p) return null;
  return (
    <section className="mh-wrap mh-sec"><div className="mh-offer mh-cutbox">
      <div className="mh-offer-img"><ProductPhoto product={p} lang={lang} sizes="(min-width:768px) 40vw, 100vw" /></div>
      <div>
        <span className="mh-eyebrow">{S.newsOffer[lang]}</span><h2>{p.name[lang]}</h2>
        <p><b>{fmtPrice(p.price)}</b><s>{fmtPrice(p.originalPrice)}</s><i dir="ltr">−{discountOf(p)}%</i></p>
        <div className="mh-offer-cta"><button className="mh-btn light" onClick={() => openProduct(p)}>{S.see[lang]}</button>{list.length > 1 && <button className="mh-textlink" onClick={onAll}>{S.tabOffers[lang]} ({list.length})</button>}</div>
      </div>
    </div></section>
  );
}

export function Gifts({ lang, products, fmtPrice, onBudget }) {
  // حدود الميزانية من أسعار القطع المتوفرة فعلًا
  let last = 0;
  const budgets = [25, 50, 100, 150, 250, 500, 1000].map((v) => ({ v, n: products.filter((p) => p.price > 0 && p.price <= v).length })).filter((b) => b.n > last && (last = b.n)).slice(0, 4);
  if (budgets.length < 2) return null;
  return (
    <section className="mh-dark" style={{ marginTop: "clamp(56px,7vw,104px)" }}>
      <img className="mh-water" src="/brand/mark.webp" alt="" loading="lazy" />
      <div className="mh-wrap mh-gifts">
        <div><span className="mh-eyebrow">{S.giftsEyebrow[lang]}</span><h2 className="mh-h2" style={{ margin: "6px 0 12px" }}>{S.giftsTitle[lang]}</h2><p className="mh-lead">{S.giftsText[lang]}</p></div>
        <div className="mh-budgets">{budgets.map((b) => <button key={b.v} onClick={() => onBudget(b.v)}><small>{S.giftUpTo[lang]}</small><b>{fmtPrice(b.v)}</b><small>{pieces(b.n, lang)}</small></button>)}</div>
      </div>
    </section>
  );
}

export function MakeYours({ lang, onDesign }) {
  const [text, setText] = useState("");
  const word = text.trim() || (lang === "ar" ? "اسمك هنا" : lang === "fr" ? "Votre nom" : "Your name");
  const ar = /[\u0600-\u06FF]/.test(word);
  return (
    <section className="mh-make" style={{ marginTop: "clamp(56px,7vw,104px)" }}><div className="mh-wrap">
      <div>
        <h2 className="mh-h2" style={{ marginBottom: 12 }}>{S.dsTitle[lang]}</h2><p className="mh-lead">{S.dsIntro[lang]}</p>
        <form onSubmit={(e) => { e.preventDefault(); onDesign(text.trim()); }}>
          <input dir="auto" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} placeholder={T.customDesignTextPlaceholder[lang]} aria-label={S.dsText[lang]} />
          <button className="mh-btn dark">{{ ar: "أكمل التصميم", en: "Continue", fr: "Continuer" }[lang]}</button>
        </form>
        <ol>{[{ ar: "ذهب أو فضة", en: "Gold or silver", fr: "Or ou argent" }, { ar: "الخط الذي تحبه", en: "The lettering you like", fr: "L'écriture de votre choix" }, { ar: "صورة مرجعية إن وُجدت", en: "A reference photo if you have one", fr: "Une photo de référence si besoin" }].map((x) => <li key={x.en}>{x[lang]}</li>)}</ol>
      </div>
      <div className="mh-plate mh-cutbox" aria-hidden="true"><div className="mh-piece necklace"><span dir="auto" style={{ fontFamily: ar ? "'Aref Ruqaa', serif" : "'Cormorant Garamond', serif", fontSize: `clamp(34px, ${Math.max(6, 16 - word.length * 0.45)}cqw, 100px)` }}>{word}</span></div></div>
    </div></section>
  );
}

export function Story({ lang, product }) {
  return (
    <section id="mh-story" className="mh-dark mh-story" style={{ marginTop: "clamp(56px,7vw,104px)" }}>
      <div className="mh-story-img">{product && <ProductPhoto product={product} index={product.images?.length > 1 ? 1 : 0} lang={lang} sizes="(min-width:768px) 50vw, 100vw" />}</div>
      <div>
        <h2 className="mh-h2">{{ ar: "كل حجر يُختار، ثم يُصاغ باليد", en: "Every stone is chosen, then set by hand", fr: "Chaque pierre est choisie, puis sertie à la main" }[lang]}</h2>
        <p className="mh-lead">{{ ar: "نبدأ من الحجر، ثم نصوغ له إطاره ونصقله يدويًا حتى يأخذ مكانه. لذلك لا تتطابق قطعتان من قطعنا.", en: "We start from the stone, craft its setting and polish it by hand until it sits just right. That's why no two of our pieces are alike.", fr: "Nous partons de la pierre, façonnons sa monture et la polissons à la main jusqu'à ce qu'elle trouve sa place. Aucune de nos pièces n'est identique." }[lang]}</p>
        <ul>{[{ ar: "انتقاء الحجر", en: "Choosing the stone", fr: "Le choix de la pierre" }, { ar: "صياغة الإطار", en: "Crafting the setting", fr: "Le façonnage de la monture" }, { ar: "التلميع والتشطيب اليدوي", en: "Hand polishing and finishing", fr: "Le polissage à la main" }].map((x) => <li key={x.en}>{x[lang]}</li>)}</ul>
      </div>
    </section>
  );
}

export function Reviews({ lang, reviews, products, openProduct }) {
  const list = reviews.filter((r) => r.comment && r.rating >= 1).slice(0, 6);
  if (!list.length) return null;
  return (
    <section className="mh-wrap mh-sec"><div className="mh-sec-head"><div><span className="mh-eyebrow">{S.reviewsEyebrow[lang]}</span><h2 className="mh-h2">{S.reviewsTitle[lang]}</h2></div></div>
      <div className="mh-reviews">{list.map((r) => { const p = products.find((x) => x.id === r.product_id); return <blockquote key={r.id}><StarRating value={r.rating} size={15} /><p>{r.comment}</p><footer>{r.customer_name}{p && <> · <button onClick={() => openProduct(p)}>{p.name[lang]}</button></>}</footer></blockquote>; })}</div>
    </section>
  );
}

// صفحات المعلومات: تظهر فقط بعد أن يكتبها المشرف؛ الشحن وحده له حد أدنى حقيقي من بيانات المتجر
export const pageHasContent = (id, pages, lang) => id === "shipping" || !!(pages[id]?.[lang] || pages[id]?.ar);
export function InfoSheet({ id, lang, pages, onClose }) {
  const own = pages[id]?.[lang] || pages[id]?.ar || "";
  return (
    <div className="mh-sheet-back" onClick={onClose}>
      <div className="mh-sheet narrow" role="dialog" aria-modal="true" aria-label={S.pages[id][lang]} onClick={(e) => e.stopPropagation()}>
        <header><h2>{S.pages[id][lang]}</h2><button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button></header>
        <div className="mh-sheet-body">
          {id === "shipping" && <div style={{ marginBottom: own ? 16 : 0 }}><p>{S.shippingFacts[lang]}</p><ul style={{ margin: "6px 0 12px", paddingInlineStart: 20, listStyle: "disc" }}>{COUNTRIES.map((c) => <li key={c.id}>{c[lang]}</li>)}</ul><p>{S.shippingFacts2[lang]}</p></div>}
          {own && <p className="pre">{own}</p>}
        </div>
      </div>
    </div>
  );
}

export function Footer({ lang, setLang, cats, onCategory, onStory, onDesign, open, pages, contact, whatsapp, storeInfo, visits }) {
  const ig = socialUrl("instagram", contact.instagram), tt = socialUrl("tiktok", contact.tiktok);
  const ext = { target: "_blank", rel: "noopener noreferrer" };
  const anyContact = whatsapp || ig || tt || storeInfo.phone || storeInfo.address;
  return (
    <footer className="mh-footer"><div className="mh-wrap">
      <div className="mh-footer-grid">
        <div><img src="/brand/logo.webp" width="520" height="293" alt="MACHHAD مشهد" loading="lazy" /><p style={{ maxWidth: "26em", fontSize: 15 }}>{T.footerTagline[lang]}</p>
          <div className="mh-langs">{[["ar", "العربية"], ["en", "English"], ["fr", "Français"]].map(([l, n]) => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{n}</button>)}</div></div>
        <div><h4>{{ ar: "تسوّق", en: "Shop", fr: "Boutique" }[lang]}</h4><ul>{cats.slice(0, 7).map((c) => <li key={c.id}><button onClick={() => onCategory(c.id)}>{c.name[lang]}</button></li>)}<li><button onClick={() => onDesign("")}>{S.dsTitle[lang]}</button></li></ul></div>
        <div><h4>{T.footerCustomerCare[lang]}</h4><ul><li><StoryLink lang={lang} onGo={onStory} /></li>{PAGE_IDS.filter((id) => pageHasContent(id, pages, lang)).map((id) => <li key={id}><button onClick={() => open("info", id)}>{S.pages[id][lang]}</button></li>)}</ul></div>
        <div>
          {anyContact && <><h4>{S.contact[lang]}</h4><ul>
            {whatsapp && <li><a href={"https://wa.me/" + whatsapp} {...ext}><MessageCircle size={16} /> WhatsApp</a></li>}
            {storeInfo.phone && <li><a href={"tel:" + storeInfo.phone.replace(/[^\d+]/g, "")}><Phone size={16} /> <span dir="ltr">{storeInfo.phone}</span></a></li>}
            {ig && <li><a href={ig} {...ext}>Instagram</a></li>}{tt && <li><a href={tt} {...ext}>TikTok</a></li>}
            {storeInfo.address && <li style={{ display: "flex", gap: 8, alignItems: "center" }}><MapPin size={16} /> {storeInfo.address}</li>}
          </ul></>}
          <h4>{S.payTitle[lang]}</h4><ul>{PAYMENT_METHODS.map((m) => <li key={m.id}>{m[lang]}</li>)}</ul>
        </div>
      </div>
      <div className="mh-legal"><span>© {new Date().getFullYear()} {T.brand[lang]} · {T.rights[lang]}</span>{visits != null && <span className="mh-visit-count"><Eye size={14} />{T.visitorCountLabel[lang]}: <strong>{visits.toLocaleString(localeFor(lang))}</strong></span>}</div>
    </div></footer>
  );
}

export function SearchPanel({ lang, products, cats, query, setQuery, recent, clearRecent, commit, fmtPrice, onOpen, onCategory, onStone, onClose }) {
  const [cursor, setCursor] = useState(-1);
  const q = query.trim();
  const hits = useMemo(() => searchProducts(products, cats, q).slice(0, 12), [products, cats, q]);
  useEffect(() => setCursor(-1), [q]);
  const stones = STONES.filter((s) => products.some((p) => factsOf(p).stone === s));
  const go = (p) => { commit(q || p.name[lang]); onOpen(p, variantFor(p, q)?.variantId); };
  const onKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (hits.length) setCursor((c) => (c + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length); }
    else if (e.key === "Enter") { commit(q); if (hits.length && (cursor >= 0 || hits.length === 1)) go(hits[Math.max(0, cursor)]); }
  };
  return (
    <div className="mh-sheet-back" style={{ alignItems: "start" }} onClick={onClose}>
      <div className="mh-sheet mh-search" role="dialog" aria-modal="true" aria-label={T.search[lang]} onClick={(e) => e.stopPropagation()}>
        <div className="bar"><Search size={20} /><input autoFocus type="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} placeholder={T.searchPlaceholder[lang]} aria-label={T.search[lang]} /><button className="mh-x" onClick={onClose} aria-label={T.close[lang]}><X size={20} /></button></div>
        <div className="mh-sheet-body">
          {q ? (hits.length ? <div className="mh-hits">{hits.map((p, i) => { const v = variantFor(p, q); return <button key={p.id} className="mh-hit" data-on={i === cursor} onClick={() => go(p)}><div className="ph"><ProductPhoto key={v?.variantId} product={v || p} lang={lang} sizes="54px" /></div><span><b>{p.name[lang]}{v && ` — ${v.variantLabel[lang]}`}</b><small>{v && !(v.stock > 0) ? `${V.soldOut[lang]} · ` : ""}{p.priceFrom && !v ? V.from[lang] + " " : ""}{fmtPrice((v || p).price)} · {cats.find((c) => c.id === p.cat)?.name[lang]}</small></span></button>; })}</div> : <p className="mh-note">{T.noSearchResults[lang]}</p>) : <>
            {recent.length > 0 && <section><h3>{T.recentSearchesLabel[lang]}<button className="mh-textlink" onClick={clearRecent}>{T.clearLabel[lang]}</button></h3><div className="mh-chips">{recent.map((r) => <button key={r} onClick={() => setQuery(r)}><Clock size={13} /> {r}</button>)}</div></section>}
            <section><h3>{S.categories[lang]}</h3><div className="mh-chips">{cats.map((c) => <button key={c.id} onClick={() => onCategory(c.id)}>{c.name[lang]}</button>)}</div></section>
            {stones.length > 0 && <section><h3>{S.stone[lang]}</h3><div className="mh-chips">{stones.map((s) => <button key={s.key} onClick={() => onStone(s.key)}>{s.name[lang]}</button>)}</div></section>}
          </>}
        </div>
      </div>
    </div>
  );
}
