import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import GradeOutlined from "@mui/icons-material/GradeOutlined";
import ScoreValue from "../../design-system/ScoreValue";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import NotificationsNoneRounded from "@mui/icons-material/NotificationsNoneRounded";
import RecordVoiceOverOutlined from "@mui/icons-material/RecordVoiceOverOutlined";
import TranslateOutlined from "@mui/icons-material/TranslateOutlined";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./studentDashboard.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const numberFa = new Intl.NumberFormat("fa-IR");
const numberText = (value) => Number.isInteger(Number(value)) && Number(value) >= 0 ? numberFa.format(Number(value)) : "—";

function useResource(loader, dependencies = []) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  async function refresh() {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try { setState({ loading: false, data: await loader(), error: "" }); }
    catch (failure) { setState({ loading: false, data: null, error: greenfield07ErrorMessage(failure) }); }
  }
  // The page creates stable loaders and lists the request identity explicitly.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, dependencies);
  return { ...state, refresh };
}

function classHref(classId, tab = "overview") {
  return `${ROOT}/student/classes/${encodeURIComponent(classId)}${tab === "overview" ? "" : `?tab=${encodeURIComponent(tab)}`}`;
}

function SessionRow({ item }) {
  return <Link className="student-dashboard-session" to={classHref(item.class_id, "sessions")}>
    <span className="student-dashboard-session-icon" aria-hidden="true"><EventAvailableOutlined /></span>
    <span className="student-dashboard-session-copy"><strong>{item.session_title}</strong><small>{item.course_title} · {item.class_title}</small></span>
    <time dateTime={item.starts_at}>{formatIsoDateTimePersian(item.starts_at)}</time>
  </Link>;
}

function ClassPreview({ row }) {
  const category = String(row.category || "");
  const courseIcon = /تجوید|قرائت|تلاوت|صوت/.test(category) ? <RecordVoiceOverOutlined /> : /عربی|زبان|ترجمه/.test(category) ? <TranslateOutlined /> : /حفظ/.test(category) ? <AutoStoriesRounded /> : <MenuBookOutlined />;
  return <article className="student-dashboard-class">
    <Link className="student-dashboard-class-main" to={classHref(row.class_id)}>
      <span className="student-dashboard-class-icon" aria-hidden="true" data-category={category}>{courseIcon}</span>
      <span className="student-dashboard-class-copy"><small>{row.course_title}</small><strong>{row.class_title}</strong>
        <span>{row.institution_name || (row.owner_type === "teacher" ? `مربی ${row.teacher_name || ""}` : "کلاس آموزشی")}</span>
      </span>
      <span className="student-dashboard-class-cta">ورود به کلاس</span>
    </Link>
    <nav className="student-dashboard-class-actions" aria-label={`دسترسی‌های ${row.class_title}`}>
      <Link to={classHref(row.class_id, "materials")}>محتوای آموزشی</Link>
      <Link to={classHref(row.class_id, "assignments")}>تکلیف‌ها</Link>
      <Link to={classHref(row.class_id, "exams")}>آزمون‌ها</Link>
    </nav>
  </article>;
}

export default function StudentDashboard() {
  const { profile } = useOutletContext() || {};
  const workspace = useResource(() => api.studentWorkspace(), []);
  const assignments = useResource(() => api.studentAssignmentSummary(), []);
  const exams = useResource(() => api.studentExamSummary(), []);
  const attendance = useResource(() => api.studentAttendance(), []);
  const notifications = useResource(() => api.notifications({ page: 1, pageSize: 3 }), []);
  const requests = useResource(() => api.studentEnrollmentRequests(), []);
  const rows = workspace.data?.items || [];
  const sessions = workspace.data?.upcoming_sessions || [];
  const cards = workspace.data?.recent_report_cards || [];
  const firstClassId = rows[0]?.class_id;
  const accountName = profile?.display_name?.trim() || "قرآن‌آموز گرامی";

  return <section className="student-dashboard" lang="fa" dir="rtl">
    <PageHeader eyebrow="مسیر یادگیری شما" title={`خوش آمدید، ${accountName}`} description="کلاس‌های پذیرفته‌شده، جلسه‌های پیش‌رو و کارهای آموزشی خود را از اینجا دنبال کنید." />
    <div className="student-dashboard-hero-actions">
      <Link className="student-dashboard-primary" to={firstClassId ? classHref(firstClassId) : `${ROOT}/student/discovery`}>
        <AutoStoriesRounded aria-hidden="true" />{firstClassId ? "ادامهٔ یادگیری" : "کشف دوره‌ها"}
      </Link>
      <Link className="student-dashboard-secondary" to={firstClassId ? `${ROOT}/student/classes` : `${ROOT}/student/requests`}>{firstClassId ? "همهٔ کلاس‌ها" : "درخواست‌های من"}</Link>
      {firstClassId && <Link className="student-dashboard-secondary" to={`${ROOT}/student/schedule`}>برنامهٔ کامل کلاس‌ها</Link>}
      {firstClassId && <Link className="student-dashboard-secondary" to={`${ROOT}/student/activities`}>پیگیری تکلیف‌ها و آزمون‌ها</Link>}
      {firstClassId && <Link className="student-dashboard-secondary" to={`${ROOT}/student/progress`}>پیشرفت و نتیجه‌ها</Link>}
      <Link className="student-dashboard-secondary" to={`${ROOT}/student/communication`}>گفت‌وگو و اعلان‌ها</Link>
    </div>

    {workspace.loading && <Skeleton className="student-dashboard-loading" lines={4} label="در حال دریافت فضای یادگیری" />}
    {!workspace.loading && workspace.error && <ErrorState title="فضای یادگیری در دسترس نیست" description={workspace.error} onRetry={workspace.refresh} />}
    {!workspace.loading && !workspace.error && workspace.data && <>
      {rows.length > 0 && <section className="student-dashboard-stats" aria-label="خلاصهٔ یادگیری">
        <StatCard label="کلاس‌های ثبت‌نام‌شده" value={numberText(workspace.data.class_count)} icon={<MenuBookOutlined />} note="فقط ثبت‌نام‌های پذیرفته‌شده" />

      </section>}

      {rows.length > 0 ? <section className="student-dashboard-section" aria-labelledby="student-classes-title">
        <header className="student-dashboard-section-heading"><div><span className="student-dashboard-eyebrow">دسترسی‌های پذیرفته‌شده</span><h2 id="student-classes-title">کلاس‌های من</h2></div><Link to={`${ROOT}/student/classes`}>مشاهدهٔ همه</Link></header>
        {rows.length ? <div className="student-dashboard-class-list">{rows.slice(0, 4).map((row) => <ClassPreview key={row.class_id} row={row} />)}</div>
          : <EmptyState title="هنوز کلاسی ندارید" description="پس از پذیرفته‌شدن درخواست ثبت‌نام، دسترسی کلاس در این بخش ظاهر می‌شود." action={<Link className="student-dashboard-secondary" to="/courses">دیدن دوره‌های عمومی</Link>} />}
        {rows.length > 0 && <p className="student-dashboard-progress-note">پیشرفت ذخیره‌شدهٔ مطالعه در حال حاضر در این نمای کلی ثبت نمی‌شود؛ «ورود به کلاس» شما را به محتوای مجاز کلاس می‌برد.</p>}
      </section> : <section className="student-onboarding-card" aria-labelledby="student-onboarding-title">
        <span className="student-onboarding-icon"><AutoStoriesRounded /></span><span className="student-dashboard-eyebrow">شروع مسیر یادگیری</span>
        <h2 id="student-onboarding-title">برای آغاز، یک دورهٔ مناسب پیدا کنید</h2>
        <p>دوره‌های عمومی و برنامهٔ واقعی کلاس‌ها را بررسی کنید. پس از ارسال درخواست، مالک کلاس آن را می‌سنجد؛ فضای یادگیری با پذیرفته‌شدن درخواست باز می‌شود.</p>
        <Link className="student-dashboard-primary" to={`${ROOT}/student/discovery`}>جست‌وجوی دوره‌ها</Link>
        {requests.loading && <p role="status">در حال دریافت وضعیت درخواست‌ها…</p>}
        {requests.error && <ErrorState title="وضعیت درخواست‌ها دریافت نشد" description={requests.error} onRetry={requests.refresh} />}
        {requests.data?.items?.length > 0 && <div className="student-onboarding-requests"><h3>درخواست‌های ثبت‌نام</h3>{requests.data.items.slice(0, 3).map((item) => <Link key={item.id} to={`${ROOT}/student/discovery/courses/${encodeURIComponent(item.course_id)}?class=${encodeURIComponent(item.class_id)}`}><span>{item.course_title} · {item.class_title}</span><StatusBadge tone={item.status === "approved" ? "success" : item.status === "rejected" ? "danger" : "warning"}>{({ pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" })[item.status]}</StatusBadge></Link>)}<Link className="student-dashboard-panel-link" to={`${ROOT}/student/requests`}>مشاهدهٔ همهٔ درخواست‌ها</Link></div>}
      </section>}


      {rows.length > 0 && <section className="student-dashboard-section" aria-labelledby="student-upcoming-title">
        <header className="student-dashboard-section-heading"><div><span className="student-dashboard-eyebrow">برنامهٔ واقعی</span><h2 id="student-upcoming-title">جلسه‌های پیش‌رو</h2></div></header>
        {sessions.length ? <div className="student-dashboard-session-list">{sessions.slice(0, 3).map((item) => <SessionRow key={item.session_id} item={item} />)}</div>
          : <EmptyState title="جلسهٔ آینده‌ای ثبت نشده است" description="وقتی برای یکی از کلاس‌های شما جلسه‌ای زمان‌بندی شود، اینجا نمایش داده می‌شود." />}
        <Link className="student-dashboard-panel-link" to={`${ROOT}/student/schedule`}>دیدن برنامهٔ هفتگی و جلسه‌های گذشته</Link>
      </section>}

      {rows.length > 0 && <section className="student-dashboard-section student-dashboard-work" aria-label="کارهای آموزشی">
        <article className="student-dashboard-panel student-dashboard-action-panel">
          <header><span className="student-dashboard-panel-icon"><FactCheckOutlined /></span><div><h2>تکلیف‌ها و آزمون‌ها</h2><p>برای مشاهدهٔ جزئیات، وارد فضای کلاس شوید.</p></div></header>
          {assignments.loading && <p role="status">در حال دریافت تکلیف‌ها…</p>}
          {assignments.error && <ErrorState title="خلاصهٔ تکلیف‌ها بارگذاری نشد" description={assignments.error} onRetry={assignments.refresh} />}
          {assignments.data && <div className="student-dashboard-action-row"><span>تکلیف نیازمند پاسخ یا اصلاح</span><StatusBadge tone={assignments.data.needs_work ? "warning" : "neutral"}>{numberText(assignments.data.needs_work)}</StatusBadge></div>}
          {exams.loading && <p role="status">در حال دریافت آزمون‌ها…</p>}
          {exams.error && <ErrorState title="خلاصهٔ آزمون‌ها بارگذاری نشد" description={exams.error} onRetry={exams.refresh} />}
          {exams.data && <>
            <div className="student-dashboard-action-row"><span>آزمون در دسترس</span><StatusBadge tone={exams.data.available ? "success" : "neutral"}>{numberText(exams.data.available)}</StatusBadge></div>
            <div className="student-dashboard-action-row"><span>آزمون پیش‌رو</span><StatusBadge tone={exams.data.upcoming ? "gold" : "neutral"}>{numberText(exams.data.upcoming)}</StatusBadge></div>
            <div className="student-dashboard-action-row"><span>آزمون با نتیجهٔ منتشرشده</span><StatusBadge tone={exams.data.results ? "positive" : "neutral"}>{numberText(exams.data.results)}</StatusBadge></div>
          </>}
          <Link className="student-dashboard-panel-link" to={`${ROOT}/student/classes`}>رفتن به فهرست کلاس‌ها</Link>
        </article>
        <article className="student-dashboard-panel" aria-labelledby="student-attendance-summary-title">
          <header><span className="student-dashboard-panel-icon"><EventAvailableOutlined /></span><div><h2 id="student-attendance-summary-title">حضور در جلسه‌ها</h2><p>خلاصهٔ ثبت‌های حضور شما؛ ثبت‌نشده با غیبت فرق دارد.</p></div></header>
          {attendance.loading && <p role="status">در حال دریافت سابقهٔ حضور…</p>}
          {attendance.error && <ErrorState title="خلاصهٔ حضور بارگذاری نشد" description={attendance.error} onRetry={attendance.refresh} />}
          {attendance.data && <div className="student-dashboard-attendance">
            <span><strong>{numberText(attendance.data.summary?.present)}</strong>حاضر</span>
            <span><strong>{numberText(attendance.data.summary?.late)}</strong>با تأخیر</span>
            <span><strong>{numberText(attendance.data.summary?.absent)}</strong>غایب</span>
            <span><strong>{numberText(attendance.data.summary?.unrecorded)}</strong>ثبت‌نشده</span>
          </div>}
          <Link className="student-dashboard-panel-link" to={`${ROOT}/student/classes`}>دیدن کلاس‌ها و جزئیات حضور</Link>
        </article>
      </section>}

      <section className="student-dashboard-section" aria-labelledby="student-notifications-title">
        <header className="student-dashboard-section-heading"><div><span className="student-dashboard-eyebrow">به‌روزرسانی‌های حساب شما</span><h2 id="student-notifications-title">اعلان‌های اخیر</h2></div><Link to={`${ROOT}/student/communication`}>تاریخچهٔ اعلان‌ها</Link></header>
        {notifications.loading && <p role="status">در حال دریافت اعلان‌ها…</p>}
        {notifications.error && <ErrorState title="اعلان‌ها بارگذاری نشدند" description={notifications.error} onRetry={notifications.refresh} />}
        {notifications.data && (notifications.data.items || []).length ? <div className="student-dashboard-notifications">{notifications.data.items.slice(0, 3).map((item) => {
          const target = item.class_id ? classHref(item.class_id) : null;
          const Content = <><span className="student-dashboard-session-icon" aria-hidden="true"><NotificationsNoneRounded /></span><span className="student-dashboard-notification-copy"><strong>{item.title}</strong><small>{item.body}</small></span><time dateTime={item.created_at}>{formatIsoDateTimePersian(item.created_at)}</time></>;
          return target ? <Link className="student-dashboard-notification" key={item.id} to={target}>{Content}</Link>
            : <article className="student-dashboard-notification" key={item.id}>{Content}</article>;
        })}</div> : notifications.data && <EmptyState title="اعلان تازه‌ای ندارید" description="اعلان‌های آموزشی و وضعیت حساب شما در این بخش نمایش داده می‌شود." />}
      </section>

      {rows.length > 0 && <section className="student-dashboard-section" aria-labelledby="student-results-title">
        <header className="student-dashboard-section-heading"><div><span className="student-dashboard-eyebrow">نتیجه‌های منتشرشده</span><h2 id="student-results-title">کارنامه‌های من</h2></div><span className="student-dashboard-result-count"><GradeOutlined aria-hidden="true" />{numberText(cards.length)} مورد اخیر</span></header>
        {cards.length ? <div className="student-dashboard-results">{cards.map((card) => <Link className="student-dashboard-result" key={card.report_card_id} to={classHref(card.class_id, "gradebook")}>
          <span><strong>{card.course_title} · {card.class_title}</strong><small>کارنامهٔ نسخهٔ {numberText(card.version)} · انتشار {formatIsoDateTimePersian(card.published_at)}</small></span>
          <b>{card.academic_score_20 == null ? "نتیجهٔ توصیفی" : <ScoreValue value={card.academic_score_20} label="نمرهٔ کلی" />}</b>
        </Link>)}</div> : <EmptyState title="کارنامهٔ منتشرشده‌ای ندارید" description="کارنامه فقط پس از انتشار توسط مربی در اینجا دیده می‌شود." />}
      </section>}

    </>}
  </section>;
}
