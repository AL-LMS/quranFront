import { authenticatedRootFromPathname } from "../../publicExperience/publicExperienceGate";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import QueryStatsOutlined from "@mui/icons-material/QueryStatsOutlined";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import AuthenticatedAppShell from "../../../layouts/dashboard/AuthenticatedAppShell";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./institutionMembers.css";
import "./institutionAdminLayout.css";

const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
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

export function InstitutionAdminLayout() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedInstitution = searchParams.get("institution");
  const [state, setState] = useState({ loading: true });
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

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
  const context = useMemo(() => ({ ...state, institutionId: selected?.institution_id, query, coursesEnabled: G08_SCOPES_ENABLED }), [state, selected, query]);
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

  const title = state.profile?.display_name || state.profile?.name || "حساب کاربری";
  const scopePicker = G08_SCOPES_ENABLED && state.scopes.length > 1
    ? <label className="institution-shell-scope"><span>مؤسسهٔ فعال</span><select aria-label="انتخاب مؤسسهٔ فعال" value={selected.institution_id} onChange={(event) => navigate(`${location.pathname}?institution=${encodeURIComponent(event.target.value)}`)}>{state.scopes.map((scope) => <option key={scope.institution_id} value={scope.institution_id}>{scope.name}</option>)}</select></label>
    : <span className="institution-shell-scope-name"><AccountBalanceOutlined aria-hidden="true" /><span>{selected.name || selected.institution_name}</span></span>;
  const dashboardPath = `${ROOT}/dashboard${query}`;
  const navItems = [
    { to: dashboardPath, label: "نمای کلی", icon: <FactCheckOutlined />, end: true },
    { to: `${ROOT}/reports${query}`, label: "گزارش‌ها", icon: <QueryStatsOutlined />, end: true },
    { to: `${ROOT}/communication${query}`, label: "ارتباطات", icon: <CampaignOutlined />, end: true },
    { to: `${ROOT}/institution${query}`, label: "اطلاعات مؤسسه", icon: <AccountBalanceOutlined />, end: true },
    { to: `${ROOT}/members${query}`, label: "اعضا", icon: <GroupsOutlined />, end: false },
    ...(G08_SCOPES_ENABLED ? [{ to: `${ROOT}/courses${query}`, label: "دوره‌ها و کلاس‌ها", icon: <SchoolOutlined />, end: false }] : []),
  ];
  const breadcrumbLabel = location.pathname.endsWith("/members/invitations") ? "دعوت عضو"
    : location.pathname.endsWith("/members/roles") ? "وابستگی‌های آموزشی"
      : location.pathname.includes("/members/") ? "جزئیات عضو"
    : location.pathname.endsWith("/reports") ? "گزارش‌های آموزشی"
    : location.pathname.endsWith("/communication") ? "ارتباطات"
    : location.pathname.endsWith("/members") ? "اعضا"
      : location.pathname.endsWith("/institution") ? "اطلاعات مؤسسه"
        : location.pathname.includes("/classes/") ? "جزئیات کلاس"
          : location.pathname.endsWith("/classes") ? "کلاس‌های دوره"
        : location.pathname.includes("/courses/") ? "جزئیات دوره"
          : location.pathname.endsWith("/courses") ? "دوره‌ها و کلاس‌ها" : "نمای کلی";
  return <AdminContext.Provider value={context}>
    <AuthenticatedAppShell root={ROOT} homePath={dashboardPath} role="institution" roleLabel="مدیریت مؤسسه" accountLabel={title}
      institutionId={selected.institution_id} breadcrumbLabel={breadcrumbLabel} error={logoutError} logoutBusy={loggingOut} onLogout={logout}
      sidebarContext={<div className="institution-shell-sidebar-context" title={selected.name || selected.institution_name}><AccountBalanceOutlined aria-hidden="true" /><span>{selected.name || selected.institution_name}</span></div>}
      headerContext={scopePicker} mobileContext={scopePicker} navItems={navItems}>
      <Outlet />
    </AuthenticatedAppShell>
  </AdminContext.Provider>;
}
