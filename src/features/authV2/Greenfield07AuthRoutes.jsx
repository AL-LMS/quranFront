import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, Link, useNavigate } from "react-router-dom";
import { v2DomesticPhoneEntry, v2DomesticPhonePattern, toAsciiDigits } from "./phoneEntry";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "./greenfield07HttpApi";
import "./greenfield07Auth.css";

const ROOT = "/__integration/g07-auth";
const AuthContext = createContext(null);
const API = createGreenfield07HttpApi();

function Provider({ children }) {
  const [challenge, setChallenge] = useState(null);
  const value = useMemo(() => ({ challenge, setChallenge }), [challenge]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
function useChallenge() { return useContext(AuthContext); }

function Shell({ title, children, footer }) {
  return <main className="g07-auth" lang="fa" dir="rtl">
    <header><Link to={`${ROOT}/login`}>دارالقرآن</Link><span>اتصال آزمایشی یکپارچه</span></header>
    <section className="g07-card"><p className="g07-eyebrow">حساب امن شما</p><h1>{title}</h1>{children}{footer && <footer>{footer}</footer>}</section>
    <p className="g07-local-note">محیط آزمایشی محلی · از اطلاعات واقعی استفاده نکنید</p>
  </main>;
}

function Phone({ value, onChange }) {
  return <label>شمارهٔ همراه
    <input required inputMode="tel" autoComplete="tel-national" maxLength={32} dir="ltr"
      value={value} onChange={(event) => onChange(v2DomesticPhoneEntry(event.target.value))} placeholder="0912 000 0001" />
  </label>;
}
function Password({ value, onChange, newPassword = false }) {
  return <label>رمز عبور
    <input required type="password" autoComplete={newPassword ? "new-password" : "current-password"}
      maxLength={1024} value={value} onChange={onChange} />
  </label>;
}
function ErrorMessage({ error }) { return error ? <p className="g07-error" role="alert">{greenfield07ErrorMessage(error)}</p> : null; }
function Submit({ busy, children }) { return <button className="g07-submit" disabled={busy}>{busy ? "در حال بررسی…" : children}</button>; }

function Login() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault(); setError(null);
    if (!v2DomesticPhonePattern.test(phone) || !password) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try { await API.signinPassword(phone, password); navigate(`${ROOT}/dashboard`); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <Shell title="ورود به حساب" footer={<><Link to={`${ROOT}/signup`}>ساخت حساب</Link><Link to={`${ROOT}/send-otp`}>ورود با کد یک‌بارمصرف</Link></>}>
    <form onSubmit={submit}><Phone value={phone} onChange={setPhone} /><Password value={password} onChange={(event) => setPassword(event.target.value)} />
      <ErrorMessage error={error} /><Submit busy={busy}>ورود</Submit></form>
  </Shell>;
}

function Signup() {
  const navigate = useNavigate(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault(); setError(null);
    if (!v2DomesticPhonePattern.test(phone) || password.length < 12) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try { const challenge = await API.signup({ phone, password }); setChallenge({ ...challenge, phone, purpose: "registration" }); navigate(`${ROOT}/verify-registration`); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <Shell title="ساخت حساب" footer={<Link to={`${ROOT}/login`}>بازگشت به ورود</Link>}>
    <form onSubmit={submit}><Phone value={phone} onChange={setPhone} /><Password newPassword value={password} onChange={(event) => setPassword(event.target.value)} />
      <small>برای این محیط از یک رمز آزمایشی ۱۲ نویسه‌ای استفاده کنید.</small><ErrorMessage error={error} /><Submit busy={busy}>دریافت کد تأیید</Submit></form>
  </Shell>;
}

function OtpRequest() {
  const navigate = useNavigate(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault(); setError(null);
    if (!v2DomesticPhonePattern.test(phone)) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try {
      const challenge = await API.requestSigninOtp(phone);
      setChallenge({ ...challenge, phone, purpose: "login" });
      navigate(`${ROOT}/verify-login`);
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <Shell title="ورود با کد پیامکی" footer={<Link to={`${ROOT}/login`}>ورود با رمز عبور</Link>}>
    <form onSubmit={submit}><Phone value={phone} onChange={setPhone} /><p>اگر امکان ارسال کد وجود داشته باشد، پیام راهنما نمایش داده می‌شود.</p>
      <ErrorMessage error={error} /><Submit busy={busy}>ادامه</Submit></form>
  </Shell>;
}

function Verify({ registration }) {
  const navigate = useNavigate(); const { challenge, setChallenge } = useChallenge();
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault(); setError(null);
    if (!challenge || !/^\d{6}$/.test(code)) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try {
      if (registration) { await API.verifyPhone(challenge.challengeId, code); setChallenge(null); navigate(`${ROOT}/login`, { replace: true }); }
      else { await API.signinOtp(challenge.challengeId, code); setChallenge(null); navigate(`${ROOT}/dashboard`, { replace: true }); }
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  if (!challenge || challenge.purpose !== (registration ? "registration" : "login")) {
    return <Shell title="درخواست کد موجود نیست"><p role="status">برای ادامه، کد را از مرحلهٔ درخواست دریافت کنید.</p><Link to={`${ROOT}/${registration ? "signup" : "send-otp"}`}>درخواست کد</Link></Shell>;
  }
  return <Shell title={registration ? "تأیید شماره" : "تأیید کد ورود"} footer={<Link to={`${ROOT}/${registration ? "signup" : "send-otp"}`}>تغییر شماره</Link>}>
    <p>کد شش‌رقمی برای شمارهٔ <b dir="ltr">{challenge.phone}</b> درخواست شد.</p>
    <form onSubmit={submit}><label>کد تأیید<input required dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
      onChange={(event) => setCode(toAsciiDigits(event.target.value).replace(/\D/g, "").slice(0, 6))} /></label>
      <ErrorMessage error={error} /><Submit busy={busy}>{registration ? "تأیید و ادامه به ورود" : "ورود"}</Submit></form>
  </Shell>;
}

function Dashboard() {
  const navigate = useNavigate(); const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const session = await API.session();
        const [profile, authority] = await Promise.all([API.profile(), API.institutionAuthority()]);
        if (active && session?.authenticated && profile.account_id === session.account_id && authority.account_id === session.account_id && authority.scope === "institution") {
          setState({ loading: false, profile, authority });
        } else if (active) setState({ loading: false, forbidden: true });
      } catch (error) {
        if (active) setState({ loading: false, error, forbidden: error?.status === 403 });
      }
    })();
    return () => { active = false; };
  }, [navigate]);
  async function logout() { try { await API.logout(); } finally { navigate(`${ROOT}/login`, { replace: true }); } }
  if (state.loading) return <Shell title="در حال بررسی نشست"><p role="status">در حال دریافت اطلاعات نشست امن…</p></Shell>;
  if (state.forbidden) return <Shell title="دسترسی مجاز نیست"><p role="alert">برای مدیریت مؤسسه، مجوز جاری و معتبر لازم است.</p><button onClick={logout}>خروج</button></Shell>;
  if (state.error) return <Shell title="نشست در دسترس نیست"><p role="alert">{greenfield07ErrorMessage(state.error)}</p><Link to={`${ROOT}/login`}>ورود دوباره</Link></Shell>;
  return <Shell title="مدیریت مؤسسه">
    <p>نشست حساب کاربری معتبر است.</p>
    <section aria-label="اطلاعات مؤسسه"><h2>{state.authority.institution_name}</h2><p>دسترسی مؤسسه از وضعیت جاری سمت سرور بررسی شد.</p></section>
    <button className="g07-submit" onClick={logout}>خروج امن</button>
  </Shell>;
}

export default function Greenfield07AuthRoutes() {
  return <Provider><Routes>
    <Route index element={<Navigate to="login" replace />} /><Route path="login" element={<Login />} />
    <Route path="signup" element={<Signup />} /><Route path="verify-registration" element={<Verify registration />} />
    <Route path="send-otp" element={<OtpRequest />} /><Route path="verify-login" element={<Verify registration={false} />} />
    <Route path="dashboard" element={<Dashboard />} /><Route path="*" element={<Navigate to="login" replace />} />
  </Routes></Provider>;
}
