// ربط تطبيق التحقق الثنائي + عرض رموز الاسترداد. تُستخدم بصفحة الدخول وبقسم «الأمان»
import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../supabaseClient";
import { rpc } from "./session";
import { G } from "./text";

export const onlyDigits = (v) => v.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0).replace(/\D/g, "").slice(0, 6);

export function CodeInput({ value, onChange, lang, autoFocus = true }) {
  return <input className="ga-in ga-code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus={autoFocus} aria-label={G.code[lang]} placeholder="000000" value={value} onChange={(e) => onChange(onlyDigits(e.target.value))} />;
}

export function Enroll({ lang, onDone, onCancel }) {
  const [f, setF] = useState(null), [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    (async () => {
      // محاولة ربط سابقة لم تكتمل: نحذفها ونبدأ من جديد
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const x of (list?.all || []).filter((x) => x.status !== "verified")) await supabase.auth.mfa.unenroll({ factorId: x.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Machhad", friendlyName: "Machhad " + new Date().toISOString().slice(0, 16) });
      if (error) setErr(G.failed[lang]); else setF({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);
  const verify = async (e) => {
    e.preventDefault();
    if (code.length !== 6 || busy) return;
    setBusy(true); setErr("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code });
    if (error) { setBusy(false); setCode(""); return setErr(G.badCode[lang]); }
    try { await rpc("admin_mfa_report", { ok: true }); onDone(await rpc("admin_recovery_new")); } catch { setErr(G.failed[lang]); setBusy(false); }
  };
  return (
    <form className="ga-form" onSubmit={verify}>
      <ol className="ga-steps">{G.enrollSteps[lang].map((s) => <li key={s}>{s}</li>)}</ol>
      {f ? <>
        <img className="ga-qr" src={f.qr} alt={G.qrAlt[lang]} width="190" height="190" />
        <details><summary>{G.manual[lang]}</summary><code dir="ltr">{f.secret}</code></details>
        <CodeInput value={code} onChange={setCode} lang={lang} autoFocus={false} />
      </> : !err && <p className="ga-note">{G.wait[lang]}</p>}
      {err && <p className="ga-err" role="alert">{err}</p>}
      <button className="ga-btn" disabled={!f || code.length !== 6 || busy}>{G.activate[lang]}</button>
      {onCancel && <button type="button" className="ga-link" onClick={onCancel}>{G.later[lang]}</button>}
    </form>
  );
}

export function RecoveryCodes({ codes, lang, onDone }) {
  const [saved, setSaved] = useState(false), [copied, setCopied] = useState(false);
  const text = "Machhad admin — recovery codes\n" + codes.join("\n");
  return (
    <div className="ga-form">
      <p className="ga-note">{G.codesHelp[lang]}</p>
      <ul className="ga-codes" dir="ltr">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="ga-row">
        <button type="button" className="ga-btn alt" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => {})}>{copied ? G.copied[lang] : G.copy[lang]}</button>
        <a className="ga-btn alt" download="machhad-recovery-codes.txt" href={"data:text/plain;charset=utf-8," + encodeURIComponent(text)}>{G.download[lang]}</a>
      </div>
      <label className="ga-check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> {G.codesSaved[lang]}</label>
      <button type="button" className="ga-btn" disabled={!saved} onClick={onDone}>{G.next[lang]}</button>
    </div>
  );
}
