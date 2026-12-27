import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";
import { THEME } from "./theme";
import { localeFor } from "./strings";

const t = (ar, en, fr) => ({ ar, en, fr });
const L = {
  days: { 1: t("اليوم", "Today", "Aujourd'hui"), 7: t("آخر 7 أيام", "Last 7 days", "7 derniers jours"), 30: t("آخر 30 يومًا", "Last 30 days", "30 derniers jours"), 365: t("آخر سنة", "Last year", "Dernière année") },
  visitors: t("زائر", "Visitors", "Visiteurs"), visits: t("زيارة", "Visits", "Visites"), countriesN: t("بلد", "Countries", "Pays"),
  filter: t("فلتر البلاد", "Filter by country", "Filtrer par pays"), all: t("كل البلاد", "All countries", "Tous les pays"),
  hint: t("اختر بلدًا أو أكثر.", "Pick one or more countries.", "Choisissez un ou plusieurs pays."),
  table: t("الزوار حسب البلد", "Visitors by country", "Visiteurs par pays"),
  country: t("البلد", "Country", "Pays"), share: t("النسبة", "Share", "Part"), last: t("آخر زيارة", "Last visit", "Dernière visite"),
  recent: t("آخر الزيارات", "Latest visits", "Dernières visites"), recentMax: t("آخر 100 زيارة", "Latest 100 visits", "100 dernières visites"),
  time: t("الوقت", "Time", "Heure"), device: t("الجهاز", "Device", "Appareil"), type: t("النوع", "Type", "Type"),
  mobile: t("هاتف", "Phone", "Téléphone"), tablet: t("جهاز لوحي", "Tablet", "Tablette"), desktop: t("كمبيوتر", "Computer", "Ordinateur"),
  returning: t("عائد", "Returning", "De retour"), fresh: t("جديد", "New", "Nouveau"),
  unknown: t("غير معروف", "Unknown", "Inconnu"), none: t("لا توجد زيارات في هذه الفترة.", "No visits in this period.", "Aucune visite sur cette période."),
  since: t("بدأ تسجيل البلاد في", "Countries recorded since", "Pays enregistrés depuis le"),
  vpn: t("البلد تقديري حسب شبكة الزائر، وقد يختلف إن كان يستعمل VPN.", "Country is estimated from the visitor's network and can be wrong with a VPN.", "Le pays est estimé d'après le réseau du visiteur ; un VPN peut le fausser."),
  loading: t("جارٍ التحميل...", "Loading...", "Chargement..."), err: t("تعذّر تحميل الزوار.", "Couldn't load visitors.", "Impossible de charger les visiteurs."), retry: t("إعادة المحاولة", "Try again", "Réessayer"),
};
const line = `1px solid ${THEME.surfaceLine}`;

export function AdminVisitors({ lang }) {
  const [days, setDays] = useState(30);
  const [picked, setPicked] = useState([]);
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading"); // loading | ok | error
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let off = false;
    setState("loading");
    supabase.rpc("admin_visitors", { p_days: days, p_countries: picked.length ? picked : null }).then(({ data: d, error }) => {
      if (off) return;
      if (!error) setData(d);
      setState(error ? "error" : "ok");
    });
    return () => { off = true; };
  }, [days, picked, attempt]);

  const names = useMemo(() => new Intl.DisplayNames([lang], { type: "region" }), [lang]);
  const nameOf = (code) => (code === "??" ? L.unknown[lang] : names.of(code));
  const num = (n) => Number(n).toLocaleString(localeFor(lang));
  const when = (d, time = true) => new Date(d).toLocaleString({ ar: "ar-u-nu-latn", en: "en-GB", fr: "fr-FR" }[lang], { dateStyle: "medium", ...(time && { timeStyle: "short" }) });
  const toggle = (code) => setPicked((p) => (p.includes(code) ? p.filter((x) => x !== code) : [...p, code]));

  const chip = (key, label, on, onClick) => (
    <button key={key} onClick={onClick} aria-pressed={on} className="px-4 py-2 rounded-lg text-sm border" style={{ borderColor: on ? THEME.gold : THEME.surfaceLine, background: on ? THEME.gold : "transparent", color: on ? "#FFFFFF" : THEME.ivory }}>{label}</button>
  );
  const th = (label) => <th key={label} className="text-start px-3 py-2 text-xs font-normal whitespace-nowrap" style={{ color: THEME.ivoryDim }}>{label}</th>;
  const td = (value, key) => <td key={key} className="px-3 py-2 text-sm whitespace-nowrap" style={{ color: THEME.ivory }}>{value}</td>;
  const table = (heads, rows) => (
    <div className="overflow-x-auto rounded-lg mb-8" style={{ border: line, background: THEME.surface }}>
      <table className="w-full border-collapse"><thead><tr style={{ background: THEME.bgSoft }}>{heads.map(th)}</tr></thead><tbody>{rows}</tbody></table>
    </div>
  );

  // البلد المختار يبقى ظاهرًا بالفلتر حتى لو لم تكن له زيارات في الفترة الجديدة
  const codes = data ? [...new Set([...data.countries.map((c) => c.code), ...picked])] : [];
  const rows = data ? data.countries.filter((c) => !picked.length || picked.includes(c.code)) : [];
  // متصفح واحد قد يزور من بلدين، فالنسبة من مجموع الزيارات لتبقى 100%
  const totalVisits = data ? data.countries.reduce((s, c) => s + c.visits, 0) : 0;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex flex-wrap gap-2 mb-6">{[1, 7, 30, 365].map((d) => chip(d, L.days[d][lang], days === d, () => setDays(d)))}</div>

      {state === "error" && (
        <p className="text-sm mb-4" role="alert" style={{ color: "#A3271F" }}>{L.err[lang]} <button className="underline" onClick={() => setAttempt((n) => n + 1)}>{L.retry[lang]}</button></p>
      )}
      {!data && state === "loading" && <p className="text-sm" role="status" style={{ color: THEME.ivoryDim }}>{L.loading[lang]}</p>}

      {data && state !== "error" && (
        <div aria-busy={state === "loading"} style={{ opacity: state === "loading" ? 0.55 : 1 }}>
          <div className="grid grid-cols-3 gap-3 mb-6">
            {[[data.visitors, L.visitors], [data.visits, L.visits], [rows.filter((c) => c.code !== "??").length, L.countriesN]].map(([n, label]) => (
              <div key={label.en} className="p-4 rounded-lg" style={{ background: THEME.surface, border: line }}>
                <p className="text-2xl font-semibold" style={{ color: THEME.gold, fontVariantNumeric: "lining-nums tabular-nums" }}>{num(n)}</p>
                <p className="text-sm" style={{ color: THEME.ivoryDim }}>{label[lang]}</p>
              </div>
            ))}
          </div>

          {codes.length > 0 && (
            <section className="mb-6" aria-label={L.filter[lang]}>
              <h2 className="text-base mb-1" style={{ color: THEME.ivory }}>{L.filter[lang]}</h2>
              <p className="text-xs mb-3" style={{ color: THEME.ivoryDim }}>{L.hint[lang]}</p>
              <div className="flex flex-wrap gap-2">
                {chip("all", L.all[lang], picked.length === 0, () => setPicked([]))}
                {codes.map((code) => chip(code, nameOf(code), picked.includes(code), () => toggle(code)))}
              </div>
            </section>
          )}

          {data.visits === 0 ? <p className="text-sm mb-6" style={{ color: THEME.ivoryDim }}>{L.none[lang]}</p> : <>
            <h2 className="text-base mb-3" style={{ color: THEME.ivory }}>{L.table[lang]}</h2>
            {table([L.country, L.visitors, L.visits, L.share, L.last].map((x) => x[lang]), rows.map((c) => (
              <tr key={c.code} style={{ borderTop: line }}>{[nameOf(c.code), num(c.visitors), num(c.visits), <bdi dir="ltr">{num(Math.round((c.visits / totalVisits) * 1000) / 10)}%</bdi>, when(c.last)].map(td)}</tr>
            )))}
            <h2 className="text-base mb-3" style={{ color: THEME.ivory }}>{(data.visits > 100 ? L.recentMax : L.recent)[lang]}</h2>
            {table([L.time, L.country, L.device, L.type].map((x) => x[lang]), data.recent.map((r) => (
              <tr key={r.id} style={{ borderTop: line }}>{[when(r.at), nameOf(r.country), L[r.device][lang], (r.returning ? L.returning : L.fresh)[lang]].map(td)}</tr>
            )))}
          </>}
          <p className="text-xs" style={{ color: THEME.ivoryDim }}>{data.since && `${L.since[lang]} ${when(data.since, false)}. `}{L.vpn[lang]}</p>
        </div>
      )}
    </div>
  );
}
