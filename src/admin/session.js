// جلسة الإدارة بالمتصفح: الخروج، ومزامنة الكوكي التي يقرأها middleware.js قبل إرسال كود اللوحة
import { supabase } from "../supabaseClient";

export const rpc = async (name, args) => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
};

const cookie = (method, token) => fetch("/api/admin-session", { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });

export async function syncCookie() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  return (await cookie("POST", data.session.access_token)).ok;
}

// الخروج نفسه يطلق حدث SIGNED_OUT الذي يستدعي هذه الدالة، فتُنفَّذ مرة واحدة فقط
let leaving = false;
export async function signOut(reason) {
  if (leaving) return;
  leaving = true;
  await Promise.allSettled([cookie("DELETE"), supabase.auth.signOut({ scope: "local" })]);
  try { reason ? sessionStorage.setItem("mh_admin_out", reason) : sessionStorage.removeItem("mh_admin_out"); } catch { /* متابعة */ }
  window.location.replace("/admin");
}

// خروج تلقائي بعد ساعة بلا أي استخدام (محسوبة على كل التبويبات معًا)
const IDLE = 60 * 60000, KEY = "mh_admin_seen";
export const isIdle = () => { const t = Number(localStorage.getItem(KEY)); return !!t && Date.now() - t > IDLE; };
export function watchIdle() {
  let last = 0;
  const touch = () => { if (Date.now() - last > 15000) { last = Date.now(); localStorage.setItem(KEY, String(last)); } };
  const check = () => { if (isIdle()) { localStorage.removeItem(KEY); signOut("idle"); } };
  touch();
  // عند العودة لتبويب نائم: نفحص قبل أن تُحسب الحركة استخدامًا جديدًا
  const onUse = () => { if (isIdle()) check(); else touch(); };
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach((e) => window.addEventListener(e, onUse, { passive: true }));
  document.addEventListener("visibilitychange", check);
  setInterval(check, 30000);
}
export const resetIdle = () => localStorage.setItem(KEY, String(Date.now()));
