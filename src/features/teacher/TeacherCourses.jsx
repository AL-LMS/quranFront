import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AddRounded from "@mui/icons-material/AddRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import CoursePublicationPanel from "../courses/CoursePublicationPanel";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "../admin/greenfield08/institutionCourses.css";
import "./teacherCourses.css";

const api = createGreenfield07HttpApi();
const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";

function safeError(error) {
  if (error?.status === 409) return "اطلاعات دوره هم‌زمان تغییر کرده است. صفحه را تازه‌سازی کنید.";
  return greenfield07ErrorMessage(error);
}

export default function TeacherCourses() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSuccess(""); setCourse(null);
    const load = courseId ? api.teacherCourse(courseId).then((value) => { if (active) setCourse(value); })
      : api.teacherCourses().then((value) => {
        if (!Array.isArray(value?.items)) throw new Error("invalid course response");
        if (active) setItems(value.items);
      });
    load.catch((failure) => { if (active) setError(safeError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId]);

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
  if (error && !courseId && !items.length) return <main className="g08-courses-page" dir="rtl"><p role="alert">{error}</p></main>;
  if (courseId && !course && !error) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت دوره…</p></main>;
  if (courseId && !course) return <main className="g08-courses-page" dir="rtl"><p className="g08-courses-alert" role="alert">{error}</p><Link to={`${ROOT}/teacher/courses`}>بازگشت به دوره‌ها</Link></main>;

  return <main className="g08-courses-page" dir="rtl">
    <header className="g08-courses-heading"><div><span className="g08-kicker">فضای یادگیری مربی</span><h1>{courseId ? "ویرایش دوره" : "دوره‌های من"}</h1>
      <p>{courseId ? "مشخصات دورهٔ خود را به‌روزرسانی کنید." : "فقط دوره‌هایی را می‌بینید و ویرایش می‌کنید که مالک آن‌ها هستید."}</p></div>
      {!courseId && <span className="g08-course-count"><SchoolOutlined /> {new Intl.NumberFormat("fa-IR").format(items.length)} دوره</span>}</header>
    {error && <p className="g08-courses-alert" role="alert">{error}</p>}
    {success && <p className="g08-courses-success" role="status">{success}</p>}
    {!courseId && <>
      <form className="g08-course-form" onSubmit={submit}><h2><AddRounded /> ایجاد دوره</h2>
        <label>عنوان دوره<input name="title" required maxLength="160" placeholder="برای نمونه: آموزش مقدماتی" /></label>
        <label>توضیحات<textarea name="description" maxLength="4000" rows="3" /></label>
        <p className="g08-course-hint">دورهٔ تازه به‌صورت پیش‌نویس و فقط برای حساب شما ذخیره می‌شود.</p>
        <button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ایجاد پیش‌نویس"}</button>
      </form>
      <section className="g08-course-list" aria-label="فهرست دوره‌های من">
        {items.length === 0 ? <div className="g08-course-empty"><SchoolOutlined /><h2>هنوز دوره‌ای ثبت نشده است</h2><p>برای شروع، عنوان و توضیحات دوره را وارد کنید.</p></div> : items.map((item) => <Link className="g08-course-row" key={item.id} to={`${ROOT}/teacher/courses/${encodeURIComponent(item.id)}`}>
          <span className="g08-course-row-icon"><SchoolOutlined /></span><span className="g08-course-row-body"><strong>{item.title}</strong><small>{item.description || "بدون توضیحات"}</small></span>
          <span className={`g08-course-status g08-course-status-${item.status}`}>{item.status === "published" ? "آماده برای کاتالوگ آینده" : "پیش‌نویس"}</span>
          <span className="g08-course-revision">نسخه {new Intl.NumberFormat("fa-IR").format(item.revision)}</span>
        </Link>)}
      </section>
    </>}
    {courseId && course && <section className="g08-course-editor-stack">
      <div className="g08-course-editor-top"><h2>{course.title}</h2><span className={`g08-course-status g08-course-status-${course.status}`}>{course.status === "published" ? "آماده برای کاتالوگ آینده" : "پیش‌نویس"}</span></div>
      <Link className="g08-course-classes-link" to={`${ROOT}/teacher/courses/${encodeURIComponent(courseId)}/classes`}><EventNoteRounded /> مدیریت کلاس‌های این دوره</Link>
      <form className="g08-course-form g08-course-editor" onSubmit={submit}>
      <label>عنوان دوره<input name="title" required maxLength="160" defaultValue={course.title} /></label>
      <label>توضیحات<textarea name="description" maxLength="4000" rows="5" defaultValue={course.description} /></label>
      <label>وضعیت دوره<select name="status" defaultValue={course.status}><option value="draft">پیش‌نویس</option><option value="published">آماده برای کاتالوگ آینده</option></select></label>
      <p className="g08-course-hint">برای نمایش عمومی، دورهٔ منتشرشده را برای بررسی مدیر سامانه بفرستید. نمایش عمومی پس از تأیید انجام می‌شود.</p>
      <div className="g08-course-form-actions"><Link to={`${ROOT}/teacher/courses`}>بازگشت</Link><button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</button></div>
      </form>
      <CoursePublicationPanel course={course} owner="teacher" />
    </section>}
  </main>;
}
