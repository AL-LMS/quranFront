import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import GradeOutlined from "@mui/icons-material/GradeOutlined";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../design-system/adminComponents";
import ScoreValue from "../../design-system/ScoreValue";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./studentProgress.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const nf = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });
const tabs = [["overview", "نمای کلی"], ["attendance", "حضور و غیاب"], ["results", "نمره و بازخورد"], ["reports", "کارنامه‌ها"]];
const attendanceLabels = { present: "حاضر", absent: "غایب", late: "با تأخیر", excused: "موجه", unrecorded: "ثبت‌نشده" };
const EMPTY_ITEMS = [];

function useResource(loader, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setState((old) => ({ ...old, loading: true, error: "" }));
    loader().then((data) => { if (active) setState({ loading: false, data, error: "" }); })
      .catch((error) => { if (active) setState({ loading: false, data: null, error: greenfield07ErrorMessage(error) }); });
    return () => { active = false; };
  // The caller supplies explicit request identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, retry]);
  return { ...state, refresh: () => setRetry((value) => value + 1) };
}

function classHref(classId, tab = "overview", activity = null) {
  const query = new URLSearchParams();
  if (tab !== "overview") query.set("tab", tab);
  if (activity) query.set(activity.kind === "assignment" ? "assignment" : "exam", activity.activity_id);
  return `${ROOT}/student/classes/${encodeURIComponent(classId)}${query.size ? `?${query}` : ""}`;
}

function reportSnapshotText(report) {
  const snapshot = report.snapshot || {};
  return <>
    <p><ScoreValue value={snapshot.academic_score_20} label="نمرهٔ کلی" /></p>
    {snapshot.academic?.length > 0 && <section><h3>نمره‌های آموزشی</h3>{snapshot.academic.map((category) => <article key={category.category}><strong>{category.category === "assignment" ? "تکلیف‌ها" : "آزمون‌ها"}</strong><ScoreValue value={category.mean_20} label="میانگین" />{category.items?.map((item) => <p key={item.source_id}>{item.title} · {item.score_20 == null ? "بدون نمرهٔ منتشرشده" : <ScoreValue value={item.score_20} />}</p>)}</article>)}</section>}
    {snapshot.skills?.length > 0 && <section><h3>ارزیابی مهارت‌ها</h3>{snapshot.skills.map((skill, index) => <article key={`${skill.skill}-${index}`}><strong>{{ reading: "خواندن", fluency: "روان‌خوانی", tajweed: "تجوید", memorization: "حفظ", articulation: "مخارج حروف" }[skill.skill] || "ارزیابی مهارت"}</strong>{skill.score_20 == null ? <span>بازخورد توصیفی</span> : <ScoreValue value={skill.score_20} />}{skill.feedback && <p>{skill.feedback}</p>}</article>)}</section>}
  </>;
}

export default function StudentProgressPage() {
  const [params, setParams] = useSearchParams();
  const tab = tabs.some(([id]) => id === params.get("tab")) ? params.get("tab") : "overview";
  const classId = params.get("class_id") || "";
  const overview = useResource(() => api.studentAnalytics(classId ? { class_id: classId } : {}), [classId]);
  const workspace = useResource(() => api.studentWorkspace(), []);
  const attendance = useResource(() => tab === "attendance" ? api.studentAttendance() : Promise.resolve(null), [tab]);
  const results = useResource(() => tab === "results" ? api.studentActivities({ view: "released", class_id: classId || undefined, page: 1, page_size: 20 }) : Promise.resolve(null), [classId, tab]);
  const reports = useResource(() => tab === "reports" ? api.studentReportCards() : Promise.resolve(null), [tab]);
  const [selectedReport, setSelectedReport] = useState(null);
  const reportCloseRef = useRef(null);
  const [visibleAttendance, setVisibleAttendance] = useState(10);
  const classItems = workspace.data?.items || EMPTY_ITEMS;
  const classById = useMemo(() => new Map(classItems.map((item) => [item.class_id, item])), [classItems]);
  const score = overview.data?.metrics?.academic_score_20;
  const reportItems = (reports.data?.items || []).filter((item) => !classId || item.class_id === classId);
  const attendanceItems = (attendance.data?.items || []).filter((item) => !classId || item.class_id === classId);
  function update(key, value) { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); next.delete("page"); setParams(next); }
  const progressState = overview.loading ? "loading" : overview.error ? "error" : "loaded";

  useEffect(() => {
    if (!selectedReport) return undefined;
    reportCloseRef.current?.focus();
    const closeOnEscape = (event) => { if (event.key === "Escape") setSelectedReport(null); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [selectedReport]);

  return <main className="student-progress-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مسیر یادگیری شما" title="پیشرفت من" description="نمره‌های منتشرشده، حضور در جلسه‌ها، کارنامه‌ها و گام‌های بعدی را در یک نمای شخصی دنبال کنید." />
    <div className="student-progress-controls"><label>کلاس<select aria-label="فیلتر کلاس پیشرفت" value={classId} onChange={(event) => update("class_id", event.target.value)}><option value="">همهٔ کلاس‌های پذیرفته‌شده</option>{classItems.map((item) => <option key={item.class_id} value={item.class_id}>{item.course_title} · {item.class_title}</option>)}</select></label>{classId && <button className="al-button al-button-secondary" type="button" onClick={() => update("class_id", "")}>پاک‌کردن کلاس</button>}</div>
    <nav className="student-progress-tabs" aria-label="بخش‌های پیشرفت من">{tabs.map(([id, label]) => <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => update("tab", id)}>{label}</button>)}</nav>

    {tab === "overview" && <section aria-label="خلاصهٔ پیشرفت">
      {progressState === "loading" && <Skeleton lines={4} label="در حال دریافت پیشرفت یادگیری" />}
      {progressState === "error" && <ErrorState title="خلاصهٔ پیشرفت دریافت نشد" description={overview.error} onRetry={overview.refresh} retrying={overview.loading} />}
      {progressState === "loaded" && <>
        <div className="student-progress-metrics">
          <StatCard label="کلاس‌های پذیرفته‌شده" value={nf.format(overview.data.metrics.class_count || 0)} icon={<AutoStoriesRounded />} note="بر اساس ثبت‌نام‌های فعال خودتان" />
          <StatCard label="میانگین نمرهٔ منتشرشده" value={score == null ? "—" : <ScoreValue value={score} />} icon={<GradeOutlined />} note={score == null ? "هنوز نمرهٔ قابل‌نمایشی منتشر نشده است" : `${nf.format(overview.data.metrics.graded_outcomes || 0)} نتیجهٔ ارزیابی‌شده`} tone="gold" />
          <StatCard label="حضور و تأخیر ثبت‌شده" value={nf.format((overview.data.metrics.attendance?.present || 0) + (overview.data.metrics.attendance?.late || 0))} icon={<EventAvailableOutlined />} note="ثبت‌نشده با غیبت یکی نیست" tone="success" />
          <StatCard label="کارهای آموزشی پیش‌رو" value={nf.format((overview.data.metrics.upcoming_assignments || 0) + (overview.data.metrics.upcoming_exams || 0))} icon={<FactCheckOutlined />} note={`${nf.format(overview.data.metrics.upcoming_assignments || 0)} تکلیف · ${nf.format(overview.data.metrics.upcoming_exams || 0)} آزمون`} tone="warning" />
        </div>
        {workspace.loading && <Skeleton lines={3} label="در حال دریافت کلاس‌ها" />}
      {workspace.error && <ErrorState title="فهرست کلاس‌ها بارگذاری نشد" description={workspace.error} onRetry={workspace.refresh} retrying={workspace.loading} />}
        {!workspace.loading && !workspace.error && <section className="student-progress-classes"><header><h2>پیشرفت به تفکیک کلاس</h2><Link to={`${ROOT}/student/classes`}>کلاس‌های من</Link></header>{overview.data.classes?.length ? <div className="student-progress-class-grid">{overview.data.classes.map((item) => <article key={item.class_id}><span>{classById.get(item.class_id)?.course_title || "دورهٔ آموزشی"}</span><h3>{item.class_title}</h3><div><strong>{item.academic_score_20 == null ? "—" : <ScoreValue value={item.academic_score_20} />}</strong><small>{item.grade_status === "graded" ? `${nf.format(item.graded_outcomes)} نتیجهٔ منتشرشده` : "هنوز نمرهٔ منتشرشده‌ای نیست"}</small></div><Link to={classHref(item.class_id, "gradebook")}>دیدن کارنامه و بازخورد</Link></article>)}</div> : <EmptyState title="کلاس پذیرفته‌شده‌ای برای پیشرفت ندارید" description="پس از پذیرفته‌شدن ثبت‌نام، خلاصهٔ آموزشی کلاس در اینجا دیده می‌شود." action={<Link className="al-button" to={`${ROOT}/student/discovery`}>کشف دوره‌ها</Link>} />}</section>}
        <section className="student-progress-next-actions"><h2>گام بعدی</h2><Link to={`${ROOT}/student/activities?view=actionable`}>بررسی تکلیف‌ها و آزمون‌های پیش‌رو</Link><Link to={`${ROOT}/student/schedule`}>دیدن برنامهٔ جلسه‌ها</Link></section>
      </>}
    </section>}

    {tab === "attendance" && <section className="student-progress-section"><h2>تاریخچهٔ حضور من</h2>{attendance.loading && <Skeleton lines={5} label="در حال دریافت سابقهٔ حضور" />}{attendance.error && <ErrorState title="تاریخچهٔ حضور دریافت نشد" description={attendance.error} onRetry={attendance.refresh} retrying={attendance.loading} />}{attendance.data && <><p className="student-progress-scope-note">خلاصهٔ وضعیت، همهٔ کلاس‌های پذیرفته‌شده را پوشش می‌دهد؛ فهرست جلسه‌ها با فیلتر کلاس محدود می‌شود.</p><div className="student-progress-attendance-summary">{["present", "late", "absent", "excused", "unrecorded"].map((key) => <StatCard key={key} label={attendanceLabels[key]} value={nf.format(attendance.data.summary?.[key] || 0)} note={key === "unrecorded" ? "جلسه بدون ثبت وضعیت؛ غیبت محسوب نمی‌شود" : undefined} />)}</div>{attendanceItems.length ? <div className="student-progress-record-list">{attendanceItems.slice(0, visibleAttendance).map((item) => <article key={item.session_id}><div><strong>{item.session_title}</strong><span>{classById.get(item.class_id)?.course_title || "کلاس آموزشی"} · {item.class_title}</span><time dateTime={item.starts_at}>{formatIsoDateTimePersian(item.starts_at)}</time></div><StatusBadge tone={item.attendance_status === "present" ? "success" : item.attendance_status === "absent" ? "danger" : item.attendance_status === "unrecorded" ? "neutral" : "warning"}>{attendanceLabels[item.attendance_status] || "نامشخص"}</StatusBadge><Link to={classHref(item.class_id, "attendance")}>فضای کلاس</Link></article>)}</div> : <EmptyState title="سابقهٔ حضوری برای این فیلتر نیست" description="فقط جلسه‌های غیرلغوشدهٔ کلاس‌های پذیرفته‌شدهٔ شما نمایش داده می‌شوند." />}{attendanceItems.length > visibleAttendance && <button className="al-button al-button-secondary" type="button" onClick={() => setVisibleAttendance((n) => n + 10)}>نمایش رکوردهای بیشتر</button>}</>}</section>}

    {tab === "results" && <section className="student-progress-section"><h2>نتیجه‌ها و بازخوردها</h2><p>فقط نتیجه‌های منتشرشده برای حساب شما در این فهرست‌اند. جزئیات بازخورد در فضای همان کلاس باز می‌شود.</p>{results.loading && <Skeleton lines={4} label="در حال دریافت نتیجه‌های منتشرشده" />}{results.error && <ErrorState title="نتیجه‌ها دریافت نشدند" description={results.error} onRetry={results.refresh} retrying={results.loading} />}{results.data && (results.data.items || []).length === 0 && <EmptyState title="نتیجهٔ منتشرشده‌ای ندارید" description="نمره و بازخورد پس از انتشار توسط مربی در این فهرست نمایش داده می‌شود." />}{results.data?.items?.length > 0 && <div className="student-progress-result-list">{results.data.items.map((item) => <article key={`${item.kind}:${item.activity_id}`}><div><StatusBadge tone="success">{item.kind === "exam" ? "نتیجهٔ آزمون منتشرشده" : "بازخورد تکلیف آماده"}</StatusBadge><h3>{item.title}</h3><p>{item.course_title} · {item.class_title}</p></div><Link className="al-button al-button-secondary" to={classHref(item.class_id, item.kind === "exam" ? "exams" : "assignments", item)}>دیدن نمره و بازخورد</Link></article>)}</div>}</section>}

    {tab === "reports" && <section className="student-progress-section"><h2>کارنامه‌های منتشرشده</h2><p>هر کارنامه، نسخهٔ ثابتی از نتیجه‌ها و ارزیابی‌های زمان انتشار است.</p>{reports.loading && <Skeleton lines={4} label="در حال دریافت کارنامه‌ها" />}{reports.error && <ErrorState title="کارنامه‌ها دریافت نشدند" description={reports.error} onRetry={reports.refresh} retrying={reports.loading} />}{reports.data && reportItems.length === 0 && <EmptyState title="کارنامهٔ منتشرشده‌ای ندارید" description="کارنامه پس از انتشار مربی در اینجا قرار می‌گیرد." />}{reportItems.length > 0 && <div className="student-progress-report-list">{reportItems.map((item) => <article key={item.id}><div><span>{classById.get(item.class_id)?.course_title || "دورهٔ آموزشی"} · {classById.get(item.class_id)?.class_title || "کلاس"}</span><h3>نسخهٔ {nf.format(item.version)}</h3><time dateTime={item.published_at}>{item.published_at ? formatIsoDateTimePersian(item.published_at) : "تاریخ انتشار ثبت نشده"}</time></div>{item.snapshot?.academic_score_20 == null ? <strong>نتیجهٔ توصیفی</strong> : <strong><ScoreValue value={item.snapshot.academic_score_20} label="نمرهٔ کلی" /></strong>}<button className="al-button al-button-secondary" type="button" onClick={() => setSelectedReport(item)}>مشاهدهٔ جزئیات</button></article>)}</div>}</section>}

    {selectedReport && <div className="student-progress-dialog-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="student-report-title" className="student-progress-dialog"><header><div><span>نسخهٔ منتشرشده</span><h2 id="student-report-title">کارنامهٔ {nf.format(selectedReport.version)}</h2></div><button ref={reportCloseRef} type="button" aria-label="بستن جزئیات کارنامه" onClick={() => setSelectedReport(null)}>×</button></header><div className="student-progress-report-detail">{reportSnapshotText(selectedReport)}</div><button className="al-button" type="button" onClick={() => setSelectedReport(null)}>بستن</button></section></div>}
  </main>;
}
