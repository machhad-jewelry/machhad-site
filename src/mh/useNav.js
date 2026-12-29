// التنقّل: كل منتج/تصنيف/فلتر عنوان بالمتصفح، وكل نافذة (سلة، بحث...) خطوة بالسجل.
// لذلك زر الرجوع يغلق النافذة أو يعود للصفحة السابقة فعلًا، مع نفس الفلاتر ومكان التمرير.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { parseRoute, buildUrl } from "./routes";

const STORE = "mh_scroll";
const newKey = () => Math.random().toString(36).slice(2, 10);

export function useNav({ enabled, ready, lang, findProduct }) {
  const [route, setRoute] = useState(() => (enabled ? parseRoute() : { page: null, product: null, variant: null, category: "all", filters: {} }));
  const [overlay, setOverlay] = useState(() => (enabled && history.state?.ov ? { name: history.state.ov, arg: history.state.arg } : null));
  const pos = useRef(null);
  if (!pos.current) { try { pos.current = JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch { pos.current = {}; } }
  const pending = useRef(null); // number | "id" بعد الرسم التالي
  const [tick, setTick] = useState(0);
  const closing = useRef(false); // نقرتان سريعتان على الإغلاق لا ترجعان خطوتين
  const live = useRef({});
  live.current = { route, lang, findProduct };

  const urlOf = (r) => buildUrl({ page: r.page, product: r.product ? live.current.findProduct(r.product) || { id: r.product } : null, variant: r.variant, category: r.category, filters: r.filters, lang: live.current.lang });

  useEffect(() => {
    if (!enabled) return;
    history.scrollRestoration = "manual";
    if (!history.state?.k) history.replaceState({ k: newKey() }, "", location.href);
    const y = pos.current[history.state.k];
    if (y) pending.current = y; else if (live.current.route.category !== "all" && !live.current.route.product) pending.current = "shop";
    setTick((t) => t + 1);
    let shownKey = history.state.k;
    const onScroll = () => { if (history.state?.k === shownKey) pos.current[shownKey] = window.scrollY; };
    const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(pos.current)); } catch { /* متابعة */ } };
    const onPop = () => {
      // رابط داخلي (#...) يفتح صفحة سجلّ بلا حالة: نعطيها مفتاحًا ونُبقي العنوان كما هو
      if (!history.state?.k) { const k = newKey(); pos.current[k] = window.scrollY; history.replaceState({ k }, "", location.href); }
      const st = history.state;
      closing.current = false;
      setOverlay(st.ov ? { name: st.ov, arg: st.arg } : null);
      if (st.k === shownKey) history.replaceState(st, "", urlOf(live.current.route)); // فلاتر تغيّرت والنافذة مفتوحة
      if (st.k !== shownKey) {
        shownKey = st.k;
        setRoute(parseRoute());
        pending.current = pos.current[st.k] ?? 0;
        setTick((t) => t + 1);
      }
    };
    live.shown = (k) => { shownKey = k; };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", save);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("popstate", onPop); window.removeEventListener("pagehide", save); };
  }, [enabled]);

  useLayoutEffect(() => {
    if (!ready || pending.current == null) return;
    const p = pending.current;
    pending.current = null;
    if (typeof p === "number") window.scrollTo({ top: p, behavior: "instant" });
    else document.getElementById(p)?.scrollIntoView({ behavior: "instant", block: "start" });
  }, [tick, ready]);

  // scroll: رقم، أو معرّف قسم، أو "keep"
  const go = useCallback((patch, { replace = false, scroll = 0 } = {}) => {
    const next = { ...live.current.route, page: null, product: null, variant: null, ...patch };
    const samePage = scroll === "keep";
    const k = samePage && replace ? history.state?.k || newKey() : newKey();
    if (samePage) pos.current[k] = window.scrollY;
    history[replace ? "replaceState" : "pushState"]({ k, n: (history.state?.n || 0) + (replace ? 0 : 1) }, "", urlOf(next));
    live.shown?.(k);
    setOverlay(null);
    setRoute(next);
    if (!samePage) { pending.current = scroll; setTick((t) => t + 1); }
  }, []);

  const open = useCallback((name, arg) => {
    history.pushState({ k: history.state?.k, n: (history.state?.n || 0) + 1, ov: name, arg }, "", location.href);
    setOverlay({ name, arg });
  }, []);
  const close = useCallback(() => {
    if (!history.state?.ov) return setOverlay(null);
    if (closing.current) return;
    closing.current = true;
    history.back();
  }, []);
  // تغيير الفلاتر بمكانه: نفس خطوة السجل ونفس موضع التمرير
  const patchFilters = useCallback((patch) => {
    const r = live.current.route;
    const filters = Object.fromEntries(Object.entries({ ...r.filters, ...patch }).filter(([, v]) => v));
    const next = { ...r, filters };
    live.current.route = next;
    try { history.replaceState(history.state, "", urlOf(next)); } catch { /* حد المتصفح لتغيير العنوان السريع */ }
    setRoute(next);
  }, []);
  // اختيار اسم داخل صفحة المنتج: نفس خطوة السجل، والرابط يصبح قابلًا للمشاركة على هذا الاسم
  const pickVariant = useCallback((variant) => {
    const next = { ...live.current.route, variant: variant || null };
    live.current.route = next;
    try { history.replaceState(history.state, "", urlOf(next)); } catch { /* حد المتصفح لتغيير العنوان السريع */ }
    setRoute(next);
  }, []);
  // يستبدل النافذة المفتوحة بأخرى بدون خطوة إضافية
  const swap = useCallback((name, arg) => { history.replaceState({ k: history.state?.k, n: history.state?.n || 0, ov: name, arg }, "", location.href); setOverlay({ name, arg }); }, []);

  // الرابط يتبع اللغة واسم المنتج دون إضافة خطوات للسجل
  useEffect(() => { if (enabled && ready) history.replaceState(history.state, "", urlOf(live.current.route)); }, [enabled, ready, lang]);

  // هل هناك صفحة سابقة داخل الموقع نفسه؟
  const canBack = useCallback(() => (history.state?.n || 0) > 0, []);

  return { canBack, route, overlay, go, open, close, swap, patchFilters, pickVariant };
}
