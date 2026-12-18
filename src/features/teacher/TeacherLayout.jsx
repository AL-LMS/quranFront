import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import QueryStatsRounded from "@mui/icons-material/QueryStatsRounded";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import AuthenticatedAppShell from "../../layouts/dashboard/AuthenticatedAppShell";
import TeacherLearningDashboard from "./TeacherLearningDashboard";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";

const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const api = createGreenfield07HttpApi();

export function TeacherLayout() {
  const [state, setState] = useState({ loading: true });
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
          throw Object.assign(new Error("Teacher access is unavailable"), { status: 403, code: "forbidden" });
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

  const crumb = location.pathname.includes("/workspace/classes/") ? "فضای کلاس"
    : location.pathname.includes("/courses/") ? "مدیریت دوره"
      : location.pathname.endsWith("/courses") ? "دوره‌های من"
        : location.pathname.endsWith("/schedule") ? "برنامهٔ تدریس"
      : location.pathname.endsWith("/classes") ? "کلاس‌های من"
        : location.pathname.endsWith("/assessments") ? "مرکز ارزیابی"
          : location.pathname.endsWith("/reports") ? "گزارش‌ها"
            : location.pathname.endsWith("/communication") ? "ارتباطات"
              : location.pathname.endsWith("/profile") ? "پروفایل مربی" : "نمای کلی";
  const links = [
    { to: `${ROOT}/teacher`, label: "نمای کلی", icon: <SpaceDashboardRounded />, end: true },
    { to: `${ROOT}/teacher/courses`, label: "دوره‌های من", icon: <SchoolOutlined />, end: false },
    { to: `${ROOT}/teacher/classes`, label: "کلاس‌های من", icon: <EventNoteRounded />, end: false,
      activePaths: [`${ROOT}/teacher/workspace/classes/`] },
    { to: `${ROOT}/teacher/schedule`, label: "برنامهٔ تدریس", icon: <CalendarMonthRounded />, end: false },
    { to: `${ROOT}/teacher/assessments`, label: "تکلیف و آزمون", icon: <FactCheckOutlined />, end: false },
    { to: `${ROOT}/teacher/reports`, label: "گزارش‌های آموزشی", icon: <QueryStatsRounded />, end: false },
    { to: `${ROOT}/teacher/communication`, label: "ارتباطات", icon: <CampaignRounded />, end: false },
    { to: `${ROOT}/teacher/profile`, label: "پروفایل مربی", icon: <PersonOutlineRounded />, end: false },
  ];
  const profileName = state.profile?.display_name || "حساب مربی";

  return <AuthenticatedAppShell root={ROOT} homePath={`${ROOT}/teacher`} role="teacher" roleLabel="فضای مربی"
    accountLabel={profileName} breadcrumbLabel={crumb} navItems={links}
    sidebarContext={<><SchoolOutlined aria-hidden="true" /><span>{profileName}</span></>}
    error={error} logoutBusy={busy} onLogout={logout}>
    <Outlet context={{ profile: state.profile }} />
  </AuthenticatedAppShell>;
}

export function TeacherHome() {
  const { profile } = useOutletContext();
  return <TeacherLearningDashboard profile={profile} />;
}
