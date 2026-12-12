import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import { Brand } from "../../authV2/V2PreviewExperience";
import ThemeSwitcher from "../../../design-system/ThemeSwitcher";
import { CommunicationCenter } from "../../communication/CommunicationCenter";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./institutionMembers.css";
import "./institutionAdminLayout.css";

const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const G08_SCOPES_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true";
const api = createGreenfield07HttpApi();
const AdminContext = createContext(null);

export function useInstitutionAdminContext() { return useContext(AdminContext); }

function safeMessage(error) {
  if (error?.code === "csrf_rejected") return greenfield07ErrorMessage(error);
  if (error?.status === 401) return "نشست پایان یافته است. برای ادامه دوباره وارد شوید.";
  if (error?.status === 403) return "دسترسی جاری مدیریت مؤسسه تأیید نشد.";
  return greenfield07ErrorMessage(error);
}

function activeFor(path, pathname) {
  if (path === "members") return pathname.includes("/members");
  if (path === "courses") return pathname.includes("/courses");
  return pathname.endsWith(`/${path}`);
}

export function InstitutionAdminLayout() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedInstitution = searchParams.get("institution");
  const [state, setState] = useState({ loading: true });
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setState({ loading: true });
    let verifiedAccountId = null;
    (async () => {
      try {
        const [session, profile] = await Promise.all([api.session(), api.profile()]);
        if (session?.authenticated !== true || typeof session.account_id !== "string" || profile?.account_id !== session.account_id) {
          throw { status: 401, code: "unauthenticated" };
        }
        verifiedAccountId = session.account_id;
        let scopes = [];
        let authority;
        let summary;
        if (G08_SCOPES_ENABLED) {
          const response = await api.adminInstitutions();
          scopes = response?.items;
          if (!Array.isArray(scopes) || scopes.some((item) => item?.account_id !== session.account_id || typeof item.institution_id !== "string")) {
            throw { status: 403, code: "forbidden" };
          }
          authority = scopes.find((item) => item.institution_id === requestedInstitution) || (scopes.length === 1 ? scopes[0] : null);
          if (!authority && scopes.length > 1) {
            if (active) setState({ loading: false, profile, accountId: session.account_id, authority: null, scopes });
            return;
          }
          if (authority) {
            summary = await api.adminScopedSummary(authority.institution_id);
            authority = { ...authority, scope: "institution", institution_code: authority.code, institution_name: authority.name };
          }
        } else {
          authority = await api.institutionAuthority();
          if (authority?.account_id !== session.account_id || authority?.scope !== "institution") throw { status: 403, code: "forbidden" };
          scopes = [authority];
          summary = await api.adminSummary();
        }
        if (!scopes.length) throw { status: 403, code: "forbidden" };
        const valid = authority?.account_id === session.account_id && authority.scope === "institution" &&
          typeof authority.institution_id === "string" && typeof authority.institution_code === "string" &&
          typeof authority.institution_name === "string" && authority.institution_name.trim() !== "" &&
          summary?.institution?.institution_id === authority.institution_id &&
          summary.institution.name === authority.institution_name && summary.institution.code === authority.institution_code &&
          summary.institution.status === "active" && Number.isInteger(summary.total) && summary.total >= 0 &&
          summary.members && ["active", "suspended", "removed"].every((key) => Number.isInteger(summary.members[key]) && summary.members[key] >= 0) &&
          summary.total === summary.members.active + summary.members.suspended + summary.members.removed;
        if (!valid) throw { status: 403, code: "forbidden" };
        if (active) setState({ loading: false, profile, accountId: session.account_id, authority, scopes, summary });
      } catch (error) {
        if (active) setState({ loading: false, error, forbidden: error?.status === 403, accountId: verifiedAccountId });
      }
    })();
    return () => { active = false; };
  }, [requestedInstitution]);

  const selected = state.authority;
  const query = G08_SCOPES_ENABLED && selected ? `?institution=${encodeURIComponent(selected.institution_id)}` : "";
  const context = useMemo(() => ({ ...state, institutionId: selected?.institution_id, query }), [state, selected, query]);
  const crumb = location.pathname.includes("/members/") ? "جزئیات عضو"
    : location.pathname.endsWith("/members") ? "اعضا"
      : location.pathname.endsWith("/institution") ? "اطلاعات مؤسسه"
        : location.pathname.endsWith("/invitations") ? "دعوت‌ها"
          : location.pathname.endsWith("/roles") ? "نقش‌ها"
      : location.pathname.endsWith("/succession") ? "جانشینی مدیر"
        : location.pathname.includes("/courses/") ? "ویرایش دوره"
          : location.pathname.endsWith("/courses") ? "دوره‌ها" : "نمای کلی";

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true); setLogoutError("");
    try { await api.logout(); navigate(`${ROOT}/login`, { replace: true }); }
    catch (failure) {
      try {
        const session = await api.session();
        if (session?.authenticated !== true || session.account_id !== state.accountId) navigate(`${ROOT}/login`, { replace: true });
        else setLogoutError(safeMessage(failure));
      } catch (readFailure) {
        if (readFailure?.status === 401) navigate(`${ROOT}/login`, { replace: true });
        else setLogoutError(safeMessage(failure));
      }
    } finally { setLoggingOut(false); }
  }

  if (state.loading) return <main className="g08-layout-gate" role="status">در حال بررسی نشست و دسترسی سازمانی…</main>;
  if (state.error) return <main className="g08-layout-gate" dir="rtl"><section role="alert"><h1>{state.forbidden ? "دسترسی مجاز نیست" : "نشست در دسترس نیست"}</h1><p>{safeMessage(state.error)}</p><Link to={`${ROOT}/login`}>بازگشت به ورود</Link>{state.forbidden && <button className="g08-gate-logout" type="button" disabled={loggingOut} onClick={logout}>خروج امن</button>}{logoutError && <p role="alert">{logoutError}</p>}</section></main>;
  if (!selected) return <main className="g08-layout-gate" dir="rtl"><section><h1>انتخاب مؤسسه</h1><p>برای ادامه، یک محدودهٔ مدیریتی جاری را انتخاب کنید.</p>{state.scopes.map((scope) => <Link className="g08-layout-scope" key={scope.institution_id} to={`${location.pathname}?institution=${encodeURIComponent(scope.institution_id)}`}>{scope.name} · {scope.code}</Link>)}</section></main>;

  const links = [
    { path: "dashboard", label: "نمای کلی", icon: <SpaceDashboardRounded /> },
    { path: "institution", label: "اطلاعات مؤسسه", icon: <AccountBalanceOutlined /> },
    { path: "members", label: "اعضا", icon: <GroupsOutlined /> },
    ...(G08_SCOPES_ENABLED ? [{ path: "courses", label: "دوره‌ها", icon: <SchoolOutlined /> }] : []),
  ];
  const nav = (mobile = false) => <nav className={mobile ? "g08-layout-mobile-links" : "g08-layout-links"} aria-label={mobile ? "ناوبری موبایل" : "ناوبری اصلی"}>
    {links.map((item) => <NavLink key={item.path} to={`${ROOT}/${item.path}${query}`} end={item.path !== "members"}
      className={({ isActive }) => `m3-side-link${isActive || activeFor(item.path, location.pathname) ? " m3-side-active" : ""}`}
      onClick={() => setMobileOpen(false)}>{item.icon}<span>{item.label}</span></NavLink>)}
    {["invitations", "roles", "succession"].map((item) => <button key={item} className="m3-side-link g07-future-nav" type="button" disabled aria-disabled="true">
      <GroupsOutlined /><span>{{ invitations: "دعوت‌ها", roles: "نقش‌ها", succession: "جانشینی مدیر" }[item]}</span><small>غیرفعال</small>
    </button>)}
  </nav>;
  const title = state.profile?.display_name || state.profile?.name || "حساب کاربری";

  return <AdminContext.Provider value={context}>
    <div className="m3-preview m3-dashboard g07-premium-dashboard g08-persistent-layout" lang="fa" dir="rtl">
      {mobileOpen && <button className="g08-mobile-scrim" type="button" aria-label="بستن منو" onClick={() => setMobileOpen(false)} />}
      <aside className={`m3-dashboard-sidebar g08-persistent-sidebar${mobileOpen ? " g08-mobile-open" : ""}`}>
        <Link to={`${ROOT}/dashboard${query}`} className="g08-layout-brand" aria-label="داشبورد دارالقرآن"><Brand /></Link>
        <div className="m3-sidebar-divider" /><div className="m3-sidebar-heading">مدیریت مؤسسه</div>
        {nav()}
        <div className="m3-sidebar-bottom"><div className="m3-sidebar-support"><AccountBalanceOutlined /><strong>{selected.name || selected.institution_name}</strong><span>{selected.code || selected.institution_code}</span></div>
          <button className="m3-side-link m3-logout-side" type="button" disabled={loggingOut} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>
      </aside>
      <div className="m3-dashboard-main g08-persistent-main">
        <header className="m3-dashboard-header g08-persistent-header">
          <div className="g08-header-start"><button className="g08-mobile-menu-button" type="button" aria-label="باز کردن ناوبری" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MenuRounded /></button>
            <div className="m3-dashboard-breadcrumb"><Link to={`${ROOT}/dashboard${query}`}>مدیریت</Link><span aria-hidden="true">›</span><strong>{crumb}</strong></div></div>
          <div className="m3-dashboard-header-actions">
            <ThemeSwitcher compact />
            <CommunicationCenter role="institution" institutionId={selected.institution_id} />
            {G08_SCOPES_ENABLED && state.scopes.length > 1 ? <label className="g08-institution-select"><span className="g08-visually-hidden">مؤسسهٔ فعال</span><select aria-label="انتخاب مؤسسه" value={selected.institution_id} onChange={(event) => navigate(`${location.pathname}?institution=${encodeURIComponent(event.target.value)}`)}>{state.scopes.map((scope) => <option key={scope.institution_id} value={scope.institution_id}>{scope.name}</option>)}</select></label> : <span className="m3-preview-chip"><span className="m3-preview-dot" />{selected.name || selected.institution_name}</span>}
            <details className="g08-profile-menu"><summary aria-label="منوی حساب"><span>{title}</span><span className="m3-profile-avatar"><AccountCircleOutlined /></span></summary><div role="menu"><p>{title}</p><button type="button" role="menuitem" disabled={loggingOut} onClick={logout}><LogoutRounded fontSize="small" /> خروج امن</button></div></details>
          </div>
        </header>
        {mobileOpen && <div className="g08-mobile-drawer">{nav(true)}<button type="button" className="m3-side-link m3-logout-side" disabled={loggingOut} onClick={logout}><LogoutRounded /> خروج از حساب</button></div>}
        {logoutError && <p className="g08-admin-alert" role="alert">{logoutError}</p>}
        <div className="g08-layout-content"><Outlet /></div>
      </div>
    </div>
  </AdminContext.Provider>;
}
