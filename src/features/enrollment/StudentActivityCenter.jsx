import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./studentActivityCenter.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const PAGE_SIZE = 20;
const views = [
  ["actionable", "کارهای پیش‌رو"], ["assignments", "تکلیف‌ها"], ["exams", "آزمون‌ها"],
  ["completed", "فعالیت‌های پایان‌یافته"], ["released", "نتایج منتشرشده"],
];
const states = {
  available: ["آمادهٔ انجام", "warning"], upcoming: ["به‌زودی", "gold"], in_progress: ["در حال انجام", "warning"],
  needs_revision: ["نیازمند اصلاح", "danger"], submitted: ["ارسال‌شده · در انتظار بررسی", "neutral"],
  graded: ["بازخورد آماده", "positive"], released: ["نتیجه منتشرشده", "positive"],
  expired: ["مهلت گذشته", "danger"], unavailable: ["دیگر در دسترس نیست", "neutral"], closed: ["بسته‌شده", "neutral"],
};
const numberFa = new Intl.NumberFormat("fa-IR");

export default function StudentActivityCenter() {
  const [params, setParams] = useSearchParams();
  const view = views.some(([key]) => key === params.get("view")) ? params.get("view") : "actionable";
  const search = params.get("search") || "";
  const classId = params.get("class_id") || "";
  const pageValue = Number(params.get("page") || 1);
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 && pageValue <= 10000 ? pageValue : 1;
  const [searchValue, setSearchValue] = useState(search);
  const [classes, setClasses] = useState({ loading: true, items: [], error: "" });
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  useEffect(() => setSearchValue(search), [search]);
  useEffect(() => {
    let active = true;
    api.studentClasses({ limit: 36, offset: 0 }).then((data) => {
      if (active) setClasses({ loading: false, items: data.items || [], error: "" });
    }).catch((failure) => { if (active) setClasses({ loading: false, items: [], error: greenfield07ErrorMessage(failure) }); });
    return () => { active = false; };
  }, []);
  async function load() {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try { setState({ loading: false, data: await api.studentActivities({ view, search, class_id: classId, page, page_size: PAGE_SIZE }), error: "" }); }
    catch (failure) { setState({ loading: false, data: null, error: greenfield07ErrorMessage(failure) }); }
  }
  useEffect(() => { load(); // URL values define the request identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, search, classId, page]);
  function update(key, value) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }
  function submitSearch(event) { event.preventDefault(); update("search", searchValue.trim()); }
  const data = state.data;
  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;
  return <section className="student-activity-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="تمرین و سنجش یادگیری" title="تکلیف‌ها و آزمون‌ها" description="کارهای آموزشی و نتیجه‌هایی را دنبال کنید که در کلاس‌های پذیرفته‌شدهٔ شما در دسترس هستند." />
    <div className="student-activity-summary" aria-label="خلاصهٔ فعالیت‌ها">
      <article><span>تکلیف‌های آمادهٔ پاسخ یا اصلاح</span><strong>{data ? numberFa.format(data.summary?.actionable_assignments ?? 0) : "—"}</strong></article>
      <article><span>آزمون‌های پیش‌رو، در دسترس یا در حال انجام</span><strong>{data ? numberFa.format(data.summary?.actionable_exams ?? 0) : "—"}</strong></article>
      <article><span>نتیجه‌های منتشرشده</span><strong>{data ? numberFa.format(data.summary?.released_results ?? 0) : "—"}</strong></article>
    </div>
    <nav className="student-activity-tabs" aria-label="نمای فعالیت‌ها">{views.map(([key, label]) => <button key={key} type="button" aria-current={view === key ? "page" : undefined} onClick={() => update("view", key)}>{label}</button>)}</nav>
    <form className="student-activity-filters" onSubmit={submitSearch} role="search">
      <label>جست‌وجو<input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="عنوان تکلیف، آزمون، دوره یا کلاس" /></label>
      <label>کلاس<select value={classId} onChange={(event) => update("class_id", event.target.value)}><option value="">همهٔ کلاس‌های پذیرفته‌شده</option>{classes.items.map((item) => <option key={item.class_id} value={item.class_id}>{item.course_title} · {item.class_title}</option>)}</select></label>
      <button className="student-activity-search-button" type="submit">جست‌وجو</button>
      {(search || classId) && <button className="student-activity-reset" type="button" onClick={() => { setSearchValue(""); setParams(new URLSearchParams({ view })); }}>پاک‌کردن فیلترها</button>}
    </form>
    {classes.error && <p className="student-activity-note" role="alert">فهرست فیلتر کلاس دریافت نشد: {classes.error}</p>}
    {state.loading && <Skeleton lines={4} label="در حال دریافت فعالیت‌های آموزشی" />}
    {!state.loading && state.error && <ErrorState title="فعالیت‌ها دریافت نشدند" description={state.error} onRetry={load} />}
    {!state.loading && !state.error && data && (data.items || []).length === 0 && <EmptyState title={data.total ? "فعالیتی با این فیلتر پیدا نشد" : "فعالیتی در این بخش نیست"} description={data.total ? "عبارت جست‌وجو یا کلاس انتخاب‌شده را تغییر دهید." : "تکلیف‌ها و آزمون‌های منتشرشده در کلاس‌های شما پس از ثبت توسط مربی اینجا نمایش داده می‌شوند."} action={view !== "actionable" ? <button className="student-activity-reset" type="button" onClick={() => update("view", "actionable")}>دیدن کارهای پیش‌رو</button> : null} />}
    {!state.loading && !state.error && data && data.items.length > 0 && <>
      <p className="student-activity-count">{numberFa.format(data.total)} مورد · صفحهٔ {numberFa.format(page)}{totalPages ? ` از ${numberFa.format(totalPages)}` : ""}</p>
      <div className="student-activity-list">{data.items.map((item) => {
        const [label, tone] = states[item.state] || ["وضعیت نامشخص", "neutral"];
        const tab = item.kind === "assignment" ? "assignments" : "exams";
        const focusKey = item.kind === "assignment" ? "assignment" : "exam";
        const href = `${ROOT}/student/classes/${encodeURIComponent(item.class_id)}?tab=${tab}&${focusKey}=${encodeURIComponent(item.activity_id)}`;
        const deadline = item.kind === "assignment" ? item.due_at : item.closes_at;
        const action = item.state === "in_progress" ? "ادامهٔ آزمون"
          : item.state === "needs_revision" ? "اصلاح پاسخ"
            : item.state === "released" ? "دیدن نتیجه"
              : item.state === "graded" ? "دیدن بازخورد"
                : item.state === "submitted" ? "مشاهدهٔ پاسخ"
                  : item.state === "expired" || item.state === "unavailable" || item.state === "closed"
                    ? "مشاهدهٔ جزئیات"
                    : item.kind === "assignment" ? "دیدن تکلیف"
                      : item.state === "upcoming" ? "جزئیات آزمون" : "ورود به آزمون";
        return <article className="student-activity-card" key={`${item.kind}:${item.activity_id}`}>
          <div className="student-activity-card-icon" aria-hidden="true"><FactCheckOutlined /></div>
          <div className="student-activity-copy"><div className="student-activity-card-meta"><span>{item.kind === "assignment" ? "تکلیف" : "آزمون"}</span><StatusBadge tone={tone}>{label}</StatusBadge></div>
            <h2>{item.title}</h2><p>{item.course_title} · {item.class_title}</p>{item.instructions && <p className="student-activity-instructions">{item.instructions}</p>}
            <small>{item.kind === "assignment" ? `مهلت پاسخ: ${deadline ? formatIsoDateTimePersian(deadline) : "زمانی ثبت نشده"}` : `بازهٔ آزمون: ${item.opens_at ? formatIsoDateTimePersian(item.opens_at) : "—"} تا ${deadline ? formatIsoDateTimePersian(deadline) : "—"}`}{item.kind === "exam" && item.duration_minutes ? ` · ${numberFa.format(item.duration_minutes)} دقیقه` : ""}</small>
          </div>
          <Link className="student-activity-open" to={href}>{action}</Link>
        </article>;
      })}</div>
      {totalPages > 1 && <nav className="student-activity-pagination" aria-label="صفحه‌بندی فعالیت‌ها"><button type="button" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>صفحهٔ قبل</button><span>{numberFa.format(page)} از {numberFa.format(totalPages)}</span><button type="button" disabled={page >= totalPages} onClick={() => update("page", String(page + 1))}>صفحهٔ بعد</button></nav>}
    </>}
  </section>;
}
