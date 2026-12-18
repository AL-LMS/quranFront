import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import RepeatRounded from "@mui/icons-material/RepeatRounded";
import DatePicker from "@hassanmojab/react-modern-calendar-datepicker";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDatePersian, formatIsoDateTimePersian, isoDateToJalaliDay, jalaliDayToIsoDate } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "@hassanmojab/react-modern-calendar-datepicker/lib/DatePicker.css";
import "./teacherSchedule.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const DAY_INDEX = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };
const n = new Intl.NumberFormat("fa-IR");
const clockDigits = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });
const statusLabel = { scheduled: "برنامه‌ریزی‌شده", completed: "برگزارشده", cancelled: "لغوشده" };

function tehranToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function addDays(value, days) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
function saturdayOf(value) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const saturdayIndex = (date.getUTCDay() + 1) % 7;
  return addDays(value, -saturdayIndex);
}
function tehranDate(value) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}
function scheduleDay(entry) {
  return Number.isInteger(entry.day_of_week) ? entry.day_of_week : DAY_INDEX[String(entry.day || "").toLowerCase()];
}
function scheduleTime(entry, currentKey, legacyKey) {
  const value = entry?.[currentKey] ?? entry?.[legacyKey];
  return typeof value === "string" && /^\d{2}:\d{2}(?::\d{2})?$/.test(value) ? value.slice(0, 5) : null;
}
function displayWeeklyTime(value) {
  if (!value) return null;
  const [hour, minute] = value.slice(0, 5).split(":").map(Number);
  return `${clockDigits.format(hour)}:${clockDigits.format(minute)}`;
}

export default function TeacherTeachingSchedule() {
  const [params, setParams] = useSearchParams();
  const from = params.get("from") || saturdayOf(tehranToday());
  const to = addDays(from, 6);
  const scope = ["all", "owned", "assigned"].includes(params.get("scope")) ? params.get("scope") : "all";
  const view = params.get("view") === "agenda" ? "agenda" : "week";
  const page = Math.max(1, Number(params.get("page") || 1));
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const set = useCallback((key, value) => setParams((current) => { const next = new URLSearchParams(current); value ? next.set(key, String(value)) : next.delete(key); next.delete("page"); return next; }), [setParams]);
  useEffect(() => {
    if (!params.has("view") && window.matchMedia?.("(max-width: 720px)").matches) {
      setParams((current) => { const next = new URLSearchParams(current); next.set("view", "agenda"); return next; }, { replace: true });
    }
  }, [params, setParams]);
  const refresh = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try { setState({ loading: false, error: "", data: await api.teacherSchedule({ from, to, scope, page, pageSize: 50 }) }); }
    catch (error) { setState({ loading: false, error: greenfield07ErrorMessage(error), data: null }); }
  }, [from, to, scope, page]);
  useEffect(() => { refresh(); }, [refresh]);
  const data = state.data;
  const recurring = useMemo(() => (data?.recurring_schedules || []).flatMap((row) => {
    const [sy, sm, sd] = row.start_date.split("-").map(Number);
    const [ey, em, ed] = row.end_date.split("-").map(Number);
    const start = Date.UTC(sy, sm - 1, sd); const end = Date.UTC(ey, em - 1, ed);
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(from, index); const [y, m, d] = date.split("-").map(Number); const timestamp = Date.UTC(y, m - 1, d);
      if (timestamp < start || timestamp > end) return null;
      const weekday = (new Date(timestamp).getUTCDay() + 1) % 7;
      const schedule = (Array.isArray(row.weekly_schedule) ? row.weekly_schedule : []).filter((item) => scheduleDay(item) === weekday);
      return schedule.map((entry) => ({ ...row, date, entry }));
    }).flat().filter(Boolean);
  }), [data, from]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(from, index)), [from]);
  const pageCount = Math.max(1, Math.ceil(Math.max(data?.session_total || 0, data?.recurring_total || 0) / 50));

  function moveWeek(delta) { set("from", addDays(from, delta * 7)); }
  function displayEvent(item) {
    const assigned = item.owner_type === "institution";
    const startsAt = scheduleTime(item.entry, "starts_at", "start");
    const endsAt = scheduleTime(item.entry, "ends_at", "end");
    return <article className="teacher-schedule-record" key={item.session_id || `${item.class_id}:${item.date}:${item.entry.starts_at}`}>
      <span className="teacher-schedule-record-icon" aria-hidden="true">{item.session_id ? <EventAvailableOutlined /> : <RepeatRounded />}</span>
      <span className="teacher-schedule-record-copy"><strong>{item.session_title || item.class_title}</strong><small>{item.course_title} · {item.class_title}</small><small>{assigned ? item.institution_name || "کلاس مؤسسه" : "کلاس مستقل شما"}</small></span>
      <span className="teacher-schedule-record-meta">{item.session_id ? <><time dateTime={item.starts_at}>{formatIsoDateTimePersian(item.starts_at)} تا {new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" }).format(new Date(item.ends_at))}</time><StatusBadge tone={item.session_status === "completed" ? "positive" : item.session_status === "cancelled" ? "danger" : "warning"}>{statusLabel[item.session_status] || "نامشخص"}</StatusBadge></> : <><time>{formatIsoDatePersian(item.date)}{startsAt ? ` · ${displayWeeklyTime(startsAt)}` : " · ساعت ثبت نشده"}{endsAt ? ` تا ${displayWeeklyTime(endsAt)}` : ""}</time><StatusBadge tone="neutral">تکرار هفتگی</StatusBadge></>}</span>
      <Link to={`${ROOT}/teacher/workspace/classes/${encodeURIComponent(item.class_id)}`}>فضای کلاس</Link>
    </article>;
  }

  return <main className="teacher-schedule-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="تقویم آموزش" title="برنامهٔ تدریس" description="جلسه‌های واقعی و زمان‌بندی تکرارشوندهٔ کلاس‌های مستقل و کلاس‌های واگذارشده را جداگانه ببینید." actions={<Link className="al-button al-button-secondary" to={`${ROOT}/teacher`}>بازگشت به نمای روزانه</Link>} />
    <section className="teacher-schedule-toolbar" aria-label="فیلتر برنامهٔ تدریس">
      <div className="teacher-schedule-week-controls"><button type="button" className="al-button al-button-secondary" onClick={() => moveWeek(-1)}>هفتهٔ قبل</button><label>انتخاب روز هفته<DatePicker value={isoDateToJalaliDay(from)} onChange={(value) => { const date = jalaliDayToIsoDate(value); if (date) set("from", saturdayOf(date)); }} locale="fa" calendarPopperPosition="auto" inputPlaceholder="انتخاب تاریخ شمسی" inputClassName="teacher-schedule-date" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" /></label><button type="button" className="al-button al-button-secondary" onClick={() => moveWeek(1)}>هفتهٔ بعد</button><button type="button" className="al-button al-button-secondary" onClick={() => set("from", saturdayOf(tehranToday()))}>این هفته</button></div>
      <div className="teacher-schedule-filter-controls"><label>منبع کلاس<select value={scope} onChange={(event) => set("scope", event.target.value)}><option value="all">همهٔ کلاس‌ها</option><option value="owned">کلاس‌های مستقل من</option><option value="assigned">کلاس‌های واگذارشده</option></select></label><div role="group" aria-label="نمایش برنامه" className="teacher-schedule-view-toggle"><button type="button" aria-pressed={view === "week"} className={view === "week" ? "is-active" : ""} onClick={() => set("view", "week")}>هفته</button><button type="button" aria-pressed={view === "agenda"} className={view === "agenda" ? "is-active" : ""} onClick={() => set("view", "agenda")}>فهرست</button></div></div>
    </section>
    <p className="teacher-schedule-definition"><EventAvailableOutlined aria-hidden="true" /> جلسهٔ ثبت‌شده <span>·</span><RepeatRounded aria-hidden="true" /> تکرار هفتگی کلاس</p>
    <p className="teacher-schedule-range">{formatIsoDatePersian(from)} تا {formatIsoDatePersian(to)}</p>
    {state.loading && <Skeleton lines={5} label="در حال دریافت برنامهٔ مربی" />}
    {!state.loading && state.error && <ErrorState title="برنامهٔ تدریس در دسترس نیست" description={state.error} onRetry={refresh} />}
    {!state.loading && !state.error && data && <>
      {view === "week" ? <div className="teacher-schedule-week-grid">{days.map((date) => {
        const [year, month, day] = date.split("-").map(Number); const weekday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 1) % 7;
        const sessions = (data.sessions || []).filter((item) => tehranDate(item.starts_at) === date);
        const repeats = recurring.filter((item) => item.date === date);
        return <section className="teacher-schedule-day" key={date}><header><span>{DAYS[weekday]}</span><strong>{formatIsoDatePersian(date, { day: "numeric" })}</strong></header>{sessions.length || repeats.length ? <div>{sessions.map(displayEvent)}{repeats.map(displayEvent)}</div> : <p>برنامه‌ای ثبت نشده است.</p>}</section>;
      })}</div> : <section className="teacher-schedule-agenda"><h2>جلسه‌های ثبت‌شده</h2>{data.sessions?.length ? data.sessions.map(displayEvent) : <EmptyState title="جلسهٔ ثبت‌شده‌ای در این بازه نیست" description="زمان‌بندی هفتگی با جلسهٔ برگزارشدنی یکی نیست؛ تکرارهای هفتگی جداگانه فهرست شده‌اند." />}<h2>تکرارهای برنامهٔ هفتگی</h2>{recurring.length ? recurring.map(displayEvent) : <EmptyState title="تکرار هفتگی در این بازه نیست" description="برای دیدن زمان‌بندی، کلاس برنامه‌ریزی‌شده‌ای را با برنامهٔ هفتگی ثبت کنید." />}</section>}
      {pageCount > 1 && <nav className="teacher-schedule-pagination" aria-label="صفحه‌های برنامهٔ تدریس"><button className="al-button al-button-secondary" type="button" disabled={page <= 1} onClick={() => set("page", page - 1)}>پیشین</button><span>صفحهٔ {n.format(page)} از {n.format(pageCount)} · {n.format(data.session_total || 0)} جلسهٔ ثبت‌شده · {n.format(data.recurring_total || 0)} تکرار</span><button className="al-button al-button-secondary" type="button" disabled={page >= pageCount} onClick={() => set("page", page + 1)}>بعدی</button></nav>}
    </>}
  </main>;
}
