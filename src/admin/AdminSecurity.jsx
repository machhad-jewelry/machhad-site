// قسم «الأمان»: التحقق الثنائي، الجلسات النشطة، وللمدير سجل الدخول وإلزام الموظفين بالتحقق الثنائي
import React, { useCallback, useEffect, useState } from "react";
import { Enroll, RecoveryCodes } from "./Mfa";
import { G } from "./text";
import { rpc } from "./session";
import "./gate.css";

const t = (ar, en, fr) => ({ ar, en, fr });
const X = {
  mfa: t("التحقق الثنائي لحسابي", "My two-step verification", "Ma double authentification"),
  on: t("مفعّل. رموز الاسترداد المتبقية: ", "On. Recovery codes left: ", "Activée. Codes de secours restants : "),
  off: t("غير مفعّل. فعّله لتبقى اللوحة محمية حتى لو عرف أحد كلمة مرورك.", "Off. Turn it on so the panel stays protected even if someone learns your password.", "Désactivée. Activez-la pour rester protégé même si votre mot de passe fuite."),
  enable: t("تفعيل التحقق الثنائي", "Turn on two-step verification", "Activer la double authentification"),
  newCodes: t("إنشاء رموز استرداد جديدة", "Create new recovery codes", "Créer de nouveaux codes"),
  newCodesQ: t("الرموز القديمة ستتوقف. متابعة؟", "The old codes will stop working. Continue?", "Les anciens codes ne marcheront plus. Continuer ?"),
  force: t("إلزام كل الموظفين بالتحقق الثنائي", "Require two-step verification for all staff", "Imposer la double authentification à tous"),
  forceHelp: t("عند التفعيل يُطلب من كل موظف ربط هاتفه قبل أن يفتح اللوحة. فعّله لحسابك أولًا.", "Every staff member must link a phone before opening the panel. Turn it on for yourself first.", "Chaque employé devra lier un téléphone avant d'ouvrir le panneau. Activez d'abord la vôtre."),
  sessions: t("الجلسات النشطة", "Active sessions", "Sessions actives"),
  sessionsHelp: t("كل جهاز دخل إلى اللوحة. الإلغاء يخرجه فورًا.", "Every device signed in to the panel. Ending one signs it out right away.", "Chaque appareil connecté. La fermeture est immédiate."),
  current: t("هذا الجهاز", "This device", "Cet appareil"),
  end: t("إلغاء", "End", "Fermer"), endAll: t("إلغاء كل الجلسات الأخرى", "End all other sessions", "Fermer toutes les autres"),
  endAllQ: t("سيخرج كل الأجهزة الأخرى. متابعة؟", "All other devices will be signed out. Continue?", "Tous les autres appareils seront déconnectés. Continuer ?"),
  last: t("آخر نشاط", "Last active", "Dernière activité"), log: t("سجل الدخول", "Sign-in log", "Journal des connexions"),
  none: t("لا توجد أحداث بعد.", "Nothing yet.", "Rien pour l'instant."), err: t("تعذّر تنفيذ الطلب. حاول مرة أخرى.", "That didn't work. Try again.", "Échec. Réessayez."),
  loading: t("جارٍ التحميل...", "Loading...", "Chargement..."),
};
const KIND = {
  login_ok: t("دخول ناجح", "Signed in", "Connexion réussie"), login_failed: t("محاولة دخول فاشلة", "Failed sign-in", "Échec de connexion"),
  login_blocked: t("إيقاف مؤقت بعد محاولات متكررة", "Blocked after repeated attempts", "Bloqué après plusieurs essais"),
  many_failures: t("محاولات فاشلة كثيرة على حساب واحد", "Many failures on one account", "Nombreux échecs sur un compte"),
  mfa_ok: t("رمز التحقق صحيح", "Verification code accepted", "Code accepté"), mfa_failed: t("رمز تحقق خاطئ", "Wrong verification code", "Code incorrect"),
  mfa_blocked: t("إلغاء الجلسة بعد رموز خاطئة متكررة", "Session ended after wrong codes", "Session fermée après codes incorrects"),
  recovery_new: t("إنشاء رموز استرداد", "Recovery codes created", "Codes de secours créés"), recovery_failed: t("رمز استرداد خاطئ", "Wrong recovery code", "Code de secours incorrect"),
  password_changed: t("تغيير كلمة مرور موظف", "Staff password changed", "Mot de passe d'un employé modifié"), recovery_used: t("استخدام رمز استرداد", "Recovery code used", "Code de secours utilisé"), mfa_reset: t("إعادة ضبط التحقق الثنائي لموظف", "Staff verification reset", "Double authentification réinitialisée"),
  mfa_required: t("التحقق الثنائي صار إلزاميًا", "Two-step verification required", "Double authentification imposée"), mfa_optional: t("التحقق الثنائي لم يعد إلزاميًا", "Two-step verification optional", "Double authentification facultative"),
  wholesale_on: t("تحويل حساب إلى تاجر جملة", "Account made wholesale", "Compte passé en grossiste"), wholesale_off: t("إلغاء حساب تاجر جملة", "Wholesale access removed", "Accès grossiste retiré"),
  session_revoked: t("إلغاء جلسات", "Sessions ended", "Sessions fermées"),
};
const when = (d, lang) => new Date(d).toLocaleString({ ar: "ar-u-nu-latn", en: "en-GB", fr: "fr-FR" }[lang], { dateStyle: "medium", timeStyle: "short" });
const device = (ua = "") => [/iPhone|iPad/.exec(ua)?.[0] || /Android|Windows|Mac OS|Linux/.exec(ua)?.[0], /Edg|OPR|Firefox/.exec(ua)?.[0] || /Chrome|Safari/.exec(ua)?.[0]].filter(Boolean).join(" · ").replace("Edg", "Edge").replace("OPR", "Opera") || "—";

export function AdminSecurity({ lang }) {
  const [me, setMe] = useState(null), [list, setList] = useState([]), [events, setEvents] = useState([]), [mode, setMode] = useState(""), [codes, setCodes] = useState([]), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const m = await rpc("admin_me");
    setMe(m);
    const [s, e] = await Promise.all([rpc("admin_sessions_list"), m.owner ? rpc("admin_events_list", { p_limit: 100 }) : []]);
    setList(s); setEvents(e);
  }, []);
  useEffect(() => { load().catch(() => setErr(X.err[lang])); }, [load]);
  const act = async (fn) => { setBusy(true); setErr(""); try { await fn(); await load(); } catch { setErr(X.err[lang]); } setBusy(false); };
  if (!me) return <p className="ga-note">{err || X.loading[lang]}</p>;
  return (
    <div className="ga-box">
      {err && <p className="ga-err" role="alert">{err}</p>}
      <section>
        <h2>{X.mfa[lang]}</h2>
        {mode === "enroll" ? <Enroll lang={lang} onCancel={() => setMode("")} onDone={(c) => { setCodes(c); setMode("codes"); }} />
          : mode === "codes" ? <RecoveryCodes codes={codes} lang={lang} onDone={() => { setCodes([]); setMode(""); act(async () => {}); }} />
          : me.enrolled ? <><p>{X.on[lang]}{me.codes_left}</p><button className="ga-btn alt ga-sm" disabled={busy} onClick={() => window.confirm(X.newCodesQ[lang]) && act(async () => { setCodes(await rpc("admin_recovery_new")); setMode("codes"); })}>{X.newCodes[lang]}</button></>
          : <><p>{X.off[lang]}</p><button className="ga-btn" onClick={() => setMode("enroll")}>{X.enable[lang]}</button></>}
      </section>
      {me.owner && <section>
        <label className="ga-check"><input type="checkbox" checked={me.require_mfa} disabled={busy || !me.enrolled} onChange={(e) => { const on = e.target.checked; act(() => rpc("admin_set_require_mfa", { p_on: on })); }} /> <b>{X.force[lang]}</b></label>
        <p>{X.forceHelp[lang]}</p>
      </section>}
      <section>
        <h2>{X.sessions[lang]}</h2><p>{X.sessionsHelp[lang]}</p>
        <ul className="ga-list">{list.map((s) => <li key={s.session_id}>
          <div><b>{device(s.ua)}</b>{s.current && ` (${X.current[lang]})`}<small dir="ltr" style={{ textAlign: "start" }}>{s.email} · {s.ip || "—"}</small><small>{X.last[lang]}: {when(s.seen_at, lang)}</small></div>
          {!s.current && <button className="ga-btn alt ga-sm" style={{ flex: "none" }} disabled={busy} onClick={() => act(() => rpc("admin_session_revoke", { p_id: s.session_id }))}>{X.end[lang]}</button>}
        </li>)}</ul>
        {list.length > 1 && <button className="ga-btn alt" disabled={busy} onClick={() => window.confirm(X.endAllQ[lang]) && act(() => rpc("admin_session_revoke"))}>{X.endAll[lang]}</button>}
      </section>
      {me.owner && <section>
        <h2>{X.log[lang]}</h2>
        {events.length ? <ul className="ga-list ga-scroll" tabIndex={0}>{events.map((e, i) => <li key={i}>
          <div><span className={e.alert ? "hot" : ""}>{KIND[e.kind]?.[lang] || e.kind}</span><small dir="ltr" style={{ textAlign: "start" }}>{e.email || "—"} · {e.ip} · {device(e.ua || "")}</small></div><small>{when(e.at, lang)}</small>
        </li>)}</ul> : <p>{X.none[lang]}</p>}
      </section>}
    </div>
  );
}
