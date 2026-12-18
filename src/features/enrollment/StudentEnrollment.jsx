import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import BadgeOutlined from "@mui/icons-material/BadgeOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import DevicesRounded from "@mui/icons-material/DevicesRounded";
import SecurityRounded from "@mui/icons-material/SecurityRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import AuthenticatedAppShell from "../../layouts/dashboard/AuthenticatedAppShell";
import { ConfirmDialog, EmptyState, ErrorState, Skeleton, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { formatPersianDate, formatTehranTime } from "../publicExperience/publicFormatting";
import "../admin/greenfield08/institutionMembers.css";
import "../admin/greenfield08/institutionAdminLayout.css";
import "./studentEnrollment.css";

const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const api = createGreenfield07HttpApi();
const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const LEGACY_WEEKDAY_INDEX = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };

function studentScheduleLabel(slot) {
  const dayIndex = Number.isInteger(slot?.day_of_week) ? slot.day_of_week : LEGACY_WEEKDAY_INDEX[String(slot?.day || "").toLowerCase()];
  const start = slot?.starts_at ?? slot?.start;
  const end = slot?.ends_at ?? slot?.end;
  const day = WEEKDAYS[dayIndex];
  if (!day || !start || !end) return "زمان هفتگی ثبت نشده است.";
  return `${day} · ${formatTehranTime(start)} تا ${formatTehranTime(end)}`;
}

export function StudentEnrollmentLayout() {
  const [state, setState] = useState({ loading: true });
  const [logoutError, setLogoutError] = useState("");
  const [busy, setBusy] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    Promise.all([api.session(), api.profile()]).then(([session, profile]) => {
      if (session?.authenticated !== true || session.account_id !== profile?.account_id ||
          profile.primary_role !== "student" || profile.approval_state !== "not_required") {
        throw Object.assign(new Error("Student access is unavailable"), { status: 403, code: "forbidden" });
      }
      if (active) setState({ loading: false, profile, accountId: session.account_id });
    }).catch((error) => { if (active) setState({ loading: false, error }); });
    return () => { active = false; };
  }, []);
  async function logout() {
    if (busy) return;
    setBusy(true); setLogoutError("");
    try { await api.logout(); navigate(`${ROOT}/login`, { replace: true }); }
    catch (error) {
      try {
        const session = await api.session();
        if (session?.authenticated !== true || session.account_id !== state.accountId) navigate(`${ROOT}/login`, { replace: true });
        else setLogoutError(greenfield07ErrorMessage(error));
      } catch (readError) {
        if (readError?.status === 401) navigate(`${ROOT}/login`, { replace: true });
        else setLogoutError(greenfield07ErrorMessage(error));
      }
    } finally { setBusy(false); }
  }
  if (state.loading) return <main className="g08-layout-gate" role="status">در حال بررسی حساب قرآن‌آموز…</main>;
  if (state.error) return <main className="g08-layout-gate" dir="rtl"><section role="alert"><h1>دسترسی مجاز نیست</h1><p>{greenfield07ErrorMessage(state.error)}</p><Link to={`${ROOT}/login`}>ورود</Link></section></main>;
  const links = [
    { to: `${ROOT}/student`, label: "نمای کلی", icon: <SpaceDashboardRounded />, end: true },
    { to: `${ROOT}/student/classes`, label: "کلاس‌های من", icon: <AutoStoriesRounded /> },
    { to: `${ROOT}/student/schedule`, label: "برنامهٔ کلاس‌ها", icon: <EventAvailableOutlined /> },
    { to: `${ROOT}/student/activities`, label: "تکلیف‌ها و آزمون‌ها", icon: <FactCheckOutlined /> },
    { to: `${ROOT}/student/progress`, label: "پیشرفت من", icon: <InsightsOutlined /> },
    { to: `${ROOT}/student/communication`, label: "گفت‌وگو و اعلان‌ها", icon: <ForumOutlined /> },
    { to: `${ROOT}/student/discovery`, label: "کشف دوره‌ها", icon: <SearchRounded /> },
    { to: `${ROOT}/student/requests`, label: "درخواست‌های ثبت‌نام", icon: <EventNoteRounded /> },
    { to: `${ROOT}/student/profile`, label: "پروفایل من", icon: <BadgeOutlined /> },
  ];
  const name = state.profile.display_name || "حساب قرآن‌آموز";
  const crumb = location.pathname.endsWith("/profile") ? "پروفایل من" : location.pathname.endsWith("/progress") ? "پیشرفت من" : location.pathname.endsWith("/communication") ? "گفت‌وگو و اعلان‌ها" : location.pathname.includes("/discovery") ? "کشف دوره‌ها" : location.pathname.endsWith("/activities") ? "تکلیف‌ها و آزمون‌ها" : location.pathname.endsWith("/schedule") ? "برنامهٔ کلاس‌ها" : location.pathname.endsWith("/classes") ? "کلاس‌های من" : location.pathname.endsWith("/requests") ? "درخواست‌های ثبت‌نام" : "نمای کلی";
  return <AuthenticatedAppShell root={ROOT} homePath={`${ROOT}/student`} role="student" roleLabel="فضای قرآن‌آموزی"
    accountLabel={name} breadcrumbLabel={crumb} navItems={links} error={logoutError}
    logoutBusy={busy} onLogout={logout} sidebarContext={<><AutoStoriesRounded aria-hidden="true" /><span>{name}</span></>}>
    <Outlet context={{ profile: state.profile }} />
  </AuthenticatedAppShell>;
}

export function StudentProfilePage() {
  const [profile, setProfile] = useState({ loading: true, displayName: "", error: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [security, setSecurity] = useState({ loading: true, profile: null, sessions: [], error: "" });
  const [sessionPage, setSessionPage] = useState(1);
  const [securityRefresh, setSecurityRefresh] = useState(0);
  const [sessionPages, setSessionPages] = useState(1);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [selectedSession, setSelectedSession] = useState(null);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securityNotice, setSecurityNotice] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    api.studentDisplayName()
      .then((value) => { if (active) setProfile({ loading: false, displayName: value.display_name || "", error: "" }); })
      .catch((failure) => { if (active) setProfile({ loading: false, displayName: "", error: greenfield07ErrorMessage(failure) }); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    setSecurity((old) => ({ ...old, loading: true, error: "" }));
    Promise.all([api.securityProfile(), api.ownSessions({ page: sessionPage, page_size: 5 })]).then(([value, sessions]) => {
      if (!active) return;
      setSecurity({ loading: false, profile: value, sessions: sessions.items || [], error: "" });
      setSessionPages(Math.max(1, sessions.pages || 1)); setSessionTotal(sessions.total || 0);
      if (sessionPage > Math.max(1, sessions.pages || 1)) setSessionPage(Math.max(1, sessions.pages || 1));
    }).catch((failure) => { if (active) setSecurity((old) => ({ ...old, loading: false, error: greenfield07ErrorMessage(failure) })); });
    return () => { active = false; };
  }, [sessionPage, securityRefresh]);
  async function save(event) {
    event.preventDefault();
    const displayName = profile.displayName.trim();
    if (busy) return;
    if (!displayName || displayName.length > 80) {
      setError("برای ذخیرهٔ نام، دست‌کم یک نویسه وارد کنید؛ حداکثر ۸۰ نویسه مجاز است.");
      setMessage("");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const saved = await api.updateStudentDisplayName(displayName);
      setProfile((current) => ({ ...current, displayName: saved.display_name }));
      setMessage("نام نمایشی شما ذخیره شد.");
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function revokeSession() {
    if (!selectedSession || securityBusy) return;
    setSecurityBusy(true); setSecurityNotice("");
    try {
      const result = await api.revokeOwnSession(selectedSession.session_id);
      if (result.current_session || selectedSession.current) { navigate(`${ROOT}/login?reason=session-revoked`, { replace: true }); return; }
      setSelectedSession(null); setSecurityNotice("نشست انتخاب‌شده لغو شد.");
      const sessions = await api.ownSessions({ page: sessionPage, page_size: 5 });
      setSecurity((old) => ({ ...old, sessions: sessions.items || [], error: "" }));
      setSessionPages(Math.max(1, sessions.pages || 1)); setSessionTotal(sessions.total || 0);
    } catch (failure) { setSecurity((old) => ({ ...old, error: greenfield07ErrorMessage(failure) })); }
    finally { setSecurityBusy(false); }
  }
  if (profile.loading) return <section className="student-profile-page" dir="rtl"><p role="status">در حال دریافت پروفایل…</p></section>;
  if (profile.error) return <section className="student-profile-page" dir="rtl"><h1>پروفایل من</h1><p role="alert">{profile.error}</p></section>;
  const complete = Boolean(profile.displayName.trim());
  return <section className="student-profile-page" dir="rtl" lang="fa">
    <span className="g08-kicker">فضای قرآن‌آموزی</span>
    <h1>پروفایل من</h1>
    <p className="student-profile-intro">ثبت نام نمایشی اختیاری است. در صورت ثبت، این نام در فهرست کلاس‌هایی که عضو آن‌ها هستید نمایش داده می‌شود و بر فعال‌بودن حساب یا دسترسی شما اثری ندارد.</p>
    <article className="student-profile-card">
      <div className="student-profile-progress-head"><div><span className="g08-kicker">وضعیت نام نمایشی</span><strong>{complete ? "ثبت‌شده" : "ثبت نشده · اختیاری"}</strong></div><b>{complete ? "ثبت شده" : "اختیاری"}</b></div>
      <div className="student-profile-progress" role="meter" aria-label="وضعیت نام نمایشی اختیاری" aria-valuemin={0} aria-valuemax={1} aria-valuenow={complete ? 1 : 0}><span style={{ width: complete ? "100%" : "0%" }} /></div>
      <form className="student-profile-form" onSubmit={save} noValidate>
        <label htmlFor="student-profile-display-name">نام نمایشی <span>(اختیاری)</span></label>
        <input id="student-profile-display-name" autoComplete="nickname" maxLength={80} value={profile.displayName}
          aria-invalid={Boolean(error)} aria-describedby={error ? "student-profile-error" : "student-profile-help"}
          onChange={(event) => { setProfile((current) => ({ ...current, displayName: event.target.value })); setError(""); setMessage(""); }} />
        <small id="student-profile-help">می‌توانید این فیلد را خالی بگذارید. نام ثبت‌شده فقط در فهرست مجاز کلاس‌های شما نمایش داده می‌شود و اطلاعات عمومی را منتشر نمی‌کند.</small>
        {error && <p id="student-profile-error" role="alert" className="student-profile-error">{error}</p>}
        {message && <p role="status" className="student-profile-success">{message}</p>}
        <button className="g08-course-submit" type="submit" disabled={busy || !profile.displayName.trim()}>{busy ? "در حال ذخیره…" : "ذخیرهٔ پروفایل"}</button>
      </form>
    </article>
    <article className="student-profile-card student-profile-security-card">
      <header><span className="student-profile-icon"><SecurityRounded /></span><div><h2>وضعیت حساب و امنیت</h2><p>اطلاعات و نشست‌های همین حساب نمایش داده می‌شود.</p></div></header>
      {security.loading && !security.profile && <Skeleton lines={3} label="در حال دریافت وضعیت امنیت حساب" />}
      {security.error && <ErrorState title="وضعیت امنیت دریافت نشد" description={security.error} onRetry={() => setSecurityRefresh((value) => value + 1)} retrying={security.loading} />}
      {security.profile && <dl className="student-profile-security-details">
        <div><dt>وضعیت حساب</dt><dd><StatusBadge tone={security.profile.account_status === "active" ? "success" : "warning"}>{security.profile.account_status === "active" ? "فعال" : "نیازمند بررسی"}</StatusBadge></dd></div>
        <div><dt>شمارهٔ همراه</dt><dd><StatusBadge tone={security.profile.phone_verified ? "success" : "warning"}>{security.profile.phone_verified ? "تأییدشده" : "تأییدنشده"}</StatusBadge>{security.profile.masked_phone && <bdi dir="ltr">{security.profile.masked_phone}</bdi>}</dd></div>
        <div><dt>نقش اصلی</dt><dd>قرآن‌آموز</dd></div>
      </dl>}
      <div className="student-profile-security-actions"><SecurityRounded aria-hidden="true"/><div><strong>گذرواژه</strong><p>برای تعیین گذرواژهٔ تازه از مسیر بازیابی امن شمارهٔ تأییدشده استفاده کنید؛ نشست‌های فعلی پس از بازیابی لغو می‌شوند.</p></div><Link className="al-button al-button-secondary" to={`${ROOT}/password-recovery`}>بازیابی گذرواژه</Link></div>
      {securityNotice && <p className="student-profile-success" role="status">{securityNotice}</p>}
      <section className="student-profile-sessions"><header><span className="student-profile-icon"><DevicesRounded /></span><div><h2>نشست‌های فعال</h2><p>می‌توانید نشست‌های دیگر یا نشست جاری خود را لغو کنید.</p></div></header>
        {!security.loading && !security.error && security.sessions.length === 0 && <EmptyState title="نشست فعالی در این صفحه نیست" />}
        {security.sessions.map((session) => <article key={session.session_id}><div><strong className={session.current ? "student-current-session" : ""}>{session.current ? "نشست جاری همین دستگاه" : "نشست دیگر"}</strong><span>آخرین فعالیت: {formatIsoDateTimePersian(session.last_seen_at)}</span></div><button className="al-button al-button-secondary" type="button" disabled={securityBusy} onClick={() => setSelectedSession(session)}>لغو نشست</button></article>)}
        {sessionTotal > 5 && <nav aria-label="صفحه‌های نشست"><button type="button" disabled={sessionPage <= 1 || security.loading} onClick={() => setSessionPage((page) => page - 1)}>قبلی</button><span>{new Intl.NumberFormat("fa-IR").format(sessionPage)} از {new Intl.NumberFormat("fa-IR").format(sessionPages)} · {new Intl.NumberFormat("fa-IR").format(sessionTotal)} نشست</span><button type="button" disabled={sessionPage >= sessionPages || security.loading} onClick={() => setSessionPage((page) => page + 1)}>بعدی</button></nav>}
      </section>
    </article>
    <ConfirmDialog open={Boolean(selectedSession)} title="لغو نشست حساب" description={selectedSession?.current ? "نشست جاری لغو می‌شود و از حساب خارج خواهید شد." : "فقط نشست انتخاب‌شدهٔ همین حساب لغو می‌شود."} confirmLabel="لغو نشست" busy={securityBusy} onConfirm={revokeSession} onCancel={() => !securityBusy && setSelectedSession(null)} tone="warning" />
  </section>;
}

function useEnrollmentData(kind) {
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  useEffect(() => {
    let active = true;
    setState({ loading: true, items: [], error: "" });
    const load = kind === "classes" ? api.studentClasses() : api.studentEnrollmentRequests();
    load.then((result) => { if (active) setState({ loading: false, items: result.items || [], error: "" }); })
      .catch((error) => { if (active) setState({ loading: false, items: [], error: greenfield07ErrorMessage(error) }); });
    return () => { active = false; };
  }, [kind]);
  return state;
}

export function StudentEnrollmentPage({ kind = "home" }) {
  const classes = useEnrollmentData("classes");
  const requests = useEnrollmentData("requests");
  const classRows = classes.items;
  const requestRows = requests.items;
  const label = kind === "classes" ? "کلاس‌های من" : kind === "requests" ? "درخواست‌های ثبت‌نام" : "فضای قرآن‌آموزی";
  const formatStatus = (status) => ({ pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" }[status] || status);
  const rows = kind === "classes" ? classRows : requestRows;
  const state = kind === "classes" ? classes : requests;
  return <section className="enrollment-page" dir="rtl" lang="fa">
    <span className="g08-kicker">فضای قرآن‌آموزی</span><h1>{label}</h1>
    {kind === "home" && <p>کلاس‌های پذیرفته‌شده و وضعیت درخواست‌های ثبت‌نام شما.</p>}
    {state.loading ? <div className="enrollment-card" role="status">در حال دریافت اطلاعات…</div>
      : state.error ? <div className="enrollment-card enrollment-error" role="alert">{state.error}</div>
        : rows.length ? <div className="enrollment-grid">{rows.map((row) => <article className="enrollment-card" key={row.id || row.enrollment_id}>
          <div><span className="g08-kicker">{kind === "classes" ? row.course_title : "درخواست ثبت‌نام"}</span><h2>{row.class_title}</h2>
            <p>{formatPersianDate(row.start_date)} تا {formatPersianDate(row.end_date)}</p>
            {kind === "requests" && row.weekly_schedule?.length > 0 && <p className="student-request-schedule">{row.weekly_schedule.map(studentScheduleLabel).join("، ")}</p>}
            {kind === "requests" && row.submitted_at && <small>ثبت درخواست: {formatIsoDateTimePersian(row.submitted_at)}</small>}
            {kind === "requests" && row.status === "rejected" && row.rejection_reason && <p className="student-request-rejection">دلیل رد: {row.rejection_reason}</p>}
          </div>
          {kind !== "classes" && <span className={`g08-course-status g08-course-status-${row.status}`}>{formatStatus(row.status)}</span>}
          {kind === "classes" && <Link className="enrollment-card-action" to={`${ROOT}/student/classes/${encodeURIComponent(row.class_id)}`}>ورود به کلاس</Link>}
          {kind === "requests" && row.course_id && row.status !== "approved" && <Link className="enrollment-card-action" to={`${ROOT}/student/discovery/courses/${encodeURIComponent(row.course_id)}?class=${encodeURIComponent(row.class_id)}`}>دیدن دوره و کلاس</Link>}
          {kind === "requests" && row.status === "approved" && <Link className="enrollment-card-action" to={`${ROOT}/student/classes/${encodeURIComponent(row.class_id)}`}>ورود به کلاس</Link>}
        </article>)}</div>
        : <div className="enrollment-card enrollment-empty"><h2>{kind === "classes" ? "هنوز کلاسی ندارید" : "درخواستی ثبت نشده است"}</h2>
          <p>از کاتالوگ عمومی کلاس‌های زمان‌بندی‌شده را ببینید و برای ثبت‌نام درخواست بفرستید.</p><Link className="public-button" to={`${ROOT}/student/discovery`}>مشاهدهٔ دوره‌ها</Link></div>}
    {kind === "home" && <div className="enrollment-links"><Link className="enrollment-card" to={`${ROOT}/student/classes`}><h2>کلاس‌های من</h2><p>{classRows.length} کلاس</p></Link><Link className="enrollment-card" to={`${ROOT}/student/requests`}><h2>درخواست‌های ثبت‌نام</h2><p>{requestRows.length} درخواست</p></Link></div>}
  </section>;
}
