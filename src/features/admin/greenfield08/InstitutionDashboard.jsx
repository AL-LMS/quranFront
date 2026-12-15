import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import PersonOffOutlined from "@mui/icons-material/PersonOffOutlined";
import PersonOutlineOutlined from "@mui/icons-material/PersonOutlineOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import AnalyticsPanel from "../../analytics/AnalyticsPanel";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { ChartCard, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import "./institutionDashboard.css";

const api = createGreenfield07HttpApi();
const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const numberFa = new Intl.NumberFormat("fa-IR");
const scoreText = (value) => value == null ? "—" : numberFa.format(Number(value));

function tehranDate(value) {
  if (!value) return "زمان ثبت نشده";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "زمان ثبت نشده";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", year: "numeric", month: "short", day: "numeric" }).format(parsed);
}

function tehranTime(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" }).format(parsed);
}

function useInstitutionSummary(load) {
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const refresh = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try { setState({ loading: false, error: "", data: await load() }); }
    catch (error) { setState({ loading: false, error: greenfield07ErrorMessage(error), data: null }); }
  }, [load]);
  useEffect(() => { refresh(); }, [refresh]);
  return { ...state, refresh };
}

export default function InstitutionDashboard() {
  const context = useInstitutionAdminContext();
  const { authority, summary, query = "", institutionId, coursesEnabled } = context;
  const attendance = useInstitutionSummary(useCallback(() => api.adminInstitutionAttendanceSummary(institutionId), [institutionId]));
  const gradebook = useInstitutionSummary(useCallback(() => api.adminInstitutionGradebookSummary(institutionId), [institutionId]));
  const members = summary.members;
  const quickActions = [
    { to: `${ROOT}/members${query}`, label: "مدیریت اعضا", icon: <GroupsOutlined />, description: "مشاهدهٔ اعضا و وضعیت عضویت" },
    { to: `${ROOT}/institution${query}`, label: "اطلاعات مؤسسه", icon: <AccountBalanceOutlined />, description: "بررسی و ویرایش نام مؤسسه" },
    ...(coursesEnabled ? [{ to: `${ROOT}/courses${query}`, label: "دوره‌ها و کلاس‌ها", icon: <MenuBookOutlined />, description: "مدیریت دوره‌ها و برنامهٔ کلاس‌ها" }] : []),
  ];

  return <main className="institution-dashboard al-lms-ui" lang="fa" dir="rtl">
    <PageHeader eyebrow="پنل مؤسسه" title={`خوش آمدید؛ ${authority.institution_name}`} description="نمای کلی از اعضا، کلاس‌ها و فعالیت آموزشی مؤسسه بر پایهٔ داده‌های ثبت‌شده." />

    <section className="institution-dashboard-welcome" aria-label="خلاصهٔ مؤسسه">
      <div className="institution-dashboard-welcome-icon" aria-hidden="true"><AccountBalanceOutlined /></div>
      <div className="institution-dashboard-welcome-copy">
        <span className="institution-dashboard-eyebrow">هویت سازمانی</span>
        <h2>{summary.institution.name}</h2>
        <div className="institution-dashboard-meta"><span>کد مؤسسه</span><bdi dir="ltr">{summary.institution.code}</bdi><StatusBadge tone="positive">فعال</StatusBadge></div>
      </div>
      <Link to={`${ROOT}/institution${query}`} className="al-button al-button-secondary">مشاهدهٔ اطلاعات مؤسسه</Link>
    </section>

    <section className="institution-dashboard-summary" aria-label="وضعیت عضویت‌ها">
      <StatCard label="همهٔ عضویت‌ها" value={numberFa.format(summary.total)} note="در این مؤسسه" icon={<GroupsOutlined />} />
      <StatCard label="عضویت فعال" value={numberFa.format(members.active)} note="دسترسی جاری در مؤسسه" icon={<PersonOutlineOutlined />} tone="success" />
      <StatCard label="عضویت تعلیق‌شده" value={numberFa.format(members.suspended)} note="محدود به همین مؤسسه" icon={<PersonOffOutlined />} tone="gold" />
      <StatCard label="عضویت پایان‌یافته" value={numberFa.format(members.removed)} note="حساب کاربری حذف یا تعلیق سراسری نمی‌شود" icon={<GroupsOutlined />} />
    </section>

    <section className="institution-dashboard-actions" aria-labelledby="institution-actions-heading">
      <div className="institution-dashboard-section-heading"><div><span className="institution-dashboard-eyebrow">دسترسی سریع</span><h2 id="institution-actions-heading">کارهای مؤسسه</h2></div></div>
      <div className="institution-dashboard-action-grid">{quickActions.map((action) => <Link className="institution-dashboard-action" key={action.to} to={action.to}>
        <span className="institution-dashboard-action-icon" aria-hidden="true">{action.icon}</span><span><strong>{action.label}</strong><small>{action.description}</small></span><span className="institution-dashboard-action-arrow" aria-hidden="true">‹</span>
      </Link>)}</div>
    </section>

    <section className="institution-dashboard-analytics" aria-labelledby="institution-analytics-heading">
      <div className="institution-dashboard-section-heading"><div><span className="institution-dashboard-eyebrow">دادهٔ واقعی و به‌روز</span><h2 id="institution-analytics-heading">تحلیل آموزشی مؤسسه</h2></div><p>شاخص‌ها با بازهٔ شمسی و اطلاعات ثبت‌شدهٔ همین مؤسسه محاسبه می‌شوند.</p></div>
      <AnalyticsPanel role="institution" institutionId={institutionId} />
    </section>

    <section className="institution-dashboard-learning-grid" aria-label="خلاصه‌های آموزشی">
      <ChartCard title="آخرین جلسه‌های مؤسسه" description="آمار حضور و غیاب ثبت‌شده در محدودهٔ فعلی مؤسسه." className="institution-dashboard-data-card">
        {attendance.loading ? <Skeleton lines={4} label="در حال دریافت جلسه‌های مؤسسه" />
          : attendance.error ? <ErrorState title="گزارش حضور در دسترس نیست" description={attendance.error} onRetry={attendance.refresh} />
            : !attendance.data?.sessions?.length ? <EmptyState title="هنوز گزارشی برای جلسه‌ها ثبت نشده است" description="پس از ثبت جلسه و حضور و غیاب، خلاصهٔ آن در این بخش نمایش داده می‌شود." />
              : <div className="institution-dashboard-session-list">{attendance.data.sessions.slice(0, 5).map((item) => <article key={item.session_id}>
                <span className="institution-dashboard-row-icon"><EventAvailableOutlined /></span><div className="institution-dashboard-row-main"><strong>{item.class_title}</strong><span>{item.title} · {tehranDate(item.starts_at)}{tehranTime(item.starts_at) ? `، ساعت ${tehranTime(item.starts_at)}` : ""}</span></div>
                <small>حاضر {scoreText(item.present)} · غایب {scoreText(item.absent)} · ثبت‌نشده {scoreText(Math.max(0, Number(item.enrolled || 0) - Number(item.recorded || 0)))}</small>
              </article>)}</div>}
      </ChartCard>

      <ChartCard title="پیشرفت آموزشی کلاس‌ها" description="میانگین فقط از نتیجه‌های منتشرشده محاسبه شده است." className="institution-dashboard-data-card">
        {gradebook.loading ? <Skeleton lines={4} label="در حال دریافت خلاصهٔ نمره‌ها" />
          : gradebook.error ? <ErrorState title="خلاصهٔ پیشرفت در دسترس نیست" description={gradebook.error} onRetry={gradebook.refresh} />
            : !gradebook.data?.classes?.length ? <EmptyState title="دادهٔ نمره‌ای برای نمایش نیست" description="نمرهٔ منتشرنشده یا دادهٔ ثبت‌نشده به‌عنوان صفر محاسبه نمی‌شود." />
              : <div className="institution-dashboard-grade-list">{gradebook.data.classes.slice(0, 5).map((item) => <article key={item.class_id}>
                <span className="institution-dashboard-row-icon"><SchoolOutlined /></span><div className="institution-dashboard-row-main"><strong>{item.class_title}</strong><span>{scoreText(item.graded_count)} قرآن‌آموز دارای نمره از {scoreText(item.student_count)}</span></div>
                <b>{item.mean_score_20 == null ? "—" : `${scoreText(item.mean_score_20)} از ۲۰`}</b>
              </article>)}</div>}
      </ChartCard>
    </section>
    <p className="institution-dashboard-footnote">وضعیت و محدودهٔ دسترسی هر بخش توسط سرور و بر اساس عضویت و انتصاب جاری بررسی می‌شود.</p>
  </main>;
}
