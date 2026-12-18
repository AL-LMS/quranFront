import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import AddRounded from "@mui/icons-material/AddRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import CoursePublicationPanel from "../courses/CoursePublicationPanel";
import { EmptyState, StatusBadge } from "../../design-system/adminComponents";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "../admin/greenfield08/institutionCourses.css";
import "./teacherCourses.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const fa = new Intl.NumberFormat("fa-IR");
const lifecycle = { draft: "پیش‌نویس", published: "منتشرشده برای بازبینی" };
const publication = { not_submitted: ["ارسال‌نشده", "neutral"], pending: ["در انتظار بررسی", "warning"], approved: ["تأییدشده", "positive"], rejected: ["نیازمند اصلاح", "danger"], revoked: ["لغوشده", "danger"] };
function safeError(error) {
  if (error?.status === 409) return "اطلاعات دوره هم‌زمان تغییر کرده است. صفحه را تازه‌سازی کنید.";
  return greenfield07ErrorMessage(error);
}

export default function TeacherCourses() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "";
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const pageSize = 12;

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSuccess(""); setCourse(null);
    const load = courseId ? api.teacherCourse(courseId).then((value) => { if (active) setCourse(value); })
      : api.teacherCourses({ page, pageSize, search, status: status || undefined, sort: "updated_at", direction: "desc" }).then((value) => {
        if (!Array.isArray(value?.items)) throw new Error("invalid course response");
        if (active) { setItems(value.items); setTotal(Number(value.total ?? value.items.length)); }
      });
    load.catch((failure) => { if (active) setError(safeError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId, page, search, status]);

  function updateFilter(key, value) {
    setSearchParams((current) => { const next = new URLSearchParams(current); value ? next.set(key, value) : next.delete(key); if (key !== "page") next.delete("page"); return next; }, { replace: true });
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const payload = { title: String(form.get("title") || ""), description: String(form.get("description") || "") };
    setBusy(true); setError(""); setSuccess("");
    try {
      if (courseId) {
        const updated = await api.teacherUpdateCourse(courseId, { ...payload, status: String(form.get("status")), expectedRevision: course.revision });
        setCourse(updated); setSuccess("تغییرات دوره ذخیره شد.");
      } else {
        const created = await api.teacherCreateCourse(payload);
        navigate(`${ROOT}/teacher/courses/${encodeURIComponent(created.id)}`, { replace: true });
      }
    } catch (failure) { setError(safeError(failure)); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت دوره‌ها…</p></main>;
  if (error && !courseId && !items.length) return <main className="g08-courses-page" dir="rtl"><p role="alert">{error}</p><button className="al-button al-button-secondary" type="button" onClick={() => setSearchParams(new URLSearchParams(searchParams))}>تلاش دوباره</button></main>;
  if (courseId && !course && !error) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت دوره…</p></main>;
  if (courseId && !course) return <main className="g08-courses-page" dir="rtl"><p className="g08-courses-alert" role="alert">{error}</p><Link to={`${ROOT}/teacher/courses`}>بازگشت به دوره‌ها</Link></main>;

  return <main className="g08-courses-page teacher-courses-page" dir="rtl" lang="fa">
    <header className="g08-courses-heading"><div><span className="g08-kicker">فضای یادگیری مربی</span><h1>{courseId ? "مدیریت دوره" : "دوره‌های من"}</h1>
      <p>{courseId ? "جزئیات، چرخهٔ آموزشی و درخواست انتشار عمومی این دوره." : "دوره‌های مستقلی که مالک آن‌ها هستید؛ دوره‌های مؤسسه‌ای در فهرست کلاس‌های واگذارشده قرار دارند."}</p></div>
      {!courseId && <span className="g08-course-count"><SchoolOutlined /> {fa.format(total)} دورهٔ مستقل</span>}</header>
    {error && <p className="g08-courses-alert" role="alert">{error}</p>}
    {success && <p className="g08-courses-success" role="status">{success}</p>}
    {!courseId && <>
      <button className="g08-course-submit teacher-create-course-trigger" type="button" onClick={() => setCreateOpen(true)}><AddRounded /> ایجاد دوره</button>
      {createOpen && <div className="al-dialog-layer"><button type="button" className="al-dialog-scrim" aria-label="بستن" onClick={() => setCreateOpen(false)} /><section className="al-confirm-dialog teacher-create-course-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-create-course-title"><form className="g08-course-form" onSubmit={submit}><header><h2 id="teacher-create-course-title"><AddRounded /> ایجاد دوره</h2><button className="learning-secondary" type="button" onClick={() => setCreateOpen(false)}>بستن</button></header>
        <label>عنوان دوره<input name="title" required maxLength="160" placeholder="برای نمونه: آموزش مقدماتی" /></label>
        <label>توضیحات<textarea name="description" maxLength="4000" rows="3" /></label>
        <p className="g08-course-hint">دورهٔ تازه به‌صورت پیش‌نویس و فقط برای حساب شما ذخیره می‌شود.</p>
        <button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ایجاد پیش‌نویس"}</button>
      </form></section></div>}
      <section className="teacher-course-directory" aria-label="فهرست دوره‌های من">
        <form className="teacher-course-filters" onSubmit={(event) => event.preventDefault()}><label>جست‌وجوی عنوان<input type="search" value={search} onChange={(event) => updateFilter("search", event.target.value)} placeholder="نام دوره" /></label><label>چرخهٔ آموزشی<select value={status} onChange={(event) => updateFilter("status", event.target.value)}><option value="">همهٔ وضعیت‌ها</option><option value="draft">پیش‌نویس</option><option value="published">منتشرشده برای بازبینی</option></select></label><span>{fa.format(total)} مورد</span></form>
        {!items.length ? <EmptyState title={total ? "دوره‌ای در این صفحه نیست" : "هنوز دوره‌ای ثبت نشده است"} description={total ? "عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." : "برای شروع، عنوان و توضیحات دوره را وارد کنید."} /> : <section className="g08-course-list">
          {items.map((item) => { const [publicationLabel, tone] = publication[item.publication_status] || ["نامشخص", "neutral"]; return <article className="teacher-course-card" key={item.id}>
            <Link className="g08-course-row" to={`${ROOT}/teacher/courses/${encodeURIComponent(item.id)}`}><span className="g08-course-row-icon"><SchoolOutlined /></span><span className="g08-course-row-body"><strong>{item.title}</strong><small>{item.description || "بدون توضیحات"}</small></span><StatusBadge tone={item.status === "published" ? "positive" : "neutral"}>چرخهٔ آموزشی: {lifecycle[item.status] || "نامشخص"}</StatusBadge><span className="g08-course-revision">نسخه {fa.format(item.revision)}</span></Link>
            <div className="teacher-course-publication-summary"><StatusBadge tone={tone}>انتشار عمومی: {publicationLabel}</StatusBadge>{item.publication_feedback && <small>{item.publication_feedback}</small>}<Link to={`${ROOT}/teacher/courses/${encodeURIComponent(item.id)}`}>جزئیات و درخواست انتشار</Link><Link to={`${ROOT}/teacher/courses/${encodeURIComponent(item.id)}/classes`}>کلاس‌های این دوره</Link></div>
          </article>; })}
        </section>}
        {Math.ceil(total / pageSize) > 1 && <nav className="teacher-course-pagination" aria-label="صفحه‌های دوره‌ها"><button type="button" className="al-button al-button-secondary" disabled={page <= 1} onClick={() => updateFilter("page", String(page - 1))}>پیشین</button><span>صفحهٔ {fa.format(page)} از {fa.format(Math.ceil(total / pageSize))}</span><button type="button" className="al-button al-button-secondary" disabled={page >= Math.ceil(total / pageSize)} onClick={() => updateFilter("page", String(page + 1))}>بعدی</button></nav>}
      </section>
    </>}
    {courseId && course && <section className="g08-course-editor-stack">
      <div className="g08-course-editor-top"><h2>{course.title}</h2><StatusBadge tone={course.status === "published" ? "positive" : "neutral"}>چرخهٔ آموزشی: {lifecycle[course.status] || "نامشخص"}</StatusBadge></div>
      <p className="teacher-course-detail-description">{course.description || "برای این دوره توضیحی ثبت نشده است."}</p>
      <Link className="g08-course-classes-link" to={`${ROOT}/teacher/courses/${encodeURIComponent(courseId)}/classes`}><EventNoteRounded /> مدیریت کلاس‌های این دوره</Link>
      <form className="g08-course-form g08-course-editor" onSubmit={submit}>
        <h3>ویرایش اطلاعات دوره</h3><label>عنوان دوره<input name="title" required maxLength="160" defaultValue={course.title} /></label>
        <label>توضیحات<textarea name="description" maxLength="4000" rows="5" defaultValue={course.description} /></label>
        <label>چرخهٔ آموزشی<select name="status" defaultValue={course.status}><option value="draft">پیش‌نویس</option><option value="published">منتشرشده برای بازبینی</option></select></label>
        <p className="g08-course-hint">چرخهٔ آموزشی با انتشار عمومی جداست. فقط پس از تأیید مدیر سامانه، محتوای مجاز دوره در کاتالوگ عمومی نمایش داده می‌شود.</p>
        <div className="g08-course-form-actions"><Link to={`${ROOT}/teacher/courses`}>بازگشت</Link><button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</button></div>
      </form>
      <CoursePublicationPanel course={course} owner="teacher" />
    </section>}
  </main>;
}
