import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import AddRounded from "@mui/icons-material/AddRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import SearchRounded from "@mui/icons-material/SearchRounded";
import DatePicker from "@hassanmojab/react-modern-calendar-datepicker";
import { EmptyState, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDatePersian, formatIsoDateTimePersian, isoDateToJalaliDay, jalaliDayToIsoDate } from "../analytics/jalaliDateRange";
import "@hassanmojab/react-modern-calendar-datepicker/lib/DatePicker.css";
import { useInstitutionAdminContext } from "../admin/greenfield08/InstitutionAdminLayout";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "../admin/greenfield08/institutionCourses.css";
import "./courseClasses.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const WEEKDAY_INDEX = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };
const WORKSPACE_TABS = [
  ["overview", "نمای کلی"], ["settings", "تنظیمات کلاس"], ["sessions", "جلسه‌ها"],
  ["attendance", "حضور و غیاب"], ["materials", "محتوا"], ["assignments", "تکلیف‌ها"],
  ["exams", "آزمون‌ها"], ["gradebook", "کارنامه"], ["progress", "پیشرفت یادگیری"],
  ["enrollments", "درخواست‌ها"], ["roster", "فهرست قرآن‌آموزان"],
];
const CLASS_STATUS = { draft: "پیش‌نویس", scheduled: "برنامه‌ریزی‌شده", cancelled: "لغوشده", completed: "پایان‌یافته" };
const MATERIAL_KIND = { text: "متن", link: "پیوند", audio: "صوت", video: "ویدیو", pdf: "PDF", image: "تصویر" };
const formatNumber = (value) => Number.isFinite(Number(value)) ? new Intl.NumberFormat("fa-IR").format(Number(value)) : "—";
const formatDecimal = (value) => Number.isFinite(Number(value)) ? new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 }).format(Number(value)) : "—";
const formatTehran = (value) => formatIsoDateTimePersian(value);
const formatFaDigits = (value) => String(value).replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
const normalizeWeeklySchedule = (schedule) => (Array.isArray(schedule) ? schedule : []).map((entry) => ({
  day_of_week: Number.isInteger(entry.day_of_week) ? entry.day_of_week : WEEKDAY_INDEX[String(entry.day || "").toLowerCase()],
  starts_at: entry.starts_at || entry.start,
  ends_at: entry.ends_at || entry.end,
})).filter((entry) => Number.isInteger(entry.day_of_week) && DAYS[entry.day_of_week] &&
  typeof entry.starts_at === "string" && /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(entry.starts_at) &&
  typeof entry.ends_at === "string" && /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(entry.ends_at));
const formatWeeklySchedule = (schedule) => {
  const rows = normalizeWeeklySchedule(schedule).sort((a, b) => a.day_of_week - b.day_of_week);
  if (!rows.length) return schedule?.length ? "برنامهٔ هفتگی ثبت‌شده قابل نمایش نیست." : "برنامه‌ای برای این کلاس ثبت نشده است.";
  return rows.map((entry) => `${DAYS[entry.day_of_week]}، ${formatFaDigits(entry.starts_at.slice(0, 5))} تا ${formatFaDigits(entry.ends_at.slice(0, 5))}`).join(" · ");
};
const blank = () => ({ title: "", capacity: "", start_date: "", end_date: "", status: "draft", assigned_teacher_account_id: "" });
const message = (error) => error?.code === "class_capacity_below_enrollment_count"
  ? "ظرفیت کلاس نمی‌تواند کمتر از تعداد قرآن‌آموزان پذیرفته‌شده باشد."
  : error?.status === 409 ? "اطلاعات کلاس هم‌زمان تغییر کرده است. صفحه را تازه‌سازی کنید." : greenfield07ErrorMessage(error);

export default function CourseClasses({ owner = "institution" }) {
  const { courseId, classId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const context = useInstitutionAdminContext() || {};
  const institutionId = owner === "institution" ? context.institutionId : null;
  const query = owner === "institution" ? context.query || "" : "";
  const [items, setItems] = useState([]);
  const [classTotal, setClassTotal] = useState(0);
  const [courses, setCourses] = useState([]);
  const [courseTotal, setCourseTotal] = useState(0);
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
  const [teacherSearch, setTeacherSearch] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [workspaceData, setWorkspaceData] = useState(null);
  const [learningAnalytics, setLearningAnalytics] = useState(null);
  const requestedWorkspaceTab = searchParams.get("workspace") || "overview";
  const workspaceTab = WORKSPACE_TABS.some(([value]) => value === requestedWorkspaceTab) ? requestedWorkspaceTab : "overview";
  const classSearch = searchParams.get("class_search") || "";
  const classStatus = searchParams.get("class_status") || "";
  const classScope = ["all", "owned", "assigned"].includes(searchParams.get("scope")) ? searchParams.get("scope") : "all";
  const classPage = Math.max(1, Number(searchParams.get("page") || 1));
  const classPageSize = 12;

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setNotice(""); setDetail(null);
    (async () => {
      try {
        if (owner === "teacher") {
          const courseResponse = await api.teacherCourses({ page: 1, pageSize: 100 });
          const courseRows = Array.isArray(courseResponse?.items) ? courseResponse.items : [];
          if (active) { setCourses(courseRows); setCourseTotal(Number(courseResponse.total ?? courseRows.length)); }
          if (!courseId) {
            const response = await api.teacherClasses({ scope: classScope, status: classStatus || undefined, search: classSearch, page: classPage, pageSize: classPageSize });
            if (active) { setItems(response.items || []); setClassTotal(Number(response.total ?? response.items?.length ?? 0)); }
          } else if (classId) {
            const [value, requestResponse, rosterResponse] = await Promise.all([
              api.teacherCourseClass(courseId, classId), api.classEnrollmentRequests(classId), api.classStudents(classId),
            ]);
            if (active) { setDetail(value); setForm(value); setSchedule(normalizeWeeklySchedule(value.weekly_schedule)); setEnrollmentRequests(requestResponse.items || []); setRoster(rosterResponse.items || []); }
          } else {
            const response = await api.teacherCourseClasses(courseId);
            if (active) { setItems(response.items || []); setClassTotal(Number(response.total ?? response.items?.length ?? 0)); }
          }
        } else if (institutionId && courseId) {
          const responses = await Promise.all([
            classId ? api.adminCourseClass(institutionId, courseId, classId) : api.adminCourseClasses(institutionId, courseId),
            api.adminScopedMembers(institutionId, { role: "teacher", status: "active", page: 1, pageSize: 100 }),
            api.adminCourse(institutionId, courseId),
            ...(classId ? [api.classEnrollmentRequests(classId), api.classStudents(classId)] : []),
            ...(classId ? [api.adminInstitutionClassLearningWorkspace(institutionId, classId), api.adminInstitutionAnalytics(institutionId, { classId })] : []),
          ]);
          const memberRows = Array.isArray(responses[1]?.items) ? responses[1].items : [];
          if (active) { setTeachers(memberRows); setCourses([responses[2]]); }
          if (classId) {
            if (active) { setDetail(responses[0]); setForm(responses[0]); setSchedule(normalizeWeeklySchedule(responses[0].weekly_schedule)); setEnrollmentRequests(responses[3]?.items || []); setRoster(responses[4]?.items || []); setWorkspaceData(responses[5]); setLearningAnalytics(responses[6]); }
          } else if (active) setItems(responses[0]?.items || []);
        }
      } catch (failure) { if (active) setError(message(failure)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [owner, institutionId, courseId, classId, classScope, classStatus, classSearch, classPage]);

  const courseTitles = useMemo(() => new Map(courses.map((course) => [course.id, course.title])), [courses]);
  const visibleClasses = useMemo(() => items.filter((row) => {
    if (owner === "teacher" && !courseId) return true;
    const matchesSearch = !classSearch || `${row.title} ${courseTitles.get(row.course_id) || ""} ${row.assigned_teacher_account_id || ""}`.toLocaleLowerCase().includes(classSearch.toLocaleLowerCase());
    return matchesSearch && (!classStatus || row.status === classStatus);
  }), [items, classSearch, classStatus, courseTitles, owner, courseId]);
  const classTotals = useMemo(() => ({
    capacity: items.reduce((sum, row) => sum + Number(row.capacity || 0), 0),
    registrations: items.every((row) => Number.isFinite(Number(row.enrollment_count)))
      ? items.reduce((sum, row) => sum + Number(row.enrollment_count || 0), 0) : null,
  }), [items]);
  const eligibleTeachers = useMemo(() => {
    const needle = teacherSearch.trim().toLowerCase();
    return teachers.filter((teacher) => !needle || `${teacher.display_name || ""} ${teacher.account_id}`.toLowerCase().includes(needle));
  }, [teachers, teacherSearch]);
  const classMetrics = learningAnalytics?.classes?.find((row) => row.class_id === classId);
  const isInstitutionWorkspace = owner === "institution" && Boolean(classId && detail);
  function chooseWorkspaceTab(value) {
    const next = new URLSearchParams(searchParams);
    next.set("workspace", value);
    setSearchParams(next, { replace: true });
  }
  const detailPath = (row) => owner === "teacher"
    ? row.owner_type === "institution"
      ? `${ROOT}/teacher/workspace/classes/${encodeURIComponent(row.id)}`
      : `${ROOT}/teacher/courses/${encodeURIComponent(row.course_id)}/classes/${encodeURIComponent(row.id)}`
    : `${ROOT}/courses/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(row.id)}${query}`;

  function setClassFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    value ? next.set(key, value) : next.delete(key);
    if (key !== "page") next.delete("page");
    setSearchParams(next, { replace: true });
  }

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
        setDetail(saved); setForm(saved); setSchedule(normalizeWeeklySchedule(saved.weekly_schedule)); setNotice("تغییرات کلاس ذخیره شد.");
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
    if (decision === "reject" && !rejectionReason.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api.reviewEnrollmentRequest(requestId, decision,
        decision === "reject" ? rejectionReason.trim() : null);
      const [requests, students] = await Promise.all([api.classEnrollmentRequests(classId), api.classStudents(classId)]);
      setEnrollmentRequests(requests.items || []); setRoster(students.items || []);
      setNotice(decision === "approve" ? "درخواست پذیرفته شد و به فهرست قرآن‌آموزان اضافه شد." : "درخواست رد شد.");
      setRejecting(null); setRejectionReason("");
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  async function searchEligibleTeachers(event) {
    event?.preventDefault?.();
    setBusy(true); setError("");
    try {
      const response = await api.adminScopedMembers(institutionId, {
        role: "teacher", status: "active",
        ...(/^[0-9a-f-]{1,36}$/i.test(teacherSearch.trim())
          ? { search: teacherSearch.trim() }
          : { name: teacherSearch.trim() || undefined }),
        page: 1, pageSize: 100,
      });
      setTeachers(Array.isArray(response?.items) ? response.items : []);
      if (!response?.items?.length) setNotice("مربی واجد شرایطی با این مشخصات پیدا نشد.");
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="g08-courses-page" dir="rtl"><p role="status">در حال دریافت کلاس‌ها…</p></main>;
  if (error && !items.length && !detail) return <main className="g08-courses-page" dir="rtl"><p role="alert" className="g08-courses-alert">{error}</p></main>;
  if (classId && !detail) return <main className="g08-courses-page" dir="rtl"><p role="alert" className="g08-courses-alert">{error || "کلاس پیدا نشد."}</p></main>;

  return <main className="g08-courses-page" dir="rtl" lang="fa">
    <header className="g08-courses-heading"><div><span className="g08-kicker">{owner === "teacher" ? "فضای یادگیری مربی" : "فضای یادگیری مؤسسه"}</span>
      <h1>{classId && owner === "institution" ? "فضای مدیریت کلاس" : classId ? "ویرایش کلاس" : owner === "teacher" && !courseId ? "کلاس‌های من" : "مدیریت کلاس‌ها"}</h1>
      <p>{courseId ? (courseTitles.get(courseId) || "کلاس‌های دورهٔ انتخاب‌شده") : "کلاس‌های دوره‌های تحت مالکیت شما"}</p></div>
      {!classId && <span className="g08-course-count"><SchoolOutlined /> {new Intl.NumberFormat("fa-IR").format(owner === "teacher" && !courseId ? classTotal : items.length)} کلاس</span>}
    </header>
    {error && <p className="g08-courses-alert" role="alert">{error}</p>}
    {notice && <p className="g08-courses-success" role="status">{notice}</p>}
    {owner === "teacher" && !courseId && <section className="g08-class-course-picker teacher-class-course-picker">
      <div><h2>ایجاد کلاس مستقل</h2><p>برای ساخت کلاس، یکی از دوره‌های مستقلی را که مالک آن هستید باز کنید.</p></div>
      {courses.length ? <label>دوره برای ایجاد کلاس<select value="" onChange={(event) => event.target.value && navigate(`${ROOT}/teacher/courses/${encodeURIComponent(event.target.value)}/classes`)}>
        <option value="">انتخاب دورهٔ خود</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
      </select></label> : <Link className="al-button" to={`${ROOT}/teacher/courses`}>ایجاد دورهٔ مستقل</Link>}
      {courseTotal > courses.length && <small>برای انتخاب دوره‌های دیگر از فهرست دوره‌ها استفاده کنید؛ این انتخاب فقط {new Intl.NumberFormat("fa-IR").format(courses.length)} دورهٔ نخست را نمایش می‌دهد.</small>}
    </section>}
    {!classId && <>
      {courseId && <div className="g08-course-stats">
        <article className="al-stat-card"><span className="al-stat-label">کلاس‌های این دوره</span><strong>{new Intl.NumberFormat("fa-IR").format(items.length)}</strong><small>همهٔ وضعیت‌ها</small></article>
        <article className="al-stat-card al-stat-gold"><span className="al-stat-label">ظرفیت مجموع</span><strong>{new Intl.NumberFormat("fa-IR").format(classTotals.capacity)}</strong><small>صندلی برنامه‌ریزی‌شده</small></article>
        <article className="al-stat-card al-stat-positive"><span className="al-stat-label">ثبت‌نام‌های پذیرفته‌شده</span><strong>{classTotals.registrations == null ? "—" : new Intl.NumberFormat("fa-IR").format(classTotals.registrations)}</strong><small>ثبت‌نام، نه افراد یکتا</small></article>
      </div>}
      <section className="g08-course-directory" aria-label="فهرست کلاس‌ها">
        {owner === "teacher" && !courseId && <nav className="teacher-class-scopes" aria-label="محدودهٔ کلاس‌ها">{[["all", "همهٔ کلاس‌ها"], ["owned", "کلاس‌های مستقل من"], ["assigned", "کلاس‌های واگذارشده"]].map(([value, label]) => <button key={value} type="button" className={classScope === value ? "is-active" : ""} aria-pressed={classScope === value} onClick={() => setClassFilter("scope", value === "all" ? "" : value)}>{label}</button>)}</nav>}
        <form className="g08-course-search" onSubmit={(event) => event.preventDefault()}><label htmlFor="class-search">جست‌وجوی کلاس</label><div><SearchRounded aria-hidden="true" /><input id="class-search" value={classSearch} onChange={(event) => setClassFilter("class_search", event.target.value)} placeholder="نام کلاس، دوره یا مؤسسه" /></div></form>
        <details className="g08-course-filters"><summary>فیلتر وضعیت</summary><div className="g08-course-filter-grid"><label>وضعیت کلاس<select value={classStatus} onChange={(event) => setClassFilter("class_status", event.target.value)}><option value="">همه</option><option value="draft">پیش‌نویس</option><option value="scheduled">برنامه‌ریزی‌شده</option><option value="cancelled">لغوشده</option></select></label></div></details>
        <div className="g08-course-list-heading"><h2>{items.length ? "کلاس‌های ثبت‌شده" : "فهرست کلاس‌ها"}</h2><span>{new Intl.NumberFormat("fa-IR").format(owner === "teacher" && !courseId ? classTotal : visibleClasses.length)} مورد</span></div>
        {!visibleClasses.length ? <EmptyState title={items.length ? "کلاسی با این مشخصات پیدا نشد" : "هنوز کلاسی ثبت نشده است"} description={items.length ? "فیلترها را تغییر دهید." : owner === "teacher" && !courseId ? "برای ایجاد کلاس، ابتدا یکی از دوره‌های خود را انتخاب کنید." : "برای شروع، مشخصات کلاس را وارد کنید."} /> : <section className="g08-course-list">
        {visibleClasses.map((row) => <article className="g08-course-row g08-class-row teacher-class-card" key={row.id}>
          <span className="g08-course-row-icon"><SchoolOutlined /></span><span className="g08-course-row-body"><strong>{row.title}</strong><small>{row.course_title || courseTitles.get(row.course_id) || "دورهٔ انتخاب‌شده"} · {formatIsoDatePersian(row.start_date)} تا {formatIsoDatePersian(row.end_date)}</small>
            <small>{row.owner_type === "institution" ? `کلاس واگذارشدهٔ ${row.institution_name || "مؤسسه"}` : "کلاس مستقل شما"}{row.assigned_teacher_display_name ? ` · ${row.assigned_teacher_display_name}` : ""}</small>
            <small>{formatWeeklySchedule(row.weekly_schedule)}</small></span>
          <StatusBadge tone={row.status === "scheduled" ? "positive" : row.status === "cancelled" ? "danger" : "neutral"}>{CLASS_STATUS[row.status] || "نامشخص"}</StatusBadge>
          <span className="g08-course-revision">ثبت‌نام {row.enrollment_count == null ? "—" : new Intl.NumberFormat("fa-IR").format(row.enrollment_count)} / ظرفیت {new Intl.NumberFormat("fa-IR").format(row.capacity)}</span>
          <Link className="teacher-class-card-action" to={detailPath(row)}>{row.owner_type === "institution" ? "ورود به فضای تدریس" : "مدیریت کلاس"}</Link>
        </article>)}</section>}
        {owner === "teacher" && !courseId && Math.ceil(classTotal / classPageSize) > 1 && <nav className="teacher-class-pagination" aria-label="صفحه‌های کلاس‌ها"><button type="button" className="al-button al-button-secondary" disabled={classPage <= 1} onClick={() => setClassFilter("page", String(classPage - 1))}>پیشین</button><span>صفحهٔ {new Intl.NumberFormat("fa-IR").format(classPage)} از {new Intl.NumberFormat("fa-IR").format(Math.ceil(classTotal / classPageSize))}</span><button type="button" className="al-button al-button-secondary" disabled={classPage >= Math.ceil(classTotal / classPageSize)} onClick={() => setClassFilter("page", String(classPage + 1))}>بعدی</button></nav>}
      </section>
    </>}
    {(!courseId && owner === "institution") && <p className="g08-unavailable-note">برای مدیریت کلاس، از صفحهٔ یکی از دوره‌های مؤسسه وارد شوید.</p>}
    {classId && detail && !isInstitutionWorkspace && <div className="g08-course-stats">
      <article className="al-stat-card"><span className="al-stat-label">ظرفیت کلاس</span><strong>{new Intl.NumberFormat("fa-IR").format(detail.capacity)}</strong><small>حداکثر ثبت‌نام پذیرفته‌شده</small></article>
      <article className="al-stat-card al-stat-positive"><span className="al-stat-label">قرآن‌آموزان پذیرفته‌شده</span><strong>{new Intl.NumberFormat("fa-IR").format(roster.length)}</strong><small>ثبت‌نام‌های همین کلاس</small></article>
      <article className="al-stat-card al-stat-gold"><span className="al-stat-label">درخواست‌های در انتظار</span><strong>{new Intl.NumberFormat("fa-IR").format(enrollmentRequests.filter((row) => row.status === "pending").length)}</strong><small>نیازمند بررسی</small></article>
    </div>}
    {isInstitutionWorkspace && <nav className="institution-class-workspace-tabs" aria-label="بخش‌های فضای مدیریت کلاس">
      {WORKSPACE_TABS.map(([value, label]) => <button key={value} type="button" className={workspaceTab === value ? "is-active" : ""} aria-current={workspaceTab === value ? "page" : undefined} onClick={() => chooseWorkspaceTab(value)}>{label}</button>)}
    </nav>}
    {isInstitutionWorkspace && workspaceTab === "overview" && <section className="institution-class-workspace-panel">
      <div className="g08-class-overview-heading"><div><span className="g08-kicker">{workspaceData?.class?.course_title || courseTitles.get(courseId)}</span><h2>{detail.title}</h2><p>{workspaceData?.class?.teacher_name || (detail.assigned_teacher_account_id ? "مربی مسئول تعیین شده" : "مربی تعیین نشده")}</p></div><StatusBadge tone={detail.status === "scheduled" ? "positive" : detail.status === "cancelled" ? "danger" : "neutral"}>{CLASS_STATUS[detail.status] || "نامشخص"}</StatusBadge></div>
      <div className="institution-class-overview-metrics">
        <article><span>ظرفیت استفاده‌شده</span><strong>{formatNumber(detail.enrollment_count ?? roster.length)} از {formatNumber(detail.capacity)}</strong><small>ثبت‌نام‌های پذیرفته‌شده، نه افراد یکتا</small></article>
        <article><span>جلسه‌های برنامه‌ریزی‌شده</span><strong>{formatNumber(workspaceData?.sessions?.length)}</strong><small>{formatNumber(workspaceData?.sessions?.filter((row) => row.status === "scheduled").length)} جلسه در انتظار برگزاری</small></article>
        <article><span>محتوای منتشرشده</span><strong>{formatNumber(workspaceData?.materials?.length)}</strong><small>مورد در جلسه‌های این کلاس</small></article>
        <article><span>تکلیف و آزمون فعال</span><strong>{formatNumber((workspaceData?.assignments?.length || 0) + (workspaceData?.exams?.length || 0))}</strong><small>{formatNumber(workspaceData?.assignments?.length)} تکلیف · {formatNumber(workspaceData?.exams?.length)} آزمون</small></article>
      </div>
      <div className="institution-class-summary-grid">
        <section><h3>جلسهٔ بعدی</h3>{workspaceData?.sessions?.filter((row) => row.status === "scheduled").length ? <p>{workspaceData.sessions.filter((row) => row.status === "scheduled").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0].title} · {formatTehran(workspaceData.sessions.filter((row) => row.status === "scheduled").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0].starts_at)}</p> : <p>جلسهٔ برنامه‌ریزی‌شده‌ای ثبت نشده است.</p>}</section>
        <section><h3>برنامهٔ هفتگی</h3><p>{formatWeeklySchedule(detail.weekly_schedule) || "برنامه‌ای برای این کلاس ثبت نشده است."}</p><small>زمان‌ها مطابق برنامهٔ ثبت‌شدهٔ کلاس نمایش داده می‌شوند.</small></section>
        <section><h3>خلاصهٔ یادگیری</h3><p>{classMetrics?.educational_performance?.graded_outcomes ? `${formatNumber(classMetrics.educational_performance.graded_outcomes)} نتیجهٔ منتشرشده` : "هنوز نتیجهٔ منتشرشده‌ای وجود ندارد."}</p><small>نمره‌های منتشرنشده در این نمای مؤسسه نمایش داده نمی‌شوند.</small></section>
      </div>
    </section>}
    {isInstitutionWorkspace && workspaceTab === "sessions" && <WorkspaceRecords title="جلسه‌ها و برنامه" empty="برای این کلاس جلسه‌ای ثبت نشده است." items={workspaceData?.sessions || []} render={(item) => <><strong>{item.title}</strong><span>{formatTehran(item.starts_at)} تا {formatTehran(item.ends_at)}</span><StatusBadge tone={item.status === "completed" ? "positive" : item.status === "cancelled" ? "danger" : "neutral"}>{CLASS_STATUS[item.status] || "نامشخص"}</StatusBadge></>} />}
    {isInstitutionWorkspace && workspaceTab === "attendance" && <section className="institution-class-workspace-panel"><WorkspaceMetricSummary title="حضور و غیاب" summary={classMetrics?.attendance} labels={[["expected", "مورد انتظار"], ["recorded", "ثبت‌شده"], ["present", "حاضر"], ["late", "با تأخیر"], ["absent", "غایب"], ["excused", "موجه"], ["unrecorded", "ثبت‌نشده"]]} rateKey="recording_rate_percent" rateLabel="نرخ ثبت" /><p className="g08-course-hint">آمار فقط جلسه‌های برگزارشده و غیرلغوشدهٔ همین کلاس را نشان می‌دهد. ثبت و اصلاح حضور همچنان در اختیار مربی مسئول است.</p><div className="institution-session-attendance-list">{(workspaceData?.sessions || []).map((session) => <article key={session.session_id}><strong>{session.title}</strong><span>{formatTehran(session.starts_at)}</span><small>{session.attendance ? `${formatNumber(session.attendance.recorded)} از ${formatNumber(session.attendance.expected)} مورد ثبت شده` : "هنوز زمان ثبت حضور نیست"}</small></article>)}</div></section>}
    {isInstitutionWorkspace && workspaceTab === "materials" && <WorkspaceRecords title="محتوای آموزشی منتشرشده" empty="محتوای منتشرشده‌ای در جلسه‌های این کلاس موجود نیست." items={workspaceData?.materials || []} render={(item) => <><strong>{item.title}</strong><span>{item.session_title}</span><StatusBadge tone="neutral">{MATERIAL_KIND[item.kind] || "محتوای آموزشی"}</StatusBadge></>} note="این نمای نظارتی فقط عنوان و نوع محتوای منتشرشده را نشان می‌دهد؛ فایل خصوصی یا متن کامل محتوا در دسترس مدیریت مؤسسه نیست." />}
    {isInstitutionWorkspace && workspaceTab === "assignments" && <WorkspaceRecords title="تکلیف‌های منتشرشده" empty="تکلیف منتشرشده‌ای برای این کلاس ثبت نشده است." items={workspaceData?.assignments || []} render={(item) => <><strong>{item.title}</strong><span>مهلت: {formatTehran(item.deadline)} · حداکثر {formatNumber(item.max_score)}</span><small>{formatNumber(item.submissions)} پاسخ · {formatNumber(item.graded)} بررسی‌شده</small></>} note="پاسخ‌ها، نام قرآن‌آموزان و نمره‌های فردی فقط برای مربی مسئول قابل مشاهده‌اند." />}
    {isInstitutionWorkspace && workspaceTab === "exams" && <WorkspaceRecords title="آزمون‌های منتشرشده" empty="آزمون منتشرشده‌ای برای این کلاس ثبت نشده است." items={workspaceData?.exams || []} render={(item) => <><strong>{item.title}</strong><span>{formatTehran(item.opens_at)} تا {formatTehran(item.closes_at)} · {formatNumber(item.duration_minutes)} دقیقه</span><small>{formatNumber(item.question_count)} پرسش · {formatNumber(item.attempts)} تلاش، {formatNumber(item.submitted_attempts)} ارسال‌شده</small></>} note="کلید پاسخ، محتوای تلاش‌ها و نتیجه‌های منتشرنشده در اختیار مدیریت مؤسسه قرار نمی‌گیرد." />}
    {isInstitutionWorkspace && workspaceTab === "gradebook" && <section className="institution-class-workspace-panel"><h2>خلاصهٔ کارنامهٔ کلاس</h2><p className="g08-course-hint">نمای تجمیعی بر پایهٔ نتایج منتشرشده. موارد بدون نمره یا منتشرنشده به‌عنوان صفر محاسبه نمی‌شوند.</p><div className="institution-class-overview-metrics"><article><span>میانگین منتشرشده از ۲۰</span><strong>{formatDecimal(classMetrics?.educational_performance?.mean_score_20)}</strong><small>فقط نتیجه‌های نهایی و منتشرشده</small></article><article><span>نتیجه‌های قابل گزارش</span><strong>{formatNumber(classMetrics?.educational_performance?.graded_outcomes)}</strong><small>برای بازهٔ گزارش فعلی</small></article><article><span>تکلیف‌های تکمیل‌شده</span><strong>{formatNumber(classMetrics?.assignment_completion?.completed)}</strong><small>از {formatNumber(classMetrics?.assignment_completion?.expected)} فرصت تکلیف</small></article></div></section>}
    {isInstitutionWorkspace && workspaceTab === "progress" && <section className="institution-class-workspace-panel"><h2>پیشرفت آموزشی کلاس</h2><p className="g08-course-hint">آمار این صفحه فقط داده‌های مجاز و تجمیعی را در بر می‌گیرد. اطلاعات فردی قرآن‌آموزان نمایش داده نمی‌شود.</p><WorkspaceMetricSummary title="تکمیل فعالیت‌ها" summary={classMetrics?.assignment_completion} labels={[["expected", "فرصت پاسخ"], ["completed", "پاسخ‌داده‌شده"], ["graded", "بررسی‌شده"]]} rateKey="completion_percent" rateLabel="درصد تکمیل" /><WorkspaceMetricSummary title="نتیجه‌های منتشرشده" summary={classMetrics?.educational_performance} labels={[["graded_outcomes", "نتیجهٔ معتبر"]]} /></section>}
    {courseId && (!isInstitutionWorkspace || workspaceTab === "settings") && <form className="g08-course-form g08-class-form" onSubmit={submit}>
      <h2><AddRounded /> {classId ? "مشخصات کلاس" : "ایجاد کلاس"}</h2>
      <label>عنوان کلاس<input required maxLength="160" value={form.title || ""} onChange={(event) => patchForm("title", event.target.value)} /></label>
      <label>ظرفیت<input type="number" min="1" max="500" required value={form.capacity ?? ""} onChange={(event) => patchForm("capacity", event.target.value)} /></label>
      <div className="g08-class-date-grid"><label>تاریخ شروع <DatePicker value={isoDateToJalaliDay(form.start_date)} onChange={(value) => patchForm("start_date", jalaliDayToIsoDate(value) || "")} locale="fa" calendarPopperPosition="auto" inputPlaceholder="انتخاب تاریخ شمسی" inputClassName="g08-class-jalali-date" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" /></label>
        <label>تاریخ پایان <DatePicker value={isoDateToJalaliDay(form.end_date)} onChange={(value) => patchForm("end_date", jalaliDayToIsoDate(value) || "")} locale="fa" calendarPopperPosition="auto" inputPlaceholder="انتخاب تاریخ شمسی" inputClassName="g08-class-jalali-date" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" /></label></div>
      {owner === "institution" && <div className="g08-teacher-assignment">
        <div className="g08-teacher-search"><label>جست‌وجوی مربی واجد شرایط<input type="search" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} placeholder="نام مربی یا پیشوند شناسه" /></label><button className="al-button al-button-secondary" type="button" disabled={busy} onClick={() => searchEligibleTeachers()}>جست‌وجو</button></div>
        <label>مربی مسئول<select value={form.assigned_teacher_account_id || ""} onChange={(event) => patchForm("assigned_teacher_account_id", event.target.value)}>
          <option value="">بدون مربی تعیین‌شده</option>{form.assigned_teacher_account_id && !eligibleTeachers.some((teacher) => teacher.account_id === form.assigned_teacher_account_id) && <option value={form.assigned_teacher_account_id}>مربی مسئول فعلی · {form.assigned_teacher_account_id.slice(-8)}</option>}{eligibleTeachers.map((teacher) => <option key={teacher.account_id} value={teacher.account_id}>{teacher.display_name || "مربی"} · {teacher.account_id.slice(-8)}</option>)}
        </select><small>گزینه‌ها از عضویت و وابستگی فعال مؤسسه می‌آیند؛ سرور هنگام ذخیره تأیید و صلاحیت مربی را دوباره بررسی می‌کند.</small></label>
      </div>}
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
      <p className="g08-course-hint">ثبت‌نام و مدیریت فهرست قرآن‌آموزان در همین صفحه و پس از ذخیرهٔ کلاس در دسترس است.</p>
      <div className="g08-course-form-actions"><Link to={owner === "teacher" ? `${ROOT}/teacher/courses/${encodeURIComponent(courseId)}/classes` : `${ROOT}/courses/${encodeURIComponent(courseId)}/classes${query}`}>بازگشت به کلاس‌ها</Link>
        <button type="submit" disabled={busy || schedule.length === 0}>{busy ? "در حال ذخیره…" : classId ? "ذخیره تغییرات" : "ایجاد کلاس"}</button></div>
    </form>}
    {classId && detail && (!isInstitutionWorkspace || workspaceTab === "enrollments" || workspaceTab === "roster") && <section className="g08-course-form enrollment-owner-panel" aria-label="مدیریت ثبت‌نام کلاس">
      {(!isInstitutionWorkspace || workspaceTab === "enrollments") && <>
      <h2>درخواست‌های ثبت‌نام</h2>
      {!enrollmentRequests.length ? <p>درخواستی برای این کلاس ثبت نشده است.</p> : enrollmentRequests.map((item) => <article className="enrollment-owner-row" key={item.id}>
        <span><strong>{item.student_display_name || "قرآن‌آموز بدون نام نمایشی"}</strong><small>درخواست ثبت‌نام کلاس</small></span><StatusBadge tone={item.status === "approved" ? "positive" : item.status === "rejected" ? "danger" : "warning"}>{{ pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" }[item.status]}</StatusBadge>
        {item.status === "pending" && <div><button type="button" className="g08-course-submit" disabled={busy} onClick={() => reviewEnrollment(item.id, "approve")}>پذیرش</button><button type="button" className="g08-course-submit enrollment-reject" disabled={busy} onClick={() => { setRejecting(item); setRejectionReason(""); }}>رد درخواست</button></div>}
      </article>)}
      {!isInstitutionWorkspace && <><h2>فهرست قرآن‌آموزان · {formatNumber(roster.length)}</h2>{!roster.length ? <p>هنوز قرآن‌آموز پذیرفته‌شده‌ای در این کلاس نیست.</p> : roster.map((item) => <div className="enrollment-owner-row" key={item.enrollment_id}><strong>{item.student_display_name || "قرآن‌آموز بدون نام نمایشی"}</strong><small>ثبت‌نام‌شده در {formatIsoDatePersian(item.enrolled_at?.slice(0, 10))}</small></div>)}</>}
      </>}
      {isInstitutionWorkspace && workspaceTab === "roster" && <><h2>فهرست قرآن‌آموزان · {formatNumber(roster.length)}</h2>{!roster.length ? <p>هنوز قرآن‌آموز پذیرفته‌شده‌ای در این کلاس نیست.</p> : roster.map((item) => <div className="enrollment-owner-row" key={item.enrollment_id}><strong>{item.student_display_name || "قرآن‌آموز بدون نام نمایشی"}</strong><small>ثبت‌نام‌شده در {formatIsoDatePersian(item.enrolled_at?.slice(0, 10))}</small></div>)}</>}
    </section>}
    {rejecting && <div className="al-dialog-layer"><button type="button" className="al-dialog-scrim" aria-label="بستن" onClick={() => setRejecting(null)} /><section className="al-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="enrollment-rejection-title"><h2 id="enrollment-rejection-title">رد درخواست ثبت‌نام</h2><p>دلیل قابل نمایش برای قرآن‌آموز را وارد کنید.</p><label>دلیل رد<textarea maxLength={240} required value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /></label><footer><button className="al-button al-button-secondary" type="button" onClick={() => setRejecting(null)}>بازگشت</button><button className="al-button" type="button" disabled={busy || !rejectionReason.trim()} onClick={() => reviewEnrollment(rejecting.id, "reject")}>{busy ? "در حال ثبت…" : "ثبت رد درخواست"}</button></footer></section></div>}
  </main>;
}

function WorkspaceRecords({ title, empty, items, render, note }) {
  return <section className="institution-class-workspace-panel">
    <header className="institution-class-workspace-panel-heading"><h2>{title}</h2><span>{formatNumber(items.length)} مورد</span></header>
    {note && <p className="g08-course-hint">{note}</p>}
    {!items.length ? <EmptyState title={empty} /> : <div className="institution-workspace-records">{items.map((item) => <article key={item.session_id || item.material_id || item.assignment_id || item.exam_id}>{render(item)}</article>)}</div>}
  </section>;
}

function WorkspaceMetricSummary({ title, summary, labels, rateKey, rateLabel }) {
  if (!summary) return <section className="institution-class-workspace-panel"><h2>{title}</h2><p className="g08-unavailable-note">این خلاصه برای کلاس در API فعلی در دسترس نیست.</p></section>;
  return <section className="institution-class-workspace-panel institution-learning-metrics"><h2>{title}</h2><div className="institution-class-overview-metrics">
    {labels.map(([key, label]) => <article key={key}><span>{label}</span><strong>{formatNumber(summary[key])}</strong></article>)}
    {rateKey && <article><span>{rateLabel}</span><strong>{summary[rateKey] == null ? "—" : `${formatNumber(summary[rateKey])}٪`}</strong><small>{summary[rateKey] == null ? "داده یا مخرجی برای محاسبه موجود نیست" : "بر پایهٔ داده‌های همین کلاس"}</small></article>}
    {summary.mean_score_20 != null && <article><span>میانگین از ۲۰</span><strong>{formatDecimal(summary.mean_score_20)}</strong><small>فقط نتیجه‌های منتشرشده</small></article>}
  </div></section>;
}
