import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AssignmentTurnedInOutlined from "@mui/icons-material/AssignmentTurnedInOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import QuizOutlined from "@mui/icons-material/QuizOutlined";
import PublishedWithChangesOutlined from "@mui/icons-material/PublishedWithChangesOutlined";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./teacherAssessmentCenter.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const numberFa = new Intl.NumberFormat("fa-IR");
const views = [
  ["queue", "صف بازبینی"], ["assignments", "تکلیف‌ها"], ["exams", "آزمون‌ها"], ["grading", "نمره و انتشار"],
];
const statusOptions = [
  ["all", "همهٔ وضعیت‌ها"], ["draft", "پیش‌نویس"], ["published", "منتشرشده"],
  ["needs_review", "نیازمند بازبینی"], ["reviewed", "بازبینی‌شده"], ["no_submissions", "بدون ارسال"], ["not_started", "بدون تلاش"], ["unreleased", "نتیجهٔ منتشرنشده"], ["released", "نتیجهٔ منتشرشده"],
];
const pageSize = 10;

function localizedStatus(row) {
  if (row.result_status === "needs_review") return ["در انتظار بازبینی", "warning"];
  if (row.result_status === "reviewed") return ["بازبینی تکلیف انجام‌شده", "positive"];
  if (row.result_status === "released") return ["نتیجه منتشرشده", "positive"];
  if (row.result_status === "unreleased") return ["نتیجه منتشرنشده", "warning"];
  if (row.result_status === "not_started") return ["بدون تلاش", "neutral"];
  if (row.result_status === "no_submissions") return ["هنوز پاسخی نرسیده", "neutral"];
  return row.lifecycle_status === "draft" ? ["پیش‌نویس", "neutral"] : ["منتشرشده", "positive"];
}

function workspaceLink(row) {
  const query = new URLSearchParams();
  query.set("tab", row.kind === "assignment" ? "assignments" : "exams");
  query.set(row.kind === "assignment" ? "assignment" : "exam", row.activity_id);
  if (row.kind === "assignment" && row.pending_submission_id) {
    query.set("submission", row.pending_submission_id);
    if (row.pending_attempt_number) query.set("attempt", String(row.pending_attempt_number));
  }
  if (row.kind === "exam" && row.pending_attempt_id) query.set("attempt", row.pending_attempt_id);
  return `${ROOT}/teacher/workspace/classes/${encodeURIComponent(row.class_id)}?${query}`;
}

function ActivityCard({ row }) {
  const assignment = row.kind === "assignment";
  const [label, tone] = localizedStatus(row);
  return <article className="teacher-assessment-card">
    <header className="teacher-assessment-card-heading">
      <span className="teacher-assessment-type-icon" aria-hidden="true">{assignment ? <AssignmentTurnedInOutlined /> : <QuizOutlined />}</span>
      <div><span className="teacher-assessment-context">{row.course_title} · {row.class_title}</span><h2>{row.title}</h2></div>
      <StatusBadge tone={tone}>{label}</StatusBadge>
    </header>
    <div className="teacher-assessment-ownership">
      <span>{row.owner_type === "institution" ? `کلاس واگذارشده${row.institution_name ? ` · ${row.institution_name}` : " از مؤسسه"}` : "کلاس مستقل مربی"}</span>
      {assignment ? <span>مهلت: {formatIsoDateTimePersian(row.due_at)}</span> : <span>شروع: {formatIsoDateTimePersian(row.opens_at)} · پایان: {formatIsoDateTimePersian(row.closes_at)}</span>}
    </div>
    <div className="teacher-assessment-metrics">
      {assignment ? <>
        <span><strong>{numberFa.format(row.submission_count || 0)}</strong> ارسال</span>
        <span><strong>{numberFa.format(row.attempt_count || 0)}</strong> تلاش</span>
        <span><strong>{numberFa.format(row.pending_review_count || 0)}</strong> نیازمند بازبینی</span>
        <span><strong>{numberFa.format(row.reviewed_count || 0)}</strong> بازبینی‌شده</span>
        <span><strong>{row.max_score}</strong> حداکثر نمره</span>
      </> : <>
        <span><strong>{numberFa.format(row.attempt_count || 0)}</strong> تلاش یکتا برای این آزمون</span>
        <span><strong>{numberFa.format(row.pending_review_count || 0)}</strong> تلاش نیازمند تصحیح</span>
        <span><strong>{numberFa.format(row.reviewed_count || 0)}</strong> تلاش تصحیح‌شده</span>
        <span><strong>{numberFa.format(row.question_count || 0)}</strong> پرسش</span>
        <span><strong>{row.results_published ? "منتشرشده" : "منتشرنشده"}</strong> وضعیت نتیجه</span>
      </>}
    </div>
    <footer><Link className="al-button al-button-secondary" to={workspaceLink(row)}>{row.pending_review_count > 0 ? "رفتن به بازبینی" : assignment ? "مدیریت تکلیف" : "مدیریت آزمون"}</Link><Link className="al-button al-button-secondary" to={`${ROOT}/teacher/workspace/classes/${encodeURIComponent(row.class_id)}?tab=${assignment ? "assignments" : "exams"}&create=1`}>{assignment ? "ساخت تکلیف در این کلاس" : "ساخت آزمون در این کلاس"}</Link></footer>
  </article>;
}

export default function TeacherAssessmentCenter() {
  const [params, setParams] = useSearchParams();
  const view = views.some(([key]) => key === params.get("view")) ? params.get("view") : "queue";
  const page = Math.max(1, Number(params.get("page") || 1));
  const search = params.get("search") || "";
  const ownership = ["all", "owned", "assigned"].includes(params.get("ownership")) ? params.get("ownership") : "all";
  const status = statusOptions.some(([key]) => key === params.get("status")) ? (params.get("status") || "all") : "all";
  const classId = params.get("class_id") || "";
  const [searchValue, setSearchValue] = useState(search);
  const [state, setState] = useState({ loading: true, error: "", data: null });
  useEffect(() => setSearchValue(search), [search]);
  const load = useCallback(async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try {
      const data = await api.teacherAssessmentCenter({ view, search, ownership, status, page, page_size: pageSize, class_id: classId });
      setState({ loading: false, error: "", data });
    } catch (error) { setState({ loading: false, error: greenfield07ErrorMessage(error), data: null }); }
  }, [view, search, ownership, status, page, classId]);
  useEffect(() => { load(); }, [load]);
  const data = state.data;
  const pages = Math.max(1, Math.ceil((data?.total || 0) / pageSize));
  const summary = data?.summary;
  const summaryScope = ownership === "owned" ? "کلاس‌های مستقل شما"
    : ownership === "assigned" ? "کلاس‌های واگذارشدهٔ مجاز شما" : "همهٔ کلاس‌های مجاز شما";
  const title = useMemo(() => views.find(([key]) => key === view)?.[1] || views[0][1], [view]);
  function update(next, resetPage = true) {
    const query = new URLSearchParams(params);
    Object.entries(next).forEach(([key, value]) => value === "" || value == null ? query.delete(key) : query.set(key, String(value)));
    if (resetPage && !Object.prototype.hasOwnProperty.call(next, "page")) query.delete("page");
    setParams(query);
  }
  function setView(next) { update({ view: next }); }
  function submitSearch(event) { event.preventDefault(); update({ search: searchValue.trim() }); }
  return <section className="teacher-assessment-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="آموزش و سنجش" title="مرکز ارزیابی" description="تکلیف‌ها، آزمون‌ها و بازبینی پاسخ‌ها در کلاس‌های مستقل و کلاس‌های واگذارشدهٔ فعلی شما." />
    {summary && <>
    <p className="teacher-assessment-summary-scope" role="note">
      خلاصه برای {summaryScope}{classId ? " · کلاس انتخاب‌شده" : ""}. نوع کلاس و کلاس انتخاب‌شده خلاصه را محدود می‌کنند؛ نمایش، جست‌وجو، وضعیت و صفحه فقط فهرست را تغییر می‌دهند.
    </p>
    <div className="teacher-assessment-summary">
      <StatCard label="تکلیف‌ها" value={numberFa.format(summary.assignment_count || 0)} icon={<AssignmentTurnedInOutlined />} note={`${numberFa.format(summary.draft_assignments || 0)} پیش‌نویس · ${numberFa.format(summary.published_assignments || 0)} منتشرشده`} />
      <StatCard label="آزمون‌ها" value={numberFa.format(summary.exam_count || 0)} icon={<QuizOutlined />} note={`${numberFa.format(summary.draft_exams || 0)} پیش‌نویس · ${numberFa.format(summary.published_exams || 0)} منتشرشده`} tone="gold" />
      <StatCard label="پاسخ تکلیف در انتظار بازبینی" value={numberFa.format(summary.pending_assignment_reviews || 0)} icon={<FactCheckOutlined />} note="آخرین تلاش‌های ارسال‌شده؛ نه همهٔ تلاش‌های تاریخی" tone="warning" />
      <StatCard label="تلاش آزمون در انتظار تصحیح" value={numberFa.format(summary.pending_exam_reviews || 0)} icon={<PublishedWithChangesOutlined />} note={`${numberFa.format(summary.released_exam_results || 0)} آزمون با نتیجهٔ منتشرشده`} tone="success" />
    </div></>}
    <nav className="teacher-assessment-tabs" aria-label="نمایش‌های مرکز ارزیابی">{views.map(([key, label]) => <button type="button" key={key} aria-current={view === key ? "page" : undefined} onClick={() => setView(key)}>{label}</button>)}</nav>
    <form className="teacher-assessment-search-form" onSubmit={submitSearch}>
      <label className="teacher-assessment-search">جست‌وجو<input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="عنوان تکلیف، آزمون، دوره یا کلاس" /></label>
      <button className="al-button" type="submit">جست‌وجو</button>
    </form>
    <details className="teacher-assessment-advanced" open={typeof window !== "undefined" && window.innerWidth > 700}>
      <summary>فیلترهای پیشرفته</summary>
      <div className="teacher-assessment-filter">
        <label>نوع کلاس<select value={ownership} onChange={(event) => update({ ownership: event.target.value })}><option value="all">همهٔ کلاس‌ها</option><option value="owned">کلاس مستقل</option><option value="assigned">کلاس واگذارشده</option></select></label>
        <label>وضعیت<select value={status} onChange={(event) => update({ status: event.target.value })}>{statusOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        {classId && <p className="teacher-assessment-class-filter">کلاس مشخص‌شده از پیوند بازبینی انتخاب شده است.</p>}
        {(search || ownership !== "all" || status !== "all" || classId) && <button className="al-button al-button-secondary" type="button" onClick={() => setParams(new URLSearchParams({ view }))}>پاک‌کردن فیلترها</button>}
      </div>
    </details>
    <header className="teacher-assessment-results-heading"><h2>{title}</h2><span>{numberFa.format(data?.total || 0)} مورد</span></header>
    {state.loading && <Skeleton lines={4} label="در حال دریافت فعالیت‌های ارزیابی" />}
    {!state.loading && state.error && <ErrorState title="مرکز ارزیابی در دسترس نیست" description={state.error} onRetry={load} />}
    {!state.loading && !state.error && data && !data.items.length && <EmptyState title={view === "queue" ? "موردی برای بازبینی ندارید" : "موردی یافت نشد"} description={view === "queue" ? "ارسال‌های جدید و تلاش‌های نیازمند تصحیح در اینجا نمایش داده می‌شوند." : "فیلترها را تغییر دهید یا فعالیت تازه‌ای در فضای کلاس بسازید."} />}
    {!state.loading && !state.error && data?.items?.length > 0 && <div className="teacher-assessment-list">{data.items.map((row) => <ActivityCard key={`${row.kind}:${row.activity_id}`} row={row} />)}</div>}
    {!state.loading && !state.error && data?.total > pageSize && <nav className="teacher-assessment-pagination" aria-label="صفحه‌های فعالیت‌ها"><button className="al-button al-button-secondary" disabled={page <= 1} onClick={() => update({ page: page - 1 }, false)}>قبلی</button><span>صفحهٔ {numberFa.format(page)} از {numberFa.format(pages)}</span><button className="al-button al-button-secondary" disabled={page >= pages} onClick={() => update({ page: page + 1 }, false)}>بعدی</button></nav>}
  </section>;
}
