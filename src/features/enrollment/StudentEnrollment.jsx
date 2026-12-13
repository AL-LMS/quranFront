import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import BadgeOutlined from "@mui/icons-material/BadgeOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import { Brand } from "../authV2/V2PreviewExperience";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import ThemeSwitcher from "../../design-system/ThemeSwitcher";
import { CommunicationCenter } from "../communication/CommunicationCenter";
import "../admin/greenfield08/institutionMembers.css";
import "../admin/greenfield08/institutionAdminLayout.css";
import "./studentEnrollment.css";

const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const api = createGreenfield07HttpApi();

export function StudentEnrollmentLayout() {
  const [state, setState] = useState({ loading: true });
  const [mobileOpen, setMobileOpen] = useState(false);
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
    { path: "student", label: "نمای کلی", icon: <SpaceDashboardRounded />, end: true },
    { path: "student/classes", label: "کلاس‌های من", icon: <AutoStoriesRounded /> },
    { path: "student/requests", label: "درخواست‌های ثبت‌نام", icon: <EventNoteRounded /> },
    { path: "student/profile", label: "پروفایل من", icon: <BadgeOutlined /> },
  ];
  const nav = (mobile = false) => <nav className={mobile ? "g08-layout-mobile-links" : "g08-layout-links"} aria-label={mobile ? "ناوبری موبایل" : "ناوبری اصلی"}>
    {links.map((item) => <NavLink key={item.path} to={`${ROOT}/${item.path}`} end={item.end}
      className={({ isActive }) => `m3-side-link${isActive ? " m3-side-active" : ""}`} onClick={() => setMobileOpen(false)}>
      {item.icon}<span>{item.label}</span></NavLink>)}
  </nav>;
  const name = state.profile.display_name || "حساب قرآن‌آموز";
  const crumb = location.pathname.endsWith("/profile") ? "پروفایل من" : location.pathname.endsWith("/classes") ? "کلاس‌های من" : location.pathname.endsWith("/requests") ? "درخواست‌های ثبت‌نام" : "نمای کلی";
  return <div className="m3-preview m3-dashboard g07-premium-dashboard g08-persistent-layout" lang="fa" dir="rtl">
    {mobileOpen && <button className="g08-mobile-scrim" type="button" aria-label="بستن منو" onClick={() => setMobileOpen(false)} />}
    <aside className={`m3-dashboard-sidebar g08-persistent-sidebar${mobileOpen ? " g08-mobile-open" : ""}`}>
      <Link to={`${ROOT}/student`} className="g08-layout-brand" aria-label="فضای قرآن‌آموزی دارالقرآن"><Brand /></Link>
      <div className="m3-sidebar-divider" /><div className="m3-sidebar-heading">فضای قرآن‌آموزی</div>{nav()}
      <div className="m3-sidebar-bottom"><div className="m3-sidebar-support"><AutoStoriesRounded /><strong>حساب قرآن‌آموز</strong><span>کلاس‌ها و درخواست‌ها</span></div>
        <button className="m3-side-link m3-logout-side" type="button" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>
    </aside>
    <div className="m3-dashboard-main g08-persistent-main"><header className="m3-dashboard-header g08-persistent-header">
      <div className="g08-header-start"><button className="g08-mobile-menu-button" type="button" aria-label="باز کردن ناوبری" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MenuRounded /></button>
        <div className="m3-dashboard-breadcrumb"><Link to={`${ROOT}/student`}>فضای قرآن‌آموزی</Link><span aria-hidden="true">›</span><strong>{crumb}</strong></div></div>
      <div className="m3-dashboard-header-actions"><ThemeSwitcher compact /><CommunicationCenter role="student" /><details className="g08-profile-menu"><summary aria-label="منوی حساب"><span>{name}</span><AccountCircleOutlined /></summary><div role="menu"><p>{name}</p><button type="button" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div></details></div>
    </header>
    {mobileOpen && <div className="g08-mobile-drawer">{nav(true)}<button type="button" className="m3-side-link m3-logout-side" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>}
    {logoutError && <p className="g08-admin-alert" role="alert">{logoutError}</p>}
    <main className="g08-layout-content"><Outlet /></main></div>
  </div>;
}

export function StudentProfilePage() {
  const [profile, setProfile] = useState({ loading: true, displayName: "", error: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.studentDisplayName()
      .then((value) => { if (active) setProfile({ loading: false, displayName: value.display_name || "", error: "" }); })
      .catch((failure) => { if (active) setProfile({ loading: false, displayName: "", error: greenfield07ErrorMessage(failure) }); });
    return () => { active = false; };
  }, []);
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
            {kind === "classes" ? <p>{row.start_date} تا {row.end_date}</p> : <p>{row.start_date} تا {row.end_date}</p>}</div>
          {kind !== "classes" && <span className={`g08-course-status g08-course-status-${row.status}`}>{formatStatus(row.status)}</span>}
        </article>)}</div>
        : <div className="enrollment-card enrollment-empty"><h2>{kind === "classes" ? "هنوز کلاسی ندارید" : "درخواستی ثبت نشده است"}</h2>
          <p>از کاتالوگ عمومی کلاس‌های زمان‌بندی‌شده را ببینید و برای ثبت‌نام درخواست بفرستید.</p><Link className="public-button" to="/courses">مشاهدهٔ دوره‌ها</Link></div>}
    {kind === "home" && <div className="enrollment-links"><Link className="enrollment-card" to={`${ROOT}/student/classes`}><h2>کلاس‌های من</h2><p>{classRows.length} کلاس</p></Link><Link className="enrollment-card" to={`${ROOT}/student/requests`}><h2>درخواست‌های ثبت‌نام</h2><p>{requestRows.length} درخواست</p></Link></div>}
  </section>;
}
