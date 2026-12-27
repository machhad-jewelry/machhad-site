// صفحة «قصة مشهد» ونبذتها على الصفحة الرئيسية. النصوص في story.js، وصورة المؤسس تُرفع من لوحة الإدارة (واجهة المتجر ← قصة مشهد)
import React, { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ST, FOUNDER, STORY_PATH } from "./story";
import { S } from "./text";
import { Pic } from "./Pic";
import "./story.css";

const Shot = ({ name, w = 960, h, alt = "", sizes, eager, className }) => (
  <img className={className} src={`/story/${name}-960.webp`} srcSet={`/story/${name}-480.webp 480w, /story/${name}-960.webp 960w`} sizes={sizes}
    width={w} height={h} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" />
);

const Forty = ({ lang }) => (
  <p className="mh-forty"><span>{ST.more[lang]}</span> <b dir="ltr">40</b> <span>{ST.years[lang]}</span></p>
);

// رابط حقيقي (يُفتح بتبويب جديد وتتبعه محركات البحث) ويتنقّل داخل الموقع دون إعادة تحميل
export const StoryLink = ({ lang, onGo, className, children, current }) => (
  <a href={STORY_PATH + (lang === "ar" ? "" : "?lang=" + lang)} className={className} aria-current={current ? "page" : undefined}
    onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onGo(); }}>{children || ST.nav[lang]}</a>
);

export function StoryTeaser({ lang, onGo }) {
  const Go = lang === "ar" ? ArrowLeft : ArrowRight;
  return (
    <section className="mh-wrap mh-sec">
      <div className="mh-st-teaser">
        <Forty lang={lang} />
        <div>
          <h2 className="mh-h2">{ST.nav[lang]}</h2>
          <p className="mh-lead">{ST.teaser[lang]}</p>
          <StoryLink lang={lang} onGo={onGo} className="mh-btn dark">{ST.discover[lang]} <Go size={17} /></StoryLink>
        </div>
      </div>
    </section>
  );
}

export function StoryPage({ lang, photo, onShop, onDesign }) {
  const head = useRef(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  return (
    <main className="mh-st">
      <section className="mh-st-hero mh-dark">
        <Shot name="carnelian" h={900} eager sizes="(min-width:768px) 58vw, 100vw" className="mh-st-hero-img" />
        <div className="mh-wrap">
          <div>
            <p className="mh-eyebrow">{ST.nav[lang]}</p>
            <h1 ref={head} tabIndex={-1}>{ST.title[lang]}</h1>
            <p className="mh-lead">{ST.opening[lang]}</p>
          </div>
        </div>
      </section>

      <section className="mh-wrap mh-st-forty">
        <Forty lang={lang} />
        <p className="mh-st-say mh-in">{ST.legacy[lang]}</p>
      </section>

      <section className="mh-wrap mh-st-body">
        <Shot name="misbaha" h={960} sizes="(min-width:768px) 40vw, 100vw" className="mh-cutbox mh-in" />
        <div>
          {ST.body.map((p) => <p key={p.en} className="mh-in">{p[lang]}</p>)}
          <p className="mh-st-sign mh-in">{ST.signature[lang]}</p>
        </div>
      </section>

      <section className="mh-st-founder" aria-labelledby="mh-founder">
        <div className="mh-wrap">
          <figure className="mh-st-frame">
            <div className="mh-cutbox">
              {photo ? <Pic src={photo} fallback={photo} widths={[480, 640, 960]} sizes="(min-width:768px) 34vw, 86vw" alt={FOUNDER[lang]} />
                : <div className="mh-st-soon"><img src="/brand/mark.webp" width="228" height="188" alt="" /><span>{ST.photoSoon[lang]}</span></div>}
            </div>
          </figure>
          <div>
            <h2 id="mh-founder" className="mh-h2">{FOUNDER[lang]}</h2>
            <p className="mh-st-role">{ST.founderRole[lang]}</p>
            <p className="mh-st-line">{ST.founderLine[lang]}</p>
            {ST.founderBio.map((p) => <p key={p.en} className="mh-in">{p[lang]}</p>)}
          </div>
        </div>
      </section>

      <section className="mh-wrap mh-sec" aria-labelledby="mh-journey">
        <h2 id="mh-journey" className="mh-h2">{ST.journey[lang]}</h2>
        <ol className="mh-st-steps">
          {ST.steps.map(([a, b]) => <li key={a.en} className="mh-in"><h3>{a[lang]}</h3><p>{b[lang]}</p></li>)}
        </ol>
      </section>

      <section className="mh-st-end mh-dark">
        <div className="mh-st-trio" aria-hidden="true">
          <Shot name="topaz" h={900} sizes="34vw" /><Shot name="turquoise" h={839} sizes="34vw" /><Shot name="emerald" h={839} sizes="34vw" />
        </div>
        <div className="mh-wrap">
          <p className="mh-h2">{ST.closing[lang]}</p>
          <div className="mh-hero-cta">
            <button className="mh-btn light" onClick={onShop}>{ST.shop[lang]}</button>
            <button className="mh-btn line" onClick={onDesign}>{S.dsTitle[lang]}</button>
          </div>
        </div>
      </section>
    </main>
  );
}
