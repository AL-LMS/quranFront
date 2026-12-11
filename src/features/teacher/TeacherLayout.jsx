import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import { Brand } from "../authV2/V2PreviewExperience";
import ThemeSwitcher from "../../design-system/ThemeSwitcher";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "../admin/greenfield08/institutionMembers.css";
import "../admin/greenfield08/institutionAdminLayout.css";

const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const api = createGreenfield07HttpApi();

export function TeacherLayout() {
  const [state, setState] = useState({ loading: true });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [session, profile] = await Promise.all([api.session(), api.profile()]);
        if (session?.authenticated !== true || profile?.account_id !== session.account_id ||
            profile?.primary_role !== "teacher" || profile?.approval_state !== "approved") {
          throw { status: 403, code: "forbidden" };
        }
        if (active) setState({ loading: false, profile, accountId: session.account_id });
      } catch (failure) {
        if (active) setState({ loading: false, error: failure });
      }
    })();
    return () => { active = false; };
  }, []);

  async function logout() {
    if (busy) return;
    setBusy(true); setError("");
    try { await api.logout(); navigate(`${ROOT}/login`, { replace: true }); }
    catch (failure) {
      try {
        const session = await api.session();
        if (session?.authenticated !== true || session.account_id !== state.accountId) navigate(`${ROOT}/login`, { replace: true });
        else setError(greenfield07ErrorMessage(failure));
      } catch (readFailure) {
        if (readFailure?.status === 401) navigate(`${ROOT}/login`, { replace: true });
        else setError(greenfield07ErrorMessage(failure));
      }
    } finally { setBusy(false); }
  }

  if (state.loading) return <main className="g08-layout-gate" role="status">در حال بررسی حساب مربی…</main>;
  if (state.error) return <main className="g08-layout-gate" dir="rtl"><section role="alert"><h1>دسترسی مجاز نیست</h1><p>{greenfield07ErrorMessage(state.error)}</p><Link to={`${ROOT}/login`}>ورود</Link></section></main>;

  const crumb = location.pathname.includes("/classes") ? "کلاس‌های من" : location.pathname.includes("/courses/") ? "مدیریت دوره" : location.pathname.endsWith("/courses") ? "دوره‌های من" : "نمای کلی";
  const links = [
    { path: "teacher", label: "نمای کلی", icon: <SpaceDashboardRounded />, end: true },
    { path: "teacher/courses", label: "دوره‌های من", icon: <SchoolOutlined />, end: false },
    { path: "teacher/classes", label: "کلاس‌های من", icon: <EventNoteRounded />, end: false },
  ];
  const nav = (mobile = false) => <nav className={mobile ? "g08-layout-mobile-links" : "g08-layout-links"} aria-label={mobile ? "ناوبری موبایل" : "ناوبری اصلی"}>
    {links.map((item) => <NavLink key={item.path} to={`${ROOT}/${item.path}`} end={item.end}
      className={({ isActive }) => `m3-side-link${isActive ? " m3-side-active" : ""}`}
      onClick={() => setMobileOpen(false)}>{item.icon}<span>{item.label}</span></NavLink>)}
  </nav>;
  const profileName = state.profile?.display_name || "حساب مربی";

  return <div className="m3-preview m3-dashboard g07-premium-dashboard g08-persistent-layout" lang="fa" dir="rtl">
    {mobileOpen && <button className="g08-mobile-scrim" type="button" aria-label="بستن منو" onClick={() => setMobileOpen(false)} />}
    <aside className={`m3-dashboard-sidebar g08-persistent-sidebar${mobileOpen ? " g08-mobile-open" : ""}`}>
      <Link to={`${ROOT}/teacher`} className="g08-layout-brand" aria-label="فضای مربی دارالقرآن"><Brand /></Link>
      <div className="m3-sidebar-divider" /><div className="m3-sidebar-heading">فضای مربی</div>
      {nav()}
      <div className="m3-sidebar-bottom"><div className="m3-sidebar-support"><SchoolOutlined /><strong>حساب مربی مستقل</strong><span>مدیریت دوره‌های خود</span></div>
        <button className="m3-side-link g08-teacher-logout" type="button" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>
    </aside>
    <div className="m3-dashboard-main g08-persistent-main">
      <header className="m3-dashboard-header g08-persistent-header">
        <div className="g08-header-start"><button className="g08-mobile-menu-button" type="button" aria-label="باز کردن ناوبری" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MenuRounded /></button>
          <div className="m3-dashboard-breadcrumb"><Link to={`${ROOT}/teacher`}>فضای مربی</Link><span aria-hidden="true">›</span><strong>{crumb}</strong></div></div>
        <div className="m3-dashboard-header-actions"><ThemeSwitcher compact /><details className="g08-profile-menu"><summary aria-label="منوی حساب"><span>{profileName}</span><AccountCircleOutlined /></summary><div role="menu"><p>{profileName}</p><button type="button" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div></details></div>
      </header>
      {mobileOpen && <div className="g08-mobile-drawer">{nav(true)}<button type="button" className="m3-side-link g08-teacher-logout" disabled={busy} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>}
      {error && <p className="g08-admin-alert" role="alert">{error}</p>}
      <main className="g08-layout-content"><Outlet /></main>
    </div>
  </div>;
}

export function TeacherHome() {
  return <section className="g08-teacher-home" dir="rtl">
    <span className="g08-kicker">فضای مربی</span><h1>به فضای کاری خود خوش آمدید</h1>
    <p>دوره‌ها و کلاس‌های خود را مدیریت کنید. ثبت‌نام و انتشار عمومی در این نسخه فعال نیست.</p>
    <Link className="g08-teacher-home-link" to={`${ROOT}/teacher/courses`}><SchoolOutlined /> مدیریت دوره‌های من</Link>
    <Link className="g08-teacher-home-link" to={`${ROOT}/teacher/classes`}><EventNoteRounded /> مدیریت کلاس‌های من</Link>
  </section>;
}
