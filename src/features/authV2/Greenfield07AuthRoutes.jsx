import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import InstitutionMembers, { InstitutionDetails, InvitationAcceptance } from "../admin/greenfield08/InstitutionMembers";
import { AuthShell, Brand, Feedback, Field, PasswordField, PhoneField, PrimaryButton, SecondaryLinks } from "./V2PreviewExperience";
import { v2DomesticPhonePattern, toAsciiDigits } from "./phoneEntry";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "./greenfield07HttpApi";
import "../../design-system/alLmsDesignSystem.css";
import "./V2PreviewExperience.css";
import "./greenfield07Premium.css";

const ROOT = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true"
  ? "/__integration/g08-admin"
  : "/__integration/g07-auth";
const AuthContext = createContext(null);
const API = createGreenfield07HttpApi();
const G08_MUTATIONS_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true" && import.meta.env.VITE_ENABLE_G08_ADMIN_MUTATIONS === "true";
const PREMIUM_BOTTOM_NOTE = "هویت و دسترسی شما فقط از وضعیت ثبت‌شده در سامانه بررسی می‌شود.";

export function selectInstitutionAdminScope(scopes, accountId, requestedId) {
  if (!Array.isArray(scopes) || typeof accountId !== "string") return null;
  const owned = scopes.filter((scope) => scope?.account_id === accountId && typeof scope.institution_id === "string");
  if (requestedId) return owned.find((scope) => scope.institution_id === requestedId) || null;
  return owned.length === 1 ? owned[0] : null;
}

function Provider({ children }) {
  const [challenge, setChallenge] = useState(null);
  const value = useMemo(() => ({ challenge, setChallenge }), [challenge]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
function useChallenge() { return useContext(AuthContext); }

function PremiumShell({ eyebrow = "حساب امن شما", title, description, children, footer }) {
  return <AuthShell eyebrow={eyebrow} title={title} description={description} footer={footer}
    root={ROOT} preview={false} helpHref={null} topbarLabel="ورود امن"
    bottomNote={PREMIUM_BOTTOM_NOTE}>{children}</AuthShell>;
}

function Phone({ value, onChange, error }) {
  return <PhoneField label="شمارهٔ همراه" value={value} onChange={onChange} error={error} />;
}
function Password({ value, onChange, error, newPassword = false }) {
  return <PasswordField label="رمز عبور" value={value} onChange={onChange} error={error}
    autoComplete={newPassword ? "new-password" : "current-password"}
    hint={newPassword ? "برای این حساب یک رمز آزمایشی قوی انتخاب کنید." : undefined} />;
}
function Submit({ busy, children }) { return <PrimaryButton busy={busy}>{children}</PrimaryButton>; }

function Login() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!v2DomesticPhonePattern.test(phone) || !password) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try { await API.signinPassword(phone, password); navigate(`${ROOT}/dashboard`); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="خوش آمدید" title="خوشحالیم دوباره می‌بینیمت!"
    description="برای ادامه مسیر یادگیری، وارد حساب کاربری خود شوید."
    footer={<>هنوز حساب ندارید؟ <Link to={`${ROOT}/signup`}>ایجاد حساب کاربری <ChevronLeftRounded fontSize="small" /></Link></>}>
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={setPhone} />
      <Password value={password} onChange={(event) => setPassword(event.target.value)} />
      <div className="m3-form-between"><span className="m3-form-secure"><LockOutlined fontSize="small" /> احراز هویت امن</span>
        <span className="m3-form-help-unavailable">بازیابی حساب از این درگاه ارائه نمی‌شود</span></div>
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>ورود به حساب</Submit>
    </form>
    <SecondaryLinks><span>روش دیگری را ترجیح می‌دهید؟</span><Link to={`${ROOT}/send-otp`}>ورود با پیامک</Link></SecondaryLinks>
  </PremiumShell>;
}

function Signup() {
  const navigate = useNavigate(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!v2DomesticPhonePattern.test(phone) || password.length < 12) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try { const challenge = await API.signup({ phone, password }); setChallenge({ ...challenge, phone, purpose: "registration" }); navigate(`${ROOT}/verify-registration`); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="شروع یک مسیر تازه" title="حساب یادگیری‌ات را بساز"
    description="با شمارهٔ همراه و رمز عبور، حساب یادگیری خود را ایجاد کنید."
    footer={<>از قبل حساب دارید؟ <Link to={`${ROOT}/login`}>ورود به حساب <ChevronLeftRounded fontSize="small" /></Link></>}>
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={setPhone} />
      <Password newPassword value={password} onChange={(event) => setPassword(event.target.value)} />
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>دریافت کد تأیید</Submit>
    </form>
    <div className="m3-subtle-notice"><LockOutlined fontSize="small" /> اطلاعات نام و نام خانوادگی در API فعلی دریافت یا ذخیره نمی‌شود؛ ایجاد حساب به‌تنهایی دسترسی مدیریتی نمی‌دهد.</div>
  </PremiumShell>;
}

function OtpRequest() {
  const navigate = useNavigate(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!v2DomesticPhonePattern.test(phone)) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try {
      const challenge = await API.requestSigninOtp(phone);
      setChallenge({ ...challenge, phone, purpose: "login" });
      navigate(`${ROOT}/verify-login`);
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="ورود آسان" title="ورود با پیامک"
    description="شمارهٔ همراه حساب خود را وارد کنید. پاسخ درخواست برای حساب‌های مختلف یکسان است."
    footer={<>ترجیح می‌دهید با رمز وارد شوید؟ <Link to={`${ROOT}/login`}>ورود با رمز عبور <ChevronLeftRounded fontSize="small" /></Link></>}>
    <div className="m3-otp-intro"><LockOutlined /><span>کد یک‌بارمصرف فقط به شمارهٔ ثبت‌شده ارسال می‌شود.</span></div>
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={setPhone} />
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>ادامه</Submit>
    </form>
  </PremiumShell>;
}

function Verify({ registration }) {
  const navigate = useNavigate(); const { challenge, setChallenge } = useChallenge();
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!challenge || !/^\d{6}$/.test(code)) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try {
      if (registration) { await API.verifyPhone(challenge.challengeId, code); setChallenge(null); navigate(`${ROOT}/login`, { replace: true }); }
      else { await API.signinOtp(challenge.challengeId, code); setChallenge(null); navigate(`${ROOT}/dashboard`, { replace: true }); }
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  if (!challenge || challenge.purpose !== (registration ? "registration" : "login")) {
    return <PremiumShell eyebrow="درخواست تازه" title="درخواست کد موجود نیست"
      description="برای حفظ امنیت، کد باید از همین نشست و مسیر درخواست دریافت شود."
      footer={<Link to={`${ROOT}/${registration ? "signup" : "send-otp"}`}>شروع دوباره <ChevronLeftRounded fontSize="small" /></Link>}>
      <div className="m3-feedback m3-feedback-error" role="alert">درخواست تأیید پیدا نشد یا نشست آن پایان یافته است.</div>
    </PremiumShell>;
  }
  return <PremiumShell eyebrow="یک قدم تا ادامه" title={registration ? "تأیید شمارهٔ همراه" : "تأیید کد ورود"}
    description={registration ? "کد ارسال‌شده به شمارهٔ همراه را وارد کنید." : "برای ورود امن، کد یک‌بارمصرف را وارد کنید."}
    footer={<Link to={`${ROOT}/${registration ? "signup" : "send-otp"}`}>تغییر شماره <ChevronLeftRounded fontSize="small" /></Link>}>
    <div className="m3-otp-callout"><span><LockOutlined /></span><div>کد برای <strong dir="ltr">{challenge.phone}</strong> درخواست شده است.<small>اعتبار کد پنج دقیقه است و فقط یک‌بار استفاده می‌شود.</small></div></div>
    <form className="m3-form" onSubmit={submit} noValidate>
      <Field name="code" label="کد تأیید" value={code} inputMode="numeric" autoComplete="one-time-code" placeholder="• • • • • •" maxLength={6}
        onChange={(event) => setCode(toAsciiDigits(event.target.value).replace(/\D/g, "").slice(0, 6))} />
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>{registration ? "تأیید و ادامه به ورود" : "ورود"}</Submit>
    </form>
  </PremiumShell>;
}

function LoadingPanel() {
  return <div className="m3-dashboard-loading" role="status" aria-live="polite">در حال دریافت اطلاعات نشست امن…</div>;
}

function InstitutionSummary({ institution }) {
  return <section className="g07-authority-card m3-content-card" aria-labelledby="g07-institution-heading">
    <div className="m3-card-heading"><div><span className="m3-card-kicker">هویت سازمانی</span><h2 id="g07-institution-heading">اطلاعات مؤسسه</h2></div><AccountBalanceOutlined /></div>
    <dl className="g07-authority-list">
      <div><dt>نام مؤسسه</dt><dd>{institution.name}</dd></div>
      <div><dt>کد مؤسسه</dt><dd dir="ltr" className="g07-technical-id">{institution.code}</dd></div>
      <div><dt>وضعیت مؤسسه</dt><dd>{{ active: "فعال", suspended: "متوقف", closed: "بسته" }[institution.status] || "نامشخص"}</dd></div>
    </dl>
  </section>;
}

function Dashboard() {
  const navigate = useNavigate(); const [state, setState] = useState({ loading: true });
  const [searchParams] = useSearchParams();
  const requestedInstitutionId = searchParams.get("institution");
  const [actionError, setActionError] = useState(""); const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      setState({ loading: true });
      try {
        const session = await API.session();
        const profile = await API.profile();
        let authority;
        let summary;
        let scopes;
        if (G08_MUTATIONS_ENABLED) {
          const response = await API.adminInstitutions();
          scopes = response?.items;
          authority = selectInstitutionAdminScope(scopes, session.account_id, requestedInstitutionId);
          if (!authority && Array.isArray(scopes) && scopes.every((scope) => scope?.account_id === session.account_id && typeof scope.institution_id === "string")) {
            if (active) setState({ loading: false, needsInstitutionSelection: scopes.length > 1, scopes, account_id: session.account_id });
            return;
          }
          if (!authority) throw { status: 403 };
          summary = await API.adminScopedSummary(authority.institution_id);
          authority = { ...authority, scope: "institution", institution_id: authority.institution_id,
            institution_code: authority.code, institution_name: authority.name };
        } else {
          [authority, summary] = await Promise.all([API.institutionAuthority(), API.adminSummary()]);
        }
        const consistent = session?.authenticated === true && typeof session.account_id === "string" &&
          profile?.account_id === session.account_id && authority?.account_id === session.account_id &&
          authority?.scope === "institution" && typeof authority.institution_id === "string" &&
          typeof authority.institution_code === "string" && typeof authority.institution_name === "string" &&
          authority.institution_name.trim().length > 0 && summary?.institution?.institution_id === authority.institution_id &&
          summary.institution.name === authority.institution_name && summary.institution.code === authority.institution_code && summary.institution.status === "active" && Number.isInteger(summary.total) &&
          summary.members && ["active", "suspended", "removed"].every((key) => Number.isInteger(summary.members[key]) && summary.members[key] >= 0) &&
          summary.total === summary.members.active + summary.members.suspended + summary.members.removed;
        if (active && consistent) setState({ loading: false, profile, authority, summary, scopes, account_id: session.account_id });
        else if (active) setState({ loading: false, forbidden: true });
      } catch (error) {
        if (active) setState({ loading: false, error, forbidden: error?.status === 403 });
      }
    })();
    return () => { active = false; };
  }, [navigate, requestedInstitutionId]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true); setActionError("");
    try { await API.logout(); navigate(`${ROOT}/login`, { replace: true }); }
    catch (failure) {
      // Logout is never retried. A read-only session check distinguishes an
      // expired/revoked session from CSRF rejection or an unknown mutation result.
      try {
        const session = await API.session();
        if (session?.authenticated !== true || typeof session.account_id !== "string" ||
            (state.profile && session.account_id !== state.profile.account_id)) {
          setState({ loading: false, error: { status: 401, code: "unauthenticated" } });
        } else {
          setActionError(greenfield07ErrorMessage(failure));
        }
      } catch (verificationFailure) {
        if (verificationFailure?.status === 401) {
          setState({ loading: false, error: verificationFailure });
        } else {
          setActionError(greenfield07ErrorMessage(failure));
        }
      }
    }
    finally { setLoggingOut(false); }
  }

  if (state.loading) return <PremiumShell eyebrow="مدیریت مؤسسه" title="در حال بررسی نشست امن"
    description="وضعیت حساب و دسترسی سازمانی از سرور دریافت می‌شود."><LoadingPanel /></PremiumShell>;
  if (state.forbidden) return <PremiumShell eyebrow="دسترسی سازمانی" title="دسترسی مجاز نیست"
    description="مدیریت مؤسسه فقط با عضویت و انتصاب جاری و معتبر امکان‌پذیر است."
    footer={<Link to={`${ROOT}/login`}>بازگشت به ورود <ChevronLeftRounded fontSize="small" /></Link>}>
    <div className="m3-feedback m3-feedback-error" role="alert">برای این حساب، دسترسی جاری به مؤسسه تأیید نشد.</div>
    <button className="m3-primary-button g07-forbidden-logout" type="button" disabled={loggingOut} onClick={logout}>خروج امن</button>
    {actionError && <div className="m3-feedback m3-feedback-error" role="alert">{actionError}</div>}
  </PremiumShell>;
  if (state.error) return <PremiumShell eyebrow="نشست امن" title="نشست در دسترس نیست"
    description="نشست پایان یافته است یا سرویس هویت در دسترس نیست. برای ادامه دوباره وارد شوید."
    footer={<Link to={`${ROOT}/login`}>ورود دوباره <ChevronLeftRounded fontSize="small" /></Link>}>
    <div className="m3-feedback m3-feedback-error" role="alert">{greenfield07ErrorMessage(state.error)}</div>
  </PremiumShell>;

  if (state.needsInstitutionSelection) return <PremiumShell eyebrow="محدودهٔ مدیریت" title="انتخاب مؤسسه"
    description="این حساب در چند مؤسسه دسترسی مدیریتی جاری دارد. برای ادامه یک محدوده را انتخاب کنید.">
    <div className="g08-scope-list" aria-label="مؤسسه‌های قابل مدیریت">{state.scopes.map((scope) => <Link key={scope.institution_id}
      className="m3-secondary-button" to={`${ROOT}/dashboard?institution=${encodeURIComponent(scope.institution_id)}`}>{scope.name} · {scope.code}</Link>)}</div>
  </PremiumShell>;

  const { authority } = state;
  const selectedQuery = G08_MUTATIONS_ENABLED ? `?institution=${encodeURIComponent(authority.institution_id)}` : "";
  return <div className="m3-preview m3-dashboard g07-premium-dashboard" lang="fa" dir="rtl">
    <aside className="m3-dashboard-sidebar">
      <Brand /><div className="m3-sidebar-divider" />
      <div className="m3-sidebar-heading">مدیریت مؤسسه</div>
      <nav className="g07-desktop-nav" aria-label="ناوبری مدیریت مؤسسه">
        <Link className="m3-side-link m3-side-active" to={`${ROOT}/dashboard${selectedQuery}`}><SpaceDashboardRounded /> نمای کلی</Link>
        <Link className="m3-side-link" to={`${ROOT}/members${selectedQuery}`}><GroupsOutlined /> اعضا</Link>
        <Link className="m3-side-link" to={`${ROOT}/institution${selectedQuery}`}><AccountBalanceOutlined /> اطلاعات مؤسسه</Link>
        <button className="m3-side-link g07-future-nav" type="button" disabled><MenuBookRounded /> دوره‌ها <span>به‌زودی</span></button>
      </nav>
      <nav className="g07-mobile-nav" aria-label="ناوبری موبایل مدیریت مؤسسه">
        <Link className="m3-side-link m3-side-active" to={`${ROOT}/dashboard${selectedQuery}`}><SpaceDashboardRounded /><span>نمای کلی</span></Link>
        <Link className="m3-side-link" to={`${ROOT}/members${selectedQuery}`}><GroupsOutlined /><span>اعضا</span></Link>
        <Link className="m3-side-link" to={`${ROOT}/institution${selectedQuery}`}><AccountBalanceOutlined /><span>مؤسسه</span></Link>
        <button className="m3-side-link g07-future-nav" type="button" disabled><MenuBookRounded /><span>دوره‌ها</span></button>
      </nav>
      <div className="m3-sidebar-bottom"><div className="m3-sidebar-support"><CheckCircleRounded /><strong>دسترسی تأیید شد</strong><span>عضویت مؤسسه از وضعیت جاری سرور</span></div>
        <button className="m3-side-link m3-logout-side" type="button" disabled={loggingOut} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>
    </aside>
    <div className="m3-dashboard-main">
      <header className="m3-dashboard-header"><div className="m3-dashboard-breadcrumb"><span>مدیریت</span><ChevronLeftRounded fontSize="small" /><strong>نمای کلی</strong></div>
        <div className="m3-dashboard-header-actions"><span className="m3-preview-chip"><span className="m3-preview-dot" /> مدیریت مؤسسه</span>
          <span className="m3-profile-avatar" aria-hidden="true"><AccountCircleOutlined /></span>
          <button type="button" className="m3-header-logout" aria-label="خروج امن از حساب" disabled={loggingOut} onClick={logout}><LogoutRounded fontSize="small" /></button>
        </div></header>
      <main className="m3-dashboard-body">
        <div className="m3-dashboard-section-label"><span /> مدیریت مؤسسه</div>
        <h1 className="m3-dashboard-title">داشبورد مؤسسه</h1>
        <p className="m3-dashboard-subtitle">نمایی از هویت سازمانی و وضعیت دسترسی تأییدشدهٔ شما.</p>
        {actionError && <div className="m3-dashboard-error" role="alert">{actionError}</div>}
        <section className="m3-welcome-banner g07-admin-welcome">
          <div className="m3-welcome-content"><div className="m3-welcome-tag"><CheckCircleRounded fontSize="small" /> عضویت و انتصاب جاری تأیید شد</div>
            <h2>{authority.institution_name}</h2><p>دسترسی مدیریتی این حساب بر اساس وضعیت فعلی مؤسسه از سرور تأیید شده است.</p>
            <div className="m3-welcome-actions"><span>دسترسی به حساب و مؤسسه از وضعیت جاری سرور تأیید شده است.</span></div>
          </div>
          <div className="m3-welcome-visual" aria-hidden="true"><div className="m3-welcome-ring" /><div className="m3-welcome-book"><AccountBalanceOutlined /></div><span className="m3-sparkle-a">✦</span><span className="m3-sparkle-b">✧</span></div>
        </section>
        <section className="m3-dashboard-grid g07-admin-summary" aria-label="خلاصهٔ هویت سازمانی">
          <div className="m3-summary-card"><span className="m3-summary-icon m3-summary-purple"><AccountBalanceOutlined /></span><div><strong>کد مؤسسه</strong><small>دریافت‌شده از مرجع سازمانی</small></div><bdi dir="ltr" className="g07-summary-id">{authority.institution_code}</bdi></div>
          <div className="m3-summary-card"><span className="m3-summary-icon m3-summary-mint"><AccountCircleOutlined /></span><div><strong>حساب کاربری</strong><small>هویت تأییدشدهٔ نشست</small></div><span className="m3-summary-value m3-summary-active">فعال</span></div>
          <div className="m3-summary-card"><span className="m3-summary-icon m3-summary-peach"><LockOutlined /></span><div><strong>وضعیت دسترسی</strong><small>عضویت و انتصاب جاری</small></div><span className="m3-summary-value m3-summary-active">تأییدشده</span></div>
          <div className="m3-summary-card"><span className="m3-summary-icon m3-summary-purple"><GroupsOutlined /></span><div><strong>اعضای فعال</strong><small>آمار زندهٔ مؤسسه</small></div><span className="m3-summary-value">{new Intl.NumberFormat("fa-IR").format(state.summary.members.active)}</span></div>
        </section>
        <div className="m3-content-columns g07-admin-content">
          <section className="m3-content-card g07-module-empty" aria-labelledby="g07-module-heading">
            <div className="m3-card-heading"><div><span className="m3-card-kicker">ماژول‌های مؤسسه</span><h2 id="g07-module-heading">مدیریت اعضا و دوره‌ها</h2></div><GroupsOutlined /></div>
            <div className="m3-empty-course"><div className="m3-empty-illustration"><GroupsOutlined /></div><h3>مدیریت اعضای مؤسسه</h3>
              <p>فهرست اعضا و وضعیت عضویت را مشاهده کنید. تغییر وضعیت و نقش تا آماده‌شدن گردش‌کار مجاز و ثبت رویداد آن غیرفعال است.</p><Link className="g08-open-members" to={`${ROOT}/members${selectedQuery}`}>مشاهدهٔ اعضا <ChevronLeftRounded fontSize="small" /></Link></div>
          </section>
          <InstitutionSummary institution={state.summary.institution} />
        </div>
        <div className="m3-dashboard-footnote"><LockOutlined fontSize="small" /> اطلاعات این نما از API احراز هویت و مرجع جاری مؤسسه دریافت می‌شود.</div>
      </main>
    </div>
  </div>;
}

export default function Greenfield07AuthRoutes() {
  return <Provider><Routes>
    <Route index element={<Navigate to="login" replace />} /><Route path="login" element={<Login />} />
    <Route path="signup" element={<Signup />} /><Route path="verify-registration" element={<Verify registration />} />
    <Route path="send-otp" element={<OtpRequest />} /><Route path="verify-login" element={<Verify registration={false} />} />
    <Route path="dashboard" element={<Dashboard />} /><Route path="institution" element={<InstitutionDetails />} /><Route path="members" element={<InstitutionMembers />} /><Route path="members/:accountId" element={<InstitutionMembers />} /><Route path="*" element={<Navigate to="login" replace />} />
    <Route path="invitation/:institutionId/:invitationId" element={<InvitationAcceptance />} />
  </Routes></Provider>;
}
