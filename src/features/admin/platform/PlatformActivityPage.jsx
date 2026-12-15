import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DatePicker from "@hassanmojab/react-modern-calendar-datepicker";
import "@hassanmojab/react-modern-calendar-datepicker/lib/DatePicker.css";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { DataTable, DetailDrawer, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../../design-system/adminComponents";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { formatIsoDateTimePersian, isoDateToJalaliDay, jalaliDayToIsoDate } from "../../analytics/jalaliDateRange";
import "./platformPhase9.css";

const api = createGreenfield07HttpApi();
const nf = new Intl.NumberFormat("fa-IR");
const today = () => new Date().toISOString().slice(0, 10);
const daysBefore = (iso, count) => { const date = new Date(`${iso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() - count); return date.toISOString().slice(0, 10); };
const sources = { identity: "حساب و امنیت", institution_administration: "مدیریت مؤسسه" };
const outcomes = { success: ["موفق", "success"], denied: ["ردشده", "danger"], indeterminate: ["نامشخص", "warning"] };
const events = {
  teacher_application_approved: "تأیید درخواست مربی", institution_application_approved: "تأیید درخواست مؤسسه", application_rejected: "رد درخواست",
  password_login: "ورود با گذرواژه", otp_login: "ورود با پیامک", password_recovery_completed: "بازنشانی گذرواژه", session_issued: "ایجاد نشست", session_revoked: "لغو نشست",
  institution_created: "ایجاد مؤسسه", institution_name_updated: "به‌روزرسانی نام مؤسسه", invitation_created: "ایجاد دعوت عضویت", invitation_accepted: "پذیرش دعوت عضویت",
  membership_suspended: "توقف عضویت", membership_reactivated: "فعال‌سازی دوبارهٔ عضویت", role_assigned: "واگذاری نقش سازمانی", role_revoked: "لغو نقش سازمانی",
  administrator_succeeded: "جانشینی مدیر مؤسسه", administrator_revoked: "لغو انتصاب مدیر مؤسسه",
};

export default function PlatformActivityPage() {
  const [params, setParams] = useSearchParams();
  const current = useMemo(() => ({
    date_from: params.get("date_from") || daysBefore(today(), 29), date_to: params.get("date_to") || today(), q: params.get("q") || "",
    event_type: params.get("event_type") || "", outcome: params.get("outcome") || "", sort: params.get("sort") || "occurred_at",
    direction: params.get("direction") || "desc", page: Math.max(1, Number(params.get("page") || 1)), page_size: 25,
  }), [params]);
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [draftQ, setDraftQ] = useState(current.q); const [draftRange, setDraftRange] = useState(() => ({ from: isoDateToJalaliDay(current.date_from), to: isoDateToJalaliDay(current.date_to) }));
  const [detail, setDetail] = useState(null);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(() => !window.matchMedia?.("(max-width: 650px)").matches);
  const load = useCallback(async () => { setLoading(true); setError(""); try { setData(await api.platformActivity(current)); } catch (failure) { setError(greenfield07ErrorMessage(failure)); setData(null); } finally { setLoading(false); } }, [current]);
  useEffect(() => { setDraftQ(current.q); setDraftRange({ from: isoDateToJalaliDay(current.date_from), to: isoDateToJalaliDay(current.date_to) }); }, [current.q, current.date_from, current.date_to]);
  useEffect(() => { load(); }, [load]);
  function update(key, value) { const next = new URLSearchParams(params); if (value) next.set(key, String(value)); else next.delete(key); next.delete("page"); setParams(next); }
  function submit(event) { event.preventDefault(); const from = jalaliDayToIsoDate(draftRange.from); const to = jalaliDayToIsoDate(draftRange.to); if (!from || !to || from > to) return; const next = new URLSearchParams(params); next.set("date_from", from); next.set("date_to", to); if (draftQ.trim()) next.set("q", draftQ.trim()); else next.delete("q"); next.delete("page"); setParams(next); }
  const exportUrl = api.platformActivityCsvUrl(current);
  const columns = [
    { key: "occurred_at", label: "زمان", render: (row) => formatIsoDateTimePersian(row.occurred_at) },
    { key: "event_type", label: "رویداد", render: (row) => events[row.event_type] || "رویداد ثبت‌شده" },
    { key: "source", label: "منبع", render: (row) => sources[row.source] || "سایر" },
    { key: "actor_id", label: "عامل", render: (row) => row.actor_id ? <bdi dir="ltr">{row.actor_id}</bdi> : "سامانه / مجوز" },
    { key: "outcome", label: "نتیجه", render: (row) => <StatusBadge tone={outcomes[row.outcome]?.[1] || "neutral"}>{outcomes[row.outcome]?.[0] || "نامشخص"}</StatusBadge> },
    { key: "detail", label: "جزئیات", render: (row) => <button className="p9-link-button" type="button" onClick={() => setDetail(row)}>مشاهده</button> },
  ];
  return <main className="p9-page p9-activity-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title="سوابق فعالیت" description="رویدادهای موجود در ثبت‌های امنیتی و مدیریت مؤسسه؛ پوشش سوابق کامل نیست." actions={<a className="al-button al-button-secondary" href={exportUrl} download>دریافت CSV</a>} />
    {data?.coverage_note && <p className="p9-coverage-note"><HistoryRounded />{data.coverage_note}</p>}
    <form className="p9-activity-filters" onSubmit={submit}>
      <label className="p9-activity-search">جست‌وجو در شناسه یا نوع رویداد<div><SearchRounded /><input value={draftQ} maxLength={120} onChange={(event) => setDraftQ(event.target.value)} placeholder="شناسهٔ حساب یا رویداد" /></div></label>
      <button className="p9-mobile-filter-toggle" type="button" aria-expanded={advancedFiltersOpen} onClick={() => setAdvancedFiltersOpen((open) => !open)}>فیلترهای پیشرفته <span aria-hidden="true">{advancedFiltersOpen ? "−" : "+"}</span></button>
      <div className={`p9-advanced-filters${advancedFiltersOpen ? " is-open" : ""}`}>
        <label>بازهٔ زمانی شمسی<DatePicker value={draftRange} onChange={setDraftRange} locale="fa" calendarPopperPosition="bottom" inputPlaceholder="از تاریخ تا تاریخ" inputClassName="p9-date-input" colorPrimary="#5146C5" colorPrimaryLight="#EFEDFF" maximumDate={isoDateToJalaliDay(today())} /></label>
        <label>نوع فعالیت<select value={current.event_type} onChange={(event) => update("event_type", event.target.value)}><option value="">همهٔ رویدادها</option>{Object.entries(events).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>نتیجه<select value={current.outcome} onChange={(event) => update("outcome", event.target.value)}><option value="">همه</option>{Object.entries(outcomes).map(([key, value]) => <option key={key} value={key}>{value[0]}</option>)}</select></label>
        <label>مرتب‌سازی<select value={current.sort} onChange={(event) => update("sort", event.target.value)}><option value="occurred_at">زمان</option><option value="event_type">نوع رویداد</option><option value="outcome">نتیجه</option></select></label>
        <label>ترتیب<select value={current.direction} onChange={(event) => update("direction", event.target.value)}><option value="desc">جدیدتر</option><option value="asc">قدیمی‌تر</option></select></label>
      </div>
      <button className="al-button" type="submit" disabled={loading}>اعمال فیلتر</button>
    </form>
    {data && <div className="p9-activity-count">{nf.format(data.total || 0)} رخداد منطبق · صفحهٔ {nf.format(data.page || 1)} از {nf.format(Math.max(1, data.pages || 1))}</div>}
    {loading && <Skeleton lines={5} label="در حال دریافت سوابق فعالیت" />}
    {error && <ErrorState title="سوابق در دسترس نیست" description={error} onRetry={load} retrying={loading} />}
    {!loading && data && data.items.length === 0 && <EmptyState title="رخداد ثبت‌شده‌ای برای این فیلتر نیست" description="این نتیجه فقط شامل رویدادهای ثبت‌شده در منابع موجود است." />}
    {!loading && data?.items?.length > 0 && <>
      <DataTable className="p9-activity-table" columns={columns} rows={data.items} rowKey={(row) => row.id} />
      <div className="p9-activity-cards">{data.items.map((row) => <article key={row.id} className="p9-activity-card"><div><strong>{events[row.event_type] || "رویداد ثبت‌شده"}</strong><StatusBadge tone={outcomes[row.outcome]?.[1] || "neutral"}>{outcomes[row.outcome]?.[0] || "نامشخص"}</StatusBadge></div><dl className="p9-activity-card-meta"><div><dt>زمان</dt><dd>{formatIsoDateTimePersian(row.occurred_at)}</dd></div><div><dt>منبع</dt><dd>{sources[row.source] || "سایر"}</dd></div><div><dt>عامل</dt><dd>{row.actor_id ? <bdi dir="ltr">{row.actor_id.slice(0, 8)}…</bdi> : "سامانه / مجوز"}</dd></div><div><dt>هدف</dt><dd>{row.target_id ? <bdi dir="ltr">{row.target_id.slice(0, 8)}…</bdi> : "ثبت نشده"}</dd></div></dl><button className="p9-link-button" type="button" onClick={() => setDetail(row)}>جزئیات رویداد</button></article>)}</div>
      <nav className="p9-pagination" aria-label="صفحه‌های سوابق"><button type="button" disabled={current.page <= 1 || loading} onClick={() => update("page", current.page - 1)}>صفحهٔ قبل</button><span>{nf.format(current.page)} / {nf.format(Math.max(1, data.pages || 1))}</span><button type="button" disabled={current.page >= (data.pages || 1) || loading} onClick={() => update("page", current.page + 1)}>صفحهٔ بعد</button></nav>
    </>}
    <DetailDrawer open={Boolean(detail)} title="جزئیات رخداد ثبت‌شده" onClose={() => setDetail(null)}>
      {detail && <dl className="p9-profile-grid p9-event-detail"><div><dt>فعالیت</dt><dd>{events[detail.event_type] || "رویداد ثبت‌شده"}</dd></div><div><dt>منبع ثبت</dt><dd>{sources[detail.source] || "سایر"}</dd></div><div><dt>نتیجه</dt><dd>{outcomes[detail.outcome]?.[0] || "نامشخص"}</dd></div><div><dt>زمان</dt><dd>{formatIsoDateTimePersian(detail.occurred_at)}</dd></div><div><dt>عامل</dt><dd><bdi dir="ltr">{detail.actor_id || "سامانه / مجوز کنترل‌شده"}</bdi></dd></div><div><dt>هدف</dt><dd>{detail.target_id ? <bdi dir="ltr">{detail.target_id}</bdi> : "برای این رویداد ثبت نشده"}</dd></div><div><dt>شناسهٔ رویداد</dt><dd><bdi dir="ltr">{detail.id}</bdi></dd></div></dl>}
    </DetailDrawer>
  </main>;
}
