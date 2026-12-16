import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes, useNavigate, useLocation, useOutletContext } from "react-router-dom";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import QueryStatsRounded from "@mui/icons-material/QueryStatsRounded";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import InstitutionMembers, { InstitutionDetails, InvitationAcceptance } from "../admin/greenfield08/InstitutionMembers";
import InstitutionCourses from "../admin/greenfield08/InstitutionCourses";
import PlatformAdminPages from "../admin/platform/PlatformAdminPages";
import PlatformAccountsPage from "../admin/platform/PlatformAccountsPage";
import PlatformEntityManagementPage from "../admin/platform/PlatformEntityManagementPage";
import PlatformCourseClassManagementPage from "../admin/platform/PlatformCourseClassManagementPage";
import PlatformAnnouncementManagementPage from "../admin/platform/PlatformAnnouncementManagementPage";
import PlatformAdminReportsPage from "../admin/platform/PlatformAdminReportsPage";
import PlatformSettingsPage from "../admin/platform/PlatformSettingsPage";
import PlatformActivityPage from "../admin/platform/PlatformActivityPage";
import { TeacherHome, TeacherLayout } from "../teacher/TeacherLayout";
import TeacherCourses from "../teacher/TeacherCourses";
import CourseClasses from "../courses/CourseClasses";
import { StudentEnrollmentLayout, StudentEnrollmentPage, StudentProfilePage } from "../enrollment/StudentEnrollment";
import { StudentClassWorkspace, StudentLearningDashboard, TeacherClassWorkspace } from "../learningWorkspace/LearningWorkspace";
import { InstitutionAdminLayout, useInstitutionAdminContext } from "../admin/greenfield08/InstitutionAdminLayout";
import { AuthShell, Brand, Feedback, PasswordField, PhoneField, PrimaryButton } from "./V2PreviewExperience";
import OtpCodeField from "./OtpCodeField";
import { v2DomesticPhonePattern } from "./phoneEntry";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "./greenfield07HttpApi";
import { authHrefWithReturn, readPublicCourseReturn } from "./internalReturnDestination";
import "../../design-system/alLmsDesignSystem.css";
import ThemeSwitcher from "../../design-system/ThemeSwitcher";
import { CommunicationCenter } from "../communication/CommunicationCenter";
import AnalyticsPanel from "../analytics/AnalyticsPanel";
import PlatformAdminDashboard from "../admin/platform/PlatformAdminDashboard";
import AuthenticatedAppShell from "../../layouts/dashboard/AuthenticatedAppShell";
import { ThemeProvider } from "../../design-system/ThemeProvider";
import "./V2PreviewExperience.css";
import "./greenfield07Premium.css";

const ROOT = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true"
  ? "/__integration/g08-admin"
  : "/__integration/g07-auth";
const AuthContext = createContext(null);
const API = createGreenfield07HttpApi();
const PREMIUM_BOTTOM_NOTE = null;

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

function AuthenticationMethod({ active, location, children }) {
  const returnTo = readPublicCourseReturn(location.search);
  return <div className="m3-auth-method" role="group" aria-label="انتخاب روش ورود">
    <Link to={authHrefWithReturn(ROOT, "login", returnTo)} aria-current={active === "password" ? "page" : undefined}>ورود با رمز عبور</Link>
    <Link to={authHrefWithReturn(ROOT, "send-otp", returnTo)} aria-current={active === "otp" ? "page" : undefined}>ورود با پیامک</Link>
    {children}
  </div>;
}

function RegistrationProgress({ step }) {
  return <div className="g07-registration-progress">
    <ol aria-label="مراحل ثبت‌نام">
      <li className={step === 1 ? "is-current" : "is-complete"} aria-current={step === 1 ? "step" : undefined}><span>۱</span><b>ایجاد حساب</b></li>
      <li className={step === 2 ? "is-current" : ""} aria-current={step === 2 ? "step" : undefined}><span>۲</span><b>تأیید شمارهٔ همراه</b></li>
    </ol>
    <span className={`g07-registration-connector${step === 2 ? " is-complete" : ""}`} aria-hidden="true" />
  </div>;
}

function authErrorText(error, context = "general") {
  if (context === "otp" && (error?.status === 401 || error?.code === "challenge_expired" || error?.code === "invalid_challenge")) {
    return "کد معتبر نیست، منقضی شده یا قبلاً استفاده شده است. می‌توانید کد تازه‌ای درخواست کنید.";
  }
  return error ? greenfield07ErrorMessage(error) : "";
}

function recoverUnknownSession(error, navigate, location) {
  if (error?.code !== "mutation_outcome_unknown") return Promise.reject(error);
  return API.session().then(async (session) => {
    if (!session?.authenticated) throw error;
    const profile = await API.profile();
    if (!profile?.account_id || profile.account_id !== session.account_id) throw error;
    const returnTo = profile?.primary_role === "student" && profile?.approval_state === "not_required" ? readPublicCourseReturn(location.search) : null;
    navigate(returnTo || landingFor(profile), { replace: true });
  }).catch((readFailure) => {
    if (readFailure === error) throw error;
    throw error;
  });
}

export function secondsUntilChallengeExpiry(challenge, now = Date.now()) {
  if (!challenge?.requestedAt || !challenge?.expiresIn) return null;
  return Math.max(0, Math.ceil((challenge.requestedAt + challenge.expiresIn * 1000 - now) / 1000));
}

function useChallengeCountdown(challenge) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!challenge?.challengeId || !challenge?.requestedAt || !challenge?.expiresIn) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [challenge?.challengeId, challenge?.requestedAt, challenge?.expiresIn]);
  return secondsUntilChallengeExpiry(challenge, now);
}

function Phone({ value, onChange, error }) {
  return <PhoneField label="شمارهٔ همراه" value={value} onChange={onChange} error={error} />;
}
function Password({ value, onChange, error, newPassword = false, label = "رمز عبور" }) {
  return <PasswordField label={label} value={value} onChange={onChange} error={error}
    autoComplete={newPassword ? "new-password" : "current-password"}
    hint={newPassword ? "حداقل ۱۲ نویسه انتخاب کنید." : undefined} />;
}
function Submit({ busy, children }) { return <PrimaryButton busy={busy}>{children}</PrimaryButton>; }

const SIGNUP_ROLES = [
  { value: "student", label: "قرآن‌آموز", icon: <MenuBookRounded aria-hidden="true" />, description: "پس از تأیید شماره، مسیر یادگیری شما آغاز می‌شود." },
  { value: "teacher", label: "مربی", icon: <SchoolRounded aria-hidden="true" />, description: "درخواست همکاری پس از بررسی مدیر سامانه فعال می‌شود." },
  { value: "institution", label: "مؤسسه", icon: <AccountBalanceOutlined aria-hidden="true" />, description: "درخواست مؤسسه پس از بررسی مدیر سامانه فعال می‌شود." },
];

function SignupRoleCards({ value, onChange }) {
  function handleKeyDown(event) {
    const currentIndex = SIGNUP_ROLES.findIndex((role) => role.value === value);
    let nextIndex = null;
    if (["ArrowLeft", "ArrowDown"].includes(event.key)) nextIndex = (currentIndex + 1) % SIGNUP_ROLES.length;
    if (["ArrowRight", "ArrowUp"].includes(event.key)) nextIndex = (currentIndex - 1 + SIGNUP_ROLES.length) % SIGNUP_ROLES.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = SIGNUP_ROLES.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      onChange(SIGNUP_ROLES[nextIndex].value);
      event.currentTarget.parentElement?.querySelector(`[data-role-index="${nextIndex}"]`)?.focus();
    }
  }
  const selected = SIGNUP_ROLES.find((role) => role.value === value) || SIGNUP_ROLES[0];
  return <fieldset className="g07-role-fieldset">
    <legend>برای کدام مسیر ثبت‌نام می‌کنید؟</legend>
    <div className="g07-role-cards" role="radiogroup" aria-label="انتخاب نوع حساب">
      {SIGNUP_ROLES.map((role, index) => <button
        key={role.value}
        className={`g07-role-card ${value === role.value ? "is-selected" : ""}`}
        type="button"
        role="radio"
        aria-checked={value === role.value}
        tabIndex={value === role.value ? 0 : -1}
        data-role-index={index}
        onClick={() => onChange(role.value)}
        onKeyDown={handleKeyDown}
      >
        <span className="g07-role-icon">{role.icon}</span><span className="g07-role-label">{role.label}</span>
        <span className="g07-role-check" aria-hidden="true"><CheckCircleRounded /></span>
      </button>)}
    </div>
    <small className="g07-role-description" aria-live="polite">{selected.description}</small>
  </fieldset>;
}

function Login() {
  const navigate = useNavigate(); const location = useLocation();
  const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null); const [validation, setValidation] = useState({});
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null); setValidation({});
    const nextValidation = {};
    if (!v2DomesticPhonePattern.test(phone)) nextValidation.phone = "شمارهٔ همراه را به‌درستی وارد کنید.";
    if (!password) nextValidation.password = "رمز عبور را وارد کنید.";
    if (Object.keys(nextValidation).length) { setValidation(nextValidation); return; }
    setBusy(true);
    try { await API.signinPassword(phone, password); const profile = await API.profile(); const returnTo = profile?.primary_role === "student" && profile?.approval_state === "not_required" ? readPublicCourseReturn(location.search) : null; navigate(returnTo || landingFor(profile)); }
    catch (failure) {
      if (failure?.code === "mutation_outcome_unknown") {
        try { await recoverUnknownSession(failure, navigate, location); } catch { setError(failure); }
      } else setError(failure);
    } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="خوش آمدید" title="خوشحالیم دوباره می‌بینیمت!"
    description="برای ادامه مسیر یادگیری، وارد حساب کاربری خود شوید."
    footer={<>هنوز حساب ندارید؟ <Link to={authHrefWithReturn(ROOT, "signup", readPublicCourseReturn(location.search))}>ایجاد حساب کاربری <ChevronLeftRounded fontSize="small" /></Link></>}>
    <AuthenticationMethod active="password" location={location} />
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={(value) => { setPhone(value); setValidation((current) => ({ ...current, phone: "" })); }} error={validation.phone} />
      <Password value={password} onChange={(event) => { setPassword(event.target.value); setValidation((current) => ({ ...current, password: "" })); }} error={validation.password} />
      <div className="m3-form-between"><span className="m3-form-secure"><LockOutlined fontSize="small" /> ورود ایمن</span>
        <Link className="g07-recovery-link" to={authHrefWithReturn(ROOT, "password-recovery", readPublicCourseReturn(location.search))}>رمز عبور را فراموش کرده‌اید؟</Link></div>
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>ورود به حساب</Submit>
    </form>
  </PremiumShell>;
}

function PasswordRecoveryRequest() {
  const navigate = useNavigate(); const location = useLocation(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(() => location.state?.phone || "");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null); const [sent, setSent] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!v2DomesticPhonePattern.test(phone)) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try {
      const challenge = await API.requestPasswordRecovery(phone);
      setChallenge({ ...challenge, phone, purpose: "password_recovery", requestedAt: Date.now() });
      setSent(true);
      navigate(authHrefWithReturn(ROOT, "password-recovery/verify", readPublicCourseReturn(location.search)), { replace: true });
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="بازیابی دسترسی" title="تنظیم دوبارهٔ رمز عبور"
    description="شمارهٔ همراه حساب را وارد کنید. اگر شماره تأیید شده باشد، کد بازیابی برای آن ارسال می‌شود."
    footer={<>رمز را به یاد آوردید؟ <Link to={authHrefWithReturn(ROOT, "login", readPublicCourseReturn(location.search))}>بازگشت به ورود <ChevronLeftRounded fontSize="small" /></Link></>}>
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={(value) => { setPhone(value); setSent(false); }} />
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      {sent && <p className="m3-feedback-info" role="status">اگر حسابی با این شماره و تلفن تأییدشده وجود داشته باشد، کد بازیابی ارسال می‌شود.</p>}
      <Submit busy={busy}>درخواست کد بازیابی</Submit>
    </form>
    <div className="m3-subtle-notice"><LockOutlined fontSize="small" /> کد و رمز فقط برای همین درخواست استفاده می‌شوند و در مرورگر ذخیره نمی‌شوند.</div>
  </PremiumShell>;
}

function PasswordRecoveryVerify() {
  const location = useLocation(); const { challenge, setChallenge } = useChallenge();
  const [code, setCode] = useState(""); const [password, setPassword] = useState(""); const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null); const [done, setDone] = useState(false);
  const secondsLeft = useChallengeCountdown(challenge); const expired = secondsLeft === 0;
  const returnTo = readPublicCourseReturn(location.search);
  if (done) return <PremiumShell eyebrow="بازیابی کامل شد" title="رمز عبور به‌روز شد"
    description="اکنون می‌توانید با رمز تازه وارد شوید. نشست‌های قبلی نیز پایان یافته‌اند."
    footer={<Link to={authHrefWithReturn(ROOT, "login", returnTo)}>ورود با رمز تازه <ChevronLeftRounded fontSize="small" /></Link>} />;
  if (!challenge || challenge.purpose !== "password_recovery") return <PremiumShell eyebrow="بازیابی دسترسی" title="درخواست بازیابی در این نشست موجود نیست"
    description="برای حفظ امنیت، کد بازیابی در مرورگر نگهداری نمی‌شود. شمارهٔ همراه را دوباره وارد کنید."
    footer={<Link to={authHrefWithReturn(ROOT, "password-recovery", returnTo)}>درخواست کد تازه <ChevronLeftRounded fontSize="small" /></Link>} />;
  async function submit(event) {
    event.preventDefault(); if (busy) return; setError(null);
    if (expired) { setError("اعتبار کد پایان یافته است. درخواست بازیابی تازه‌ای ثبت کنید."); return; }
    if (!/^\d{6}$/.test(code)) { setError("کد شش‌رقمی را وارد کنید."); return; }
    if (password.length < 12) { setError("رمز عبور باید دست‌کم ۱۲ نویسه داشته باشد."); return; }
    if (password !== confirmation) { setError("تکرار رمز عبور با رمز تازه یکسان نیست."); return; }
    setBusy(true);
    try {
      await API.resetPassword({ challengeId: challenge.challengeId, code, password, passwordConfirmation: confirmation });
      setPassword(""); setConfirmation(""); setCode(""); setChallenge(null); setDone(true);
    } catch (failure) { setError(authErrorText(failure, "otp")); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="تأیید هویت" title="رمز تازه انتخاب کنید"
    description="کد یک‌بارمصرف و رمز تازه را وارد کنید. هر کد فقط یک‌بار قابل استفاده است."
    footer={<Link to={authHrefWithReturn(ROOT, "password-recovery", returnTo)} state={{ phone: challenge.phone }}>تغییر شمارهٔ همراه <ChevronLeftRounded fontSize="small" /></Link>}>
    <div className="m3-otp-callout g07-recovery-callout"><span><LockOutlined /></span><div><span>کد بازیابی برای شمارهٔ تأییدشدهٔ شما ارسال شده است.</span><small>{secondsLeft == null ? "اعتبار کد از پاسخ سامانه دریافت می‌شود." : expired ? "اعتبار این کد پایان یافته است." : `زمان باقی‌مانده: ${Math.floor(secondsLeft / 60).toLocaleString("fa-IR")}:${String(secondsLeft % 60).padStart(2, "0").toLocaleString("fa-IR")}`}</small></div></div>
    <form className="m3-form" onSubmit={submit} noValidate>
      <OtpCodeField value={code} onChange={setCode} disabled={busy || expired} />
      <Password newPassword value={password} onChange={(event) => setPassword(event.target.value)} />
      <Password newPassword label="تکرار رمز تازه" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      <Feedback error={typeof error === "string" ? error : error ? authErrorText(error, "otp") : ""} />
      <Submit busy={busy}>ذخیرهٔ رمز تازه</Submit>
    </form>
    {expired && <Link className="m3-secondary-button g07-resend-otp" to={authHrefWithReturn(ROOT, "password-recovery", returnTo)} state={{ phone: challenge.phone }}>درخواست کد تازه</Link>}
  </PremiumShell>;
}

function landingFor(profile) {
  if (!profile) throw new Error("وضعیت نقش حساب معتبر نیست.");
  if (["pending", "rejected"].includes(profile.approval_state) && ["teacher", "institution"].includes(profile.primary_role)) return `${ROOT}/application`;
  if (!["approved", "not_required"].includes(profile.approval_state)) throw new Error("وضعیت نقش حساب معتبر نیست.");
  return ({ institution: `${ROOT}/dashboard`, teacher: `${ROOT}/teacher`, student: `${ROOT}/student`, platform_admin: `${ROOT}/platform/overview` })[profile.primary_role] || `${ROOT}/login`;
}

function Signup() {
  const navigate = useNavigate(); const location = useLocation(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(() => location.state?.phone || ""); const [password, setPassword] = useState("");
  const [requestedRole, setRequestedRole] = useState(() => ["student", "teacher", "institution"].includes(location.state?.requestedRole) ? location.state.requestedRole : "student");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null); const [validation, setValidation] = useState({});
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null); setValidation({});
    const nextValidation = {};
    if (!v2DomesticPhonePattern.test(phone)) nextValidation.phone = "شمارهٔ همراه را به‌درستی وارد کنید.";
    if (password.length < 12) nextValidation.password = "رمز عبور باید دست‌کم ۱۲ نویسه داشته باشد.";
    if (Object.keys(nextValidation).length) { setValidation(nextValidation); return; }
    setBusy(true);
    try { const challenge = await API.signup({ phone, password, requestedRole }); setChallenge({ ...challenge, phone, requestedRole, purpose: "registration", requestedAt: Date.now() }); navigate(authHrefWithReturn(ROOT, "verify-registration", readPublicCourseReturn(location.search))); }
    catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  async function resendRegistration() {
    if (busy) return;
    setError(null);
    if (!v2DomesticPhonePattern.test(phone)) { setValidation((current) => ({ ...current, phone: "شمارهٔ همراه را به‌درستی وارد کنید." })); return; }
    setBusy(true);
    try {
      const challenge = await API.requestRegistrationOtp(phone);
      setChallenge({ ...challenge, phone, requestedRole, purpose: "registration", requestedAt: Date.now() });
      navigate(authHrefWithReturn(ROOT, "verify-registration", readPublicCourseReturn(location.search)));
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="شروع یک مسیر تازه" title="حساب یادگیری‌ات را بساز"
    description="ابتدا اطلاعات ورود و مسیر حساب را ثبت کنید؛ سپس شمارهٔ همراه را با کد یک‌بارمصرف تأیید کنید."
    footer={<>از قبل حساب دارید؟ <Link to={authHrefWithReturn(ROOT, "login", readPublicCourseReturn(location.search))}>ورود به حساب <ChevronLeftRounded fontSize="small" /></Link></>}>
    <RegistrationProgress step={1} />
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={(value) => { setPhone(value); setValidation((current) => ({ ...current, phone: "" })); }} error={validation.phone} />
      <SignupRoleCards value={requestedRole} onChange={setRequestedRole} />
      <Password newPassword value={password} onChange={(event) => { setPassword(event.target.value); setValidation((current) => ({ ...current, password: "" })); }} error={validation.password} />
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>دریافت کد تأیید</Submit>
    </form>
    <div className="g07-registration-resume"><span>حساب را قبلاً ساخته‌اید و کد به دستتان نرسیده؟</span><button type="button" className="m3-text-link" disabled={busy} onClick={resendRegistration}>درخواست دوبارهٔ کد تأیید</button><Feedback error={error ? greenfield07ErrorMessage(error) : ""} /></div>
    <div className="m3-subtle-notice"><LockOutlined fontSize="small" /> نقش و دسترسی حساب از سرور تعیین می‌شود؛ ثبت‌نام، دسترسی مدیریتی ایجاد نمی‌کند.</div>
  </PremiumShell>;
}

function OtpRequest() {
  const navigate = useNavigate(); const location = useLocation(); const { setChallenge } = useChallenge();
  const [phone, setPhone] = useState(() => location.state?.phone || ""); const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!v2DomesticPhonePattern.test(phone)) { setError({ status: 400, code: "invalid_request" }); return; }
    setBusy(true);
    try {
      const challenge = await API.requestSigninOtp(phone);
      setChallenge({ ...challenge, phone, purpose: "login", requestedAt: Date.now() });
      navigate(authHrefWithReturn(ROOT, "verify-login", readPublicCourseReturn(location.search)));
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  return <PremiumShell eyebrow="ورود آسان" title="ورود با پیامک"
    description="شمارهٔ همراه حساب خود را وارد کنید. پاسخ درخواست برای حساب‌های مختلف یکسان است."
    footer={<>ترجیح می‌دهید با رمز وارد شوید؟ <Link to={authHrefWithReturn(ROOT, "login", readPublicCourseReturn(location.search))}>ورود با رمز عبور <ChevronLeftRounded fontSize="small" /></Link></>}>
    <AuthenticationMethod active="otp" location={location} />
    <div className="m3-otp-intro"><LockOutlined /><span>اگر شمارهٔ همراه تأییدشده باشد، کد ورود برای آن ارسال می‌شود.</span></div>
    <form className="m3-form" onSubmit={submit} noValidate>
      <Phone value={phone} onChange={setPhone} />
      <Feedback error={error ? greenfield07ErrorMessage(error) : ""} />
      <Submit busy={busy}>ادامه</Submit>
    </form>
  </PremiumShell>;
}

function Verify({ registration }) {
  const navigate = useNavigate(); const location = useLocation(); const { challenge, setChallenge } = useChallenge();
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  const secondsLeft = useChallengeCountdown(challenge);
  const expired = secondsLeft === 0;
  const returnTo = readPublicCourseReturn(location.search);
  const changePhoneHref = authHrefWithReturn(ROOT, registration ? "signup" : "send-otp", returnTo);
  async function resend() {
    if (busy || !expired) return;
    setBusy(true); setError(null); setCode("");
    try {
      const next = registration ? await API.requestRegistrationOtp(challenge.phone) : await API.requestSigninOtp(challenge.phone);
      setChallenge({ ...next, phone: challenge.phone, requestedRole: challenge.requestedRole, purpose: challenge.purpose, requestedAt: Date.now() });
    } catch (failure) { setError(failure); } finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!challenge || !/^\d{6}$/.test(code)) { setError("کد شش‌رقمی را وارد کنید."); return; }
    if (expired) { setError("اعتبار کد پایان یافته است. کد تازه‌ای درخواست کنید."); return; }
    setBusy(true);
    try {
      if (registration) {
        const outcome = await API.verifyPhone(challenge.challengeId, code);
        setChallenge({ ...challenge, outcome });
        navigate(authHrefWithReturn(ROOT, "registration-complete", readPublicCourseReturn(location.search)), { replace: true });
      } else {
        await API.signinOtp(challenge.challengeId, code);
        const profile = await API.profile();
        setChallenge(null);
        const returnTo = profile?.primary_role === "student" && profile?.approval_state === "not_required" ? readPublicCourseReturn(location.search) : null;
        navigate(returnTo || landingFor(profile), { replace: true });
      }
    } catch (failure) {
      if (failure?.code === "mutation_outcome_unknown" && !registration) {
        try { await recoverUnknownSession(failure, navigate, location); } catch { setError(greenfield07ErrorMessage(failure)); }
      } else setError(authErrorText(failure, "otp"));
    } finally { setBusy(false); }
  }
  if (!challenge || challenge.purpose !== (registration ? "registration" : "login")) {
    return <PremiumShell eyebrow={registration ? "ثبت‌نام" : "ورود با پیامک"} title="کد در این نشست در دسترس نیست"
      description={registration ? "برای ادامه، شمارهٔ همراه حساب ساخته‌شده را وارد و کد تازه‌ای درخواست کنید." : "برای ادامه، شمارهٔ همراه را دوباره وارد کنید تا درخواست تازه‌ای ثبت شود."}
      footer={<Link to={changePhoneHref}>ورود به مسیر درخواست کد <ChevronLeftRounded fontSize="small" /></Link>}>
      {registration && <RegistrationProgress step={2} />}
      <div className="m3-feedback m3-feedback-info" role="status">کد و رمز عبور در مرورگر ذخیره نمی‌شوند. اگر صفحه تازه شده، با واردکردن شماره می‌توانید کد دیگری درخواست کنید.</div>
    </PremiumShell>;
  }
  return <PremiumShell eyebrow="یک قدم تا ادامه" title={registration ? "تأیید شمارهٔ همراه" : "تأیید کد ورود"}
    description={registration ? "در گام دوم، شمارهٔ همراه را با کد ارسال‌شده تأیید کنید." : "کد یک‌بارمصرف را برای ورود به حساب وارد کنید."}
    footer={<Link to={changePhoneHref} state={{ phone: challenge.phone, requestedRole: challenge.requestedRole }}>تغییر شمارهٔ همراه <ChevronLeftRounded fontSize="small" /></Link>}>
    {registration && <RegistrationProgress step={2} />}
    <div className="m3-otp-callout"><span><LockOutlined /></span><div>کد برای <strong dir="ltr">{challenge.phone}</strong> درخواست شده است.<small>{secondsLeft == null ? "اعتبار کد از پاسخ سامانه دریافت می‌شود." : expired ? "اعتبار این کد پایان یافته است." : `زمان باقی‌مانده: ${Math.floor(secondsLeft / 60).toLocaleString("fa-IR")}:${String(secondsLeft % 60).padStart(2, "0").toLocaleString("fa-IR")}`}</small></div></div>
    <form className="m3-form" onSubmit={submit} noValidate>
      <OtpCodeField value={code} onChange={setCode} disabled={busy || expired} />
      <Feedback error={typeof error === "string" ? error : authErrorText(error, "otp")} />
      <Submit busy={busy}>{registration ? "تأیید شمارهٔ همراه" : "ورود"}</Submit>
    </form>
    {expired && <button className="m3-secondary-button g07-resend-otp" type="button" disabled={busy} onClick={resend}>درخواست کد تازه</button>}
  </PremiumShell>;
}

function RegistrationComplete() {
  const location = useLocation();
  const { challenge } = useChallenge();
  const outcome = challenge?.outcome;
  if (!outcome) return <PremiumShell eyebrow="ثبت‌نام" title="وضعیت تأیید در این نشست موجود نیست"
    description="برای حفظ امنیت، نتیجهٔ ثبت‌نام در مرورگر ذخیره نمی‌شود. با شمارهٔ همراه وارد شوید تا وضعیت حساب را ببینید."
    footer={<Link to={authHrefWithReturn(ROOT, "login", readPublicCourseReturn(location.search))}>ورود به حساب <ChevronLeftRounded fontSize="small" /></Link>}>
    <div className="m3-feedback m3-feedback-info" role="status">برای ساخت حساب دوباره اقدام نکنید؛ ابتدا ورود با همان شماره را امتحان کنید.</div>
  </PremiumShell>;
  const pending = outcome?.approvalState === "pending";
  return <PremiumShell eyebrow="ثبت‌نام" title={pending ? "درخواست شما ثبت شد" : "شمارهٔ همراه تأیید شد"}
    description={pending ? "حساب شما پس از بررسی و تأیید مدیر سامانه فعال می‌شود." : "حساب قرآن‌آموزی شما فعال است و می‌توانید وارد شوید."}
    footer={<Link to={authHrefWithReturn(ROOT, "login", readPublicCourseReturn(location.search))}>ورود به حساب <ChevronLeftRounded fontSize="small" /></Link>}>
    <div className="m3-subtle-notice">{outcome?.primaryRole === "teacher" ? "درخواست حساب مربی" : outcome?.primaryRole === "institution" ? "درخواست حساب مؤسسه" : "حساب قرآن‌آموزی"} · {pending ? "در انتظار تأیید" : "فعال"}</div>
  </PremiumShell>;
}

function ApplicantLayout() {
  const [state, setState] = useState({ loading: true, profile: null, error: "" });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    Promise.all([API.session(), API.profile(), API.myApplication()]).then(([session, account, application]) => {
      if (session?.authenticated !== true || session.account_id !== account?.account_id || account.account_id !== application.account_id ||
          !["teacher", "institution"].includes(account.primary_role) || account.primary_role !== application.primary_role) {
        throw Object.assign(new Error("وضعیت درخواست در دسترس نیست."), { status: 403, code: "forbidden" });
      }
      if (!["pending", "rejected"].includes(account.approval_state)) {
        if (account.approval_state === "approved" && application.approval_state === "approved") navigate(landingFor(account), { replace: true });
        else throw Object.assign(new Error("وضعیت درخواست در دسترس نیست."), { status: 403, code: "forbidden" });
      } else {
        if (account.approval_state !== application.approval_state) throw Object.assign(new Error("وضعیت درخواست تغییر کرده است. صفحه را تازه‌سازی کنید."), { status: 409, code: "application_conflict" });
        if (active) setState({ loading: false, profile: account, application, error: "" });
      }
    }).catch((failure) => {
      if (active) setState({ loading: false, profile: null, error: greenfield07ErrorMessage(failure) });
    });
    return () => { active = false; };
  }, [navigate]);
  async function logout() {
    if (busy) return;
    setBusy(true); setLogoutError("");
    try { await API.logout(); navigate(`${ROOT}/login`, { replace: true }); }
    catch (failure) {
      try {
        const session = await API.session();
        if (session?.authenticated !== true || session.account_id !== state.profile?.account_id) navigate(`${ROOT}/login`, { replace: true });
        else setLogoutError(greenfield07ErrorMessage(failure));
      } catch (readFailure) {
        if (readFailure?.status === 401) navigate(`${ROOT}/login`, { replace: true });
        else setLogoutError(greenfield07ErrorMessage(failure));
      }
    } finally { setBusy(false); }
  }
  if (state.loading) return <main className="g08-layout-gate" role="status">در حال دریافت وضعیت درخواست…</main>;
  if (state.error) return <main className="g08-layout-gate" dir="rtl"><section role="alert"><h1>درخواست حساب</h1><p>{state.error}</p><Link to={`${ROOT}/login`}>ورود دوباره</Link></section></main>;
  const roleLabel = state.profile.primary_role === "teacher" ? "مربی" : "مؤسسه";
  const mobileNav = (mobile = false) => <nav className={mobile ? "g08-layout-mobile-links" : "g08-layout-links"} aria-label={mobile ? "ناوبری موبایل" : "ناوبری اصلی"}>
    <NavLink to={`${ROOT}/application`} end className={({ isActive }) => `m3-side-link${isActive ? " m3-side-active" : ""}`} onClick={() => setMobileOpen(false)}><AccountCircleOutlined /><span>درخواست من</span></NavLink>
  </nav>;
  const crumb = location.pathname.endsWith("/application") ? "درخواست من" : "درخواست من";
  return <div className="m3-preview m3-dashboard g07-premium-dashboard g08-persistent-layout g07-applicant-layout" lang="fa" dir="rtl">
    {mobileOpen && <button className="g08-mobile-scrim" type="button" aria-label="بستن منو" onClick={() => setMobileOpen(false)} />}
    <aside className={`m3-dashboard-sidebar g08-persistent-sidebar${mobileOpen ? " g08-mobile-open" : ""}`}>
      <Link to={`${ROOT}/application`} className="g08-layout-brand" aria-label="دارالقرآن"><Brand /></Link>
      <div className="m3-sidebar-divider" /><div className="m3-sidebar-heading">درخواست حساب {roleLabel}</div>{mobileNav()}
      <div className="m3-sidebar-bottom"><div className="m3-sidebar-support"><AccountCircleOutlined /><strong>حساب {roleLabel}</strong><span>وضعیت و اطلاعات درخواست</span></div>
        <button className="m3-side-link m3-logout-side" type="button" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>
    </aside>
    <div className="m3-dashboard-main g08-persistent-main"><header className="m3-dashboard-header g08-persistent-header">
      <div className="g08-header-start"><button className="g08-mobile-menu-button" type="button" aria-label="باز کردن ناوبری" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MenuRounded /></button>
        <div className="m3-dashboard-breadcrumb"><Link to={`${ROOT}/application`}>حساب {roleLabel}</Link><span aria-hidden="true">›</span><strong>{crumb}</strong></div></div>
      <div className="m3-dashboard-header-actions"><ThemeSwitcher compact /><CommunicationCenter role={state.profile.primary_role} /><details className="g08-profile-menu"><summary aria-label="منوی حساب"><span>حساب {roleLabel}</span><AccountCircleOutlined /></summary><div role="menu"><p>درخواست حساب {roleLabel}</p><button type="button" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div></details></div>
    </header>
    {mobileOpen && <div className="g08-mobile-drawer">{mobileNav(true)}<button type="button" className="m3-side-link m3-logout-side" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>}
    {logoutError && <p className="g08-admin-alert" role="alert">{logoutError}</p>}
    <main className="g08-layout-content"><Outlet context={state.application} /></main></div>
  </div>;
}

function ApplicantApplicationPage() {
  const [profile, setProfile] = useState(null); const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [attempted, setAttempted] = useState(false);
  const application = useOutletContext();
  useEffect(() => {
    if (!application) return;
    setProfile(application);
    setForm({ display_name: application.display_name || "", organization_name: application.organization_name || "", organization_code: application.organization_code || "", summary: application.summary || "" });
  }, [application]);
  const institution = profile?.primary_role === "institution";
  const codeValid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form?.organization_code || "");
  const checks = profile && form ? [
    form.display_name.trim().length >= 2 && form.display_name.trim().length <= 120,
    form.summary.trim().length >= 10 && form.summary.trim().length <= 1000,
    !institution || Boolean(form.organization_name.trim() && form.organization_name.trim().length <= 160),
    !institution || (codeValid && form.organization_code.length <= 64),
  ] : [];
  const completion = checks.length ? Math.round(checks.filter(Boolean).length / checks.length * 100) : 0;
  const formReady = checks.length > 0 && checks.every(Boolean);
  const fieldErrors = form ? {
    display_name: form.display_name.trim().length < 2 ? "نام نمایشی دست‌کم ۲ نویسه باشد." : form.display_name.trim().length > 120 ? "نام نمایشی حداکثر ۱۲۰ نویسه باشد." : "",
    organization_name: institution && !form.organization_name.trim() ? "نام مؤسسه را وارد کنید." : form.organization_name.length > 160 ? "نام مؤسسه حداکثر ۱۶۰ نویسه باشد." : "",
    organization_code: institution && !codeValid ? "کد باید یک شناسهٔ انگلیسی کوچک با خط تیره میان بخش‌ها باشد." : form.organization_code.length > 64 ? "کد حداکثر ۶۴ نویسه باشد." : "",
    summary: form.summary.trim().length < 10 ? "معرفی کوتاه دست‌کم ۱۰ نویسه باشد." : form.summary.length > 1000 ? "معرفی کوتاه حداکثر ۱۰۰۰ نویسه باشد." : "",
  } : {};
  async function save(event) {
    event.preventDefault(); if (busy) return; setAttempted(true); setError(""); setNotice("");
    if (!formReady) { setError("موارد مشخص‌شده را کامل کنید تا درخواست برای بررسی فرستاده شود."); return; }
    setBusy(true);
    const payload = profile.primary_role === "institution"
      ? form
      : { display_name: form.display_name, summary: form.summary };
    try { const result = await API.updateMyApplication(payload); setProfile(result); setForm({ display_name: result.display_name || "", organization_name: result.organization_name || "", organization_code: result.organization_code || "", summary: result.summary || "" }); setNotice("اطلاعات درخواست ذخیره شد."); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); }
  }
  if (!profile || !form) return <PremiumShell title="درخواست حساب" description="در حال دریافت وضعیت درخواست شما…"><div role="status">در حال بارگذاری…</div><Feedback error={error} /></PremiumShell>;
  const statusLabel = profile.approval_state === "pending" ? "در انتظار بررسی" : profile.approval_state === "rejected" ? "نیازمند اصلاح" : "تأییدشده";
  const statusDescription = profile.approval_state === "pending"
    ? "وضعیت بررسی از میزان تکمیل اطلاعات جداست. درخواست ارسال‌شده در صف بررسی قرار دارد."
    : profile.approval_state === "rejected"
      ? "وضعیت بررسی از میزان تکمیل اطلاعات جداست. موارد خواسته‌شده را اصلاح و دوباره ارسال کنید."
      : "وضعیت بررسی از تکمیل پروفایل جداست؛ درخواست شما تأیید شده است.";
  return <section className="g07-application-page" dir="rtl" lang="fa">
    <span className="g08-kicker">درخواست حساب {institution ? "مؤسسه" : "مربی"}</span>
    <h1>{profile.approval_state === "rejected" ? "اصلاح درخواست" : "تکمیل پروفایل درخواست"}</h1>
    <p className="g07-application-intro">اطلاعات لازم برای بررسی را تکمیل کنید. نام و معرفی درخواست جدا از اطلاعات ورود شماست؛ نمایش عمومی آن‌ها فقط از مسیر انتشار مجاز انجام می‌شود. شمارهٔ همراه و اطلاعات ورود خصوصی می‌مانند.</p>
    <div className={`g07-application-status is-${profile.approval_state}`}><div><span>وضعیت بررسی درخواست</span><small>{statusDescription}</small></div><strong>{statusLabel}</strong></div>
    {profile.review_reason && <div className="m3-feedback m3-feedback-info g07-application-review" role="note"><strong>توضیح مدیر سامانه</strong><p>{profile.review_reason}</p></div>}
    {profile.approval_state !== "approved" ? <article className="g07-application-card">
      <div className="g07-application-progress-head"><div><span className="g08-kicker">تکمیل اطلاعات پروفایل</span><strong>{formReady ? "فیلدهای پروفایل کامل است" : "فیلدهای لازم را تکمیل کنید"}</strong></div><b>{completion.toLocaleString("fa-IR")}٪</b></div>
      <div className="g07-application-progress" role="progressbar" aria-label="تکمیل اطلاعات پروفایل" aria-valuemin="0" aria-valuemax="100" aria-valuenow={completion}><span style={{ width: `${completion}%` }} /></div>
      <div className="m3-feedback m3-feedback-info g07-application-guidance" role="note">این فرم از فیلدهای فعلی درخواست استفاده می‌کند و پیش‌نویس ناقص ذخیره نمی‌شود. کامل بودن پروفایل به‌معنای تأیید درخواست نیست.</div>
      {notice && <p className="g07-application-success" role="status">{notice}</p>}
      <form className="g07-application-form" onSubmit={save} noValidate>
        <label className="g07-application-field"><span>نام نمایشی <b>*</b></span><input value={form.display_name} minLength={2} maxLength={120} required aria-invalid={attempted && Boolean(fieldErrors.display_name)} aria-describedby="g07-display-help" onChange={(e) => setForm({ ...form, display_name: e.target.value })} /><small id="g07-display-help">{attempted && fieldErrors.display_name ? fieldErrors.display_name : "۲ تا ۱۲۰ نویسه"}</small></label>
        {institution && <>
          <label className="g07-application-field"><span>نام مؤسسه <b>*</b></span><input value={form.organization_name} maxLength={160} required aria-invalid={attempted && Boolean(fieldErrors.organization_name)} aria-describedby="g07-org-name-help" onChange={(e) => setForm({ ...form, organization_name: e.target.value })} /><small id="g07-org-name-help">{attempted && fieldErrors.organization_name ? fieldErrors.organization_name : "حداکثر ۱۶۰ نویسه"}</small></label>
          <label className="g07-application-field"><span>کد پیشنهادی مؤسسه <b>*</b></span><input dir="ltr" value={form.organization_code} maxLength={64} required aria-invalid={attempted && Boolean(fieldErrors.organization_code)} aria-describedby="g07-org-code-help" onChange={(e) => setForm({ ...form, organization_code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} /><small id="g07-org-code-help">{attempted && fieldErrors.organization_code ? fieldErrors.organization_code : "فقط حروف کوچک انگلیسی، عدد و خط تیره."}</small></label>
        </>}
        <label className="g07-application-field g07-application-summary"><span>معرفی کوتاه <b>*</b></span><textarea rows={5} minLength={10} maxLength={1000} required value={form.summary} aria-invalid={attempted && Boolean(fieldErrors.summary)} aria-describedby="g07-summary-help" onChange={(e) => setForm({ ...form, summary: e.target.value })} /><small id="g07-summary-help">{attempted && fieldErrors.summary ? fieldErrors.summary : `${form.summary.length.toLocaleString("fa-IR")} از ۱۰۰۰ نویسه · دست‌کم ۱۰ نویسه`}</small></label>
        <Feedback error={error} />
        <button className="g07-application-submit" type="submit" disabled={busy}>{busy ? "در حال ذخیره و ارسال…" : profile.approval_state === "rejected" ? "اصلاح و ارسال دوباره" : "ذخیره و ارسال برای بررسی"}</button>
      </form>
    </article> : <article className="g07-application-card"><h2>پروفایل تأیید شد</h2><p>برای دسترسی آموزشی، سامانه وضعیت جاری حساب را هنگام ورود بررسی می‌کند.</p></article>}
  </section>;
}

function PlatformAdminLayout() {
  const [valid, setValid] = useState(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => { let active = true; Promise.all([API.session(), API.profile()]).then(([session, profile]) => {
    const ok = session?.authenticated && profile?.account_id === session.account_id && profile?.primary_role === "platform_admin" && profile?.approval_state === "approved";
    if (active) setValid(Boolean(ok));
  }).catch(() => { if (active) setValid(false); }); return () => { active = false; }; }, []);
  async function logout() { setBusy(true); setError(""); try { await API.logout(); navigate(`${ROOT}/login`, { replace: true }); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  if (valid === null) return <main className="g08-layout-gate" role="status">در حال بررسی دسترسی مدیریت سامانه…</main>;
  if (!valid) return <Navigate to={`${ROOT}/login`} replace />;
  const overviewPath = `${ROOT}/platform/overview`;
  return <AuthenticatedAppShell root={ROOT} homePath={overviewPath} role="platform_admin" roleLabel="مدیر سامانه" accountLabel="مدیر سامانه" error={error} logoutBusy={busy} onLogout={logout}
    navItems={[{ to: overviewPath, label: "نمای کلی", icon: <AccountCircleOutlined />, end: true }, { to: `${ROOT}/platform/reports`, label: "آمار و گزارش‌ها", icon: <QueryStatsRounded />, end: false }, { to: `${ROOT}/platform`, label: "درخواست‌ها", icon: <FactCheckOutlined />, end: true }, { to: `${ROOT}/platform/accounts`, label: "مدیریت کاربران", icon: <PeopleAltOutlined />, end: false }, { to: `${ROOT}/platform/institutions`, label: "مدیریت مؤسسه‌ها", icon: <AccountBalanceOutlined />, end: false }, { to: `${ROOT}/platform/teachers`, label: "مدیریت مربیان", icon: <SchoolRounded />, end: false }, { to: `${ROOT}/platform/courses`, label: "مدیریت دوره‌ها", icon: <MenuBookRounded />, end: false }, { to: `${ROOT}/platform/classes`, label: "مدیریت کلاس‌ها", icon: <EventNoteRounded />, end: false }, { to: `${ROOT}/platform/announcements`, label: "مدیریت اطلاعیه‌ها", icon: <CampaignRounded />, end: false }, { to: `${ROOT}/platform/activity`, label: "سوابق فعالیت", icon: <HistoryRounded />, end: false }, { to: `${ROOT}/platform/settings`, label: "تنظیمات", icon: <SettingsOutlined />, end: false }] }>
    <Outlet />
  </AuthenticatedAppShell>;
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
  const state = useInstitutionAdminContext();
  const { authority, summary, query = "" } = state;
  const [attendanceSummary, setAttendanceSummary] = useState({ loading: true, error: "", data: null });
  const [gradeSummary, setGradeSummary] = useState({ loading: true, error: "", data: null });
  useEffect(() => {
    let active = true;
    API.adminInstitutionAttendanceSummary(authority.institution_id)
      .then((data) => { if (active) setAttendanceSummary({ loading: false, error: "", data }); })
      .catch(() => { if (active) setAttendanceSummary({ loading: false, error: "گزارش حضور اکنون در دسترس نیست.", data: null }); });
    return () => { active = false; };
  }, [authority.institution_id]);
  useEffect(() => {
    let active = true;
    API.adminInstitutionGradebookSummary(authority.institution_id)
      .then((data) => { if (active) setGradeSummary({ loading: false, error: "", data }); })
      .catch(() => { if (active) setGradeSummary({ loading: false, error: "خلاصهٔ پیشرفت اکنون در دسترس نیست.", data: null }); });
    return () => { active = false; };
  }, [authority.institution_id]);
  return <main className="m3-dashboard-body g08-dashboard-content" lang="fa" dir="rtl">
    <div className="m3-dashboard-section-label"><span /> مدیریت مؤسسه</div>
    <h1 className="m3-dashboard-title">داشبورد مؤسسه</h1>
    <p className="m3-dashboard-subtitle">نمایی از هویت سازمانی و وضعیت دسترسی تأییدشدهٔ شما.</p>
    <AnalyticsPanel role="institution" institutionId={authority.institution_id} />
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
      <div className="m3-summary-card"><span className="m3-summary-icon m3-summary-purple"><GroupsOutlined /></span><div><strong>اعضای فعال</strong><small>آمار زندهٔ مؤسسه</small></div><span className="m3-summary-value">{new Intl.NumberFormat("fa-IR").format(summary.members.active)}</span></div>
    </section>
    <div className="m3-content-columns g07-admin-content">
      <section className="m3-content-card g07-module-empty" aria-labelledby="g07-module-heading">
        <div className="m3-card-heading"><div><span className="m3-card-kicker">ماژول‌های مؤسسه</span><h2 id="g07-module-heading">مدیریت اعضا و دوره‌ها</h2></div><GroupsOutlined /></div>
        <div className="m3-empty-course"><div className="m3-empty-illustration"><GroupsOutlined /></div><h3>مدیریت اعضای مؤسسه</h3>
          <p>فهرست اعضا و وضعیت عضویت را مشاهده کنید. ماژول‌های آینده تا آماده‌شدن گردش‌کار مجاز غیرفعال هستند.</p><Link className="g08-open-members" to={`${ROOT}/members${query}`}>مشاهدهٔ اعضا <ChevronLeftRounded fontSize="small" /></Link></div>
      </section>
      <InstitutionSummary institution={summary.institution} />
    </div>
    <section className="m3-content-card g08-institution-attendance" aria-labelledby="institution-attendance-heading">
      <div className="m3-card-heading"><div><span className="m3-card-kicker">آمار آموزشی</span><h2 id="institution-attendance-heading">حضور و غیاب جلسه‌ها</h2></div><GroupsOutlined /></div>
      {attendanceSummary.loading && <p role="status">در حال دریافت آمار حضور…</p>}
      {attendanceSummary.error && <p role="alert" className="g08-admin-alert">{attendanceSummary.error}</p>}
      {attendanceSummary.data && (attendanceSummary.data.sessions.length ? <div className="g08-institution-attendance-list">{attendanceSummary.data.sessions.slice(0, 8).map((item) => <article key={item.session_id}><div><strong>{item.class_title}</strong><span>{item.title} · {new Date(item.starts_at).toLocaleDateString("fa-IR")}</span></div><span>حاضر {item.present} · غایب {item.absent} · با تأخیر {item.late} · موجه {item.excused} · ثبت‌نشده {item.enrolled - item.recorded}</span></article>)}</div> : <p>هنوز برای جلسه‌های مؤسسه گزارشی ثبت نشده است.</p>)}
    </section>
    <section className="m3-content-card g08-institution-attendance" aria-labelledby="institution-gradebook-heading">
      <div className="m3-card-heading"><div><span className="m3-card-kicker">پیشرفت آموزشی</span><h2 id="institution-gradebook-heading">خلاصهٔ نمرهٔ کلاس‌ها</h2></div><GroupsOutlined /></div>
      {gradeSummary.loading && <p role="status">در حال دریافت خلاصهٔ پیشرفت…</p>}
      {gradeSummary.error && <p role="alert" className="g08-admin-alert">{gradeSummary.error}</p>}
      {gradeSummary.data && (gradeSummary.data.classes.length ? <div className="g08-institution-attendance-list">{gradeSummary.data.classes.map((item)=><article key={item.class_id}><div><strong>{item.class_title}</strong><span>{item.graded_count} قرآن‌آموز دارای نمره از {item.student_count}</span></div><span>{item.mean_score_20 == null ? "نمرهٔ کامل در دسترس نیست" : `میانگین ${Number(item.mean_score_20).toLocaleString("fa-IR",{maximumFractionDigits:2})} از ۲۰`}</span></article>)}</div> : <p>هنوز کلاسی برای گزارش پیشرفت وجود ندارد.</p>)}
      <small>آمار حضور و غیاب در بخش جداگانه نمایش داده می‌شود.</small>
    </section>
    <div className="m3-dashboard-footnote"><LockOutlined fontSize="small" /> این اطلاعات بر پایهٔ وضعیت جاری مؤسسه و حساب شما نمایش داده می‌شود.</div>
  </main>;
}

export default function Greenfield07AuthRoutes() {
  return <ThemeProvider><Provider><Routes>
    <Route index element={<Navigate to="login" replace />} /><Route path="login" element={<Login />} />
    <Route path="password-recovery" element={<PasswordRecoveryRequest />} />
    <Route path="password-recovery/verify" element={<PasswordRecoveryVerify />} />
    <Route path="signup" element={<Signup />} /><Route path="verify-registration" element={<Verify registration />} />
    <Route path="registration-complete" element={<RegistrationComplete />} />
    <Route path="send-otp" element={<OtpRequest />} /><Route path="verify-login" element={<Verify registration={false} />} />
    <Route path="student" element={<StudentEnrollmentLayout />}>
      <Route index element={<StudentLearningDashboard kind="home" />} />
      <Route path="classes" element={<StudentLearningDashboard />} />
      <Route path="classes/:classId" element={<StudentClassWorkspace />} />
      <Route path="requests" element={<StudentEnrollmentPage kind="requests" />} />
      <Route path="profile" element={<StudentProfilePage />} />
    </Route>
    <Route path="teacher" element={<TeacherLayout />}>
      <Route index element={<TeacherHome />} />
      <Route path="workspace/classes/:classId" element={<TeacherClassWorkspace />} />
      <Route path="classes" element={<CourseClasses owner="teacher" />} />
      <Route path="courses" element={<TeacherCourses />} />
      <Route path="courses/:courseId" element={<TeacherCourses />} />
      <Route path="courses/:courseId/classes" element={<CourseClasses owner="teacher" />} />
      <Route path="courses/:courseId/classes/:classId" element={<CourseClasses owner="teacher" />} />
    </Route>
    <Route path="application" element={<ApplicantLayout />}><Route index element={<ApplicantApplicationPage />} /></Route>
    <Route path="platform" element={<PlatformAdminLayout />}><Route index element={<PlatformAdminPages />} /><Route path="overview" element={<PlatformAdminDashboard />} /><Route path="reports" element={<PlatformAdminReportsPage />} /><Route path="accounts" element={<PlatformAccountsPage />} /><Route path="institutions" element={<PlatformEntityManagementPage entity="institution" />} /><Route path="teachers" element={<PlatformEntityManagementPage entity="teacher" />} /><Route path="courses" element={<PlatformCourseClassManagementPage kind="courses" />} /><Route path="classes" element={<PlatformCourseClassManagementPage kind="classes" />} /><Route path="announcements" element={<PlatformAnnouncementManagementPage />} /><Route path="activity" element={<PlatformActivityPage />} /><Route path="settings" element={<PlatformSettingsPage />} /></Route>
    <Route element={<InstitutionAdminLayout />}>
      <Route path="dashboard" element={<Dashboard />} />
      <Route path="institution" element={<InstitutionDetails />} />
      <Route path="members" element={<InstitutionMembers />} />
      <Route path="members/:accountId" element={<InstitutionMembers />} />
      <Route path="courses" element={<InstitutionCourses />} />
      <Route path="courses/:courseId" element={<InstitutionCourses />} />
      <Route path="courses/:courseId/classes" element={<CourseClasses owner="institution" />} />
      <Route path="courses/:courseId/classes/:classId" element={<CourseClasses owner="institution" />} />
      <Route path="invitations" element={<UnavailableAdminPage title="دعوت‌های عضویت" />} />
      <Route path="roles" element={<UnavailableAdminPage title="نقش‌های مؤسسه" />} />
      <Route path="succession" element={<UnavailableAdminPage title="جانشینی مدیر" />} />
    </Route>
    <Route path="*" element={<Navigate to="login" replace />} />
    <Route path="invitation/:institutionId/:invitationId" element={<InvitationAcceptance />} />
  </Routes></Provider></ThemeProvider>;
}

function UnavailableAdminPage({ title }) {
  return <main className="g08-members-page" dir="rtl"><header className="g08-members-heading"><div><span className="g08-kicker">مدیریت مؤسسه</span><h1>{title}</h1></div></header><section className="g08-members-card"><p className="g08-unavailable-note">این گردش‌کار هنوز در نسخهٔ جاری فعال نیست. داده یا عملیات شبیه‌سازی‌شده نمایش داده نمی‌شود.</p></section></main>;
}
