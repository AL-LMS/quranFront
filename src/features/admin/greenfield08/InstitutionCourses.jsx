import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AddRounded from "@mui/icons-material/AddRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import CoursePublicationPanel from "../../courses/CoursePublicationPanel";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./institutionCourses.css";

const api = createGreenfield07HttpApi();
const ROOT = window.location.pathname.startsWith("/__integration/g08-admin")
  ? "/__integration/g08-admin" : "/__integration/g07-auth";

function safeError(error) {
  if (error?.status === 409) return "اطلاعات دوره هم‌زمان تغییر کرده است. صفحه را تازه‌سازی کنید.";
  return greenfield07ErrorMessage(error);
}

export default function InstitutionCourses() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { institutionId, query = "" } = useInstitutionAdminContext() || {};
  const [items, setItems] = useState([]);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSuccess("");
    const load = courseId ? api.adminCourse(institutionId, courseId).then(setCourse)
      : api.adminCourses(institutionId).then((result) => {
        if (!Array.isArray(result?.items)) throw new Error("invalid course response");
        setItems(result.items);
      });
    load.catch((failure) => { if (active) setError(safeError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [institutionId, courseId]);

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
        navigate(`${ROOT}/courses/${encodeURIComponent(created.id)}${query}`, { replace: true });
      }
    } catch (failure) { setError(safeError(failure)); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت دوره‌ها…</p></main>;
  if (error && !courseId && !items.length) return <main className="g08-courses-page" dir="rtl"><p role="alert">{error}</p></main>;
  if (courseId && !course && !error) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت دوره…</p></main>;

  if (courseId && !course) return <main className="g08-courses-page" dir="rtl"><p className="g08-courses-alert" role="alert">{error}</p><Link to={`${ROOT}/courses${query}`}>بازگشت به دوره‌ها</Link></main>;

  return <main className="g08-courses-page" dir="rtl">
    <header className="g08-courses-heading">
      <div><span className="g08-kicker">فضای یادگیری مؤسسه</span><h1>{courseId ? "ویرایش دوره" : "مدیریت دوره‌ها"}</h1>
        <p>{courseId ? "مشخصات و وضعیت دورهٔ مؤسسه را به‌روزرسانی کنید." : "دوره‌های همین مؤسسه را ایجاد و مدیریت کنید."}</p></div>
      {!courseId && <span className="g08-course-count"><SchoolOutlined /> {new Intl.NumberFormat("fa-IR").format(items.length)} دوره</span>}
    </header>
    {error && <p className="g08-courses-alert" role="alert">{error}</p>}
    {success && <p className="g08-courses-success" role="status">{success}</p>}
    {!courseId && <>
      <form className="g08-course-form" onSubmit={submit}>
        <h2><AddRounded /> ایجاد دوره</h2>
        <label>عنوان دوره<input name="title" required maxLength="160" placeholder="برای نمونه: آموزش مقدماتی" /></label>
        <label>توضیحات<textarea name="description" maxLength="4000" rows="3" /></label>
        <p className="g08-course-hint">دورهٔ تازه به‌صورت پیش‌نویس و فقط در همین مؤسسه ذخیره می‌شود.</p>
        <button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ایجاد پیش‌نویس"}</button>
      </form>
      <section className="g08-course-list" aria-label="فهرست دوره‌ها">
        {items.length === 0 ? <div className="g08-course-empty"><SchoolOutlined /><h2>هنوز دوره‌ای ثبت نشده است</h2><p>برای شروع، عنوان و توضیحات دوره را وارد کنید.</p></div> : items.map((item) => <Link className="g08-course-row" key={item.id} to={`${ROOT}/courses/${encodeURIComponent(item.id)}${query}`}>
          <span className="g08-course-row-icon"><SchoolOutlined /></span><span className="g08-course-row-body"><strong>{item.title}</strong><small>{item.description || "بدون توضیحات"}</small></span>
          <span className={`g08-course-status g08-course-status-${item.status}`}>{item.status === "published" ? "منتشرشده در مؤسسه" : "پیش‌نویس"}</span>
          <span className="g08-course-revision">نسخه {new Intl.NumberFormat("fa-IR").format(item.revision)}</span>
        </Link>)}
      </section>
    </>}
    {courseId && course && <section className="g08-course-editor-stack">
      <div className="g08-course-editor-top"><h2>{course.title}</h2><span className={`g08-course-status g08-course-status-${course.status}`}>{course.status === "published" ? "منتشرشده در مؤسسه" : "پیش‌نویس"}</span></div>
      <Link className="g08-course-classes-link" to={`${ROOT}/courses/${encodeURIComponent(courseId)}/classes${query}`}><EventNoteRounded /> مدیریت کلاس‌های این دوره</Link>
      <form className="g08-course-form g08-course-editor" onSubmit={submit}>
      <label>عنوان دوره<input name="title" required maxLength="160" defaultValue={course.title} /></label>
      <label>توضیحات<textarea name="description" maxLength="4000" rows="5" defaultValue={course.description} /></label>
      <label>وضعیت دوره<select name="status" defaultValue={course.status}><option value="draft">پیش‌نویس</option><option value="published">منتشرشده در مؤسسه</option></select></label>
      <p className="g08-course-hint">انتشار در این بخش فقط وضعیت دوره را در مؤسسه تغییر می‌دهد و آن را به فهرست عمومی یا ثبت‌نام متصل نمی‌کند.</p>
      <div className="g08-course-form-actions"><Link to={`${ROOT}/courses${query}`}>بازگشت</Link><button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</button></div>
      </form>
      <CoursePublicationPanel course={course} owner="admin" />
    </section>}
  </main>;
}
