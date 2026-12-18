import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DatePicker from "@hassanmojab/react-modern-calendar-datepicker";
import "@hassanmojab/react-modern-calendar-datepicker/lib/DatePicker.css";
import ReactApexChart from "react-apexcharts";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import VerifiedUserOutlined from "@mui/icons-material/VerifiedUserOutlined";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import ClassOutlined from "@mui/icons-material/ClassOutlined";
import HowToRegOutlined from "@mui/icons-material/HowToRegOutlined";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import MarkEmailReadRounded from "@mui/icons-material/MarkEmailReadRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import { ChartCard, EmptyState, ErrorState, FilterBar, Skeleton, StatCard, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDatePersian, isoDateToJalaliDay, jalaliDayToIsoDate } from "./jalaliDateRange";
import { useTheme } from "../../design-system/ThemeProvider";
import "./analytics.css";

const api = createGreenfield07HttpApi();
const numberFa = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });
const today = () => new Date().toISOString().slice(0, 10);
const earlier = (date, days) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
};
const valueText = (value, suffix = "") => value === null || value === undefined ? "—" : `${numberFa.format(Number(value))}${suffix === "%" ? "٪" : suffix}`;
const scoreText = (value) => value === null || value === undefined ? "—" : <span className="analytics-score-value" dir="rtl"><bdi dir="ltr">{valueText(value)}</bdi><span>از</span><bdi dir="ltr">۲۰</bdi></span>;

function MetricCard({ label, value, note, icon, tone = "purple" }) {
  return <StatCard label={label} value={typeof value === "string" ? <bdi dir="auto">{value}</bdi> : value} note={note} icon={icon} tone={tone} />;
}

function TrendChart({ rows, title, onSelect }) {
  if (rows.length === 1) {
    const point = rows[0];
    const value = point.value === null || point.value === undefined ? "—" : numberFa.format(Number(point.value));
    return <section className="analytics-single-point" aria-label={title}>
      <h3>{title}</h3>
      <StatCard label={point.label || formatIsoDatePersian(point.date, { month: "long", day: "numeric" })} value={<bdi dir="auto">{value}</bdi>} note={point.value == null ? "برای این شاخص داده‌ای ثبت نشده است؛ مقدار صفر فرض نمی‌شود." : "یک دادهٔ ثبت‌شده در این بازه"} />
    </section>;
  }
  const max = Math.max(1, ...rows.filter((row) => row.value !== null && row.value !== undefined).map((row) => Number(row.value)));
  return <ChartCard title={title} className="analytics-chart">
    {rows.length ? <div className="analytics-bars">{rows.map((row) => { const pointValue = row.value === null || row.value === undefined ? null : Number(row.value); return <button key={`${row.date}-${row.class_id || ""}`} type="button" aria-label={`${row.label || row.date}: ${pointValue === null ? "داده ثبت نشده" : numberFa.format(pointValue)}`} title={`${row.label || row.date}: ${pointValue === null ? "داده ثبت نشده" : numberFa.format(pointValue)}`} onClick={() => onSelect?.(row.class_id)}>
      <span className="analytics-bar-track"><i style={{ height: `${pointValue !== null && pointValue > 0 ? Math.max(4, pointValue / max * 100) : 0}%` }} /></span>
      <small>{row.label || formatIsoDatePersian(row.date, { month: "numeric", day: "numeric" })}</small><b>{pointValue === null ? "—" : numberFa.format(pointValue)}</b>
    </button>; })}</div> : <EmptyState title="داده‌ای برای این بازه نیست" description="با انتخاب بازهٔ دیگری می‌توانید داده‌های ثبت‌شده را بررسی کنید." />}
  </ChartCard>;
}

const chartFont = '"AL LMS Yekan Bakh", sans-serif';
const chartPalettes = {
  light: { purple: "#5146C5", gold: "#967328", success: "#218C78", warning: "#9B641E", danger: "#A83345", blue: "#5672B8", grid: "#E2E5F2", muted: "#59617D", surface: "#FFFFFF" },
  dark: { purple: "#A79FFF", gold: "#E8C77F", success: "#69C9AC", warning: "#E8B96E", danger: "#F18C9A", blue: "#8FB0FF", grid: "#403D5C", muted: "#B8B5D0", surface: "#222137" },
};

function AccountGrowthChart({ rows, palette }) {
  if (!rows.length) return <ChartCard title="حساب‌های ایجادشده"><EmptyState title="داده‌ای برای این بازه نیست" description="با انتخاب بازهٔ دیگری می‌توانید داده‌های ثبت‌شده را بررسی کنید." /></ChartCard>;
  const categories = rows.map((row) => formatIsoDatePersian(row.date, { month: "numeric", day: "numeric" }));
  const series = [{ name: "حساب جدید", data: rows.map((row) => Number(row.value || 0)) }];
  const options = {
    chart: { type: "area", fontFamily: chartFont, foreColor: palette.muted, toolbar: { show: false }, zoom: { enabled: false }, parentHeightOffset: 0, animations: { enabled: true, speed: 220 } },
    colors: [palette.purple], dataLabels: { enabled: false }, stroke: { curve: "smooth", width: 3 },
    fill: { type: "gradient", gradient: { opacityFrom: 0.28, opacityTo: 0.02, stops: [0, 100] } },
    grid: { borderColor: palette.grid, strokeDashArray: 4, padding: { left: 3, right: 8 } },
    xaxis: { categories, tickAmount: Math.min(7, categories.length), labels: { rotate: -25, hideOverlappingLabels: true, style: { fontFamily: chartFont, fontSize: "11px", colors: palette.muted } }, axisBorder: { color: palette.grid }, axisTicks: { color: palette.grid }, tooltip: { enabled: false } },
    yaxis: { min: 0, forceNiceScale: true, decimalsInFloat: 0, labels: { formatter: (value) => numberFa.format(Math.round(value)), style: { fontFamily: chartFont, fontSize: "11px", colors: [palette.muted] } } },
    legend: { show: true, position: "top", horizontalAlign: "right", fontFamily: chartFont, fontSize: "12px", labels: { colors: palette.muted }, markers: { width: 9, height: 9, radius: 9 } },
    tooltip: { shared: false, x: { formatter: (_value, context) => formatIsoDatePersian(rows[context.dataPointIndex]?.date) }, y: { formatter: (value) => `${numberFa.format(value)} حساب` } },
    markers: { size: rows.length < 16 ? 3 : 0, hover: { size: 5 } },
  };
  return <ChartCard title="حساب‌های ایجادشده در بازه" description="تعداد روزانه بر اساس داده‌های ثبت‌شده؛ بدون درصد رشد برآوردی." className="analytics-chart analytics-apex-growth">
    <ReactApexChart type="area" height={245} options={options} series={series} />
  </ChartCard>;
}

function DonutChartCard({ title, rows, descriptions, palette, totalLabel }) {
  if (!rows.length) return <ChartCard title={title}><EmptyState title="داده‌ای ثبت نشده است" /></ChartCard>;
  const labels = rows.map((row) => descriptions[row.label] || "سایر وضعیت‌ها");
  const values = rows.map((row) => Number(row.value || 0));
  if (rows.length === 1) return <ChartCard title={title} description={totalLabel} className="analytics-chart analytics-single-category"><MetricCard label={labels[0]} value={valueText(values[0])} note="تنها دستهٔ ثبت‌شده" /></ChartCard>;
  const series = values.some((value) => value > 0) ? values : [];
  const options = {
    chart: { type: "donut", fontFamily: chartFont, foreColor: palette.muted, toolbar: { show: false }, animations: { enabled: true, speed: 220 } },
    labels, colors: rows.map((row) => palette[row.label] || palette.purple), dataLabels: { enabled: false },
    stroke: { width: 2, colors: [palette.surface] },
    legend: { show: series.length > 0, position: "bottom", fontFamily: chartFont, fontSize: "12px", markers: { width: 9, height: 9, radius: 9 }, itemMargin: { horizontal: 7, vertical: 4 }, formatter: (label, context) => `${label} · ${numberFa.format(values[context.seriesIndex])}` },
    tooltip: { y: { formatter: (value) => `${numberFa.format(value)} مورد` } },
    plotOptions: { pie: { donut: { size: "66%", labels: { show: true, name: { show: false }, value: { show: true, fontFamily: chartFont, fontSize: "25px", formatter: (value) => numberFa.format(value) }, total: { show: true, label: "جمع", fontFamily: chartFont, formatter: () => numberFa.format(values.reduce((sum, value) => sum + value, 0)) } } } } },
    responsive: [{ breakpoint: 650, options: { chart: { height: 260 }, legend: { fontSize: "11px", itemMargin: { horizontal: 5, vertical: 3 } } } }],
  };
  return <ChartCard title={title} description={totalLabel} className="analytics-chart analytics-apex-donut">
    {series.length ? <ReactApexChart type="donut" height={260} options={options} series={series} /> : <EmptyState title="دادهٔ ثبت‌شده‌ای برای این نمودار نیست" />}
  </ChartCard>;
}

function ParticipationChart({ assignment, exam, palette }) {
  const rows = [
    { label: "تکلیف", opportunities: Number(assignment?.opportunities || 0), participants: Number(assignment?.submissions || 0) },
    { label: "آزمون", opportunities: Number(exam?.opportunities || 0), participants: exam?.participations == null ? null : Number(exam.participations) },
  ];
  if (!rows.some((row) => row.opportunities > 0)) {
    return <ChartCard title="مقایسهٔ مشارکت تکلیف و آزمون" description="فرصت‌های منتشرشده در بازهٔ انتخابی"><EmptyState title="فرصت آموزشی در این بازه ثبت نشده است" /></ChartCard>;
  }
  const options = {
    chart: { type: "bar", fontFamily: chartFont, foreColor: palette.muted, toolbar: { show: false }, stacked: false },
    colors: [palette.gold, palette.purple], dataLabels: { enabled: false },
    plotOptions: { bar: { horizontal: false, borderRadius: 5, columnWidth: "48%" } },
    xaxis: { categories: rows.map((row) => row.label), labels: { style: { fontFamily: chartFont, colors: palette.muted } } },
    yaxis: { min: 0, forceNiceScale: true, decimalsInFloat: 0, labels: { formatter: (value) => numberFa.format(Math.round(value)), style: { fontFamily: chartFont, colors: [palette.muted] } } },
    grid: { borderColor: palette.grid, strokeDashArray: 4 },
    legend: { show: true, position: "top", horizontalAlign: "right", fontFamily: chartFont, labels: { colors: palette.muted } },
    tooltip: { y: { formatter: (value) => value == null ? "داده در دسترس نیست" : `${numberFa.format(value)} مورد` } },
  };
  return <ChartCard title="مقایسهٔ مشارکت تکلیف و آزمون" description="فرصت‌های منتشرشده در برابر مشارکت‌های یکتای قرآن‌آموز-آزمون؛ تلاش‌های تکراری جداگانه شمرده می‌شوند." className="analytics-chart">
    <ReactApexChart type="bar" height={270} options={options} series={[
      { name: "فرصت‌ها", data: rows.map((row) => row.opportunities) },
      { name: "مشارکت یکتای قرآن‌آموز-آزمون", data: rows.map((row) => row.participants) },
    ]} />
  </ChartCard>;
}

const PLATFORM_ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";

export default function AnalyticsPanel({ role, institutionId, reportMode = false, gradingSummary = null, gradingSummaryLoading = false, gradingSummaryError = "" }) {
  const { mode } = useTheme();
  const palette = chartPalettes[mode] || chartPalettes.light;
  const [end, setEnd] = useState(today());
  const [start, setStart] = useState(() => earlier(today(), 29));
  const [draftRange, setDraftRange] = useState(() => ({ from: isoDateToJalaliDay(earlier(today(), 29)), to: isoDateToJalaliDay(today()) }));
  const [courseId, setCourseId] = useState("");
  const [classId, setClassId] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const ownership = role === "teacher" && ["owned", "assigned"].includes(searchParams.get("ownership")) ? searchParams.get("ownership") : "all";
  const [visibleClassRows, setVisibleClassRows] = useState(5);
  const [visibleProgressRows, setVisibleProgressRows] = useState(8);
  const [options, setOptions] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(() => typeof window === "undefined" || window.innerWidth > 700);
  const reportTabs = role === "institution" ? [
    ["overview", "نمای کلی"], ["enrollment", "ثبت‌نام"], ["attendance", "حضور و غیاب"],
    ["progress", "پیشرفت یادگیری"], ["class-performance", "عملکرد کلاس‌ها"],
  ] : role === "teacher" ? [
    ["overview", "نمای کلی"], ["attendance", "حضور و غیاب"], ["assessments", "تکلیف و آزمون"],
    ["progress", "پیشرفت یادگیری"], ["class-performance", "عملکرد کلاس"], ["grading-workload", "حجم بازبینی"],
  ] : [
    ["overview", "نمای کلی"], ["accounts", "حساب‌ها"], ["institutions", "مؤسسه‌ها و مربیان"],
    ["education", "آموزش"], ["learning", "عملکرد یادگیری"], ["announcements", "اطلاعیه‌ها"],
  ];
  const requestedTab = searchParams.get("tab");
  const reportTab = reportTabs.some(([key]) => key === requestedTab) ? requestedTab : "overview";
  const activeReportTabRef = useRef(null);
  const filters = useMemo(() => ({ dateFrom: start, dateTo: end, courseId: courseId || undefined, classId: classId || undefined, ...(role === "teacher" ? { ownership } : {}) }), [start, end, courseId, classId, role, ownership]);
  const activeQuickRange = [7, 30, 90].find((days) => start === earlier(end, days - 1)) || null;

  useEffect(() => { setVisibleClassRows(5); setVisibleProgressRows(8); }, [reportTab, start, end, courseId, classId]);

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
  useEffect(() => {
    if (!reportMode) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    activeReportTabRef.current?.scrollIntoView?.({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest", inline: "nearest" });
  }, [reportMode, reportTab]);
  useEffect(() => {
    if (!reportMode) return undefined;
    const expandDesktopFilters = () => { if (window.innerWidth > 700) setFiltersOpen(true); };
    window.addEventListener("resize", expandDesktopFilters);
    return () => window.removeEventListener("resize", expandDesktopFilters);
  }, [reportMode]);
  const courses = [...new Map(options.map((row) => [row.course_id, { id: row.course_id, title: row.course_title }])).values()];
  const classes = options.filter((row) => !courseId || row.course_id === courseId);
  const metrics = data?.metrics || {};
  const examParticipationRate = metrics.exam_participations_in_period == null ? null : metrics.exam_participation_percent;
  const attendance = metrics.attendance || {};
  const exportUrl = role === "platform_admin" ? api.platformAnalyticsCsvUrl(filters)
    : role === "institution" ? api.adminInstitutionAnalyticsCsvUrl(institutionId, filters)
      : role === "teacher" ? api.teacherAnalyticsCsvUrl(filters) : "";
  const tableRows = role === "student" ? data?.classes || [] : data?.classes || [];
  const classPerformanceRows = data?.classes || [];
  const visibleClassPerformanceRows = classPerformanceRows.slice(0, visibleClassRows);

  async function submit(event) {
    event.preventDefault();
    const nextStart = jalaliDayToIsoDate(draftRange.from);
    const nextEnd = jalaliDayToIsoDate(draftRange.to);
    if (!nextStart || !nextEnd || nextStart > nextEnd) return;
    setStart(nextStart);
    setEnd(nextEnd);
    setClassId("");
  }
  function applyQuickRange(days) {
    const nextEnd = today();
    const nextStart = earlier(nextEnd, days - 1);
    setDraftRange({ from: isoDateToJalaliDay(nextStart), to: isoDateToJalaliDay(nextEnd) });
    setStart(nextStart);
    setEnd(nextEnd);
    setClassId("");
  }
  function chooseClass(id) {
    if (!id) return;
    setClassId(id);
    load({ ...filters, classId: id });
  }
  function chooseReportTab(tab) {
    const next = new URLSearchParams(searchParams);
    if (tab === "overview") next.delete("tab"); else next.set("tab", tab);
    setSearchParams(next, { replace: false });
  }
  function chooseOwnership(value) {
    setClassId("");
    const next = new URLSearchParams(searchParams);
    if (value === "all") next.delete("ownership"); else next.set("ownership", value);
    setSearchParams(next, { replace: false });
  }

  return <section className={`analytics-panel${reportMode ? " analytics-report-mode" : ""}`} dir="rtl" lang="fa" aria-labelledby={`analytics-title-${role}`}>
    <header className="analytics-heading"><div><h2 id={`analytics-title-${role}`}>{role === "platform_admin" ? "شاخص‌های سامانه" : "تحلیل و گزارش"}</h2></div>
      {exportUrl && <a className="analytics-export" href={exportUrl} download>دریافت CSV</a>}
    </header>
    <details className={`analytics-report-filter-details${reportMode ? "" : " analytics-filter-summary-hidden"}`} open={!reportMode || filtersOpen} onToggle={(event) => setFiltersOpen(event.currentTarget.open)}><summary>فیلترهای گزارش</summary>
    <FilterBar className="analytics-filters" onSubmit={submit}>
      <label className="analytics-date-range-label">بازهٔ زمانی شمسی<DatePicker value={draftRange} onChange={setDraftRange} locale="fa" calendarPopperPosition={reportMode ? "auto" : "bottom"} inputPlaceholder="انتخاب از تاریخ تا تاریخ" inputClassName="analytics-persian-date-input" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" maximumDate={isoDateToJalaliDay(today())} /></label>
      {role === "platform_admin" && data?.period && <span className="analytics-period-note">بازهٔ گزارش: {formatIsoDatePersian(data.period.from)} تا {formatIsoDatePersian(data.period.to)}</span>}
      {role !== "platform_admin" && <><label>دوره<select value={courseId} onChange={(event) => { setCourseId(event.target.value); setClassId(""); }}><option key="all-courses" value="">همهٔ دوره‌ها</option>{courses.map((course) => <option key={course.id || course.title} value={course.id}>{course.title}</option>)}</select></label>
        {role === "teacher" && <label>نوع دسترسی<select value={ownership} onChange={(event) => chooseOwnership(event.target.value)}><option value="all">کلاس‌های مستقل و واگذارشده</option><option value="owned">کلاس‌های مستقل من</option><option value="assigned">کلاس‌های واگذارشدهٔ فعال</option></select></label>}
        <label>کلاس<select value={classId} onChange={(event) => { const id = event.target.value; setClassId(id); if (id) load({ ...filters, classId: id }); else load({ ...filters, classId: undefined }); }}><option key="all-classes" value="">همهٔ کلاس‌ها</option>{classes.map((row) => <option key={row.class_id || row.class_title} value={row.class_id}>{row.class_title}</option>)}</select></label></>}
      <div className="analytics-quick-ranges" role="group" aria-label="بازه‌های سریع">
        {[7, 30, 90].map((days) => <button key={days} type="button" className={activeQuickRange === days ? "is-active" : ""} aria-pressed={activeQuickRange === days} disabled={loading} onClick={() => applyQuickRange(days)}>{numberFa.format(days)} روز</button>)}
      </div>
      <button type="submit" disabled={loading || !jalaliDayToIsoDate(draftRange.from) || !jalaliDayToIsoDate(draftRange.to) || jalaliDayToIsoDate(draftRange.from) > jalaliDayToIsoDate(draftRange.to)}>اعمال فیلتر</button>
    </FilterBar>
    </details>
    {reportMode && <><nav className="analytics-report-tabs" aria-label="بخش‌های گزارش" role="tablist">{reportTabs.map(([key, label]) => <button key={key} ref={reportTab === key ? activeReportTabRef : undefined} type="button" role="tab" aria-selected={reportTab === key} className={reportTab === key ? "active" : ""} onClick={() => chooseReportTab(key)}>{label}</button>)}</nav><p className="analytics-tab-hint">برای دیدن بخش‌های دیگر، افقی جابه‌جا شوید</p></>}
    {loading && <Skeleton className="analytics-dashboard-skeleton" lines={5} label="در حال دریافت گزارش سامانه" />}
    {error && <ErrorState title="گزارش اکنون در دسترس نیست" description={error} onRetry={() => load()} retrying={loading} />}
    {data && !loading && <>
      {role === "platform_admin" && <>
        {(!reportMode || reportTab === "overview") && <>
        <div className="analytics-kpi-grid">
          <MetricCard label="همهٔ حساب‌ها" value={valueText(metrics.accounts)} note={`جمع کل · افزوده در این بازه: ${valueText(metrics.accounts_in_period)}`} icon={<PeopleAltOutlined />} />
          <MetricCard label="مؤسسه‌های فعال" value={valueText(metrics.institutions)} note={`جمع کل · ایجادشده در این بازه: ${valueText(metrics.institutions_in_period)}`} icon={<AccountBalanceOutlined />} tone="gold" />
          <MetricCard label="مربیان فعال و تأییدشده" value={valueText(metrics.teachers)} note="جمع کل سامانه" icon={<VerifiedUserOutlined />} tone="success" />
          <MetricCard label="دوره‌ها" value={valueText(metrics.courses)} note={`جمع کل · ایجادشده در این بازه: ${valueText(metrics.courses_in_period)}`} icon={<MenuBookOutlined />} />
          <MetricCard label="کلاس‌ها" value={valueText(metrics.classes)} note={`جمع کل · ایجادشده در این بازه: ${valueText(metrics.classes_in_period)}`} icon={<ClassOutlined />} tone="gold" />
          <MetricCard label="همهٔ ثبت‌نام‌ها" value={valueText(metrics.enrollments)} note={`جمع کل · ثبت‌شده در این بازه: ${valueText(metrics.enrollments_in_period)}`} icon={<HowToRegOutlined />} tone="success" />
        </div>
        <section className="platform-pending-summary" aria-label="درخواست‌های در انتظار بررسی">
          <div><span className="platform-pending-mark" aria-hidden="true">✦</span><h3>درخواست‌های نیازمند بررسی</h3></div>
          <StatusBadge tone="warning">{valueText((data.application_status || []).find((row) => row.label === "pending")?.value)} در انتظار</StatusBadge>
          <Link className="analytics-export" to={`${PLATFORM_ROOT}/platform?state=pending`}>رفتن به بررسی درخواست‌ها</Link>
        </section>
        <div className="analytics-platform-charts"><AccountGrowthChart rows={data.account_growth || []} palette={palette} />
          <DonutChartCard title="توزیع نقش اصلی" rows={data.role_distribution || []} descriptions={{ platform_admin: "مدیر سامانه", institution: "مؤسسه", teacher: "مربی", student: "قرآن‌آموز" }} palette={{ ...palette, platform_admin: palette.purple, institution: palette.gold, teacher: palette.blue, student: palette.success }} totalLabel={`جمع کل: ${valueText((data.role_distribution || []).reduce((total, row) => total + Number(row.value || 0), 0))} حساب`} />
          <DonutChartCard title="وضعیت درخواست‌ها" rows={data.application_status || []} descriptions={{ pending: "در انتظار بررسی", approved: "تأییدشده", rejected: "ردشده" }} palette={{ ...palette, pending: palette.warning, approved: palette.success, rejected: palette.danger }} totalLabel={`جمع کل: ${valueText((data.application_status || []).reduce((total, row) => total + Number(row.value || 0), 0))} درخواست`} />
        </div>
        </>}
        {reportMode && <div className="analytics-report-sections">
          {reportTab === "accounts" && <section aria-labelledby="platform-report-accounts"><header><h3 id="platform-report-accounts">حساب‌ها، فعال‌سازی و تلفن</h3><p>توزیع وضعیت و تأیید تلفن، نمای لحظه‌ای است و با تغییر بازه عوض نمی‌شود.</p></header>
            <div className="analytics-platform-charts">
              <DonutChartCard title="وضعیت حساب‌ها" rows={data.account_status || []} descriptions={{ active: "فعال", suspended: "معلق", closed: "بسته", pending_verification: "در انتظار تأیید تلفن" }} palette={{ ...palette, active: palette.success, suspended: palette.warning, closed: palette.danger, pending_verification: palette.warning }} totalLabel="مجموع حساب‌ها · وضعیت فعلی" />
              <DonutChartCard title="تأیید شمارهٔ تلفن" rows={data.phone_verification || []} descriptions={{ verified: "تأییدشده", pending: "در انتظار تأیید", missing: "ثبت‌نشده", disputed: "نیازمند بررسی", retired: "غیرفعال" }} palette={{ ...palette, verified: palette.success, pending: palette.warning, missing: palette.muted, disputed: palette.danger, retired: palette.muted }} totalLabel="وضعیت فعلی شماره‌ها" />
              <DonutChartCard title="وضعیت درخواست‌ها" rows={data.application_status || []} descriptions={{ pending: "در انتظار بررسی", approved: "تأییدشده", rejected: "ردشده", not_required: "نیازی به بررسی ندارد" }} palette={{ ...palette, pending: palette.warning, approved: palette.success, rejected: palette.danger, not_required: palette.muted }} totalLabel="وضعیت فعلی درخواست مربیان و مؤسسه‌ها" />
            </div>
          </section>}
          {reportTab === "institutions" && <section aria-labelledby="platform-report-providers"><header><h3 id="platform-report-providers">مؤسسه‌ها و مربیان</h3><p>مربی مستقل یعنی حساب تأییدشده و فعال بدون وابستگی آموزشی فعال؛ گروه‌ها بر پایهٔ وضعیت فعلی محاسبه می‌شوند.</p></header>
            <div className="analytics-platform-charts"><DonutChartCard title="وابستگی مربیان تأییدشده" rows={data.teacher_affiliation || []} descriptions={{ independent: "مربی مستقل", affiliated: "دارای وابستگی مؤسسه‌ای" }} palette={{ ...palette, independent: palette.purple, affiliated: palette.gold }} totalLabel={`${valueText(metrics.teachers)} مربی فعال و تأییدشده`} />
              <MetricCard label="مؤسسه‌های فعال" value={valueText(metrics.institutions)} note="نمای لحظه‌ای" icon={<AccountBalanceOutlined />} tone="gold" />
              <MetricCard label="مربیان فعال و تأییدشده" value={valueText(metrics.teachers)} note="نمای لحظه‌ای" icon={<VerifiedUserOutlined />} tone="success" />
            </div>
          </section>}
          {reportTab === "education" && <section aria-labelledby="platform-report-education"><header><h3 id="platform-report-education">دوره‌ها، کلاس‌ها و ظرفیت</h3><p>وضعیت چرخهٔ آموزشی از وضعیت انتشار عمومی جداست. شاخص ظرفیت، تصویر فعلی همهٔ کلاس‌هاست.</p></header>
            <div className="analytics-kpi-grid"><MetricCard label="ظرفیت تکمیل‌شده" value={valueText(metrics.capacity_utilization_percent, "%")} note={`${valueText(data.capacity?.enrolled)} ثبت‌نام از ${valueText(data.capacity?.total_capacity)} صندلی`} icon={<HowToRegOutlined />} tone="success" /><MetricCard label="دوره‌های موجود" value={valueText(metrics.courses)} note="نمای لحظه‌ای" icon={<MenuBookOutlined />} /><MetricCard label="کلاس‌های موجود" value={valueText(metrics.classes)} note="نمای لحظه‌ای" icon={<ClassOutlined />} /></div>
            <div className="analytics-platform-charts">
              <DonutChartCard title="چرخهٔ آموزشی دوره‌ها" rows={data.course_lifecycle || []} descriptions={{ draft: "پیش‌نویس", published: "فعال آموزشی", archived: "بایگانی‌شده" }} palette={{ ...palette, draft: palette.warning, published: palette.success, archived: palette.muted }} totalLabel="همهٔ دوره‌ها · وضعیت فعلی" />
              <DonutChartCard title="انتشار عمومی دوره‌ها" rows={data.course_publication || []} descriptions={{ not_submitted: "ارسال‌نشده", pending: "در انتظار بررسی", approved: "تأییدشده", rejected: "ردشده", revoked: "لغوشده" }} palette={{ ...palette, not_submitted: palette.muted, pending: palette.warning, approved: palette.success, rejected: palette.danger, revoked: palette.blue }} totalLabel="وضعیت فعلی درخواست انتشار" />
              <DonutChartCard title="وضعیت چرخهٔ کلاس‌ها" rows={data.class_lifecycle || []} descriptions={{ scheduled: "برنامه‌ریزی‌شده", active: "فعال", completed: "پایان‌یافته", cancelled: "لغوشده", draft: "پیش‌نویس" }} palette={{ ...palette, scheduled: palette.blue, active: palette.success, completed: palette.purple, cancelled: palette.danger, draft: palette.warning }} totalLabel="همهٔ کلاس‌ها · وضعیت فعلی" />
            </div>
          </section>}
          {reportTab === "learning" && <section aria-labelledby="platform-report-participation"><header><h3 id="platform-report-participation">مشارکت آموزشی</h3><p>مقادیر این بخش فقط رکوردهای مشارکت را نشان می‌دهند؛ نبود داده صفرِ عملکرد محسوب نمی‌شود.</p></header>
            <div className="analytics-platform-charts"><DonutChartCard title="وضعیت‌های ثبت‌شدهٔ حضور" rows={data.attendance_status_in_period || []} descriptions={{ present: "حاضر", absent: "غایب", late: "با تأخیر", excused: "موجه" }} palette={{ ...palette, present: palette.success, absent: palette.danger, late: palette.warning, excused: palette.blue }} totalLabel={`علامت‌های به‌روزشده در بازه · ${valueText(metrics.attendance_marks_in_period)} ثبت`} />
              <ParticipationChart assignment={{ opportunities: metrics.assignment_opportunities_in_period, submissions: metrics.assignment_submissions_in_period }} exam={{ opportunities: metrics.exam_opportunities_in_period, participations: metrics.exam_participations_in_period }} palette={palette} />
              <MetricCard label="تکمیل تکلیف" value={valueText(metrics.assignment_participation_percent, "%")} note={`${valueText(metrics.assignment_submissions_in_period)} ارسال از ${valueText(metrics.assignment_opportunities_in_period)} فرصت`} />
              <MetricCard label="مشارکت یکتای قرآن‌آموز در آزمون" value={valueText(examParticipationRate, "%")} note={`${valueText(metrics.exam_participations_in_period)} مشارکت یکتای قرآن‌آموز-آزمون از ${valueText(metrics.exam_opportunities_in_period)} فرصت`} />
              <MetricCard label="مجموع تلاش‌های آزمون" value={valueText(metrics.exam_attempts_in_period)} note="تعداد کل تلاش‌ها؛ ممکن است یک قرآن‌آموز چند تلاش داشته باشد." />
            </div>
          </section>}
          {reportTab === "announcements" && <section aria-labelledby="platform-report-announcements"><header><h3 id="platform-report-announcements">تحویل اطلاعیه‌ها</h3><p>ارسال یعنی یک اعلان درون‌سامانه‌ای برای یک حساب؛ گیرندگان یکتا ممکن است در چند اطلاعیه تکرار شوند.</p></header>
            <div className="analytics-kpi-grid"><MetricCard label="کل ارسال‌ها" value={valueText(data.announcement_metrics?.deliveries)} note={`${valueText(data.announcement_metrics?.unique_recipients)} گیرندهٔ یکتا در بازه`} icon={<CampaignRounded />} /><MetricCard label="درصد مطالعه" value={valueText(data.announcement_metrics?.read_rate_percent, "%")} note={`${valueText(data.announcement_metrics?.read_deliveries)} خوانده از ${valueText(data.announcement_metrics?.deliveries)} ارسال`} icon={<MarkEmailReadRounded />} tone="success" /></div>
            <div className="analytics-platform-charts"><DonutChartCard title="وضعیت مطالعهٔ ارسال‌ها" rows={data.announcement_read_state || []} descriptions={{ read: "خوانده‌شده", unread: "خوانده‌نشده" }} palette={{ ...palette, read: palette.success, unread: palette.gold }} totalLabel={`${valueText(data.announcement_metrics?.deliveries)} ارسال در بازهٔ انتخابی`} /></div>
          </section>}
        </div>}
      </>}
      {role === "institution" && (!reportMode || reportTab === "overview") && <>
        <div className="analytics-kpi-grid">
          <MetricCard label="کلاس‌ها" value={valueText(metrics.class_count)} />
          <MetricCard label="مربیان فعال در کلاس‌ها" value={valueText(metrics.active_teacher_count)} />
          <MetricCard label="ثبت‌نام فعال در کلاس‌ها" value={valueText(metrics.enrolled)} note="جمع ثبت‌نام‌ها؛ شمار افراد یکتا نیست." />
          <MetricCard label="ظرفیت تکمیل‌شده" value={valueText(metrics.capacity_percent, "%")} note={`${valueText(metrics.enrolled)} از ${valueText(metrics.capacity)} صندلی`} />
          <MetricCard label="حضور به‌موقع یا حاضر" value={valueText(attendance.attendance_rate_percent, "%")} note={`${valueText(attendance.recorded)} ثبت‌شده · ${valueText(attendance.unrecorded)} ثبت‌نشده`} />
          <MetricCard label="تکمیل تکلیف‌ها" value={valueText(metrics.assignment_completion?.completion_percent, "%")} note={`${valueText(metrics.assignment_completion?.completed)} از ${valueText(metrics.assignment_completion?.expected)}`} />
          <MetricCard label="میانگین عملکرد آموزشی" value={scoreText(metrics.educational_performance?.mean_score_20)} note={`${valueText(metrics.educational_performance?.graded_outcomes)} نتیجهٔ منتشرشده`} />
        </div>
        <TrendChart rows={data.enrollment_trend || []} title="روند ثبت‌نام‌های کلاسی" />
      </>}
      {role === "institution" && reportMode && reportTab !== "overview" && <div className="analytics-report-sections institution-report-sections">
        {reportTab === "enrollment" && <section><header><h3>ثبت‌نام و ظرفیت کلاس‌ها</h3><p>ثبت‌نام‌ها شمار عضویت در کلاس هستند، نه شمار قرآن‌آموزان یکتا؛ ظرفیت، نمای کلاس‌های فیلترشده است.</p></header>
          <div className="analytics-kpi-grid"><MetricCard label="ثبت‌نام فعال" value={valueText(metrics.enrolled)} note="جمع ثبت‌نام‌های پذیرفته‌شده" icon={<HowToRegOutlined />} tone="success" /><MetricCard label="ظرفیت کل" value={valueText(metrics.capacity)} note="صندلی کلاس‌های فیلترشده" icon={<ClassOutlined />} /><MetricCard label="بهره‌برداری ظرفیت" value={valueText(metrics.capacity_percent, "%")} note="ثبت‌نام فعال تقسیم بر ظرفیت کل" /></div>
          <TrendChart rows={data.enrollment_trend || []} title="ثبت‌نام‌های جدید در بازه" />
        </section>}
        {reportTab === "attendance" && <section><header><h3>حضور و غیاب کلاس‌ها</h3><p>نرخ حضور از علامت‌های ثبت‌شده محاسبه می‌شود؛ موارد ثبت‌نشده در نرخ غیبت وارد نمی‌شوند.</p></header>
          <div className="analytics-kpi-grid"><MetricCard label="نرخ حضور به‌موقع یا حاضر" value={valueText(attendance.attendance_rate_percent, "%")} note={`${valueText(attendance.present)} حاضر و ${valueText(attendance.late)} با تأخیر از ${valueText(attendance.recorded)} علامت ثبت‌شده`} icon={<HowToRegOutlined />} tone="success" /><MetricCard label="مورد ثبت‌نشده" value={valueText(attendance.unrecorded)} note="جلسه‌های پایان‌یافتهٔ غیرلغوشده" /><MetricCard label="غایب" value={valueText(attendance.absent)} note="علامت غیبت ثبت‌شده" /></div>
          {!attendance.expected && <EmptyState title="دادهٔ حضور در این فیلتر موجود نیست" description="جلسه‌های برگزارنشده یا لغوشده در مخرج محاسبه نیستند." />}
        </section>}
        {reportTab === "progress" && <section><header><h3>پیشرفت یادگیری</h3><p>کارنامه بر اساس نتایج منتشرشده است؛ نتیجهٔ مفقود یا منتشرنشده صفر در نظر گرفته نمی‌شود.</p></header>
          <div className="analytics-kpi-grid"><MetricCard label="تکمیل تکلیف‌ها" value={valueText(metrics.assignment_completion?.completion_percent, "%")} note={`${valueText(metrics.assignment_completion?.completed)} ارسال از ${valueText(metrics.assignment_completion?.expected)} فرصت`} /><MetricCard label="تکلیف‌های بررسی‌شده" value={valueText(metrics.assignment_completion?.graded)} note="بررسی‌شده توسط مربی" /><MetricCard label="میانگین نتیجهٔ منتشرشده" value={scoreText(metrics.educational_performance?.mean_score_20)} note={`${valueText(metrics.educational_performance?.graded_outcomes)} نتیجهٔ نمره‌دار`} /></div>
        </section>}
        {reportTab === "class-performance" && <section><header><h3>عملکرد به تفکیک کلاس</h3><p>مقایسه بر پایهٔ داده‌های واقعی هر کلاس و نتیجه‌های منتشرشده است.</p></header>
          {!data.classes?.length && <EmptyState title="کلاسی با این فیلتر پیدا نشد" />}
          {classPerformanceRows.length > 0 && <div className="analytics-card analytics-table-wrap institution-class-performance-wrap"><table id="institution-class-performance-table" className="analytics-table"><thead><tr><th>کلاس</th><th>دوره</th><th>ثبت‌نام</th><th>ظرفیت</th><th>حضور</th><th>تکمیل تکلیف</th><th>میانگین منتشرشده</th></tr></thead><tbody>{visibleClassPerformanceRows.map((row) => <tr key={row.class_id}><td data-label="کلاس">{row.class_title}</td><td data-label="دوره">{row.course_title}</td><td data-label="ثبت‌نام">{valueText(row.enrolled)}</td><td data-label="ظرفیت">{valueText(row.capacity)}</td><td data-label="حضور">{valueText(row.attendance?.attendance_rate_percent, "%")}</td><td data-label="تکمیل تکلیف">{valueText(row.assignment_completion?.completion_percent, "%")}</td><td data-label="میانگین منتشرشده">{scoreText(row.educational_performance?.mean_score_20)}</td></tr>)}</tbody></table>
            {classPerformanceRows.length > 5 && <div className="analytics-progressive-controls" aria-controls="institution-class-performance-table"><span>{numberFa.format(visibleClassPerformanceRows.length)} از {numberFa.format(classPerformanceRows.length)} کلاس</span><div>{visibleClassPerformanceRows.length < classPerformanceRows.length && <button type="button" className="analytics-progressive-button" onClick={() => setVisibleClassRows((count) => Math.min(count + 5, classPerformanceRows.length))}>نمایش {numberFa.format(Math.min(5, classPerformanceRows.length - visibleClassPerformanceRows.length))} کلاس دیگر</button>}{visibleClassPerformanceRows.length > 5 && <button type="button" className="analytics-progressive-button analytics-progressive-secondary" onClick={() => setVisibleClassRows(5)}>نمایش کمتر</button>}</div></div>}
          </div>}
        </section>}
      </div>}
      {role === "teacher" && (!reportMode || reportTab === "overview") && <>
        <div className="analytics-kpi-grid"><MetricCard label="کلاس‌های در دسترس" value={valueText(metrics.class_count)} note="مالکیت مستقل و واگذاری فعلی" /><MetricCard label="ثبت‌نام‌های کلاسی" value={valueText(metrics.enrolled)} note="جمع ثبت‌نام‌ها؛ شمار افراد یکتا نیست." /><MetricCard label="علامت‌های حضور ثبت‌شده" value={valueText(attendance.recorded)} note={`${valueText(attendance.unrecorded)} حضور ثبت‌نشده`} /><MetricCard label="تکمیل تکلیف‌ها" value={valueText(metrics.assignment_completion?.completion_percent, "%")} note={`${valueText(metrics.assignment_completion?.completed)} از ${valueText(metrics.assignment_completion?.expected)} فرصت`} /><MetricCard label="میانگین تکلیف‌های نمره‌دار" value={scoreText(metrics.educational_performance?.assignments?.mean_score_20)} note={`${valueText(metrics.educational_performance?.assignments?.graded_outcomes)} نتیجه در بازه`} /><MetricCard label="میانگین نتایج آزمون" value={scoreText(metrics.educational_performance?.exams?.mean_score_20)} note={`${valueText(metrics.educational_performance?.exams?.graded_outcomes)} نتیجه در بازه`} /></div>
        <TrendChart rows={(data.classes || []).map((row) => ({ class_id: row.class_id, label: row.class_title, value: row.enrolled }))} title="ثبت‌نام‌ها به تفکیک کلاس · برای فیلتر روی ستون بزنید" onSelect={chooseClass} />
      </>}
      {role === "teacher" && reportMode && reportTab !== "overview" && <section className="analytics-report-sections teacher-report-sections">
        {reportTab === "attendance" && <section aria-labelledby="teacher-report-attendance"><header><h3 id="teacher-report-attendance">حضور و غیاب</h3><p>نرخ از علامت‌های ثبت‌شده محاسبه می‌شود؛ غیبت ثبت‌نشده فرض نمی‌شود. دوره و کلاس بر این بازه اعمال می‌شوند.</p></header>
          <div className="analytics-kpi-grid"><MetricCard label="نرخ حضور به‌موقع یا حاضر" value={valueText(attendance.attendance_rate_percent, "%")} note={`${valueText(attendance.present)} حاضر و ${valueText(attendance.late)} با تأخیر از ${valueText(attendance.recorded)} ثبت`} /><MetricCard label="غایب ثبت‌شده" value={valueText(attendance.absent)} /><MetricCard label="موجه ثبت‌شده" value={valueText(attendance.excused)} /><MetricCard label="ثبت‌نشده" value={valueText(attendance.unrecorded)} note="جلسهٔ پایان‌یافته و غیرلغوشده" /></div>
          {!(attendance.expected > 0) && <EmptyState title="دادهٔ حضور در این فیلتر موجود نیست" description="جلسهٔ برگزارنشده یا لغوشده در مخرج محاسبه نمی‌شود." />}
          {data.classes?.length > 0 && <div className="analytics-card analytics-table-wrap"><table className="analytics-table"><thead><tr><th>کلاس</th><th>ثبت‌شده</th><th>ثبت‌نشده</th><th>نرخ حضور</th><th>فضا</th></tr></thead><tbody>{data.classes.map((row) => <tr key={row.class_id}><td data-label="کلاس"><Link to={`${PLATFORM_ROOT}/teacher/workspace/classes/${encodeURIComponent(row.class_id)}?tab=attendance`}>{row.class_title}</Link></td><td data-label="ثبت‌شده">{valueText(row.attendance?.recorded)}</td><td data-label="ثبت‌نشده">{valueText(row.attendance?.unrecorded)}</td><td data-label="نرخ حضور">{valueText(row.attendance?.attendance_rate_percent, "%")}</td><td data-label="فضا">{row.owner_type === "institution" ? "واگذارشده" : "مستقل"}</td></tr>)}</tbody></table></div>}
        </section>}
        {reportTab === "assessments" && <section aria-labelledby="teacher-report-assessments"><header><h3 id="teacher-report-assessments">تکلیف‌ها و آزمون‌ها</h3><p>میانگین نمره فقط از نتیجه‌های نمره‌دار در بازه است؛ نبود نمره به معنی صفر نیست. شمارهای بازبینی در بخش «حجم بازبینی» نمای لحظه‌ای هستند.</p></header>
          <div className="analytics-kpi-grid"><MetricCard label="تکمیل فرصت‌های تکلیف" value={valueText(metrics.assignment_completion?.completion_percent, "%")} note={`${valueText(metrics.assignment_completion?.completed)} ارسال از ${valueText(metrics.assignment_completion?.expected)} فرصت منتشرشده`} /><MetricCard label="تکلیف‌های بررسی‌شده" value={valueText(metrics.assignment_completion?.graded)} note="نتیجهٔ آخرین تلاش بررسی‌شده" /><MetricCard label="میانگین تکلیف از ۲۰" value={scoreText(metrics.educational_performance?.assignments?.mean_score_20)} note={`${valueText(metrics.educational_performance?.assignments?.graded_outcomes)} نتیجهٔ تکلیف`} /><MetricCard label="مشارکت یکتای قرآن‌آموز-آزمون" value={valueText(metrics.exam_participations_in_period)} note={`${valueText(metrics.exam_participation_percent, "%")} · ${valueText(metrics.exam_opportunities_in_period)} فرصت در بازه`} /><MetricCard label="کل تلاش‌های آزمون در بازه" value={valueText(metrics.exam_attempts_in_period)} note="ممکن است هر قرآن‌آموز چند تلاش داشته باشد." /><MetricCard label="میانگین آزمون از ۲۰" value={scoreText(metrics.educational_performance?.exams?.mean_score_20)} note={`${valueText(metrics.educational_performance?.exams?.graded_outcomes)} تلاش نمره‌دار`} /></div>
          <div className="teacher-report-actions"><Link className="analytics-export" to={`${PLATFORM_ROOT}/teacher/assessments?view=assignments`}>مدیریت تکلیف‌ها</Link><Link className="analytics-export" to={`${PLATFORM_ROOT}/teacher/assessments?view=exams`}>مدیریت آزمون‌ها</Link><Link className="analytics-export" to={`${PLATFORM_ROOT}/teacher/assessments?view=queue`}>صف بازبینی</Link></div>
        </section>}
        {reportTab === "progress" && <section aria-labelledby="teacher-report-progress"><header><h3 id="teacher-report-progress">پیشرفت قرآن‌آموزان</h3><p>داده‌ها فقط قرآن‌آموزان فعال و تأییدشدهٔ کلاس‌های مجاز را شامل می‌شوند. نمرهٔ منتشرنشده در بخش گزارش مربی قابل بازبینی است؛ این صفحه نمره‌های مفقود را صفر نمی‌کند.</p></header>
          {data.students?.length ? <><div className="analytics-card analytics-table-wrap"><table className="analytics-table"><thead><tr><th>کلاس</th><th>قرآن‌آموز</th><th>حضور</th><th>تکمیل تکلیف</th><th>تکلیف / ۲۰</th><th>آزمون / ۲۰</th><th>جزئیات</th></tr></thead><tbody>{data.students.slice(0, visibleProgressRows).map((student, index) => <tr key={`${student.class_id}-${student.student_account_id || index}`}><td data-label="کلاس">{student.class_title}</td><td data-label="قرآن‌آموز">{student.display_name}</td><td data-label="حضور">{valueText(student.attendance_rate_percent, "%")}</td><td data-label="تکمیل تکلیف">{valueText(student.assignment_completion_percent, "%")}</td><td data-label="تکلیف / ۲۰">{scoreText(student.assignment_score_20)}</td><td data-label="آزمون / ۲۰">{scoreText(student.exam_score_20)}</td><td data-label="جزئیات"><Link to={`${PLATFORM_ROOT}/teacher/workspace/classes/${encodeURIComponent(student.class_id)}?tab=gradebook&student_id=${encodeURIComponent(student.student_account_id || "")}`}>دفتر نمره</Link></td></tr>)}</tbody></table></div>{data.students.length > visibleProgressRows && <div className="analytics-progressive-controls"><span>{numberFa.format(visibleProgressRows)} از {numberFa.format(data.students.length)} قرآن‌آموز</span><button type="button" className="analytics-progressive-button" onClick={() => setVisibleProgressRows((count) => Math.min(count + 8, data.students.length))}>نمایش بیشتر</button></div>}</> : <EmptyState title="پیشرفتی برای این فیلتر در دسترس نیست" description="برای نمایش، ثبت‌نام فعال و دادهٔ آموزشی لازم است." />}
        </section>}
        {reportTab === "class-performance" && <section aria-labelledby="teacher-report-class-performance"><header><h3 id="teacher-report-class-performance">عملکرد کلاس‌ها</h3><p>ثبت‌نام کلاس‌ها شمار ثبت‌نام است، نه قرآن‌آموز یکتا. عملکرد از دادهٔ گزارش‌شده در دورهٔ انتخابی است.</p></header>
          {!data.classes?.length ? <EmptyState title="کلاسی با فیلتر فعلی پیدا نشد" /> : <div className="teacher-report-class-grid">{data.classes.map((row) => <article className="teacher-report-class-card" key={row.class_id}><h4>{row.class_title}</h4><p>{row.course_title}</p><div><span>ثبت‌نام / ظرفیت</span><strong>{valueText(row.enrolled)} / {valueText(row.capacity)}</strong></div><div><span>حضور</span><strong>{valueText(row.attendance?.attendance_rate_percent, "%")}</strong></div><div><span>تکمیل تکلیف</span><strong>{valueText(row.assignment_completion?.completion_percent, "%")}</strong></div><div><span>میانگین نتیجهٔ نمره‌دار</span><strong>{scoreText(row.educational_performance?.mean_score_20)}</strong></div><Link to={`${PLATFORM_ROOT}/teacher/workspace/classes/${encodeURIComponent(row.class_id)}?tab=gradebook`}>دفتر نمره و پیشرفت</Link></article>)}</div>}
        </section>}
        {reportTab === "grading-workload" && <section aria-labelledby="teacher-report-workload"><header><h3 id="teacher-report-workload">حجم بازبینی جاری</h3><p>این شمارها تصویر لحظه‌ای از فعالیت‌های در دسترس هستند، نه محدود به بازهٔ تاریخ گزارش. فقط پاسخ‌هایی شمرده می‌شوند که اکنون نیاز به اقدام مربی دارند.</p></header>
          {gradingSummaryLoading && <Skeleton lines={2} label="در حال دریافت صف بازبینی" />}
          {gradingSummaryError && <ErrorState title="صف بازبینی در دسترس نیست" description={gradingSummaryError} />}
          {!gradingSummaryLoading && !gradingSummaryError && gradingSummary && <><div className="analytics-kpi-grid"><MetricCard label="پاسخ تکلیف در انتظار بازبینی" value={valueText(gradingSummary.pending_assignment_reviews)} note={`از ${valueText(gradingSummary.assignment_count)} تکلیف`} /><MetricCard label="تلاش آزمون در انتظار تصحیح" value={valueText(gradingSummary.pending_exam_reviews)} note={`از ${valueText(gradingSummary.exam_count)} آزمون`} /><MetricCard label="نتایج آزمون منتشرشده" value={valueText(gradingSummary.released_exam_results)} note="آزمون دارای نتیجهٔ منتشرشده" /><MetricCard label="تکلیف منتشرشده" value={valueText(gradingSummary.published_assignments)} note={`${valueText(gradingSummary.draft_assignments)} پیش‌نویس`} /></div><div className="teacher-report-actions"><Link className="analytics-export" to={`${PLATFORM_ROOT}/teacher/assessments?view=queue`}>رفتن به صف بازبینی</Link><Link className="analytics-export" to={`${PLATFORM_ROOT}/teacher/assessments?view=grading`}>نمره و انتشار</Link></div></>}
        </section>}
      </section>}
      {role === "student" && <>
        <div className="analytics-kpi-grid"><MetricCard label="کلاس‌های من" value={valueText(metrics.class_count)} /><MetricCard label="میانگین نمرهٔ منتشرشده" value={scoreText(metrics.academic_score_20)} note={metrics.academic_score_20 == null ? "هنوز نمره‌ای منتشر نشده است." : `${valueText(metrics.graded_outcomes)} نتیجهٔ نمره‌دار`} /><MetricCard label="میانگین تکلیف‌های نمره‌دار" value={scoreText(metrics.assignment_score_20)} /><MetricCard label="میانگین آزمون‌های منتشرشده" value={scoreText(metrics.released_exam_score_20)} /><MetricCard label="حضور به‌موقع یا حاضر" value={valueText(attendance.attendance_rate_percent, "%")} note={`${valueText(attendance.unrecorded)} جلسه ثبت‌نشده`} /><MetricCard label="تکلیف‌های در انتظار" value={valueText(metrics.upcoming_assignments)} /><MetricCard label="آزمون‌های پیش‌رو" value={valueText(metrics.upcoming_exams)} /></div>
        <TrendChart rows={(data.classes || []).filter((row) => row.academic_score_20 != null).map((row) => ({ class_id: row.class_id, label: row.class_title, value: Number(row.academic_score_20) }))} title="روند نمره‌های منتشرشده به تفکیک کلاس" />
        <div className="analytics-two-column"><section className="analytics-card"><h3>تکلیف‌های باقی‌مانده</h3>{data.upcoming_assignments?.length ? data.upcoming_assignments.map((row) => <p key={row.id}>{row.title} · {new Date(row.deadline).toLocaleDateString("fa-IR")}</p>) : <p className="analytics-empty">تکلیف باقی‌مانده‌ای ندارید.</p>}</section><section className="analytics-card"><h3>آزمون‌های پیش‌رو</h3>{data.upcoming_exams?.length ? data.upcoming_exams.map((row) => <p key={row.id}>{row.title} · {new Date(row.opens_at).toLocaleDateString("fa-IR")}</p>) : <p className="analytics-empty">آزمون پیش‌رویی برای این بازه نیست.</p>}</section></div>
      </>}
      {tableRows.length > 0 && role !== "platform_admin" && role !== "institution" && (!reportMode || role !== "teacher") && <section className="analytics-card analytics-table-wrap"><h3>{role === "student" ? "پیشرفت من در کلاس‌ها" : "شاخص‌های کلاس"}</h3><table className="analytics-table"><thead><tr><th>دوره / کلاس</th>{role === "student" ? <th>نمرهٔ منتشرشده</th> : <><th>ثبت‌نام / ظرفیت</th><th>تکمیل تکلیف</th><th>میانگین عملکرد</th></>}</tr></thead><tbody>{tableRows.map((row) => <tr key={row.class_id}><td data-label="دوره / کلاس">{row.course_title} · {row.class_title}</td>{role === "student" ? <td data-label="نمرهٔ منتشرشده">{row.academic_score_20 == null ? "بدون نتیجهٔ منتشرشده" : scoreText(row.academic_score_20)}</td> : <><td data-label="ثبت‌نام / ظرفیت"><bdi dir="auto">{valueText(row.enrolled)} از {valueText(row.capacity)}</bdi></td><td data-label="تکمیل تکلیف">{valueText(row.assignment_completion?.completion_percent, "%")}</td><td data-label="میانگین عملکرد">{scoreText(row.educational_performance?.mean_score_20)}</td></>}</tr>)}</tbody></table></section>}
      {role === "teacher" && !reportMode && data.students?.length > 0 && <section className="analytics-card analytics-table-wrap"><h3>پیشرفت قرآن‌آموزان</h3><table className="analytics-table"><thead><tr><th>کلاس</th><th>قرآن‌آموز</th><th>حضور</th><th>تکمیل تکلیف</th><th>نمرهٔ تکلیف</th><th>نمرهٔ آزمون</th></tr></thead><tbody>{data.students.map((student, index) => <tr key={`${student.class_id}-${student.display_name}-${index}`}><td data-label="کلاس">{student.class_title}</td><td data-label="قرآن‌آموز">{student.display_name}</td><td data-label="حضور">{valueText(student.attendance_rate_percent, "%")}</td><td data-label="تکمیل تکلیف">{valueText(student.assignment_completion_percent, "%")}</td><td data-label="نمرهٔ تکلیف">{scoreText(student.assignment_score_20)}</td><td data-label="نمرهٔ آزمون">{scoreText(student.exam_score_20)}</td></tr>)}</tbody></table></section>}
    </>}
  </section>;
}
