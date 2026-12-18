import { authenticatedRootFromPathname } from "../../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import AddRounded from "@mui/icons-material/AddRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import CoursePublicationPanel from "../../courses/CoursePublicationPanel";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./institutionCourses.css";

const api = createGreenfield07HttpApi();
const ROOT = authenticatedRootFromPathname(window.location.pathname);
const PAGE_SIZE = 12;
const fa = (value) => new Intl.NumberFormat("fa-IR").format(Number(value || 0));
const statusNames = { draft: "پیش‌نویس آموزشی", published: "فعال در مؤسسه" };

function safeError(error) {
  if (error?.status === 409) return "اطلاعات دوره هم‌زمان تغییر کرده است. وضعیت را تازه‌سازی کنید.";
  return greenfield07ErrorMessage(error);
}

export default function InstitutionCourses() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { institutionId, query = "" } = useInstitutionAdminContext() || {};
  const [items, setItems] = useState([]);
  const [course, setCourse] = useState(null);
  const [classes, setClasses] = useState([]);
  const [counts, setCounts] = useState({ total: 0, draft: 0, published: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [searchDraft, setSearchDraft] = useState(searchParams.get("search") || "");
  const [createOpen, setCreateOpen] = useState(searchParams.get("create") === "1");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const status = searchParams.get("status") || "";
  const sort = searchParams.get("sort") || "updated_at";
  const direction = searchParams.get("direction") || "desc";
  const searchQuery = searchParams.get("search") || "";
  const pageCount = Math.max(1, Math.ceil(counts.total / PAGE_SIZE));
  const listPath = `${ROOT}/courses`;
  const stableQuery = query || (location.search ? location.search : "");
  const updateParams = useCallback((updates, replace = false) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => value === "" || value == null ? next.delete(key) : next.set(key, String(value)));
    setSearchParams(next, { replace });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSuccess("");
    if (courseId) {
      Promise.all([api.adminCourse(institutionId, courseId), api.adminCourseClasses(institutionId, courseId)])
        .then(([value, response]) => { if (active) { setCourse(value); setClasses(response?.items || []); } })
        .catch((failure) => { if (active) setError(safeError(failure)); })
        .finally(() => { if (active) setLoading(false); });
    } else {
      const filters = { page, pageSize: PAGE_SIZE, status: status || undefined, search: searchQuery || undefined, sort, direction };
      Promise.all([
        api.adminCourses(institutionId, filters),
        api.adminCourses(institutionId, { page: 1, pageSize: 1, status: "draft" }),
        api.adminCourses(institutionId, { page: 1, pageSize: 1, status: "published" }),
      ]).then(([result, drafts, published]) => {
        if (!Array.isArray(result?.items) || !Number.isInteger(result?.total)) throw new Error("invalid course response");
        if (active) {
          setItems(result.items);
          setCounts({ total: result.total, draft: Number(drafts.total || 0), published: Number(published.total || 0) });
        }
      }).catch((failure) => { if (active) setError(safeError(failure)); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [institutionId, courseId, page, status, sort, direction, searchQuery, refresh]);

  useEffect(() => { setSearchDraft(searchParams.get("search") || ""); }, [searchParams]);
  useEffect(() => { setCreateOpen(searchParams.get("create") === "1"); }, [searchParams]);

  useEffect(() => {
    if (!courseId && !loading && page > pageCount) updateParams({ page: pageCount }, true);
  }, [courseId, loading, page, pageCount, updateParams]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const payload = { title: String(form.get("title") || ""), description: String(form.get("description") || "") };
    setBusy(true); setError(""); setSuccess("");
    try {
      if (courseId) {
        const updated = await api.adminUpdateCourse(institutionId, courseId, {
          ...payload, status: String(form.get("status")), expectedRevision: course.revision,
        });
        setCourse(updated); setSuccess("تغییرات دوره ذخیره شد.");
      } else {
        const created = await api.adminCreateCourse(institutionId, payload);
        navigate(`${listPath}/${encodeURIComponent(created.id)}${stableQuery}`, { replace: true });
      }
    } catch (failure) { setError(safeError(failure)); }
    finally { setBusy(false); }
  }

  const classSummary = useMemo(() => ({
    total: classes.length,
    registrations: classes.reduce((sum, item) => sum + Number(item.enrollment_count || 0), 0),
  }), [classes]);

  if (loading) return <main className="g08-courses-page" dir="rtl"><Skeleton lines={4} label="در حال دریافت دوره‌ها" /></main>;
  if (error && !courseId && !items.length) return <main className="g08-courses-page" dir="rtl"><ErrorState description={error} onRetry={() => setRefresh((value) => value + 1)} /></main>;
  if (courseId && !course && !error) return <main className="g08-courses-page" dir="rtl"><Skeleton lines={3} label="در حال دریافت دوره" /></main>;
  if (courseId && !course) return <main className="g08-courses-page" dir="rtl"><ErrorState description={error} /><Link to={`${listPath}${stableQuery}`}>بازگشت به دوره‌ها</Link></main>;

  return <main className="g08-courses-page" dir="rtl" lang="fa">
    {!courseId ? <>
      <PageHeader eyebrow="مدیریت آموزشی مؤسسه" title="دوره‌ها و کلاس‌ها" description="دوره‌های همین مؤسسه را جست‌وجو، برنامه‌ریزی و برای انتشار عمومی بررسی کنید."
        actions={<button className="al-button" type="button" onClick={() => { setCreateOpen((value) => !value); updateParams({ create: createOpen ? "" : "1" }, true); }}><AddRounded /> ایجاد دوره</button>} />
      <div className="g08-course-stats">
        <StatCard label="همهٔ دوره‌ها" value={fa(counts.total)} note="تعداد مطابق فیلتر فعلی" icon={<SchoolOutlined />} />
        <StatCard label="پیش‌نویس آموزشی" value={fa(counts.draft)} note="چرخهٔ داخلی مؤسسه" icon={<EventNoteRounded />} tone="gold" />
        <StatCard label="فعال در مؤسسه" value={fa(counts.published)} note="به‌تنهایی به معنی انتشار عمومی نیست" icon={<SchoolOutlined />} tone="positive" />
      </div>
      {createOpen && <form className="g08-course-form" onSubmit={submit}>
        <h2><AddRounded /> ایجاد دوره</h2>
        <label>عنوان دوره<input name="title" required maxLength="160" placeholder="برای نمونه: آموزش مقدماتی" /></label>
        <label>توضیحات داخلی<textarea name="description" maxLength="4000" rows="3" /></label>
        <p className="g08-course-hint">دورهٔ تازه به‌صورت پیش‌نویس آموزشی ایجاد می‌شود. انتشار عمومی نیازمند بررسی جداگانه است.</p>
        <div className="g08-course-form-actions"><button className="al-button al-button-secondary" type="button" onClick={() => { setCreateOpen(false); updateParams({ create: "" }, true); }}>انصراف</button><button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ایجاد پیش‌نویس"}</button></div>
      </form>}
      {error && <p className="g08-courses-alert" role="alert">{error}</p>}
      <section className="g08-course-directory">
        <form className="g08-course-search" onSubmit={(event) => { event.preventDefault(); updateParams({ search: searchDraft.trim(), page: 1 }); }}>
          <label htmlFor="course-search">جست‌وجوی عنوان دوره</label>
          <div><SearchRounded aria-hidden="true" /><input id="course-search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="عنوان دوره…" /><button className="al-button" type="submit">جست‌وجو</button></div>
        </form>
        <details className="g08-course-filters"><summary>فیلتر و مرتب‌سازی</summary><div className="g08-course-filter-grid">
          <label>چرخهٔ آموزشی<select value={status} onChange={(event) => updateParams({ status: event.target.value, page: 1 })}><option value="">همه</option><option value="draft">پیش‌نویس</option><option value="published">فعال در مؤسسه</option></select></label>
          <label>مرتب‌سازی بر اساس<select value={sort} onChange={(event) => updateParams({ sort: event.target.value, page: 1 })}><option value="updated_at">آخرین تغییر</option><option value="created_at">تاریخ ایجاد</option><option value="title">عنوان</option><option value="status">وضعیت آموزشی</option></select></label>
          <label>ترتیب<select value={direction} onChange={(event) => updateParams({ direction: event.target.value, page: 1 })}><option value="desc">نزولی</option><option value="asc">صعودی</option></select></label>
          <button className="al-button al-button-secondary" type="button" onClick={() => { setSearchDraft(""); setSearchParams(new URLSearchParams(searchParams.get("institution") ? { institution: searchParams.get("institution") } : {})); }}>پاک‌کردن فیلترها</button>
        </div></details>
        <div className="g08-course-list-heading"><h2>فهرست دوره‌ها</h2><span>{fa(counts.total)} نتیجه</span></div>
        {loading ? <Skeleton lines={5} label="در حال بارگذاری فهرست" /> : items.length === 0 ? <EmptyState title="دوره‌ای پیدا نشد" description="عبارت یا فیلتر دیگری را امتحان کنید." /> : <section className="g08-course-list" aria-label="فهرست دوره‌ها">
          {items.map((item) => <Link className="g08-course-row" key={item.id} to={`${listPath}/${encodeURIComponent(item.id)}${stableQuery}`}>
            <span className="g08-course-row-icon"><SchoolOutlined /></span><span className="g08-course-row-body"><strong>{item.title}</strong><small>{item.description || "بدون توضیحات داخلی"}</small></span>
            <StatusBadge tone={item.status === "published" ? "positive" : "neutral"}>{statusNames[item.status] || "نامشخص"}</StatusBadge>
            <span className="g08-course-revision">نسخه {fa(item.revision)}</span>
          </Link>)}
        </section>}
        <nav className="g08-course-pagination" aria-label="صفحه‌بندی دوره‌ها"><button className="al-button al-button-secondary" type="button" disabled={page <= 1} onClick={() => updateParams({ page: page - 1 })}>قبلی</button><span>صفحهٔ {fa(page)} از {fa(pageCount)}</span><button className="al-button al-button-secondary" type="button" disabled={page >= pageCount} onClick={() => updateParams({ page: page + 1 })}>بعدی</button></nav>
      </section>
    </> : <>
      <PageHeader eyebrow="جزئیات دورهٔ مؤسسه" title={course.title} description="چرخهٔ آموزشی داخلی و وضعیت بررسی انتشار عمومی مستقل از یکدیگر هستند."
        actions={<Link className="al-button al-button-secondary" to={`${listPath}${stableQuery}`}>بازگشت به دوره‌ها</Link>} />
      {error && <p className="g08-courses-alert" role="alert">{error}</p>}{success && <p className="g08-courses-success" role="status">{success}</p>}
      <div className="g08-course-stats g08-course-detail-stats">
        <StatCard label="وضعیت آموزشی" value={statusNames[course.status] || "نامشخص"} note={`نسخهٔ ${fa(course.revision)}`} icon={<SchoolOutlined />} />
        <StatCard label="کلاس‌های این دوره" value={fa(classSummary.total)} note="همهٔ وضعیت‌های کلاس" icon={<EventNoteRounded />} tone="gold" />
        <StatCard label="ثبت‌نام‌های پذیرفته‌شده" value={fa(classSummary.registrations)} note="مجموع ثبت‌نام‌ها، نه تعداد افراد یکتا" icon={<SchoolOutlined />} tone="positive" />
      </div>
      <section className="g08-course-class-section">
        <header><div><h2>کلاس‌های وابسته</h2><p>ظرفیت و ثبت‌نام هر کلاس از داده‌های فعلی سرور است.</p></div><Link className="al-button" to={`${listPath}/${encodeURIComponent(courseId)}/classes${stableQuery}`}><AddRounded /> مدیریت کلاس‌ها</Link></header>
        {!classes.length ? <EmptyState title="کلاسی برای این دوره ثبت نشده است" description="برای برنامه‌ریزی، یک کلاس ایجاد کنید." /> : <div className="g08-course-class-grid">{classes.map((item) => <Link key={item.id} className="g08-course-class-card" to={`${listPath}/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(item.id)}${stableQuery}`}>
          <div><strong>{item.title}</strong><StatusBadge tone={item.status === "scheduled" ? "positive" : item.status === "cancelled" ? "danger" : "neutral"}>{({ draft: "پیش‌نویس", scheduled: "برنامه‌ریزی‌شده", cancelled: "لغوشده" })[item.status] || "نامشخص"}</StatusBadge></div>
          <p>ظرفیت {fa(item.capacity)} · ثبت‌نام پذیرفته‌شده {fa(item.enrollment_count || 0)}</p>
          <div className="g08-class-capacity-meter" role="meter" aria-label={`ظرفیت استفاده‌شدهٔ ${item.title}`} aria-valuemin={0} aria-valuemax={item.capacity} aria-valuenow={Math.min(Number(item.enrollment_count || 0), Number(item.capacity || 0))}><span style={{ width: `${item.capacity ? Math.min(100, Number(item.enrollment_count || 0) / item.capacity * 100) : 0}%` }} /></div>
          <small>{item.assigned_teacher_account_id ? `مربی مسئول · ${item.assigned_teacher_account_id.slice(-8)}` : "مربی تعیین نشده"}</small>
        </Link>)}</div>}
      </section>
      <form className="g08-course-form g08-course-editor" onSubmit={submit}>
        <h2>ویرایش مشخصات دوره</h2>
        <label>عنوان دوره<input name="title" required maxLength="160" defaultValue={course.title} /></label>
        <label>توضیحات داخلی<textarea name="description" maxLength="4000" rows="5" defaultValue={course.description} /></label>
        <label>وضعیت چرخهٔ آموزشی<select name="status" defaultValue={course.status}><option value="draft">پیش‌نویس</option><option value="published">فعال در مؤسسه</option></select></label>
        <p className="g08-course-hint">این وضعیت فقط چرخهٔ آموزشی داخلی را تغییر می‌دهد؛ نمایش عمومی فقط پس از تأیید جداگانهٔ مدیر سامانه انجام می‌شود.</p>
        <div className="g08-course-form-actions"><button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</button></div>
      </form>
      <CoursePublicationPanel course={course} owner="admin" />
    </>}
  </main>;
}
