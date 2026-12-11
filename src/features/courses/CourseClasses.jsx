import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AddRounded from "@mui/icons-material/AddRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import { useInstitutionAdminContext } from "../admin/greenfield08/InstitutionAdminLayout";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "../admin/greenfield08/institutionCourses.css";
import "./courseClasses.css";

const api = createGreenfield07HttpApi();
const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const blank = () => ({ title: "", capacity: "", start_date: "", end_date: "", status: "draft", assigned_teacher_account_id: "" });
const message = (error) => error?.code === "class_capacity_below_enrollment_count"
  ? "ظرفیت کلاس نمی‌تواند کمتر از تعداد قرآن‌آموزان پذیرفته‌شده باشد."
  : error?.status === 409 ? "اطلاعات کلاس هم‌زمان تغییر کرده است. صفحه را تازه‌سازی کنید." : greenfield07ErrorMessage(error);

export default function CourseClasses({ owner = "institution" }) {
  const { courseId, classId } = useParams();
  const navigate = useNavigate();
  const context = useInstitutionAdminContext() || {};
  const institutionId = owner === "institution" ? context.institutionId : null;
  const query = owner === "institution" ? context.query || "" : "";
  const [items, setItems] = useState([]);
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(blank);
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [enrollmentRequests, setEnrollmentRequests] = useState([]);
  const [roster, setRoster] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setNotice(""); setDetail(null);
    (async () => {
      try {
        if (owner === "teacher") {
          const courseResponse = await api.teacherCourses();
          const courseRows = Array.isArray(courseResponse?.items) ? courseResponse.items : [];
          if (active) setCourses(courseRows);
          if (!courseId) {
            const response = await api.teacherClasses();
            if (active) setItems(response.items || []);
          } else if (classId) {
            const [value, requestResponse, rosterResponse] = await Promise.all([
              api.teacherCourseClass(courseId, classId), api.classEnrollmentRequests(classId), api.classStudents(classId),
            ]);
            if (active) { setDetail(value); setForm(value); setSchedule(value.weekly_schedule || []); setEnrollmentRequests(requestResponse.items || []); setRoster(rosterResponse.items || []); }
          } else {
            const response = await api.teacherCourseClasses(courseId);
            if (active) setItems(response.items || []);
          }
        } else if (institutionId && courseId) {
          const responses = await Promise.all([
            classId ? api.adminCourseClass(institutionId, courseId, classId) : api.adminCourseClasses(institutionId, courseId),
            api.adminScopedMembers(institutionId, { role: "teacher", status: "active", page: 1, pageSize: 100 }),
            api.adminCourse(institutionId, courseId),
            ...(classId ? [api.classEnrollmentRequests(classId), api.classStudents(classId)] : []),
          ]);
          const memberRows = Array.isArray(responses[1]?.items) ? responses[1].items : [];
          if (active) { setTeachers(memberRows); setCourses([responses[2]]); }
          if (classId) {
            if (active) { setDetail(responses[0]); setForm(responses[0]); setSchedule(responses[0].weekly_schedule || []); setEnrollmentRequests(responses[3]?.items || []); setRoster(responses[4]?.items || []); }
          } else if (active) setItems(responses[0]?.items || []);
        }
      } catch (failure) { if (active) setError(message(failure)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [owner, institutionId, courseId, classId]);

  const courseTitles = useMemo(() => new Map(courses.map((course) => [course.id, course.title])), [courses]);
  const detailPath = (row) => owner === "teacher"
    ? `${ROOT}/teacher/courses/${encodeURIComponent(row.course_id)}/classes/${encodeURIComponent(row.id)}`
    : `${ROOT}/courses/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(row.id)}${query}`;

  function addScheduleEntry() {
    const used = new Set(schedule.map((entry) => entry.day_of_week));
    const day = DAYS.findIndex((_, index) => !used.has(index));
    if (day < 0) return;
    setSchedule((value) => [...value, { day_of_week: day, starts_at: "09:00", ends_at: "10:00" }].sort((a, b) => a.day_of_week - b.day_of_week));
  }
  function patchSchedule(index, key, value) {
    setSchedule((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: key === "day_of_week" ? Number(value) : value } : row));
  }
  function patchForm(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    const payload = {
      title: form.title,
      capacity: Number(form.capacity),
      start_date: form.start_date,
      end_date: form.end_date,
      weekly_schedule: schedule,
      status: form.status || "draft",
    };
    if (owner === "institution") payload.assigned_teacher_account_id = form.assigned_teacher_account_id || null;
    try {
      let saved;
      if (classId) {
        saved = owner === "teacher"
          ? await api.teacherUpdateClass(courseId, classId, { ...payload, expectedRevision: detail.revision })
          : await api.adminUpdateClass(institutionId, courseId, classId, { ...payload, expectedRevision: detail.revision });
        setDetail(saved); setForm(saved); setSchedule(saved.weekly_schedule || []); setNotice("تغییرات کلاس ذخیره شد.");
      } else {
        saved = owner === "teacher"
          ? await api.teacherCreateClass(courseId, payload)
          : await api.adminCreateClass(institutionId, courseId, payload);
        navigate(detailPath(saved), { replace: true });
      }
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  async function reviewEnrollment(requestId, decision) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api.reviewEnrollmentRequest(requestId, decision,
        decision === "reject" ? "درخواست با ظرفیت یا برنامهٔ کلاس تطبیق ندارد" : null);
      const [requests, students] = await Promise.all([api.classEnrollmentRequests(classId), api.classStudents(classId)]);
      setEnrollmentRequests(requests.items || []); setRoster(students.items || []);
      setNotice(decision === "approve" ? "درخواست پذیرفته شد و به فهرست قرآن‌آموزان اضافه شد." : "درخواست رد شد.");
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت کلاس‌ها…</p></main>;
  if (error && !items.length && !detail) return <main className="g08-courses-page" dir="rtl"><p role="alert" className="g08-courses-alert">{error}</p></main>;
  if (classId && !detail) return <main className="g08-courses-page" dir="rtl"><p role="alert" className="g08-courses-alert">{error || "کلاس پیدا نشد."}</p></main>;

  return <main className="g08-courses-page" dir="rtl" lang="fa">
    <header className="g08-courses-heading"><div><span className="g08-kicker">{owner === "teacher" ? "فضای یادگیری مربی" : "فضای یادگیری مؤسسه"}</span>
      <h1>{classId ? "ویرایش کلاس" : owner === "teacher" && !courseId ? "کلاس‌های من" : "مدیریت کلاس‌ها"}</h1>
      <p>{courseId ? (courseTitles.get(courseId) || "کلاس‌های دورهٔ انتخاب‌شده") : "کلاس‌های دوره‌های تحت مالکیت شما"}</p></div>
      {!classId && <span className="g08-course-count"><SchoolOutlined /> {new Intl.NumberFormat("fa-IR").format(items.length)} کلاس</span>}
    </header>
    {error && <p className="g08-courses-alert" role="alert">{error}</p>}
    {notice && <p className="g08-courses-success" role="status">{notice}</p>}
    {owner === "teacher" && !courseId && <section className="g08-course-form g08-class-course-picker">
      <label>دوره برای ایجاد کلاس<select value="" onChange={(event) => event.target.value && navigate(`${ROOT}/teacher/courses/${encodeURIComponent(event.target.value)}/classes`)}>
        <option value="">انتخاب دورهٔ خود</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
      </select></label>
    </section>}
    {!classId && <section className="g08-course-list" aria-label="فهرست کلاس‌ها">
      {items.length === 0 ? <div className="g08-course-empty"><SchoolOutlined /><h2>هنوز کلاسی ثبت نشده است</h2><p>{owner === "teacher" && !courseId ? "برای ایجاد کلاس، ابتدا یکی از دوره‌های خود را انتخاب کنید." : "برای شروع، مشخصات کلاس را وارد کنید."}</p></div> : items.map((row) => <Link className="g08-course-row" key={row.id} to={detailPath(row)}>
        <span className="g08-course-row-icon"><SchoolOutlined /></span><span className="g08-course-row-body"><strong>{row.title}</strong><small>{courseTitles.get(row.course_id) || `ظرفیت ${new Intl.NumberFormat("fa-IR").format(row.capacity)} نفر · ${new Intl.DateTimeFormat("fa-IR").format(new Date(`${row.start_date}T00:00:00`))}`}</small></span>
        <span className={`g08-course-status g08-course-status-${row.status}`}>{row.status === "scheduled" ? "برنامه‌ریزی‌شده" : row.status === "cancelled" ? "لغوشده" : "پیش‌نویس"}</span>
        <span className="g08-course-revision">ظرفیت {new Intl.NumberFormat("fa-IR").format(row.capacity)}</span>
      </Link>)}
    </section>}
    {(!courseId && owner === "institution") && <p className="g08-unavailable-note">برای مدیریت کلاس، از صفحهٔ یکی از دوره‌های مؤسسه وارد شوید.</p>}
    {courseId && <form className="g08-course-form g08-class-form" onSubmit={submit}>
      <h2><AddRounded /> {classId ? "مشخصات کلاس" : "ایجاد کلاس"}</h2>
      <label>عنوان کلاس<input required maxLength="160" value={form.title || ""} onChange={(event) => patchForm("title", event.target.value)} /></label>
      <label>ظرفیت<input type="number" min="1" max="500" required value={form.capacity ?? ""} onChange={(event) => patchForm("capacity", event.target.value)} /></label>
      <div className="g08-class-date-grid"><label>تاریخ شروع<input type="date" required value={form.start_date || ""} onChange={(event) => patchForm("start_date", event.target.value)} /></label>
        <label>تاریخ پایان<input type="date" required value={form.end_date || ""} onChange={(event) => patchForm("end_date", event.target.value)} /></label></div>
      {owner === "institution" && <label>مربی مسئول<select value={form.assigned_teacher_account_id || ""} onChange={(event) => patchForm("assigned_teacher_account_id", event.target.value)}>
        <option value="">بدون مربی تعیین‌شده</option>{teachers.map((teacher, index) => <option key={teacher.account_id} value={teacher.account_id}>مربی عضو {new Intl.NumberFormat("fa-IR").format(index + 1)}</option>)}
      </select><small>فقط حساب مربی تأییدشده با عضویت و وابستگی فعال قابل انتخاب است.</small></label>}
      <fieldset className="g08-weekly-schedule"><legend>برنامهٔ هفتگی</legend>
        {schedule.map((entry, index) => <div className="g08-weekly-row" key={`${entry.day_of_week}-${index}`}>
          <label><span>روز</span><select value={entry.day_of_week} onChange={(event) => patchSchedule(index, "day_of_week", event.target.value)}>
            {DAYS.map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}
          </select></label>
          <label><span>از ساعت</span><input type="time" required value={entry.starts_at} onChange={(event) => patchSchedule(index, "starts_at", event.target.value)} /></label>
          <label><span>تا ساعت</span><input type="time" required value={entry.ends_at} onChange={(event) => patchSchedule(index, "ends_at", event.target.value)} /></label>
          <button type="button" className="g08-schedule-remove" onClick={() => setSchedule((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}>حذف روز</button>
        </div>)}
        <button type="button" className="g08-schedule-add" disabled={schedule.length >= 7} onClick={addScheduleEntry}>افزودن روز</button>
      </fieldset>
      {classId && <label>وضعیت کلاس<select value={form.status || "draft"} onChange={(event) => patchForm("status", event.target.value)}><option value="draft">پیش‌نویس</option><option value="scheduled">برنامه‌ریزی‌شده</option><option value="cancelled">لغوشده</option></select></label>}
      {error && <p role="alert" className="g08-courses-alert">{error}</p>}
      <p className="g08-course-hint">ثبت‌نام فراگیران، محتوای آموزشی و برگزاری جلسه در این نسخه فعال نیست.</p>
      <div className="g08-course-form-actions"><Link to={owner === "teacher" ? `${ROOT}/teacher/courses/${encodeURIComponent(courseId)}/classes` : `${ROOT}/courses/${encodeURIComponent(courseId)}/classes${query}`}>بازگشت به کلاس‌ها</Link>
        <button type="submit" disabled={busy || schedule.length === 0}>{busy ? "در حال ذخیره…" : classId ? "ذخیره تغییرات" : "ایجاد کلاس"}</button></div>
    </form>}
    {classId && detail && <section className="g08-course-form enrollment-owner-panel" aria-label="مدیریت ثبت‌نام کلاس">
      <h2>درخواست‌های ثبت‌نام</h2>
      {!enrollmentRequests.length ? <p>درخواستی برای این کلاس ثبت نشده است.</p> : enrollmentRequests.map((item) => <article className="enrollment-owner-row" key={item.id}>
        <span><strong>قرآن‌آموز</strong><small>{item.student_account_id}</small></span><span className={`g08-course-status g08-course-status-${item.status}`}>{{ pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" }[item.status]}</span>
        {item.status === "pending" && <div><button type="button" className="g08-course-submit" disabled={busy} onClick={() => reviewEnrollment(item.id, "approve")}>پذیرش</button><button type="button" className="g08-course-submit enrollment-reject" disabled={busy} onClick={() => reviewEnrollment(item.id, "reject")}>رد درخواست</button></div>}
      </article>)}
      <h2>فهرست قرآن‌آموزان · {new Intl.NumberFormat("fa-IR").format(roster.length)}</h2>
      {!roster.length ? <p>هنوز قرآن‌آموز پذیرفته‌شده‌ای در این کلاس نیست.</p> : roster.map((item) => <div className="enrollment-owner-row" key={item.enrollment_id}><strong>قرآن‌آموز</strong><small>{item.student_account_id}</small></div>)}
    </section>}
  </main>;
}
