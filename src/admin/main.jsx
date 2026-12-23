// صفحة دخول الإدارة. لا تحتوي أي كود من اللوحة: يُجلب بعد نجاح الدخول فقط.
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { supabase } from "../supabaseClient";
import { G } from "./text";
import { CodeInput, Enroll, RecoveryCodes } from "./Mfa";
import { isIdle, resetIdle, rpc, signOut, syncCookie, watchIdle } from "./session";
import "./gate.css";

if ("serviceWorker" in navigator && import.meta.env.PROD) window.addEventListener("load", () => navigator.serviceWorker.register("/admin-sw.js").catch(() => {}));

const LANGS = { ar: "ع", fr: "FR", en: "EN" };

function Gate() {
  const [lang, setLang] = useState(() => { const l = localStorage.getItem("mh_lang"); return LANGS[l] ? l : "ar"; });
  const [step, setStep] = useState("wait"); // wait | login | mfa | recovery | enroll | codes | fail | panel
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [code, setCode] = useState("");
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [codes, setCodes] = useState([]), [panel, setPanel] = useState(null);

  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; localStorage.setItem("mh_lang", lang); }, [lang]);

  const openPanel = async (me) => {
    setStep("wait");
    try {
      if (!(await syncCookie())) throw new Error("cookie");
      const { default: Panel } = await import("./panel.jsx");
      watchIdle();
      // الرمز يتجدد كل ساعة تقريبًا، فتتجدد معه الكوكي. وأي خروج (من تبويب آخر مثلًا) يعيد لصفحة الدخول
      supabase.auth.onAuthStateChange((event) => {
        if (event === "TOKEN_REFRESHED" || event === "MFA_CHALLENGE_VERIFIED") setTimeout(() => syncCookie().catch(() => {}), 0);
        if (event === "SIGNED_OUT") signOut("expired");
      });
      // جلسة ألغاها المدير أو انتهت مدتها: الخادم يرفض كل شيء فورًا، وهنا تُغلق الشاشة أيضًا
      setInterval(async () => { try { if ((await rpc("admin_me")).state !== "ok") signOut("expired"); } catch { /* انقطاع مؤقت */ } }, 60000);
      setPanel({ View: Panel, me });
      setStep("panel");
    } catch (e) { console.error("panel:", e); setStep("fail"); }
  };

  // يقرر الخطوة التالية من جواب الخادم، لا من المتصفح
  const advance = async (forceEnroll) => {
    const me = await rpc("admin_me");
    if (me.state === "ok" && !forceEnroll) return openPanel(me);
    if (me.state === "ok" || me.state === "enroll") return setStep("enroll");
    if (me.state === "mfa") { setCode(""); return setStep("mfa"); }
    return signOut(me.state === "expired" ? "expired" : "");
  };

  const start = async () => {
    setStep("wait");
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const why = sessionStorage.getItem("mh_admin_out");
        sessionStorage.removeItem("mh_admin_out");
        if (G[why]) setErr(G[why][lang]);
        return setStep("login");
      }
      if (isIdle()) { resetIdle(); return signOut("idle"); }
      await advance();
    } catch { setStep("fail"); }
  };
  useEffect(() => { start(); }, []);

  const run = (fn) => async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    try { await fn(); } catch { setErr(G.failed[lang]); }
    setBusy(false);
  };

  const login = run(async () => {
    const cred = { email: email.trim(), password };
    const r = await rpc("admin_login_begin", { p_email: cred.email, p_password: password });
    if (!r.ok) return setErr(r.reason === "locked" ? G.locked[lang] + r.minutes : G.invalid[lang] + (r.left <= 2 ? " " + G.left[lang] + r.left : ""));
    const { error } = await supabase.auth.signInWithPassword(cred);
    if (error) return setErr(G.failed[lang]);
    if (!(await rpc("admin_session_activate"))) { await supabase.auth.signOut({ scope: "local" }); return setErr(G.invalid[lang]); }
    resetIdle(); setPassword("");
    await advance();
  });

  const verify = run(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: data?.totp?.[0]?.id, code });
    if (error) {
      setCode("");
      if (!(await rpc("admin_mfa_report", { ok: false }))) return signOut("expired");
      return setErr(G.badCode[lang]);
    }
    await rpc("admin_mfa_report", { ok: true });
    await advance();
  });

  const recover = run(async () => {
    const r = await rpc("admin_recovery_use", { code });
    if (r === "ok") { setCode(""); return advance(true); }
    if (r === "denied") return signOut("expired");
    setErr(r === "locked" ? G.recLocked[lang] : G.recBad[lang]);
  });

  if (step === "panel") return <panel.View admin={panel.me} onSignOut={() => signOut()} />;
  const title = { login: G.title, mfa: G.mfaTitle, recovery: G.recTitle, enroll: G.enrollTitle, codes: G.codesTitle }[step];
  const go = (s) => { setErr(""); setCode(""); setStep(s); };
  const error = err && <p className="ga-err" role="alert">{err}</p>;
  return (
    <main className="ga-wrap" dir={lang === "ar" ? "rtl" : "ltr"}>
      <div>
        <div className="ga-card">
          {title && <h1>{title[lang]}</h1>}
          {step === "wait" && <p className="ga-note" role="status" style={{ textAlign: "center" }}>{G.wait[lang]}</p>}
          {step === "fail" && <div className="ga-form"><p className="ga-err" role="alert">{G.loadFail[lang]}</p><button className="ga-btn" onClick={() => window.location.reload()}>{G.retry[lang]}</button><button className="ga-link" onClick={() => signOut()}>{G.signOut[lang]}</button></div>}
          {step === "login" && <form className="ga-form" onSubmit={login}>
            <label><span>{G.email[lang]}</span><input className="ga-in" dir="ltr" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label><span>{G.password[lang]}</span><input className="ga-in" dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            {error}
            <button className="ga-btn" disabled={busy}>{G.login[lang]}</button>
          </form>}
          {step === "mfa" && <form className="ga-form" onSubmit={verify}>
            <p className="ga-note">{G.mfaHelp[lang]}</p><CodeInput value={code} onChange={setCode} lang={lang} />{error}
            <button className="ga-btn" disabled={busy || code.length !== 6}>{G.verify[lang]}</button>
            <button type="button" className="ga-link" onClick={() => go("recovery")}>{G.lostPhone[lang]}</button>
            <button type="button" className="ga-link" onClick={() => signOut()}>{G.signOut[lang]}</button>
          </form>}
          {step === "recovery" && <form className="ga-form" onSubmit={recover}>
            <p className="ga-note">{G.recHelp[lang]}</p>
            <input className="ga-in" dir="ltr" autoFocus autoComplete="off" spellCheck="false" maxLength={20} aria-label={G.recTitle[lang]} placeholder="xxxx-xxxx-xxxx" value={code} onChange={(e) => setCode(e.target.value)} />{error}
            <button className="ga-btn" disabled={busy || code.trim().length < 12}>{G.verify[lang]}</button>
            <button type="button" className="ga-link" onClick={() => go("mfa")}>{G.back[lang]}</button>
          </form>}
          {step === "enroll" && <Enroll lang={lang} onDone={(c) => { setCodes(c); go("codes"); }} />}
          {step === "codes" && <RecoveryCodes codes={codes} lang={lang} onDone={() => advance().catch(() => setStep("fail"))} />}
        </div>
        <div className="ga-langs">{Object.entries(LANGS).map(([l, x]) => <button key={l} aria-pressed={l === lang} onClick={() => { setErr(""); setLang(l); }}>{x}</button>)}</div>
      </div>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<Gate />);
