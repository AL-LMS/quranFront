import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import DatePicker from "@hassanmojab/react-modern-calendar-datepicker";
import { isoDateToJalaliDay, jalaliDayToIsoDate, formatIsoDatePersian, formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import "@hassanmojab/react-modern-calendar-datepicker/lib/DatePicker.css";
import ExamPanel from "./ExamPanel";
import GradebookPanel from "./GradebookPanel";
import { ConfirmDialog } from "../../design-system/adminComponents";
import ScoreValue from "../../design-system/ScoreValue";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import ClassMessagingPanel from "../communication/ClassMessagingPanel";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { formatPersianNumber, formatPersianDate, formatTehranTime } from "../publicExperience/publicFormatting";
import "./learningWorkspace.css";

const api = createGreenfield07HttpApi();
const persianNumber = new Intl.NumberFormat("fa-IR");
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const displayClassDate = (value) => String(value || "").includes("-") ? formatIsoDatePersian(value) : value;
const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const LEGACY_WEEKDAY_INDEX = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };
function studentScheduleLabel(slot) {
  const dayIndex = Number.isInteger(slot?.day_of_week) ? slot.day_of_week : LEGACY_WEEKDAY_INDEX[String(slot?.day || "").toLowerCase()];
  const start = slot?.starts_at ?? slot?.start;
  const end = slot?.ends_at ?? slot?.end;
  const day = WEEKDAYS[dayIndex];
  if (!day || !start || !end) return "زمان هفتگی ثبت نشده است.";
  return `${day} · ${formatTehranTime(start)} تا ${formatTehranTime(end)}`;
}

function useResource(loader, dependencies = []) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const refresh = useCallback(async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try { setState({ loading: false, data: await loader(), error: "" }); }
    catch (error) { setState({ loading: false, data: null, error: greenfield07ErrorMessage(error) }); }
  // loader is stable within each page and dependencies describe its identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
  useEffect(() => { refresh(); }, [refresh]);
  return { ...state, refresh };
}

function StatePanel({ state, empty = "موردی برای نمایش وجود ندارد." }) {
  if (state.loading) return <div className="learning-panel" role="status">در حال دریافت اطلاعات…</div>;
  if (state.error) return <div className="learning-panel learning-error" role="alert">{state.error}</div>;
  if (!state.data) return <div className="learning-panel">{empty}</div>;
  return null;
}

export { TeacherLearningDashboard } from "../teacher/TeacherLearningDashboard";

export function StudentLearningDashboard() {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const ownerType = params.get("owner_type") || "";
  const status = params.get("status") || "";
  const parsedOffset = Number(params.get("offset") || 0);
  const offset = Number.isSafeInteger(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0;
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);
  const state = useResource(() => api.studentClasses({ search, owner_type: ownerType, status, limit: 12, offset }), [search, ownerType, status, offset]);
  function updateParam(key, value) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    next.delete("offset");
    setParams(next);
  }
  function submitSearch(event) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    searchInput.trim() ? next.set("search", searchInput.trim()) : next.delete("search");
    next.delete("offset");
    setParams(next);
  }
  function changePage(nextOffset) {
    const next = new URLSearchParams(params);
    next.set("offset", String(Math.max(0, nextOffset)));
    setParams(next);
  }
  const statusLabels = { scheduled: "برنامه‌ریزی‌شده", cancelled: "لغوشده" };
  return <section className="learning-page" dir="rtl" lang="fa">
    <span className="g08-kicker">فضای قرآن‌آموزی</span><h1>کلاس‌های من</h1>
    <p className="learning-intro">فقط کلاس‌هایی که درخواست ثبت‌نامشان پذیرفته شده است؛ درخواست‌های دیگر را در تاریخچه ببینید.</p>
    <div className="student-class-directory-actions"><Link className="student-directory-discovery" to={`${ROOT}/student/discovery`}>کشف دوره‌های عمومی</Link><Link to={`${ROOT}/student/requests`}>تاریخچهٔ درخواست‌ها</Link></div>
    <form className="student-class-filters" onSubmit={submitSearch} role="search">
      <label className="student-class-search"><SearchRounded aria-hidden="true" /><span className="sr-only">جست‌وجو در کلاس‌های من</span><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="جست‌وجوی دوره یا کلاس" /><button type="submit">جست‌وجو</button></label>
      <label>نوع ارائه‌دهنده<select aria-label="فیلتر نوع ارائه‌دهنده" value={ownerType} onChange={(event) => updateParam("owner_type", event.target.value)}><option value="">همه</option><option value="institution">مؤسسه</option><option value="teacher">مربی مستقل</option></select></label>
      <label>وضعیت کلاس<select aria-label="فیلتر وضعیت کلاس" value={status} onChange={(event) => updateParam("status", event.target.value)}><option value="">همه</option><option value="scheduled">برنامه‌ریزی‌شده</option><option value="cancelled">لغوشده</option></select></label>
    </form>
    <StatePanel state={state} empty="کلاسی برای نمایش وجود ندارد." />
    {state.data && <>{state.data.items.length ? <div className="student-class-directory-grid">{state.data.items.map((row) => <article className="student-class-directory-card" key={row.class_id}>
      <div className="student-class-directory-heading"><span className="learning-card-icon"><EventNoteRounded /></span><span className={`learning-status learning-status-${row.class_status}`}>{statusLabels[row.class_status] || row.class_status}</span></div>
      <span className="student-class-directory-course">{row.course_title}</span><h2>{row.class_title}</h2>
      <p className="student-class-directory-provider">{row.owner_type === "institution" ? `ارائه‌شده توسط ${row.institution_name || "مؤسسه"}` : `مربی مستقل: ${row.teacher_name || "مربی"}`}</p>
      <p className="student-class-directory-date">{formatPersianDate(row.start_date)} تا {formatPersianDate(row.end_date)}</p>
      {row.weekly_schedule?.length > 0 && <div className="student-class-directory-schedule">{row.weekly_schedule.map((slot, index) => <span key={`${slot.day_of_week ?? slot.day}-${slot.starts_at ?? slot.start}-${index}`}>{studentScheduleLabel(slot)}</span>)}</div>}
      {row.next_session_title && <p className="student-class-next-session"><strong>جلسهٔ بعدی:</strong> {row.next_session_title}<small>{formatIsoDateTimePersian(row.next_session_starts_at)}</small></p>}
      <p className="student-class-capacity">ظرفیت کل کلاس: {formatPersianNumber(row.capacity)} نفر</p>
      <Link className="student-class-workspace-link" to={`${ROOT}/student/classes/${encodeURIComponent(row.class_id)}`}>ورود به فضای کلاس</Link>
    </article>)}</div> : <div className="learning-panel learning-empty"><h2>{state.data.total ? "نتیجه‌ای با این فیلترها پیدا نشد" : "هنوز کلاسی ندارید"}</h2><p>{state.data.total ? "فیلترها را تغییر دهید تا کلاس‌های پذیرفته‌شدهٔ دیگر را ببینید." : "برای شروع، دوره‌های عمومی را ببینید و برای یک کلاس درخواست بفرستید. دسترسی یادگیری پس از پذیرش درخواست باز می‌شود."}</p><Link className="student-class-empty-action" to={`${ROOT}/student/discovery`}>کشف دوره‌ها</Link></div>}
      {state.data.total > 12 && <nav className="student-class-pagination" aria-label="صفحه‌بندی کلاس‌های من"><button type="button" disabled={offset === 0} onClick={() => changePage(offset - 12)}>صفحهٔ قبل</button><span>{formatPersianNumber(offset + 1)}–{formatPersianNumber(Math.min(offset + 12, state.data.total))} از {formatPersianNumber(state.data.total)}</span><button type="button" disabled={offset + 12 >= state.data.total} onClick={() => changePage(offset + 12)}>صفحهٔ بعد</button></nav>}</>}
  </section>;
}

const STATUS_LABELS = { present: "حاضر", absent: "غایب", late: "با تأخیر", excused: "موجه", unrecorded: "ثبت‌نشده" };

function AttendanceSummary({ summary }) {
  if (!summary) return null;
  return <div className="attendance-summary" aria-label="خلاصهٔ حضور و غیاب">
    {["present", "absent", "late", "excused", "unrecorded"].map((status) => <span key={status} className={`attendance-stat attendance-${status}`}><strong>{persianNumber.format(summary[status] ?? 0)}</strong>{STATUS_LABELS[status]}</span>)}
    {Number.isInteger(summary.enrolled) && <span className="attendance-total">از {persianNumber.format(summary.enrolled)} قرآن‌آموز</span>}
  </div>;
}

function TeacherAttendancePanel({ classId, session }) {
  const state = useResource(() => api.teacherSessionAttendance(classId, session.session_id), [classId, session.session_id]);
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const changed = (state.data?.items || []).filter((row) => {
    const value = values[row.enrollment_id];
    return value && (value.status !== row.attendance_status || (value.note ?? row.note ?? "") !== (row.note || ""));
  });
  function update(row, field, value) {
    setValues((current) => {
      const previous = current[row.enrollment_id] || { status: row.attendance_status, note: row.note || "" };
      return { ...current, [row.enrollment_id]: { ...previous, [field]: value } };
    });
  }
  async function save() {
    if (!changed.length || busy) return;
    setBusy(true); setError("");
    try {
      await api.teacherRecordAttendanceBulk(classId, session.session_id, changed.map((row) => ({
        enrollment_id: row.enrollment_id,
        status: values[row.enrollment_id].status,
        note: values[row.enrollment_id].note.trim() || null,
        expected_revision: row.revision ?? null,
      })));
      setValues({}); setNotice("تغییرهای حضور ذخیره شد.");
      await state.refresh();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function saveOne(row) {
    if (busy || savingId) return;
    const value = values[row.enrollment_id];
    setSavingId(row.enrollment_id); setError("");
    try {
      await api.teacherRecordAttendance(classId, session.session_id, row.enrollment_id, {
        status: value.status, note: value.note.trim() || null, expected_revision: row.revision ?? null,
      });
      setValues((current) => { const next = { ...current }; delete next[row.enrollment_id]; return next; });
      setNotice("وضعیت حضور ذخیره شد.");
      await state.refresh();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setSavingId(""); }
  }
  const visibleRows = (state.data?.items || []).filter((row) => String(row.student_name || "").includes(search.trim()));
  return <section className="attendance-panel" aria-label={`حضور و غیاب ${session.title}`}>
    <header><div><h3>حضور و غیاب</h3><span>{persianNumber.format(state.data?.items.length ?? 0)} قرآن‌آموز</span>{changed.length > 0 && <span className="learning-unsaved-indicator" role="status">{persianNumber.format(changed.length)} تغییر ذخیره‌نشده</span>}</div><div className="learning-actions"><button className="learning-secondary" type="button" disabled={state.loading || changed.length > 0} onClick={state.refresh}>تازه‌سازی</button>{changed.length > 0 && <button className="g08-course-submit" type="button" disabled={busy || !state.data?.can_record} onClick={save}>{busy ? "در حال ذخیره…" : `ذخیرهٔ ${persianNumber.format(changed.length)} تغییر`}</button>}</div></header>
    {state.loading && <p role="status">در حال دریافت فهرست حضور…</p>}{state.error && <p role="alert" className="learning-error-text">{state.error}</p>}{error && <p role="alert" className="learning-error-text">{error}</p>}{notice && <p role="status" className="learning-attendance-notice">{notice}</p>}
    {state.data && <><AttendanceSummary summary={state.data.summary} />
      {!state.data.items.length ? <p className="learning-material-empty">برای این جلسه قرآن‌آموز ثبت‌نام‌شده‌ای نیست.</p> : <><label className="learning-attendance-search">جست‌وجوی قرآن‌آموز<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام نمایشی" /></label>{!visibleRows.length ? <p className="learning-material-empty">قرآن‌آموزی با این نام پیدا نشد.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>قرآن‌آموز</th><th>وضعیت و ثبت</th><th>یادداشت</th><th>تاریخچه</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.enrollment_id}>
        <td>{row.student_name}</td>
        <td><select aria-label={`وضعیت ${row.student_name}`} value={values[row.enrollment_id]?.status ?? row.attendance_status} disabled={!state.data.can_record || busy || savingId !== ""} onChange={(event) => update(row, "status", event.target.value)}><option value="unrecorded">ثبت‌نشده</option>{Object.entries(STATUS_LABELS).filter(([key]) => key !== "unrecorded").map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{changed.some((item) => item.enrollment_id === row.enrollment_id) && <button className="attendance-save-row" type="button" disabled={!state.data.can_record || busy || savingId !== ""} onClick={() => saveOne(row)}>{savingId === row.enrollment_id ? "…" : "ثبت این مورد"}</button>}</td>
        <td><input aria-label={`یادداشت ${row.student_name}`} maxLength={500} value={values[row.enrollment_id]?.note ?? row.note ?? ""} disabled={!state.data.can_record || busy || savingId !== ""} onChange={(event) => update(row, "note", event.target.value)} placeholder="اختیاری" /></td>
        <td><details><summary>{persianNumber.format(row.history.length)} تغییر</summary><ol>{row.history.map((event) => <li key={event.revision}>{event.event_type === "recorded" ? "ثبت" : "اصلاح"}: {STATUS_LABELS[event.new_status]} · {formatIsoDateTimePersian(event.changed_at)}</li>)}</ol></details></td>
      </tr>)}</tbody></table></div>}</>}
      {!state.data.can_record && <p className="learning-material-empty">برای جلسهٔ لغوشده امکان ثبت حضور وجود ندارد.</p>}
    </>}
  </section>;
}

function toLocal(value) { if (!value) return ""; const date = new Date(value); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function normalizeDigits(value) { return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) >= 0x660 && digit.charCodeAt(0) <= 0x669 ? digit.charCodeAt(0) - 0x660 : digit.charCodeAt(0) - 0x6f0)); }
function tehranParts(value) {
  if (!value) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value));
  const get = (key) => parts.find((part) => part.type === key)?.value || "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}
function toIso(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "";
  // Iran uses UTC+03:30. Keep the entered Tehran wall-clock time in the API's canonical ISO instant.
  return new Date(`${date}T${time}:00+03:30`).toISOString();
}
function formatWeeklySchedule(value) {
  if (!Array.isArray(value) || !value.length) return "ثبت نشده";
  const dayNames = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  const days = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };
  const clock = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });
  const time = (entry, current, legacy) => {
    const raw = entry?.[current] ?? entry?.[legacy];
    if (typeof raw !== "string" || !/^\d{2}:\d{2}(?::\d{2})?$/.test(raw)) return "";
    const [hour, minute] = raw.slice(0, 5).split(":").map(Number);
    return `${clock.format(hour)}:${clock.format(minute)}`;
  };
  return value.map((entry) => {
    const index = Number.isInteger(entry.day_of_week) ? entry.day_of_week : days[String(entry.day || "").toLowerCase()];
    const weekday = dayNames[index] || "روز نامشخص";
    const start = time(entry, "starts_at", "start");
    const end = time(entry, "ends_at", "end");
    const range = start && end ? `${start} تا ${end}` : start || end || "زمان ثبت نشده";
    return `${weekday}، ${range}`;
  }).join(" · ");
}
function SessionEditor({ classId, session, onSaved, onCancel }) {
  const [title, setTitle] = useState(session?.title || "");
  const start = tehranParts(session?.starts_at);
  const end = tehranParts(session?.ends_at);
  const [startDate, setStartDate] = useState(start.date);
  const [startTime, setStartTime] = useState(start.time);
  const [endDate, setEndDate] = useState(end.date);
  const [endTime, setEndTime] = useState(end.time);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const startsAt = toIso(startDate, startTime); const endsAt = toIso(endDate, endTime);
      if (!startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) throw new Error("تاریخ و ساعت پایان باید پس از شروع باشد.");
      const payload = { title, startsAt, endsAt };
      if (session) await api.teacherUpdateSession(classId, session.session_id, { ...payload, expectedRevision: session.revision });
      else await api.teacherCreateSession(classId, payload);
      onSaved();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <form className="learning-panel learning-session-form" onSubmit={submit}><h3>{session ? "ویرایش جلسه" : "افزودن جلسه"}</h3>
    <label>عنوان جلسه<input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <div className="learning-form-row learning-session-datetime"><label>تاریخ شروع (شمسی)<DatePicker value={isoDateToJalaliDay(startDate)} onChange={(value) => setStartDate(jalaliDayToIsoDate(value) || "")} locale="fa" calendarPopperPosition="auto" inputPlaceholder="انتخاب تاریخ شمسی" inputClassName="learning-session-date" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" /></label><label>ساعت شروع (تهران)<input required inputMode="numeric" placeholder="۱۰:۳۰" value={startTime} onChange={(event) => setStartTime(normalizeDigits(event.target.value))} /></label><label>تاریخ پایان (شمسی)<DatePicker value={isoDateToJalaliDay(endDate)} onChange={(value) => setEndDate(jalaliDayToIsoDate(value) || "")} locale="fa" calendarPopperPosition="auto" inputPlaceholder="انتخاب تاریخ شمسی" inputClassName="learning-session-date" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" /></label><label>ساعت پایان (تهران)<input required inputMode="numeric" placeholder="۱۱:۳۰" value={endTime} onChange={(event) => setEndTime(normalizeDigits(event.target.value))} /></label></div>
    {error && <p className="learning-error-text" role="alert">{error}</p>}<div className="learning-actions"><button className="g08-course-submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیرهٔ جلسه"}</button><button type="button" className="learning-secondary" onClick={onCancel}>انصراف</button></div>
  </form>;
}

function MaterialAudioPlayer({ src, title }) {
  const media = useRef(null);
  const [state, setState] = useState({ loading: true, error: false, duration: 0, current: 0 });
  const formatTime = (seconds) => `${persianNumber.format(Math.floor((seconds || 0) / 60))}:${persianNumber.format(Math.floor((seconds || 0) % 60)).padStart(2, "۰")}`;
  return <div className="student-material-audio" aria-label={`پخش صوت ${title}`}>
    {state.loading && !state.error && <p role="status">در حال دریافت فایل صوتی…</p>}
    {state.error && <p role="alert" className="learning-error-text">پخش فایل صوتی ممکن نشد. دسترسی فایل یا اتصال را بررسی کنید.</p>}
    <audio ref={media} controls preload="metadata" src={src}
      onLoadStart={() => setState((value) => ({ ...value, loading: true, error: false }))}
      onCanPlay={(event) => { const duration = event.currentTarget.duration || 0; setState((value) => ({ ...value, loading: false, duration })); }}
      onTimeUpdate={(event) => { const current = event.currentTarget.currentTime || 0; setState((value) => ({ ...value, current })); }}
      onError={() => setState((value) => ({ ...value, loading: false, error: true }))}
      aria-label={`پخش ${title}`}>مرورگر شما پخش صوت را پشتیبانی نمی‌کند.</audio>
    {!state.error && state.duration > 0 && <small className="student-material-audio-time">زمان پخش: {formatTime(state.current)} از {formatTime(state.duration)}</small>}
  </div>;
}

function MaterialPanel({ audience, classId, session }) {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [kind, setKind] = useState("text"); const [title, setTitle] = useState(""); const [body, setBody] = useState("");
  const [url, setUrl] = useState(""); const [file, setFile] = useState(null); const [progress, setProgress] = useState(0); const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const teacher = audience === "teacher";
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = teacher ? await api.teacherSessionMaterials(classId, session.session_id) : await api.studentSessionMaterials(classId, session.session_id); setItems(result.items || []); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [teacher, classId, session.session_id]);
  useEffect(() => { refresh(); }, [refresh]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setProgress(0);
    try {
      if (["audio", "video", "pdf", "image"].includes(kind)) {
        if (!file) throw new Error("فایل را انتخاب کنید.");
        await api.teacherUploadMaterial(classId, session.session_id, { title, kind, file, onProgress: setProgress });
      } else {
        await api.teacherCreateMaterial(classId, session.session_id, { title, kind, body: kind === "text" ? body : null, external_url: kind === "link" ? url : null });
      }
      setTitle(""); setBody(""); setUrl(""); setFile(null); await refresh();
    } catch (failure) { setError(failure instanceof Error && failure.message.startsWith("فایل") ? failure.message : greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function status(item, value) { setBusy(true); setError(""); try { await api.teacherSetMaterialStatus(classId, session.session_id, item.material_id, value, item.revision); await refresh(); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  async function saveEdit(event) { event.preventDefault(); setBusy(true); setError(""); try { await api.teacherUpdateMaterial(classId, session.session_id, editing.material_id, { title: editing.title, expected_revision: editing.revision, body: editing.kind === "text" ? editing.body : null, external_url: editing.kind === "link" ? editing.external_url : null }); setEditing(null); await refresh(); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  async function reorder(item, delta) { const index = items.findIndex((value) => value.material_id === item.material_id); const next = [...items]; const target = index + delta; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; setBusy(true); setError(""); try { const saved = await api.teacherReorderMaterials(classId, session.session_id, next.map((value) => value.material_id)); setItems(saved.items); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  const base = teacher ? "/api/v2/teacher" : "/api/v2/student";
  return <section className="learning-materials" aria-label={`محتوای جلسه ${session.title}`}>
    <header><h3>محتوای آموزشی</h3><span>{items.length} مورد</span></header>
    {loading && <p role="status">در حال دریافت محتوا…</p>}{error && <p className="learning-error-text" role="alert">{error}</p>}
    {!loading && !items.length && <p className="learning-material-empty">هنوز محتوای منتشرشده‌ای برای این جلسه وجود ندارد.</p>}
    <div className="learning-material-list">{items.map((item) => {
      const fileUrl = `${base}/materials/${encodeURIComponent(item.material_id)}/file`;
      return <article className="learning-material-card" key={item.material_id}>
        <div className="learning-material-heading"><strong>{item.title}</strong>{teacher && <span className={`learning-status ${item.status === "published" ? "learning-status-scheduled" : "learning-status-draft"}`}>{item.status === "published" ? "منتشرشده" : "پیش‌نویس"}</span>}</div>
        {item.kind === "text" && <p className="learning-material-text">{item.body}</p>}
        {item.kind === "link" && <a href={item.external_url} target="_blank" rel="noopener noreferrer">باز کردن پیوند آموزشی</a>}
        {item.kind === "audio" && <MaterialAudioPlayer src={`${fileUrl}?inline=true`} title={item.title} />}
        {item.kind === "video" && <video controls preload="metadata" src={`${fileUrl}?inline=true`}>مرورگر شما پخش ویدئو را پشتیبانی نمی‌کند.</video>}
        {item.kind === "pdf" && <a href={`${fileUrl}?inline=true`} target="_blank" rel="noopener noreferrer">مشاهدهٔ فایل PDF</a>}
        {item.kind === "image" && <a href={`${fileUrl}?inline=true`} target="_blank" rel="noopener noreferrer"><img className="learning-material-image" src={`${fileUrl}?inline=true`} alt={item.title} /></a>}
        {item.has_file && <a className="learning-material-download" href={fileUrl}>دریافت فایل {item.filename ? `(${item.filename})` : ""}</a>}
        {teacher && <div className="learning-actions"><button type="button" className="learning-secondary" disabled={busy || item.sort_order === 0} onClick={() => reorder(item, -1)} aria-label="انتقال به بالا">↑</button><button type="button" className="learning-secondary" disabled={busy} onClick={() => reorder(item, 1)} aria-label="انتقال به پایین">↓</button><button type="button" className="learning-secondary" disabled={busy} onClick={() => setEditing({ ...item })}>ویرایش</button>{item.status === "published" ? <button type="button" className="learning-secondary" disabled={busy} onClick={() => status(item, "draft")}>لغو انتشار</button> : <button type="button" className="learning-secondary" disabled={busy} onClick={() => status(item, "published")}>انتشار</button>}<button type="button" className="learning-danger" disabled={busy} onClick={() => status(item, "removed")}>حذف</button></div>}
        {teacher && editing?.material_id === item.material_id && <form className="learning-material-form" onSubmit={saveEdit}><label>عنوان<input required maxLength={180} value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} /></label>{editing.kind === "text" && <label>متن آموزشی<textarea required maxLength={50000} rows={4} value={editing.body || ""} onChange={(event) => setEditing({ ...editing, body: event.target.value })} /></label>}{editing.kind === "link" && <label>نشانی HTTPS<input required type="url" pattern="https://.*" value={editing.external_url || ""} onChange={(event) => setEditing({ ...editing, external_url: event.target.value })} /></label>}<div className="learning-actions"><button className="g08-course-submit" disabled={busy}>ذخیرهٔ تغییرات</button><button type="button" className="learning-secondary" onClick={() => setEditing(null)}>انصراف</button></div></form>}
      </article>;
    })}</div>
    {teacher && <form className="learning-material-form" onSubmit={submit}><h4>افزودن محتوای جلسه</h4>
      <label>نوع محتوا<select value={kind} onChange={(event) => { setKind(event.target.value); setFile(null); }}><option value="text">متن</option><option value="audio">صوت</option><option value="video">ویدئو</option><option value="pdf">PDF</option><option value="image">تصویر</option><option value="link">پیوند خارجی</option></select></label>
      <label>عنوان<input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      {kind === "text" && <label>متن آموزشی<textarea required maxLength={50000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} /></label>}
      {kind === "link" && <label>نشانی HTTPS<input required type="url" pattern="https://.*" value={url} onChange={(event) => setUrl(event.target.value)} /></label>}
      {["audio", "video", "pdf", "image"].includes(kind) && <label>انتخاب فایل<input required type="file" accept={{ audio: ".mp3,.wav,.ogg,.m4a", video: ".mp4,.webm", pdf: ".pdf", image: ".png,.jpg,.jpeg,.webp" }[kind]} onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>}
      {busy && ["audio", "video", "pdf", "image"].includes(kind) && <progress max="100" value={progress} aria-label="پیشرفت بارگذاری فایل" />}
      <button className="g08-course-submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره به‌صورت پیش‌نویس"}</button>
    </form>}
  </section>;
}

const ASSIGNMENT_STATUS = { draft: "پیش‌نویس", published: "منتشرشده", submitted: "ارسال‌شده", graded: "نمره‌گذاری‌شده", revision_requested: "نیازمند بازبینی" };

export function AudioRecorder({ onRecording }) {
  const [recorder, setRecorder] = useState(null);
  const [recordedUrl, setRecordedUrl] = useState("");
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (recordedUrl) URL.revokeObjectURL(recordedUrl); }, [recordedUrl]);
  async function start() {
    setError("");
    onRecording(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("ضبط صوت در این مرورگر پشتیبانی نمی‌شود؛ فایل صوتی را بارگذاری کنید."); return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supported = MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : undefined;
      const active = new MediaRecorder(stream, supported ? { mimeType: supported } : undefined);
      const chunks = [];
      active.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      active.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const type = active.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        const extension = type.includes("ogg") ? "ogg" : "webm";
        const next = new File([blob], `assignment-recording.${extension}`, { type });
        const url = URL.createObjectURL(blob);
        setRecordedUrl((old) => { if (old) URL.revokeObjectURL(old); return url; });
        onRecording(next); setRecording(false); setRecorder(null);
      };
      active.start(); setRecorder(active); setRecording(true);
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      setError(cause?.name === "NotAllowedError" ? "دسترسی میکروفون داده نشد؛ فایل صوتی را بارگذاری کنید." : "ضبط صوت در دسترس نیست؛ فایل صوتی را بارگذاری کنید.");
    }
  }
  function stop() { if (recorder?.state === "recording") recorder.stop(); }
  function retake() { if (recordedUrl) URL.revokeObjectURL(recordedUrl); setRecordedUrl(""); onRecording(null); }
  return <div className="assignment-recorder">
    <div className="learning-actions"><button type="button" className={recording ? "learning-danger" : "learning-secondary"} onClick={recording ? stop : start}>{recording ? "پایان ضبط" : recordedUrl ? "ضبط دوباره" : "ضبط پاسخ صوتی"}</button>{recordedUrl && <button type="button" className="learning-secondary" onClick={retake}>حذف ضبط</button>}</div>
    {recordedUrl && <audio controls src={recordedUrl} aria-label="پیش‌نمایش پاسخ صوتی" />}
    {error && <p className="learning-error-text" role="alert">{error}</p>}
  </div>;
}

function AssignmentPanel({ audience, classId, sessions = [] }) {
  const [searchParams] = useSearchParams();
  const focusedAssignment = searchParams.get("assignment") || "";
  const focusedSubmission = searchParams.get("submission") || "";
  const focusedAttemptNumber = searchParams.get("attempt") || "";
  const teacher = audience === "teacher";
  const state = useResource(() => teacher ? api.teacherAssignments(classId) : api.studentAssignments(classId), [teacher, classId]);
  const [editing, setEditing] = useState(null);
  useEffect(() => {
    if (teacher && searchParams.get("create") === "1") setEditing((current) => current || { title: "", instructions: "", deadline: "", max_score: 20, session_id: "" });
  }, [teacher, searchParams]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [submissionText, setSubmissionText] = useState("");
  const [submissionKind, setSubmissionKind] = useState("text");
  const [submissionFile, setSubmissionFile] = useState(null);
  const [confirmSubmission, setConfirmSubmission] = useState(false);
  const submitLock = useRef(false);
  const [progress, setProgress] = useState(0);
  const [reviews, setReviews] = useState({});
  const [submissionsVersion, setSubmissionsVersion] = useState(0);
  useEffect(() => {
    if (!state.loading && focusedAssignment) document.getElementById(`teacher-assignment-${focusedAssignment}`)?.scrollIntoView?.({ block: "center" });
  }, [state.loading, focusedAssignment]);
  async function publish(item) {
    setBusy(true); setError("");
    try { await api.teacherPublishAssignment(classId, item.assignment_id, item.revision); await state.refresh(); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function saveAssignment(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const payload = { title: editing.title, instructions: editing.instructions, deadline: new Date(editing.deadline).toISOString(), max_score: Number(editing.max_score), session_id: editing.session_id || null };
      if (editing.assignment_id) await api.teacherUpdateAssignment(classId, editing.assignment_id, { ...payload, expected_revision: editing.revision });
      else await api.teacherCreateAssignment(classId, payload);
      setEditing(null); await state.refresh();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function openSubmission(item) {
    setError("");
    try { setSubmission({ assignment: item, data: await api.studentAssignmentSubmission(classId, item.assignment_id) }); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
  }
  async function submitAnswer(event) {
    event.preventDefault(); if (!submission || busy) return;
    if (submissionKind !== "text" && !submissionFile) { setError("فایل پاسخ را انتخاب کنید."); return; }
    setError(""); setConfirmSubmission(true);
  }
  async function confirmAnswerSubmission() {
    if (!submission || busy || submitLock.current) return;
    submitLock.current = true; setBusy(true); setError(""); setProgress(0);
    try {
      if (submissionKind === "text") await api.studentSubmitAssignmentText(classId, submission.assignment.assignment_id, submissionText);
      else {
        if (!submissionFile) throw new Error("فایل پاسخ را انتخاب کنید.");
        await api.studentUploadAssignment(classId, submission.assignment.assignment_id, { kind: submissionKind, file: submissionFile, onProgress: setProgress });
      }
      setConfirmSubmission(false); setSubmissionText(""); setSubmissionFile(null); setSubmissionKind("text"); setSubmission({ assignment: submission.assignment, data: await api.studentAssignmentSubmission(classId, submission.assignment.assignment_id) }); await state.refresh();
    } catch (failure) { setError(failure instanceof Error && failure.message.startsWith("فایل") ? failure.message : greenfield07ErrorMessage(failure)); }
    finally { submitLock.current = false; setBusy(false); }
  }
  async function review(item, attempt, decision) {
    const form = reviews[`${item.submission_id}:${attempt.attempt_number}`] || {};
    setBusy(true); setError("");
    try {
      await api.teacherReviewAssignment(classId, item.assignment_id, item.submission_id, {
        attempt_number: attempt.attempt_number, decision,
        score: decision === "graded" ? Number(form.score) : null, feedback: form.feedback || null,
      }); await state.refresh(); setSubmissionsVersion((version) => version + 1);
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  function updateReview(item, attempt, field, value) { const key = `${item.submission_id}:${attempt.attempt_number}`; setReviews((old) => ({ ...old, [key]: { ...old[key], [field]: value } })); }
  return <section className="assignment-panel" aria-label="تکلیف‌های کلاس">
    <header><div><span className="g08-kicker">تمرین و بازخورد</span><h2>تکلیف‌ها</h2></div>{teacher && <button className="g08-course-submit" type="button" onClick={() => setEditing({ title: "", instructions: "", deadline: "", max_score: 20, session_id: "" })}>افزودن تکلیف</button>}</header>
    {state.loading && <p role="status">در حال دریافت تکلیف‌ها…</p>}{state.error && <p role="alert" className="learning-error-text">{state.error}</p>}{error && <p role="alert" className="learning-error-text">{error}</p>}
    {!state.loading && !state.error && !state.data?.items?.length && <p className="learning-material-empty">تکلیفی برای نمایش وجود ندارد.</p>}
    {editing && <div className="assignment-dialog-backdrop"><form className="learning-panel assignment-form assignment-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-form-title" onSubmit={saveAssignment}>
      <header><h2 id="teacher-assignment-form-title">{editing.assignment_id ? "ویرایش تکلیف" : "ساخت تکلیف"}</h2></header>
      <label>عنوان<input required maxLength={180} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label>
      <label>راهنمای تکلیف<textarea required maxLength={20000} rows={4} value={editing.instructions} onChange={(e) => setEditing({ ...editing, instructions: e.target.value })} /></label>
      <div className="learning-form-row"><label>مهلت ارسال<input required type="datetime-local" value={toLocal(editing.deadline)} onChange={(e) => setEditing({ ...editing, deadline: e.target.value })} /></label><label>حداکثر نمره<input required type="number" min="1" max="100000" step="0.25" value={editing.max_score} onChange={(e) => setEditing({ ...editing, max_score: e.target.value })} /></label></div>
      <label>جلسهٔ مرتبط<select value={editing.session_id || ""} onChange={(e) => setEditing({ ...editing, session_id: e.target.value })}><option value="">بدون پیوند به جلسه</option>{sessions.map((session) => <option key={session.session_id} value={session.session_id}>{session.title}</option>)}</select></label>
      <div className="learning-actions"><button className="g08-course-submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیرهٔ پیش‌نویس"}</button><button type="button" className="learning-secondary" onClick={() => setEditing(null)}>انصراف</button></div>
    </form></div>}
    <div className="assignment-list">{(state.data?.items || []).map((item) => <article id={`teacher-assignment-${item.assignment_id}`} className={`learning-panel assignment-card${focusedAssignment === item.assignment_id ? " teacher-assessment-focus" : ""}`} key={item.assignment_id}>
      <header><div><span className={`learning-status ${item.status === "published" ? "learning-status-scheduled" : "learning-status-draft"}`}>{ASSIGNMENT_STATUS[item.status] || item.status}</span><h3>{item.title}</h3></div><span>مهلت: {formatIsoDateTimePersian(item.deadline)}</span></header>
      <p className="assignment-instructions">{item.instructions}</p><p className="assignment-meta">حداکثر نمره: {item.max_score}{teacher && ` · ${item.submission_count || 0} پاسخ`}{!teacher && item.score != null && <> · <ScoreValue value={item.score} max={item.max_score} /></>}</p>
      {teacher && <div className="learning-actions"><button type="button" className="learning-secondary" disabled={busy || item.status === "published"} onClick={() => setEditing({ ...item, deadline: toLocal(item.deadline) })}>ویرایش</button>{item.status === "draft" && <button type="button" className="g08-course-submit" disabled={busy} onClick={() => publish(item)}>انتشار</button>}</div>}
      {!teacher && item.status === "published" && <div className="learning-actions"><button type="button" className="g08-course-submit" onClick={() => openSubmission(item)}>پاسخ و تاریخچه</button>{item.submission_status && <span className="learning-status">{ASSIGNMENT_STATUS[item.submission_status] || item.submission_status}</span>}</div>}
      {teacher && <TeacherAssignmentSubmissions api={api} classId={classId} item={item} version={submissionsVersion} reviews={reviews} busy={busy} updateReview={updateReview} review={review} focusedSubmission={focusedAssignment === item.assignment_id ? focusedSubmission : ""} focusedAttemptNumber={focusedAttemptNumber} />}
    </article>)}</div>
    {submission && <div className="assignment-dialog-backdrop"><section className="learning-panel assignment-dialog" role="dialog" aria-modal="true" aria-labelledby="assignment-dialog-title"><header><h2 id="assignment-dialog-title">{submission.assignment.title}</h2><button className="learning-secondary" onClick={() => setSubmission(null)}>بستن</button></header>
      <p>{submission.assignment.instructions}</p><ol className="assignment-attempts">{submission.data.attempts.map((attempt) => <li key={attempt.attempt_number}><div><strong>تلاش {attempt.attempt_number}</strong><span className="learning-status">{ASSIGNMENT_STATUS[attempt.status]}</span>{attempt.score != null && <ScoreValue value={attempt.score} max={submission.assignment.max_score} />}</div>{attempt.text_response && <p>{attempt.text_response}</p>}{attempt.kind === "audio" && <audio controls preload="none" src={api.studentAssignmentFileUrl(submission.assignment.assignment_id, attempt.submission_id, attempt.attempt_number)} />}{["image", "pdf"].includes(attempt.kind) && <a href={api.studentAssignmentFileUrl(submission.assignment.assignment_id, attempt.submission_id, attempt.attempt_number)} target="_blank" rel="noreferrer">مشاهدهٔ فایل پاسخ</a>}{attempt.feedback && <p className="assignment-feedback">بازخورد مربی: {attempt.feedback}</p>}</li>)}</ol>
      {(!submission.data.attempts.length || submission.data.attempts.at(-1)?.status === "revision_requested") && new Date(submission.assignment.deadline) >= new Date() && <form className="assignment-form" onSubmit={submitAnswer}><label>نوع پاسخ<select value={submissionKind} onChange={(e) => { setSubmissionKind(e.target.value); setSubmissionFile(null); }}><option value="text">متنی</option><option value="audio">صوتی</option><option value="image">تصویر</option><option value="pdf">PDF</option></select></label>{submissionKind === "text" ? <label>پاسخ<textarea required maxLength={50000} rows={5} value={submissionText} onChange={(e) => setSubmissionText(e.target.value)} /></label> : <>{submissionKind === "audio" && <AudioRecorder onRecording={setSubmissionFile} />}<label>بارگذاری فایل پاسخ<input type="file" accept={{ audio: ".mp3,.wav,.ogg,.m4a,.webm", image: ".png,.jpg,.jpeg,.webp", pdf: ".pdf" }[submissionKind]} onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)} /></label>{submissionFile && <p className="assignment-selected-file">فایل انتخاب‌شده: <strong>{submissionFile.name}</strong><button type="button" className="learning-secondary" disabled={busy} onClick={() => setSubmissionFile(null)}>حذف فایل انتخاب‌شده</button></p>}</>}{busy && submissionKind !== "text" && <progress max="100" value={progress} aria-label="پیشرفت بارگذاری پاسخ" />}<button className="g08-course-submit" disabled={busy || (submissionKind !== "text" && !submissionFile)}>{busy ? "در حال ارسال…" : "ارسال پاسخ"}</button></form>}
      {new Date(submission.assignment.deadline) < new Date() && <p className="learning-error-text">مهلت این تکلیف گذشته است؛ سابقه و بازخوردهای قبلی همچنان در دسترس‌اند.</p>}
      {error && <p role="alert" className="learning-error-text">{error}</p>}
    </section></div>}
    <ConfirmDialog open={confirmSubmission} title="ارسال پاسخ نهایی؟" description="پس از ارسال، ویرایش یا تلاش دوباره فقط در صورت درخواست اصلاح از سوی مربی ممکن است. پاسخ ثبت‌شده پس از موفقیت نمایش داده خواهد شد." confirmLabel="تأیید و ارسال" busy={busy} onCancel={() => !busy && setConfirmSubmission(false)} onConfirm={confirmAnswerSubmission} />
  </section>;
}

function TeacherAssignmentSubmissions({ api: assignmentApi, classId, item, version, reviews, busy, updateReview, review, focusedSubmission, focusedAttemptNumber }) {
  const state = useResource(() => assignmentApi.teacherAssignmentSubmissions(classId, item.assignment_id), [classId, item.assignment_id, version]);
  useEffect(() => {
    if (!state.loading && focusedSubmission && focusedAttemptNumber) document.getElementById(`teacher-assignment-review-${focusedSubmission}-${focusedAttemptNumber}`)?.scrollIntoView?.({ block: "center" });
  }, [state.loading, focusedSubmission, focusedAttemptNumber]);
  if (state.loading) return <p role="status">در حال دریافت پاسخ‌ها…</p>;
  if (state.error) return <p role="alert" className="learning-error-text">{state.error}</p>;
  return <div className="assignment-submissions"><h4>پاسخ‌های قرآن‌آموزان</h4>{!state.data?.items?.length && <p>هنوز پاسخی ارسال نشده است.</p>}{state.data?.items?.map((row) => <article id={`teacher-assignment-submission-${row.submission_id}`} className={focusedSubmission === row.submission_id ? "teacher-assessment-focus" : ""} key={row.submission_id}><header><strong>{row.student_name}</strong><span>تلاش {row.attempt_count} · {ASSIGNMENT_STATUS[row.status]}</span></header>{row.attempts.map((attempt) => <div id={`teacher-assignment-review-${row.submission_id}-${attempt.attempt_number}`} className={`assignment-attempt${focusedSubmission === row.submission_id && String(attempt.attempt_number) === String(focusedAttemptNumber) ? " teacher-assessment-focus" : ""}`} key={attempt.attempt_number}><div><strong>تلاش {attempt.attempt_number}</strong><span className="learning-status">{ASSIGNMENT_STATUS[attempt.status]}</span>{attempt.text_response && <p>{attempt.text_response}</p>}{attempt.kind === "audio" && <audio controls preload="none" src={assignmentApi.teacherAssignmentFileUrl(item.assignment_id, row.submission_id, attempt.attempt_number)} />}{["image", "pdf"].includes(attempt.kind) && <a href={assignmentApi.teacherAssignmentFileUrl(item.assignment_id, row.submission_id, attempt.attempt_number)} target="_blank" rel="noreferrer">مشاهدهٔ فایل پاسخ</a>}</div>{attempt.status === "submitted" && <div className="assignment-review"><label>نمره<input type="number" min="0" max={item.max_score} step="0.25" value={reviews[`${row.submission_id}:${attempt.attempt_number}`]?.score ?? ""} onChange={(e) => updateReview(row, attempt, "score", e.target.value)} /></label><label>بازخورد<textarea maxLength={20000} value={reviews[`${row.submission_id}:${attempt.attempt_number}`]?.feedback || ""} onChange={(e) => updateReview(row, attempt, "feedback", e.target.value)} /></label><div className="learning-actions"><button type="button" className="g08-course-submit" disabled={busy} onClick={() => review(row, attempt, "graded")}>ثبت نمره</button><button type="button" className="learning-secondary" disabled={busy} onClick={() => review(row, attempt, "revision_requested")}>درخواست اصلاح</button></div></div>}</div>)}</article>)}</div>;
}

function ClassWorkspace({ audience }) {
  const { classId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabStrip = useRef(null);
  const requestedTab = searchParams.get("tab") || "overview";
  const state = useResource(() => audience === "teacher"
    ? Promise.all([api.teacherWorkspaceClass(classId), api.teacherWorkspaceRoster(classId), api.teacherWorkspaceSessions(classId)]).then(([detail, roster, sessions]) => ({ detail, roster, sessions }))
    : Promise.all([api.studentWorkspaceClass(classId), api.studentClassAttendance(classId)]).then(([detail, attendance]) => ({ detail: { ...detail, attendance } })), [classId, audience]);
  const attendanceSummary = useResource(() => audience === "teacher" ? api.teacherClassAttendanceSummary(classId) : Promise.resolve(null), [classId, audience]);
  const [editing, setEditing] = useState(null);
  const [busySession, setBusySession] = useState("");
  const [actionError, setActionError] = useState("");
  const isTeacher = audience === "teacher";
  const detail = state.data?.detail;
  const isIndependentOwner = isTeacher && detail?.owner_type === "teacher";
  const teacherTabs = [
    ["overview", "نمای کلی"], ["sessions", "جلسه‌ها"], ["roster", "فهرست قرآن‌آموزان"],
    ...(isIndependentOwner ? [["enrollments", "درخواست‌های ثبت‌نام"]] : []),
    ["attendance", "حضور و غیاب"], ["materials", "محتوای آموزشی"], ["assignments", "تکلیف‌ها"],
    ["exams", "آزمون‌ها"], ["gradebook", "کارنامه و پیشرفت"], ["communication", "گفت‌وگوی کلاس"],
  ];
  const studentTabs = [["overview", "نمای کلی"], ["sessions", "جلسه‌ها"], ["attendance", "حضور من"], ["materials", "محتوای آموزشی"], ["assignments", "تکلیف‌ها"], ["exams", "آزمون‌ها"], ["gradebook", "کارنامه"], ["communication", "گفت‌وگوی کلاس"]];
  const tabs = isTeacher ? teacherTabs : studentTabs;
  const tab = tabs.some(([value]) => value === requestedTab) ? requestedTab : "overview";
  const hasDetail = Boolean(detail);
  const selectedSessionId = searchParams.get("session") || "";
  function navigateTab(nextTab, sessionId = selectedSessionId) {
    const next = new URLSearchParams(searchParams);
    next.set("tab", nextTab);
    if (sessionId) next.set("session", sessionId); else next.delete("session");
    setSearchParams(next, { replace: false });
  }
  useEffect(() => {
    const active = tabStrip.current?.querySelector('[aria-current="page"]');
    active?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [tab, hasDetail]);
  useEffect(() => {
    if (detail && requestedTab !== tab) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", tab);
      setSearchParams(next, { replace: true });
    }
  }, [detail, requestedTab, tab, searchParams, setSearchParams]);
  async function setStatus(session, status) {
    setBusySession(session.session_id); setActionError("");
    try { await api.teacherSetSessionStatus(classId, session.session_id, status, session.revision); await state.refresh(); }
    catch (error) { setActionError(greenfield07ErrorMessage(error)); }
    finally { setBusySession(""); }
  }
  const workspace = state.data;
  const sessions = isTeacher ? workspace?.sessions?.items || [] : detail?.sessions || [];
  const selectedSession = sessions.find((session) => session.session_id === selectedSessionId) || sessions[0];
  const [requests, setRequests] = useState([]);
  const [requestsState, setRequestsState] = useState({ loading: false, error: "" });
  const [reviewing, setReviewing] = useState("");
  const [approving, setApproving] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [requestNotice, setRequestNotice] = useState("");
  const refreshRequests = useCallback(async () => {
    if (!isIndependentOwner) return;
    setRequestsState({ loading: true, error: "" });
    try { const result = await api.classEnrollmentRequests(classId); setRequests(result.items || []); setRequestsState({ loading: false, error: "" }); }
    catch (failure) { setRequestsState({ loading: false, error: greenfield07ErrorMessage(failure) }); }
  }, [classId, isIndependentOwner]);
  useEffect(() => { if (tab === "enrollments" && isIndependentOwner) refreshRequests(); }, [tab, isIndependentOwner, refreshRequests]);
  async function reviewRequest(requestId, decision, reason) {
    setReviewing(requestId); setRequestNotice(""); setRequestsState({ loading: false, error: "" });
    try { await api.reviewEnrollmentRequest(requestId, decision, reason); setRejecting(null); setApproving(null); setRequestNotice(decision === "approve" ? "درخواست ثبت‌نام پذیرفته شد." : "درخواست ثبت‌نام رد شد."); await Promise.all([refreshRequests(), state.refresh()]); }
    catch (failure) { setRequestsState({ loading: false, error: greenfield07ErrorMessage(failure) }); }
    finally { setReviewing(""); }
  }
  return <section className="learning-page" dir="rtl" lang="fa">
    <Link className="learning-back-link" to={isTeacher ? `${ROOT}/teacher` : `${ROOT}/student/classes`}>بازگشت به کلاس‌ها</Link>
    <StatePanel state={state} />
    {detail && <><header className="learning-workspace-heading"><span className="learning-card-icon"><EventNoteRounded /></span><div><span className="g08-kicker">{detail.course_title}</span><h1>{detail.class_title}</h1><p>{detail.institution_name || (detail.owner_type === "teacher" ? "کلاس مستقل مربی" : "کلاس مؤسسه")}{isTeacher && <span className="learning-ownership-badge">{detail.owner_type === "teacher" ? "منبع مستقل شما" : "واگذارشده از مؤسسه"}</span>}</p></div></header>
      <nav className="learning-workspace-tabs" aria-label="بخش‌های فضای کلاس" ref={tabStrip}>{tabs.map(([value, label]) => <button key={value} type="button" aria-current={tab === value ? "page" : undefined} onClick={() => navigateTab(value)}>{label}</button>)}</nav>
      {tab === "overview" && <><div className="learning-detail-grid"><article className="learning-panel"><h2>نمای کلی کلاس</h2><p>وضعیت: {({ scheduled: "برنامه‌ریزی‌شده", draft: "پیش‌نویس", active: "فعال", completed: "پایان‌یافته", cancelled: "لغوشده" })[detail.class_status] || "نامشخص"}</p><p>مربی: {detail.teacher_name || "مربی"}</p>{detail.capacity != null && <p>ثبت‌نام: {persianNumber.format(detail.enrolled_count ?? 0)} از {persianNumber.format(detail.capacity)} قرآن‌آموز</p>}<p>بازهٔ کلاس: {displayClassDate(detail.start_date)} تا {displayClassDate(detail.end_date)}</p><p><strong>برنامهٔ هفتگی تکرارشونده:</strong> {formatWeeklySchedule(detail.weekly_schedule)}</p></article>
        {isTeacher && <article className="learning-panel"><h2><GroupsOutlined /> ثبت‌نام‌ها</h2><p>فهرست کلاس شامل ثبت‌نام‌های پذیرفته‌شده است؛ درخواست‌های در انتظار در بخش جداگانه دیده می‌شوند.</p><button className="learning-secondary" type="button" onClick={() => navigateTab("roster")}>مشاهدهٔ فهرست قرآن‌آموزان</button>{isIndependentOwner && <button className="learning-secondary" type="button" onClick={() => navigateTab("enrollments")}>بازبینی درخواست‌ها</button>}</article>}</div>
        <div className="learning-workspace-quicklinks"><button type="button" onClick={() => navigateTab("sessions")}>جلسه‌ها: {persianNumber.format(sessions.length)}</button><button type="button" onClick={() => navigateTab("attendance")}>حضور و غیاب</button><button type="button" onClick={() => navigateTab("materials")}>محتوای آموزشی</button><button type="button" onClick={() => navigateTab("assignments")}>تکلیف‌ها</button><button type="button" onClick={() => navigateTab("exams")}>آزمون‌ها</button></div>
      </>}
      {tab === "roster" && isTeacher && <section className="learning-panel learning-roster-panel"><h2><GroupsOutlined /> فهرست قرآن‌آموزان</h2>{workspace.roster.items.length ? <ul className="learning-roster">{workspace.roster.items.map((student) => <li key={student.account_id}><span>{student.display_name || "نام نمایشی ثبت نشده"}<small>ثبت‌نام پذیرفته‌شده</small></span><small>از {formatIsoDatePersian(String(student.enrolled_at || "").slice(0, 10))}</small></li>)}</ul> : <p className="learning-material-empty">هنوز قرآن‌آموزی در این کلاس ثبت‌نام نشده است.</p>}</section>}
      {tab === "enrollments" && isIndependentOwner && <section className="learning-panel learning-enrollment-panel"><h2>درخواست‌های ثبت‌نام</h2><p>این اختیار فقط برای کلاس‌های مستقل متعلق به شما فعال است.</p>{requestNotice && <p role="status">{requestNotice}</p>}{requestsState.loading && <p role="status">در حال دریافت درخواست‌ها…</p>}{requestsState.error && <p className="learning-error-text" role="alert">{requestsState.error} <button type="button" className="learning-secondary" onClick={refreshRequests}>تلاش دوباره</button></p>}{!requestsState.loading && !requestsState.error && !requests.length && <p className="learning-material-empty">درخواستی برای این کلاس ثبت نشده است.</p>}<div className="learning-enrollment-list">{requests.map((item) => <article key={item.id}><div><strong>{item.student_display_name || "قرآن‌آموز"}</strong><span>ثبت درخواست: {formatIsoDateTimePersian(item.submitted_at)}</span><span className={`learning-enrollment-status learning-enrollment-${item.status}`}>{{ pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" }[item.status] || "نامشخص"}</span>{item.rejection_reason && <small>دلیل: {item.rejection_reason}</small>}</div>{item.status === "pending" && <div className="learning-actions"><button className="g08-course-submit" type="button" disabled={!!reviewing} onClick={() => setApproving(item)}>{reviewing === item.id ? "در حال ثبت…" : "پذیرش"}</button><button className="learning-danger" type="button" disabled={!!reviewing} onClick={() => { setRejecting(item); setRejectionReason(""); }}>رد درخواست</button></div>}</article>)}</div>{approving && <div className="al-dialog-layer"><button type="button" className="al-dialog-scrim" aria-label="بستن" onClick={() => setApproving(null)} /><section className="al-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-enrollment-approve-title"><h3 id="teacher-enrollment-approve-title">پذیرش درخواست ثبت‌نام؟</h3><p>درخواست «{approving.student_display_name || "قرآن‌آموز"}» برای «{detail.class_title}» پذیرفته می‌شود. ظرفیت کلاس هنگام ثبت دوباره بررسی خواهد شد.</p><footer><button className="al-button al-button-secondary" type="button" onClick={() => setApproving(null)}>بازگشت</button><button className="al-button" type="button" disabled={!!reviewing} onClick={() => reviewRequest(approving.id, "approve")}>{reviewing ? "در حال ثبت…" : "تأیید پذیرش"}</button></footer></section></div>}{rejecting && <div className="al-dialog-layer"><button type="button" className="al-dialog-scrim" aria-label="بستن" onClick={() => setRejecting(null)} /><section className="al-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-enrollment-reject-title"><h3 id="teacher-enrollment-reject-title">رد درخواست ثبت‌نام</h3><label>دلیل رد (برای قرآن‌آموز)<textarea maxLength={240} required value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /></label><footer><button className="al-button al-button-secondary" type="button" onClick={() => setRejecting(null)}>بازگشت</button><button className="al-button" type="button" disabled={!rejectionReason.trim() || !!reviewing} onClick={() => reviewRequest(rejecting.id, "reject", rejectionReason)}>{reviewing ? "در حال ثبت…" : "ثبت رد درخواست"}</button></footer></section></div>}</section>}
      {tab === "sessions" && <section className="learning-sessions learning-workspace-section"><header><div><span className="g08-kicker">جلسه‌های واقعی کلاس</span><h2>جلسه‌ها و زمان‌بندی</h2><p>جلسه‌های زیر رخدادهای واقعی برنامه‌ریزی‌شده هستند؛ برنامهٔ هفتگی تکرارشونده در نمای کلی جداگانه نمایش داده می‌شود.</p></div>{isTeacher && <button className="g08-course-submit" onClick={() => setEditing({})}>افزودن جلسه</button>}</header>
        {isTeacher && attendanceSummary.data && <article className="learning-panel"><h3>خلاصهٔ حضور کلاس</h3>{attendanceSummary.data.sessions.length ? <AttendanceSummary summary={attendanceSummary.data.sessions.reduce((sum, item) => ({
          enrolled: sum.enrolled + item.enrolled, recorded: sum.recorded + item.recorded,
          present: sum.present + item.present, absent: sum.absent + item.absent, late: sum.late + item.late,
          excused: sum.excused + item.excused, unrecorded: sum.unrecorded + item.enrolled - item.recorded,
        }), { enrolled: 0, recorded: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 })} /> : <p className="learning-material-empty">هنوز جلسه‌ای برای خلاصهٔ حضور وجود ندارد.</p>}</article>}
        {actionError && <p className="learning-error-text" role="alert">{actionError}</p>}
        {editing && <SessionEditor key={editing.session_id || "new"} classId={classId} session={editing.session_id ? editing : null} onSaved={async () => { setEditing(null); await state.refresh(); }} onCancel={() => setEditing(null)} />}
        {sessions.length ? <div className="learning-session-list">{sessions.map((session) => <article className="learning-session-card" key={session.session_id}><div><strong>{session.title}</strong><span>{formatIsoDateTimePersian(session.starts_at)} تا {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tehran", hourCycle: "h23" }).format(new Date(session.ends_at))}</span><span>{session.status === "scheduled" ? "برنامه‌ریزی‌شده" : session.status === "completed" ? "برگزارشده" : "لغوشده"}</span></div>
            {isTeacher && session.status === "scheduled" && <div className="learning-actions"><button className="learning-secondary" onClick={() => setEditing(session)}>ویرایش</button><button className="learning-secondary" disabled={busySession === session.session_id} onClick={() => setStatus(session, "completed")}>ثبت برگزاری</button><button className="learning-danger" disabled={busySession === session.session_id} onClick={() => setStatus(session, "cancelled")}>لغو جلسه</button></div>}
            <div className="learning-session-links">{!isTeacher && <button type="button" onClick={() => navigateTab("sessions", session.session_id)}>جزئیات جلسه</button>}<button type="button" onClick={() => navigateTab("attendance", session.session_id)}>حضور و غیاب</button><button type="button" onClick={() => navigateTab("materials", session.session_id)}>محتوای آموزشی</button></div>
          </article>)}</div> : <div className="learning-panel learning-empty">هنوز جلسه‌ای برای این کلاس زمان‌بندی نشده است.</div>}
        {!isTeacher && selectedSession && <article className="learning-panel student-session-detail"><span className="g08-kicker">جزئیات جلسهٔ انتخاب‌شده</span><h3>{selectedSession.title}</h3><p>{formatIsoDateTimePersian(selectedSession.starts_at)} · تا {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tehran", hourCycle: "h23" }).format(new Date(selectedSession.ends_at))}</p><p>وضعیت: {selectedSession.status === "scheduled" ? "برنامه‌ریزی‌شده" : selectedSession.status === "completed" ? "برگزارشده" : "لغوشده"}</p><button className="learning-secondary" type="button" onClick={() => navigateTab("materials", selectedSession.session_id)}>دیدن محتوای منتشرشدهٔ این جلسه</button></article>}
      </section>}
      {tab === "attendance" && (isTeacher ? <section className="learning-workspace-section"><SessionChooser sessions={sessions} selected={selectedSession} onSelect={(value) => navigateTab("attendance", value)} /><p className="learning-section-context">{selectedSession?.title || "جلسه‌ای انتخاب نشده است"}</p>{selectedSession ? <TeacherAttendancePanel classId={classId} session={selectedSession} /> : <div className="learning-panel learning-empty">برای ثبت حضور، ابتدا یک جلسهٔ واقعی ایجاد کنید.</div>}</section> : <section className="learning-panel learning-workspace-section"><h2>حضور من</h2>{detail.attendance?.items?.length ? detail.attendance.items.map((item) => <p key={item.session_id}><strong>{item.session_title}</strong> · {STATUS_LABELS[item.attendance_status]}</p>) : <p className="learning-material-empty">سابقهٔ حضوری برای این کلاس ثبت نشده است.</p>}</section>)}
      {tab === "materials" && <section className="learning-workspace-section"><SessionChooser sessions={sessions} selected={selectedSession} onSelect={(value) => navigateTab("materials", value)} /><p className="learning-section-context">{selectedSession?.title || "جلسه‌ای انتخاب نشده است"}</p>{selectedSession ? <MaterialPanel audience={audience} classId={classId} session={selectedSession} /> : <div className="learning-panel learning-empty">برای افزودن محتوا، ابتدا یک جلسهٔ واقعی ایجاد کنید.</div>}</section>}
      {tab === "assignments" && <AssignmentPanel audience={audience} classId={classId} sessions={sessions} />}
      {tab === "exams" && <ExamPanel audience={audience} classId={classId} />}
      {tab === "gradebook" && <GradebookPanel audience={audience} classId={classId} />}
      {tab === "communication" && <ClassMessagingPanel classId={classId} audience={audience} roster={workspace.roster?.items || []} />}
    </>}
  </section>;
}

function SessionChooser({ sessions, selected, onSelect }) {
  return <div className="learning-session-chooser"><label>انتخاب جلسه<select value={selected?.session_id || ""} onChange={(event) => onSelect(event.target.value)}><option value="">انتخاب جلسه</option>{sessions.map((session) => <option key={session.session_id} value={session.session_id}>{session.title} · {formatIsoDateTimePersian(session.starts_at)}</option>)}</select></label></div>;
}

export function TeacherClassWorkspace() { return <ClassWorkspace audience="teacher" />; }
export function StudentClassWorkspace() { return <ClassWorkspace audience="student" />; }
