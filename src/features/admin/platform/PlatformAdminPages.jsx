import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AssignmentTurnedInOutlined from "@mui/icons-material/AssignmentTurnedInOutlined";
import HourglassTopOutlined from "@mui/icons-material/HourglassTopOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { ConfirmDialog, DataTable, DetailDrawer, EmptyState, ErrorState, FilterBar, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import { formatIsoDatePersian } from "../../analytics/jalaliDateRange";
import "./platformAdminPages.css";

const api = createGreenfield07HttpApi();
const roleNames = { teacher: "مربی", institution: "مؤسسه" };
const stateNames = { pending: "در انتظار بررسی", rejected: "ردشده", approved: "تأییدشده" };
const phoneNames = { verified: ["تأییدشده", "positive"], pending: ["در انتظار تأیید تلفن", "warning"], disputed: ["مورد اختلاف", "danger"], retired: ["غیرفعال", "neutral"], unavailable: ["نامشخص", "neutral"] };
const accountNames = { active: ["فعال", "positive"], pending_verification: ["در انتظار بررسی حساب", "warning"], suspended: ["معلق", "danger"], closed: ["بسته", "neutral"] };
const defaults = { state: "pending", role: "", search: "", sort: "requested_at", direction: "desc", page: "1", page_size: "20" };
const num = new Intl.NumberFormat("fa-IR");
const statusChip = (value, map) => { const [label, tone] = map[value] || ["نامشخص", "neutral"]; return <StatusBadge tone={tone}>{label}</StatusBadge>; };

export function applicationApprovalEligibility(application) {
  if (!application || !["pending", "rejected"].includes(application.approval_state)) return { eligible: false, reason: "این درخواست در وضعیت قابل بررسی نیست." };
  if (application.phone_verification_state && application.phone_verification_state !== "verified") return { eligible: false, reason: "تلفن این حساب هنوز تأیید نشده است." };
  const missing = [];
  if (typeof application.display_name !== "string" || !application.display_name.trim()) missing.push("نام نمایشی");
  if (typeof application.summary !== "string" || !application.summary.trim()) missing.push("معرفی کوتاه");
  if (application.primary_role === "institution") {
    if (typeof application.organization_name !== "string" || !application.organization_name.trim()) missing.push("نام مؤسسه");
    if (typeof application.organization_code !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(application.organization_code.trim())) missing.push("کد پیشنهادی مؤسسه");
  } else if (application.primary_role !== "teacher") return { eligible: false, reason: "نوع این درخواست قابل بررسی نیست." };
  return missing.length ? { eligible: false, reason: `برای تأیید، این موارد را تکمیل کنید: ${missing.join("، ")}.` } : { eligible: true, reason: "" };
}

export default function PlatformAdminPages() {
  const [params, setParams] = useSearchParams();
  const paramsKey = params.toString();
  const current = useMemo(() => {
    const query = new URLSearchParams(paramsKey);
    return Object.fromEntries(Object.keys(defaults).map((key) => [key, query.get(key) || defaults[key]]));
  }, [paramsKey]);
  const [draftSearch, setDraftSearch] = useState(current.search);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [notice, setNotice] = useState("");
  const [reason, setReason] = useState("");
  const [decision, setDecision] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const updateQuery = useCallback((updates, { resetPage = true } = {}) => {
    const next = new URLSearchParams(paramsKey);
    Object.entries(updates).forEach(([key, value]) => value ? next.set(key, String(value)) : next.delete(key));
    if (resetPage && !Object.hasOwn(updates, "page")) next.delete("page");
    setParams(next, { replace: true });
  }, [paramsKey, setParams]);

  const load = useCallback(async () => {
    const query = Object.fromEntries(Object.keys(defaults).map((key) => [key, current[key]]));
    setLoading(true); setError("");
    try { setResult(await api.platformApplications(query)); }
    catch (failure) { setResult(null); setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [current]);
  useEffect(() => { setDraftSearch(current.search); }, [current.search]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!loading && result && Number(current.page) > Math.max(1, Number(result.pages || 0))) {
      updateQuery({ page: String(Math.max(1, Number(result.pages || 1))) }, { resetPage: false });
    }
  }, [current.page, loading, result, updateQuery]);

  const applicationId = new URLSearchParams(paramsKey).get("application");
  const loadDetail = useCallback(async (id) => {
    if (!id) { setSelected(null); setDetailError(""); return; }
    setDetailLoading(true); setDetailError("");
    try { setSelected(await api.platformApplication(id)); }
    catch (failure) { setSelected(null); setDetailError(greenfield07ErrorMessage(failure)); }
    finally { setDetailLoading(false); }
  }, []);
  useEffect(() => { loadDetail(applicationId); }, [applicationId, loadDetail]);

  function open(row) { setReason(""); setNotice(""); updateQuery({ application: row.account_id }, { resetPage: false }); }
  function onFilter(key, value) { updateQuery({ [key]: value, page: "1" }, { resetPage: false }); }
  function search(event) { event.preventDefault(); updateQuery({ search: draftSearch.trim(), page: "1" }, { resetPage: false }); }
  const closeDetail = () => updateQuery({ application: "" }, { resetPage: false });
  const eligibilityLocal = applicationApprovalEligibility(selected);
  const canApprove = selected?.approval_eligible === undefined ? eligibilityLocal.eligible : selected.approval_eligible;
  const eligibilityReason = selected?.approval_eligible === false
    ? (!selected.profile_complete ? applicationApprovalEligibility(selected).reason : selected.phone_verification_state !== "verified" ? "تأیید تلفن برای بررسی درخواست لازم است." : "این حساب در وضعیت قابل تأیید نیست.")
    : eligibilityLocal.reason;

  async function submitDecision() {
    if (!selected || busy) return;
    if (decision === "reject" && !reason.trim()) { setError("برای رد درخواست، دلیل بررسی را وارد کنید."); setDecision(""); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const updated = decision === "approve"
        ? await api.approvePlatformApplication(selected.account_id)
        : await api.rejectPlatformApplication(selected.account_id, reason.trim());
      setSelected(updated);
      setNotice(decision === "approve" ? "درخواست تأیید شد." : "رد درخواست و بازخورد ثبت شد.");
      setDecision("");
      await load();
      await loadDetail(selected.account_id);
    } catch (failure) {
      if (failure?.status === 409 && failure?.code === "application_profile_incomplete") {
        const conflict = "پروفایل پس از بارگذاری تغییر کرده یا ناقص است؛ اطلاعات تازه را بررسی کنید.";
        await load(); await loadDetail(selected.account_id);
        setError(conflict);
      } else if (failure?.status === 409) {
        const conflict = "وضعیت درخواست هم‌زمان تغییر کرده است. اطلاعات تازه بارگذاری شد.";
        await load(); await loadDetail(selected.account_id);
        setError(conflict);
      } else setError(greenfield07ErrorMessage(failure));
    }
    finally { setBusy(false); }
  }

  const rows = result?.items || [];
  const summary = result?.summary || {};
  const pages = Math.max(1, Number(result?.pages || 1));
  const columns = [
    { key: "display_name", label: "متقاضی", render: (row) => <button type="button" className="platform-applicant-name" onClick={() => open(row)}>{row.display_name?.trim() || "پروفایل تکمیل‌نشده"}</button> },
    { key: "primary_role", label: "نقش", render: (row) => roleNames[row.primary_role] || "—" },
    { key: "approval_state", label: "وضعیت درخواست", render: (row) => statusChip(row.approval_state, { pending: [stateNames.pending, "warning"], rejected: [stateNames.rejected, "danger"], approved: [stateNames.approved, "positive"] }) },
    { key: "phone_verification_state", label: "تلفن", render: (row) => statusChip(row.phone_verification_state, phoneNames) },
    { key: "profile_complete", label: "تکمیل پروفایل", render: (row) => row.profile_complete ? statusChip("complete", { complete: ["تکمیل‌شده", "positive"] }) : statusChip("incomplete", { incomplete: ["ناقص", "warning"] }) },
    { key: "requested_at", label: "زمان ثبت", render: (row) => formatIsoDatePersian(row.requested_at?.slice(0, 10)) },
    { key: "review", label: "جزئیات", render: (row) => <button className="al-button al-button-secondary platform-open-review" type="button" onClick={() => open(row)}>بررسی</button> },
  ];

  return <main className="platform-admin-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title="بررسی درخواست‌ها" description="درخواست مربیان و مؤسسه‌ها را با اطلاعات ثبت‌شده بررسی کنید." />
    <section className="platform-application-kpis" aria-label="خلاصه درخواست‌ها">
      <StatCard label="همهٔ درخواست‌ها" value={num.format(summary.total || 0)} icon={<AssignmentTurnedInOutlined />} note="مربی و مؤسسه" />
      <StatCard label="در انتظار بررسی" value={num.format(summary.pending || 0)} icon={<HourglassTopOutlined />} tone="gold" note="صف فعلی" />
      <StatCard label="مربیان" value={num.format(summary.teacher || 0)} icon={<SchoolOutlined />} note="همهٔ وضعیت‌ها" />
      <StatCard label="مؤسسه‌ها" value={num.format(summary.institution || 0)} icon={<AccountBalanceOutlined />} note="همهٔ وضعیت‌ها" />
    </section>
    <FilterBar className="platform-application-filters" onSubmit={search}>
      <label className="platform-application-search">جست‌وجوی درخواست<input value={draftSearch} maxLength={80} onChange={(event) => setDraftSearch(event.target.value)} placeholder="نام، نام مؤسسه یا شناسهٔ حساب" /></label>
      <button className="platform-application-filter-toggle" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>{filtersOpen ? "بستن فیلترها" : "نمایش فیلترها"}</button>
      <div className={`platform-application-filter-options${filtersOpen ? " is-open" : ""}`}>
      <label>وضعیت<select aria-label="وضعیت درخواست" value={current.state} onChange={(event) => onFilter("state", event.target.value)}><option value="pending">در انتظار بررسی</option><option value="rejected">ردشده</option><option value="approved">تأییدشده</option><option value="all">همه</option></select></label>
      <label>نوع درخواست<select aria-label="نوع درخواست" value={current.role} onChange={(event) => onFilter("role", event.target.value)}><option value="">همه</option><option value="teacher">مربی</option><option value="institution">مؤسسه</option></select></label>
      <label>مرتب‌سازی<select aria-label="مرتب‌سازی درخواست‌ها" value={current.sort} onChange={(event) => onFilter("sort", event.target.value)}><option value="requested_at">زمان ثبت</option><option value="display_name">نام متقاضی</option><option value="role">نوع درخواست</option><option value="state">وضعیت</option></select></label>
      <label>ترتیب<select aria-label="جهت مرتب‌سازی" value={current.direction} onChange={(event) => onFilter("direction", event.target.value)}><option value="desc">نزولی</option><option value="asc">صعودی</option></select></label>
      <label>تعداد در صفحه<select aria-label="تعداد در صفحه" value={current.page_size} onChange={(event) => onFilter("page_size", event.target.value)}><option value="10">۱۰</option><option value="20">۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label>
      </div>
      <button className="al-button" type="submit">جست‌وجو</button>
      <button className="al-button al-button-secondary" type="button" onClick={() => { setDraftSearch(""); setParams(new URLSearchParams()); }}>پاک‌کردن فیلترها</button>
    </FilterBar>
    <div className="platform-application-resultbar"><strong>{loading ? "در حال دریافت درخواست‌ها…" : `${num.format(result?.total || 0)} درخواست`}</strong>{result?.total > 0 && <span>صفحهٔ {num.format(Number(current.page))} از {num.format(pages)}</span>}</div>
    {error && <div className="platform-admin-alert" role="alert">{error}</div>}{notice && <div className="platform-admin-notice" role="status">{notice}</div>}
    {loading ? <Skeleton lines={7} label="در حال دریافت فهرست درخواست‌ها" /> : error && !result ? <ErrorState title="دریافت درخواست‌ها ممکن نشد" description={error} onRetry={load} retrying={loading} /> : !rows.length ? <EmptyState title="درخواستی پیدا نشد" description="عبارت جست‌وجو یا فیلترها را تغییر دهید." /> : <>
      <DataTable className="platform-applications-table" columns={columns} rows={rows} rowKey={(row) => row.account_id} />
      <div className="platform-applications-mobile">{rows.map((row) => <article key={row.account_id} className="platform-application-card"><div><button type="button" className="platform-applicant-name" onClick={() => open(row)}>{row.display_name?.trim() || "پروفایل تکمیل‌نشده"}</button><span>{roleNames[row.primary_role]}</span></div><div className="platform-application-card-status">{statusChip(row.approval_state, { pending: [stateNames.pending, "warning"], rejected: [stateNames.rejected, "danger"], approved: [stateNames.approved, "positive"] })}{statusChip(row.phone_verification_state, phoneNames)}{row.profile_complete ? statusChip("complete", { complete: ["پروفایل کامل", "positive"] }) : statusChip("incomplete", { incomplete: ["پروفایل ناقص", "warning"] })}</div><small>ثبت: {formatIsoDatePersian(row.requested_at?.slice(0, 10))}</small><button className="al-button al-button-secondary" type="button" onClick={() => open(row)}>بررسی جزئیات</button></article>)}</div>
      <nav className="platform-application-pagination" aria-label="صفحه‌های درخواست‌ها"><button className="al-button al-button-secondary" type="button" disabled={Number(current.page) <= 1} onClick={() => updateQuery({ page: String(Number(current.page) - 1) }, { resetPage: false })}>صفحهٔ قبل</button><span>صفحهٔ {num.format(Number(current.page))} از {num.format(pages)}</span><button className="al-button al-button-secondary" type="button" disabled={Number(current.page) >= pages} onClick={() => updateQuery({ page: String(Number(current.page) + 1) }, { resetPage: false })}>صفحهٔ بعد</button></nav>
    </>}
    <DetailDrawer open={Boolean(applicationId)} title="جزئیات درخواست" onClose={closeDetail} actions={selected && selected.approval_state !== "approved" && <div className="platform-review-sticky-actions"><button className="al-button" type="button" disabled={busy || !canApprove} onClick={() => setDecision("approve")}>{selected.primary_role === "institution" ? "تأیید و ایجاد مؤسسه" : "تأیید مربی"}</button><button className="al-button al-button-danger" type="button" disabled={busy || !reason.trim()} onClick={() => setDecision("reject")}>رد با بازخورد</button></div>}>
      {!applicationId ? <EmptyState title="درخواستی را برای بررسی انتخاب کنید" description="اطلاعات و عملیات مجاز در این بخش نمایش داده می‌شود." /> : detailLoading ? <Skeleton lines={8} label="در حال دریافت جزئیات درخواست" /> : detailError ? <ErrorState title="جزئیات درخواست در دسترس نیست" description={detailError} onRetry={() => loadDetail(applicationId)} retrying={detailLoading} /> : selected ? <>
        <header className="platform-detail-title"><div><span className="m3-card-kicker">{roleNames[selected.primary_role]} · {stateNames[selected.approval_state]}</span><h2>{selected.display_name?.trim() || "نام ثبت نشده"}</h2></div></header>
        <div className="platform-application-detail-groups">
          <section><h3>اطلاعات درخواست</h3><dl>{selected.primary_role === "institution" && <><div><dt>نام مؤسسه</dt><dd>{selected.organization_name || "ثبت نشده"}</dd></div><div><dt>کد پیشنهادی</dt><dd dir="ltr">{selected.organization_code || "ثبت نشده"}</dd></div></>}<div><dt>معرفی</dt><dd>{selected.summary || "ثبت نشده"}</dd></div><div><dt>نقش اصلی</dt><dd>{roleNames[selected.primary_role] || "نامشخص"}</dd></div><div><dt>تاریخ ثبت</dt><dd>{formatIsoDatePersian(selected.requested_at?.slice(0, 10))}</dd></div></dl></section>
          <section><h3>وضعیت و آمادگی بررسی</h3><dl><div><dt>تأیید تلفن</dt><dd>{statusChip(selected.phone_verification_state, phoneNames)}</dd></div><div><dt>وضعیت حساب</dt><dd>{statusChip(selected.account_status, accountNames)}</dd></div><div><dt>تکمیل پروفایل</dt><dd>{selected.profile_complete ? statusChip("complete", { complete: ["تکمیل‌شده", "positive"] }) : statusChip("incomplete", { incomplete: ["ناقص", "warning"] })}</dd></div><div><dt>امکان تأیید</dt><dd>{canApprove ? statusChip("eligible", { eligible: ["آمادهٔ بررسی", "positive"] }) : statusChip("blocked", { blocked: ["نیازمند اقدام", "warning"] })}</dd></div></dl>{!canApprove && <p className="platform-eligibility-note" role="status">{eligibilityReason || "شرایط لازم برای تأیید فراهم نیست."}</p>}</section>
          <section className="platform-review-feedback"><h3>آخرین بازخورد ثبت‌شده</h3><dl><div><dt>زمان آخرین بررسی</dt><dd>{selected.reviewed_at ? formatIsoDatePersian(selected.reviewed_at.slice(0, 10)) : "هنوز بررسی نشده"}</dd></div><div><dt>دلیل ثبت‌شده</dt><dd>{selected.review_reason || "بازخوردی ثبت نشده است."}</dd></div></dl><small>این بخش آخرین نتیجهٔ ذخیره‌شده را نشان می‌دهد؛ سوابق چندمرحله‌ای در سامانه موجود نیست.</small></section>
        </div>
        {selected.approval_state !== "approved" && <div className="platform-review-controls"><label className="platform-review-reason">بازخورد رد درخواست (برای رد الزامی)<textarea rows="3" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} aria-label="دلیل رد درخواست" placeholder="دلیل لازم برای اصلاح درخواست را بنویسید" /><small>{num.format(reason.length)} از ۵۰۰ نویسه</small></label><p>پس از رد، متقاضی می‌تواند از مسیر پروفایل خود اطلاعات را اصلاح و دوباره ارسال کند.</p></div>}
      </> : null}
    </DetailDrawer>
    <ConfirmDialog open={Boolean(decision)} title={decision === "approve" ? "تأیید این درخواست؟" : "رد این درخواست؟"} description={decision === "approve" ? (selected?.primary_role === "institution" ? "با ادامه، مؤسسه از مسیر مجاز سامانه ایجاد می‌شود." : "با ادامه، دسترسی آموزشی مربی پس از تأیید فعال می‌شود.") : `بازخورد زیر برای متقاضی ثبت می‌شود: ${reason.trim()}`} confirmLabel={decision === "approve" ? "تأیید درخواست" : "ثبت رد درخواست"} busy={busy} onCancel={() => setDecision("")} onConfirm={submitDecision} tone={decision === "approve" ? "warning" : "danger"} />
  </main>;
}
