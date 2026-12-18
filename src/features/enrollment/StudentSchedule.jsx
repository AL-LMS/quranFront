import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DatePicker from "@hassanmojab/react-modern-calendar-datepicker";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import RepeatRounded from "@mui/icons-material/RepeatRounded";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDatePersian, formatIsoDateTimePersian, isoDateToJalaliDay, jalaliDayToIsoDate } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "@hassanmojab/react-modern-calendar-datepicker/lib/DatePicker.css";
import "../teacher/teacherSchedule.css";
import "./studentSchedule.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const DAY_INDEX = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };
const fa = new Intl.NumberFormat("fa-IR");
const two = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });
const status = { scheduled: "برنامه‌ریزی‌شده", completed: "برگزارشده", cancelled: "لغوشده" };
function tehranToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}
function addDays(value, days) {
  const [year, month, day] = value.split("-").map(Number); const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
function saturdayOf(value) { const [y, m, d] = value.split("-").map(Number); return addDays(value, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1) % 7)); }
function tehranDate(value) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value)); }
function dayOf(item) { return Number.isInteger(item.day_of_week) ? item.day_of_week : DAY_INDEX[String(item.day || "").toLowerCase()]; }
function timeText(value) { if (!value || !/^\d{2}:\d{2}/.test(value)) return "ساعت ثبت نشده"; const [h, m] = value.split(":").map(Number); return `${two.format(h)}:${two.format(m)}`; }
function scheduleStart(item) { return item.starts_at || item.start; }
function scheduleEnd(item) { return item.ends_at || item.end; }
function ClassRoomLink({ item, session = false }) {
  const to = `${ROOT}/student/classes/${encodeURIComponent(item.class_id)}?tab=sessions${session && item.session_id ? `&session=${encodeURIComponent(item.session_id)}` : ""}`;
  return <Link to={to}>فضای کلاس</Link>;
}

export default function StudentSchedule() {
  const [params, setParams] = useSearchParams();
  const initial = params.get("from") || saturdayOf(tehranToday());
  const from = initial; const to = addDays(from, 6);
  const view = params.get("view") === "agenda" ? "agenda" : "week";
  const classId = params.get("class_id") || "";
  const page = Math.max(1, Number(params.get("page") || 1));
  const [classes, setClasses] = useState({ loading: true, items: [], error: "" });
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const set = useCallback((key, value) => setParams((current) => { const next = new URLSearchParams(current); value ? next.set(key, String(value)) : next.delete(key); next.delete("page"); return next; }), [setParams]);
  useEffect(() => { let active = true; api.studentClasses({ limit: 36, offset: 0 }).then((result) => { if (active) setClasses({ loading: false, items: result.items || [], error: "" }); }).catch((failure) => { if (active) setClasses({ loading: false, items: [], error: greenfield07ErrorMessage(failure) }); }); return () => { active = false; }; }, []);
  const refresh = useCallback(async () => { setState((current) => ({ ...current, loading: true, error: "" })); try { setState({ loading: false, data: await api.studentSchedule({ from, to, classId: classId || undefined, page, pageSize: 50 }), error: "" }); } catch (failure) { setState({ loading: false, data: null, error: greenfield07ErrorMessage(failure) }); } }, [from, to, classId, page]);
  useEffect(() => { refresh(); }, [refresh]);
  const data = state.data;
  const recurring = useMemo(() => (data?.recurring_schedules || []).flatMap((item) => {
    const [sy, sm, sd] = item.start_date.split("-").map(Number); const [ey, em, ed] = item.end_date.split("-").map(Number);
    const start = Date.UTC(sy, sm - 1, sd); const end = Date.UTC(ey, em - 1, ed);
    return Array.from({ length: 7 }, (_, index) => { const date = addDays(from, index); const [y, m, d] = date.split("-").map(Number); const stamp = Date.UTC(y, m - 1, d); if (stamp < start || stamp > end) return null; const weekday = (new Date(stamp).getUTCDay() + 1) % 7; return (item.weekly_schedule || []).filter((entry) => dayOf(entry) === weekday).map((entry) => ({ ...item, date, entry })); }).flat().filter(Boolean);
  }), [data, from]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(from, index)), [from]);
  const pageCount = Math.max(1, Math.ceil(Math.max(data?.session_total || 0, data?.recurring_total || 0) / 50));
  const move = (offset) => set("from", addDays(from, offset * 7));
  const sessionRow = (item) => <article className="teacher-schedule-record" key={item.session_id}>
    <span className="teacher-schedule-record-icon" aria-hidden="true"><EventAvailableOutlined /></span>
    <span className="teacher-schedule-record-copy"><strong>{item.session_title}</strong><small>{item.course_title} · {item.class_title}</small><small>{item.teacher_name || "مربی"}{item.institution_name ? ` · ${item.institution_name}` : ""}</small></span>
    <span className="teacher-schedule-record-meta"><time dateTime={item.starts_at}>{formatIsoDateTimePersian(item.starts_at)} تا {new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" }).format(new Date(item.ends_at))}</time><StatusBadge tone={item.session_status === "completed" ? "positive" : item.session_status === "cancelled" ? "danger" : "warning"}>{status[item.session_status] || "نامشخص"}</StatusBadge></span><ClassRoomLink item={item} session />
  </article>;
  const repeatRow = (item) => <article className="teacher-schedule-record" key={`${item.class_id}:${item.date}:${item.entry.starts_at}`}>
    <span className="teacher-schedule-record-icon" aria-hidden="true"><RepeatRounded /></span><span className="teacher-schedule-record-copy"><strong>{item.class_title}</strong><small>{item.course_title} · {item.teacher_name || "مربی"}</small><small>{item.institution_name || "کلاس مستقل"}</small></span>
    <span className="teacher-schedule-record-meta"><time>{formatIsoDatePersian(item.date)} · {timeText(scheduleStart(item.entry))} تا {timeText(scheduleEnd(item.entry))}</time><StatusBadge tone="neutral">تکرار هفتگی</StatusBadge></span><ClassRoomLink item={item} />
  </article>;
  return <main className="teacher-schedule-page student-schedule-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مسیر یادگیری شما" title="برنامهٔ کلاس‌ها" description="جلسه‌های واقعی را از برنامهٔ هفتگی تکرارشونده جدا ببینید." actions={<Link className="al-button al-button-secondary" to={`${ROOT}/student`}>بازگشت به نمای کلی</Link>} />
    <section className="teacher-schedule-toolbar" aria-label="فیلتر برنامهٔ کلاس‌ها"><div className="teacher-schedule-week-controls"><button type="button" className="al-button al-button-secondary" onClick={() => move(-1)}>هفتهٔ قبل</button><label>انتخاب هفته<DatePicker value={isoDateToJalaliDay(from)} onChange={(value) => { const date = jalaliDayToIsoDate(value); if (date) set("from", saturdayOf(date)); }} locale="fa" calendarPopperPosition="auto" inputPlaceholder="انتخاب تاریخ شمسی" inputClassName="teacher-schedule-date" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" /></label><button type="button" className="al-button al-button-secondary" onClick={() => move(1)}>هفتهٔ بعد</button><button type="button" className="al-button al-button-secondary" onClick={() => set("from", saturdayOf(tehranToday()))}>این هفته</button></div>
      <div className="teacher-schedule-filter-controls"><label>کلاس<select value={classId} onChange={(event) => set("class_id", event.target.value)}><option value="">همهٔ کلاس‌های پذیرفته‌شده</option>{classes.items.map((item) => <option value={item.class_id} key={item.class_id}>{item.course_title} · {item.class_title}</option>)}</select></label><div role="group" aria-label="نمایش برنامه" className="teacher-schedule-view-toggle"><button type="button" aria-pressed={view === "week"} className={view === "week" ? "is-active" : ""} onClick={() => set("view", "week")}>هفته</button><button type="button" aria-pressed={view === "agenda"} className={view === "agenda" ? "is-active" : ""} onClick={() => set("view", "agenda")}>فهرست</button></div></div></section>
    {classes.error && <ErrorState title="فهرست کلاس‌ها دریافت نشد" description={classes.error} />}
    <p className="teacher-schedule-definition"><EventAvailableOutlined aria-hidden="true" /> جلسهٔ ثبت‌شده <span>·</span><RepeatRounded aria-hidden="true" /> تکرار هفتگی کلاس</p><p className="teacher-schedule-range">{formatIsoDatePersian(from)} تا {formatIsoDatePersian(to)}</p>
    {state.loading && <Skeleton lines={5} label="در حال دریافت برنامهٔ کلاس‌ها" />}{!state.loading && state.error && <ErrorState title="برنامهٔ کلاس‌ها در دسترس نیست" description={state.error} onRetry={refresh} />}
    {!state.loading && !state.error && data && (view === "week" ? <div className="teacher-schedule-week-grid">{days.map((date) => { const [y, m, d] = date.split("-").map(Number); const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1) % 7; const sessions = (data.sessions || []).filter((item) => tehranDate(item.starts_at) === date); const repeats = recurring.filter((item) => item.date === date); return <section className="teacher-schedule-day" key={date}><header><span>{DAYS[weekday]}</span><strong>{formatIsoDatePersian(date, { day: "numeric" })}</strong></header>{sessions.length || repeats.length ? <div>{sessions.map(sessionRow)}{repeats.map(repeatRow)}</div> : <p>برنامه‌ای ثبت نشده است.</p>}</section>; })}</div> : <section className="teacher-schedule-agenda"><h2>جلسه‌های ثبت‌شده</h2>{data.sessions.length ? data.sessions.map(sessionRow) : <EmptyState title="جلسه‌ای در این بازه ثبت نشده است" description="وقتی برای کلاس پذیرفته‌شده جلسه ثبت شود، اینجا می‌بینید." />}<h2>برنامهٔ هفتگی تکرارشونده</h2>{recurring.length ? recurring.map(repeatRow) : <EmptyState title="تکراری در این بازه نیست" description="برنامهٔ هفتگی کلاس‌ها جدا از جلسه‌های واقعی نمایش داده می‌شود." />}</section>)}
    {!state.loading && data && pageCount > 1 && <nav className="teacher-schedule-pagination" aria-label="صفحه‌های برنامه"><button className="al-button al-button-secondary" type="button" disabled={page <= 1} onClick={() => set("page", page - 1)}>پیشین</button><span>صفحهٔ {fa.format(page)} از {fa.format(pageCount)}</span><button className="al-button al-button-secondary" type="button" disabled={page >= pageCount} onClick={() => set("page", page + 1)}>بعدی</button></nav>}
  </main>;
}
