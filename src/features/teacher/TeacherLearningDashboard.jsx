import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AssignmentTurnedInOutlined from "@mui/icons-material/AssignmentTurnedInOutlined";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import QuizOutlined from "@mui/icons-material/QuizOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./teacherDashboard.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const numberFa = new Intl.NumberFormat("fa-IR");
const numberText = (value) => Number.isInteger(value) && value >= 0 ? numberFa.format(value) : "—";

function useTeacherWorkspace() {
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const refresh = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try { setState({ loading: false, error: "", data: await api.teacherWorkspace() }); }
    catch (error) { setState({ loading: false, error: greenfield07ErrorMessage(error), data: null }); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { ...state, refresh };
}

function relationLabel(row) {
  return row.teaching_relationship === "institution_assignment" || row.owner_type === "institution"
    ? "کلاس سپرده‌شده از مؤسسه"
    : "کلاس مستقل شما";
}

function ClassLink({ row }) {
  const assigned = row.teaching_relationship === "institution_assignment" || row.owner_type === "institution";
  return <Link className="teacher-overview-class" to={`${ROOT}/teacher/workspace/classes/${encodeURIComponent(row.class_id)}`}>
    <span className="teacher-overview-class-icon" aria-hidden="true">{assigned ? <GroupsOutlined /> : <MenuBookOutlined />}</span>
    <span className="teacher-overview-class-copy"><small>{row.course_title}</small><strong>{row.class_title}</strong>
      <span>{assigned ? (row.institution_name || "مؤسسهٔ همکار") : "دورهٔ مستقل مربی"}</span>
      <span className="teacher-overview-class-meta"><StatusBadge tone={row.class_status === "scheduled" ? "positive" : "neutral"}>{row.class_status === "scheduled" ? "برنامه‌ریزی‌شده" : row.class_status === "draft" ? "پیش‌نویس" : row.class_status === "cancelled" ? "لغوشده" : "وضعیت نامشخص"}</StatusBadge><small>{relationLabel(row)}</small></span>
    </span>
    <span className="teacher-overview-class-count">{numberText(row.enrolled_count)}<small>ثبت‌نام در این کلاس</small></span>
  </Link>;
}

function ScheduleItem({ item }) {
  return <Link className="teacher-schedule-item" to={`${ROOT}/teacher/workspace/classes/${encodeURIComponent(item.class_id)}`}>
    <span className="teacher-schedule-icon" aria-hidden="true"><EventAvailableOutlined /></span>
    <span className="teacher-schedule-copy"><strong>{item.session_title}</strong><small>{item.course_title} · {item.class_title}</small><small>{item.institution_name || (item.owner_type === "teacher" ? "کلاس مستقل" : "مؤسسه")}</small></span>
    <time dateTime={item.starts_at}>{formatIsoDateTimePersian(item.starts_at)}</time>
  </Link>;
}

function ReviewItem({ row, kind, count }) {
  const assignment = kind === "assignment";
  return <Link className="teacher-review-item" to={`${ROOT}/teacher/assessments?view=queue&class_id=${encodeURIComponent(row.class_id)}`}>
    <span className="teacher-review-icon" aria-hidden="true">{assignment ? <AssignmentTurnedInOutlined /> : <QuizOutlined />}</span>
    <span><strong>{assignment ? "بازبینی تکلیف" : "تصحیح آزمون"}</strong><small>{row.course_title} · {row.class_title}</small></span>
    <StatusBadge tone="warning">{numberText(count)} مورد</StatusBadge>
  </Link>;
}

export function TeacherLearningDashboard({ profile }) {
  const state = useTeacherWorkspace();
  const data = state.data;
  const name = profile?.display_name?.trim() || data?.teacher_name?.trim() || "مربی";
  const rows = data?.items || [];
  const reviewItems = rows.flatMap((row) => [
    ...(row.pending_assignment_reviews > 0 ? [{ row, kind: "assignment", count: row.pending_assignment_reviews }] : []),
    ...(row.pending_exam_reviews > 0 ? [{ row, kind: "exam", count: row.pending_exam_reviews }] : []),
  ]);

  return <section className="teacher-overview" lang="fa" dir="rtl">
    <PageHeader eyebrow="نمای روزانهٔ آموزش" title={`خوش آمدید، ${name}`} description="کلاس‌های در اختیار، جلسه‌های پیش‌رو و مواردی که برای بازبینی نیاز به اقدام شما دارند." />
    {state.loading && <Skeleton className="teacher-overview-loading" lines={4} label="در حال دریافت برنامهٔ آموزشی" />}
    {!state.loading && state.error && <ErrorState title="برنامهٔ مربی در دسترس نیست" description={state.error} onRetry={state.refresh} />}
    {!state.loading && !state.error && data && <>
      <section className="teacher-overview-stats" aria-label="خلاصهٔ تدریس">
        <StatCard label="کلاس‌های مستقل" value={numberText(data.independently_owned_class_count)} icon={<MenuBookOutlined />} note="کلاس‌های دوره‌های متعلق به شما" />
        <StatCard label="کلاس‌های مؤسسه‌ای" value={numberText(data.institution_assigned_class_count)} icon={<GroupsOutlined />} note="فقط کلاس‌هایی که اکنون به شما واگذار شده‌اند" tone="gold" />
        <StatCard label="کلاس‌های برنامه‌ریزی‌شده" value={numberText(data.scheduled_class_count)} icon={<EventAvailableOutlined />} note="کلاس با وضعیت برنامه‌ریزی‌شده" tone="success" />
        <StatCard label="ثبت‌نام‌های کلاسی" value={numberText(data.class_registration_count ?? data.enrolled_count)} icon={<SchoolOutlined />} note="جمع ثبت‌نام‌های هر کلاس؛ نه تعداد قرآن‌آموزان یکتا" />
        <StatCard label="تکلیف در انتظار بازبینی" value={numberText(data.pending_assignment_reviews)} icon={<AssignmentTurnedInOutlined />} note="آخرین پاسخ‌های ارسال‌شده" tone="gold" />
        <StatCard label="تلاش آزمون در انتظار تصحیح" value={numberText(data.pending_exam_reviews)} icon={<QuizOutlined />} note="تلاش‌های ارسال‌شده برای تصحیح" tone="gold" />
      </section>

      <div className="teacher-overview-work-grid">
      <section className="teacher-overview-section" aria-labelledby="teacher-upcoming-title">
        <header><div><span className="teacher-overview-eyebrow">برنامهٔ واقعی کلاس‌ها</span><h2 id="teacher-upcoming-title">جلسه‌های پیش‌رو</h2></div><Link to={`${ROOT}/teacher/schedule`}>دیدن برنامهٔ کامل</Link></header>
        {data.upcoming_sessions?.length ? <div className="teacher-schedule-list">{data.upcoming_sessions.map((item) => <ScheduleItem key={item.session_id} item={item} />)}</div>
          : <EmptyState title="جلسهٔ آینده‌ای ثبت نشده است" description="با زمان‌بندی یک جلسه در فضای کلاس، برنامهٔ پیش‌رو در اینجا نمایش داده می‌شود." />}
      </section>

      <section className="teacher-overview-section" aria-labelledby="teacher-review-title">
        <header><div><span className="teacher-overview-eyebrow">اقدام‌های آموزشی</span><h2 id="teacher-review-title">صف بازبینی</h2></div><Link to={`${ROOT}/teacher/assessments?view=queue`}>مرکز ارزیابی</Link></header>
        {reviewItems.length ? <div className="teacher-review-list">{reviewItems.map(({ row, kind, count }) => <ReviewItem key={`${row.class_id}:${kind}`} row={row} kind={kind} count={count} />)}</div>
          : <EmptyState title="موردی برای بازبینی ندارید" description="وقتی پاسخ تکلیف یا تلاش آزمونی برای بررسی ارسال شود، پیوند مستقیم به کلاس در این بخش می‌آید." />}
      </section>
      </div>

      <section className="teacher-overview-section" aria-labelledby="teacher-classes-title">
        <header><div><span className="teacher-overview-eyebrow">مالکیت و واگذاری روشن</span><h2 id="teacher-classes-title">کلاس‌های در اختیار شما</h2></div><div className="teacher-overview-header-actions"><Link className="al-button al-button-secondary" to={`${ROOT}/teacher/reports`}>گزارش‌های آموزشی</Link><Link className="al-button al-button-secondary" to={`${ROOT}/teacher/classes`}>مدیریت کلاس‌ها</Link></div></header>
        {rows.length ? <div className="teacher-overview-class-list">{rows.map((row) => <ClassLink key={row.class_id} row={row} />)}</div>
          : <EmptyState title="هنوز کلاسی به شما اختصاص نیافته است" description="دورهٔ مستقل بسازید یا از مؤسسهٔ همکار بخواهید کلاسی را به شما واگذار کند." action={<Link className="al-button" to={`${ROOT}/teacher/courses`}>مدیریت دوره‌های من</Link>} />}
      </section>
    </>}
  </section>;
}

export default TeacherLearningDashboard;
