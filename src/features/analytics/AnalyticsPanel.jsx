import { useCallback, useEffect, useMemo, useState } from "react";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./analytics.css";

const api = createGreenfield07HttpApi();
const numberFa = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });
const today = () => new Date().toISOString().slice(0, 10);
const earlier = (date, days) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
};
const valueText = (value, suffix = "") => value === null || value === undefined ? "—" : `${numberFa.format(Number(value))}${suffix}`;

function MetricCard({ label, value, note }) {
  return <article className="analytics-kpi"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</article>;
}

function TrendChart({ rows, title, onSelect }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.value || 0)));
  return <section className="analytics-card analytics-chart" aria-label={title}>
    <h3>{title}</h3>
    {rows.length ? <div className="analytics-bars">{rows.map((row) => <button key={`${row.date}-${row.class_id || ""}`} type="button" title={`${row.label || row.date}: ${numberFa.format(Number(row.value || 0))}`} onClick={() => onSelect?.(row.class_id)}>
      <span className="analytics-bar-track"><i style={{ height: `${Math.max(4, Number(row.value || 0) / max * 100)}%` }} /></span>
      <small>{row.label || row.date?.slice(5)}</small><b>{numberFa.format(Number(row.value || 0))}</b>
    </button>)}</div> : <p className="analytics-empty">برای این بازه داده‌ای ثبت نشده است.</p>}
  </section>;
}

export default function AnalyticsPanel({ role, institutionId }) {
  const [end, setEnd] = useState(today());
  const [start, setStart] = useState(() => earlier(today(), 29));
  const [courseId, setCourseId] = useState("");
  const [classId, setClassId] = useState("");
  const [options, setOptions] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const filters = useMemo(() => ({ dateFrom: start, dateTo: end, courseId: courseId || undefined, classId: classId || undefined }), [start, end, courseId, classId]);

  const load = useCallback(async (nextFilters = filters) => {
    setLoading(true); setError("");
    try {
      const result = role === "platform_admin" ? await api.platformAnalytics(nextFilters)
        : role === "institution" ? await api.adminInstitutionAnalytics(institutionId, nextFilters)
          : role === "teacher" ? await api.teacherAnalytics(nextFilters) : await api.studentAnalytics(nextFilters);
      setData(result);
      if (!nextFilters.classId) setOptions(result.classes || []);
    } catch (failure) { setData(null); setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [role, institutionId, filters]);

  useEffect(() => { load(); }, [load]);
  const courses = [...new Map(options.map((row) => [row.course_id, { id: row.course_id, title: row.course_title }])).values()];
  const classes = options.filter((row) => !courseId || row.course_id === courseId);
  const metrics = data?.metrics || {};
  const attendance = metrics.attendance || {};
  const exportUrl = role === "platform_admin" ? api.platformAnalyticsCsvUrl(filters)
    : role === "institution" ? api.adminInstitutionAnalyticsCsvUrl(institutionId, filters)
      : role === "teacher" ? api.teacherAnalyticsCsvUrl(filters) : "";
  const tableRows = role === "student" ? data?.classes || [] : data?.classes || [];

  async function submit(event) {
    event.preventDefault();
    setClassId("");
    await load({ dateFrom: start, dateTo: end, courseId: courseId || undefined });
  }
  function chooseClass(id) {
    if (!id) return;
    setClassId(id);
    load({ ...filters, classId: id });
  }

  return <section className="analytics-panel" dir="rtl" lang="fa" aria-labelledby={`analytics-title-${role}`}>
    <header className="analytics-heading"><div><span className="g08-kicker">گزارش‌های زنده</span><h2 id={`analytics-title-${role}`}>تحلیل و گزارش</h2><p>شاخص‌ها از اطلاعات ثبت‌شده و دسترسی جاری دریافت می‌شوند.</p></div>
      {exportUrl && <a className="analytics-export" href={exportUrl} download>دریافت CSV</a>}
    </header>
    <form className="analytics-filters" onSubmit={submit}>
      <label>از تاریخ<input type="date" value={start} max={end} onChange={(event) => setStart(event.target.value)} /></label>
      <label>تا تاریخ<input type="date" value={end} min={start} max={today()} onChange={(event) => setEnd(event.target.value)} /></label>
      {role !== "platform_admin" && <><label>دوره<select value={courseId} onChange={(event) => { setCourseId(event.target.value); setClassId(""); }}><option value="">همهٔ دوره‌ها</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
        <label>کلاس<select value={classId} onChange={(event) => { const id = event.target.value; setClassId(id); if (id) load({ ...filters, classId: id }); else load({ ...filters, classId: undefined }); }}><option value="">همهٔ کلاس‌ها</option>{classes.map((row) => <option key={row.class_id} value={row.class_id}>{row.class_title}</option>)}</select></label></>}
      <button type="submit" disabled={loading}>اعمال فیلتر</button>
    </form>
    {loading && <p className="analytics-state" role="status">در حال دریافت گزارش…</p>}
    {error && <p className="analytics-state analytics-error" role="alert">گزارش اکنون در دسترس نیست. {error}</p>}
    {data && !loading && <>
      {role === "platform_admin" && <>
        <div className="analytics-kpi-grid">
          <MetricCard label="حساب‌ها" value={valueText(metrics.accounts)} note={`در بازه: ${valueText(metrics.accounts_in_period)}`} />
          <MetricCard label="مؤسسه‌های فعال" value={valueText(metrics.institutions)} note={`ایجادشده در بازه: ${valueText(metrics.institutions_in_period)}`} />
          <MetricCard label="مربیان تأییدشده" value={valueText(metrics.teachers)} />
          <MetricCard label="دوره‌ها" value={valueText(metrics.courses)} />
          <MetricCard label="کلاس‌ها" value={valueText(metrics.classes)} />
          <MetricCard label="ثبت‌نام‌ها" value={valueText(metrics.enrollments)} note={`در بازه: ${valueText(metrics.enrollments_in_period)}`} />
        </div>
        <div className="analytics-two-column"><TrendChart rows={data.account_growth || []} title="رشد حساب‌ها در بازه" />
          <section className="analytics-card"><h3>توزیع نقش اصلی</h3><div className="analytics-chip-list">{(data.role_distribution || []).map((row) => <span key={row.label}>{({ platform_admin: "مدیر سامانه", institution: "مؤسسه", teacher: "مربی", student: "قرآن‌آموز" })[row.label] || row.label}<b>{valueText(row.value)}</b></span>)}</div><h3>وضعیت درخواست‌ها</h3><div className="analytics-chip-list">{(data.application_status || []).map((row) => <span key={row.label}>{({ pending: "در انتظار بررسی", approved: "تأییدشده", rejected: "ردشده" })[row.label] || row.label}<b>{valueText(row.value)}</b></span>)}</div></section>
        </div>
      </>}
      {role === "institution" && <>
        <div className="analytics-kpi-grid">
          <MetricCard label="کلاس‌ها" value={valueText(metrics.class_count)} />
          <MetricCard label="مربیان فعال در کلاس‌ها" value={valueText(metrics.active_teacher_count)} />
          <MetricCard label="قرآن‌آموزان" value={valueText(metrics.enrolled)} />
          <MetricCard label="ظرفیت تکمیل‌شده" value={valueText(metrics.capacity_percent, "%")} note={`${valueText(metrics.enrolled)} از ${valueText(metrics.capacity)} صندلی`} />
          <MetricCard label="حضور به‌موقع یا حاضر" value={valueText(attendance.attendance_rate_percent, "%")} note={`${valueText(attendance.recorded)} ثبت‌شده · ${valueText(attendance.unrecorded)} ثبت‌نشده`} />
          <MetricCard label="تکمیل تکلیف‌ها" value={valueText(metrics.assignment_completion?.completion_percent, "%")} note={`${valueText(metrics.assignment_completion?.completed)} از ${valueText(metrics.assignment_completion?.expected)}`} />
          <MetricCard label="میانگین عملکرد آموزشی" value={metrics.educational_performance?.mean_score_20 == null ? "—" : `${valueText(metrics.educational_performance.mean_score_20)}/۲۰`} note={`${valueText(metrics.educational_performance?.graded_outcomes)} نتیجهٔ منتشرشده`} />
        </div>
        <TrendChart rows={data.enrollment_trend || []} title="روند ثبت‌نام قرآن‌آموزان" />
      </>}
      {role === "teacher" && <>
        <div className="analytics-kpi-grid"><MetricCard label="کلاس‌های در دسترس" value={valueText(metrics.class_count)} /><MetricCard label="قرآن‌آموزان" value={valueText(metrics.enrolled)} /><MetricCard label="حضور و غیاب ثبت‌شده" value={valueText(attendance.recorded)} /><MetricCard label="تکمیل تکلیف‌ها" value={valueText(metrics.assignment_completion?.completion_percent, "%")} /><MetricCard label="میانگین تکلیف‌های نمره‌دار" value={metrics.educational_performance?.assignments?.mean_score_20 == null ? "—" : `${valueText(metrics.educational_performance.assignments.mean_score_20)}/۲۰`} note={`${valueText(metrics.educational_performance?.assignments?.graded_outcomes)} تکلیف`} /><MetricCard label="میانگین نتایج آزمون" value={metrics.educational_performance?.exams?.mean_score_20 == null ? "—" : `${valueText(metrics.educational_performance.exams.mean_score_20)}/۲۰`} note={`${valueText(metrics.educational_performance?.exams?.graded_outcomes)} آزمون`} /></div>
        <TrendChart rows={(data.classes || []).map((row) => ({ class_id: row.class_id, label: row.class_title, value: row.enrolled }))} title="تعداد قرآن‌آموزان کلاس‌ها · برای فیلتر روی ستون بزنید" onSelect={chooseClass} />
      </>}
      {role === "student" && <>
        <div className="analytics-kpi-grid"><MetricCard label="کلاس‌های من" value={valueText(metrics.class_count)} /><MetricCard label="میانگین نمرهٔ منتشرشده" value={metrics.academic_score_20 == null ? "—" : `${valueText(metrics.academic_score_20)}/۲۰`} note={metrics.academic_score_20 == null ? "هنوز نمره‌ای منتشر نشده است." : `${valueText(metrics.graded_outcomes)} نتیجهٔ نمره‌دار`} /><MetricCard label="میانگین تکلیف‌های نمره‌دار" value={metrics.assignment_score_20 == null ? "—" : `${valueText(metrics.assignment_score_20)}/۲۰`} /><MetricCard label="میانگین آزمون‌های منتشرشده" value={metrics.released_exam_score_20 == null ? "—" : `${valueText(metrics.released_exam_score_20)}/۲۰`} /><MetricCard label="حضور به‌موقع یا حاضر" value={valueText(attendance.attendance_rate_percent, "%")} note={`${valueText(attendance.unrecorded)} جلسه ثبت‌نشده`} /><MetricCard label="تکلیف‌های در انتظار" value={valueText(metrics.upcoming_assignments)} /><MetricCard label="آزمون‌های پیش‌رو" value={valueText(metrics.upcoming_exams)} /></div>
        <TrendChart rows={(data.classes || []).filter((row) => row.academic_score_20 != null).map((row) => ({ class_id: row.class_id, label: row.class_title, value: Number(row.academic_score_20) }))} title="روند نمره‌های منتشرشده به تفکیک کلاس" />
        <div className="analytics-two-column"><section className="analytics-card"><h3>تکلیف‌های باقی‌مانده</h3>{data.upcoming_assignments?.length ? data.upcoming_assignments.map((row) => <p key={row.id}>{row.title} · {new Date(row.deadline).toLocaleDateString("fa-IR")}</p>) : <p className="analytics-empty">تکلیف باقی‌مانده‌ای ندارید.</p>}</section><section className="analytics-card"><h3>آزمون‌های پیش‌رو</h3>{data.upcoming_exams?.length ? data.upcoming_exams.map((row) => <p key={row.id}>{row.title} · {new Date(row.opens_at).toLocaleDateString("fa-IR")}</p>) : <p className="analytics-empty">آزمون پیش‌رویی برای این بازه نیست.</p>}</section></div>
      </>}
      {tableRows.length > 0 && role !== "platform_admin" && <section className="analytics-card analytics-table-wrap"><h3>{role === "student" ? "پیشرفت من در کلاس‌ها" : "شاخص‌های کلاس"}</h3><table className="analytics-table"><thead><tr><th>دوره / کلاس</th>{role === "student" ? <th>نمرهٔ منتشرشده</th> : <><th>ثبت‌نام / ظرفیت</th><th>تکمیل تکلیف</th><th>میانگین عملکرد</th></>}</tr></thead><tbody>{tableRows.map((row) => <tr key={row.class_id}><td>{row.course_title} · {row.class_title}</td>{role === "student" ? <td>{row.academic_score_20 == null ? "بدون نتیجهٔ منتشرشده" : `${valueText(row.academic_score_20)}/۲۰`}</td> : <><td>{valueText(row.enrolled)} / {valueText(row.capacity)}</td><td>{valueText(row.assignment_completion?.completion_percent, "%")}</td><td>{row.educational_performance?.mean_score_20 == null ? "—" : `${valueText(row.educational_performance.mean_score_20)}/۲۰`}</td></>}</tr>)}</tbody></table></section>}
      {role === "teacher" && data.students?.length > 0 && <section className="analytics-card analytics-table-wrap"><h3>پیشرفت قرآن‌آموزان</h3><table className="analytics-table"><thead><tr><th>کلاس</th><th>قرآن‌آموز</th><th>حضور</th><th>تکمیل تکلیف</th><th>نمرهٔ تکلیف</th><th>نمرهٔ آزمون</th></tr></thead><tbody>{data.students.map((student, index) => <tr key={`${student.class_id}-${student.display_name}-${index}`}><td>{student.class_title}</td><td>{student.display_name}</td><td>{valueText(student.attendance_rate_percent, "%")}</td><td>{valueText(student.assignment_completion_percent, "%")}</td><td>{student.assignment_score_20 == null ? "—" : `${valueText(student.assignment_score_20)}/۲۰`}</td><td>{student.exam_score_20 == null ? "—" : `${valueText(student.exam_score_20)}/۲۰`}</td></tr>)}</tbody></table></section>}
    </>}
  </section>;
}
