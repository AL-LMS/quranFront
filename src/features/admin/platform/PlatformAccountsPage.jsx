import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import VerifiedUserOutlined from "@mui/icons-material/VerifiedUserOutlined";
import HourglassTopOutlined from "@mui/icons-material/HourglassTopOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { DataTable, DetailDrawer, EmptyState, ErrorState, FilterBar, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import { formatIsoDatePersian } from "../../analytics/jalaliDateRange";
import "./platformAccountsPage.css";

const api = createGreenfield07HttpApi();
const numberFa = new Intl.NumberFormat("fa-IR");
const roles = { platform_admin: "مدیر سامانه", institution: "مؤسسه", teacher: "مربی", student: "قرآن‌آموز", unavailable: "ثبت‌نشده" };
const statuses = { active: ["فعال", "positive"], pending_verification: ["در انتظار تأیید تلفن", "warning"], suspended: ["معلق", "danger"], closed: ["بسته", "neutral"], unavailable: ["نامشخص", "neutral"] };
const phoneStates = { verified: ["تأییدشده", "positive"], pending: ["تأییدنشده", "warning"], disputed: ["مورد اختلاف", "danger"], retired: ["غیرفعال", "neutral"], unavailable: ["ثبت‌نشده", "neutral"] };
const approvals = { approved: ["تأییدشده", "positive"], pending: ["در انتظار بررسی", "warning"], rejected: ["ردشده", "danger"], not_required: ["نیازی نیست", "neutral"], unavailable: ["ثبت‌نشده", "neutral"] };
const ROOT = typeof window !== "undefined" && window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const defaults = { search: "", role: "", status: "", phone_state: "", approval_state: "", sort: "created_at", direction: "desc", page: "1", page_size: "20" };
const choice = (dictionary, key) => dictionary[key] || dictionary.unavailable;
const chip = (dictionary, key) => { const [label, tone] = choice(dictionary, key); return <StatusBadge tone={tone}>{label}</StatusBadge>; };
const safePage = (value) => String(Math.max(1, Math.min(100000, Number.parseInt(value || "1", 10) || 1)));

export default function PlatformAccountsPage() {
  const [params, setParams] = useSearchParams();
  const paramsKey = params.toString();
  const current = useMemo(() => {
    const read = new URLSearchParams(paramsKey);
    return Object.fromEntries(Object.keys(defaults).map((key) => [key, read.get(key) || defaults[key]]));
  }, [paramsKey]);
  const [draftSearch, setDraftSearch] = useState(current.search);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const updateQuery = useCallback((updates, { resetPage = true } = {}) => {
    const next = new URLSearchParams(paramsKey);
    Object.entries(updates).forEach(([key, value]) => value ? next.set(key, String(value)) : next.delete(key));
    if (resetPage && !Object.hasOwn(updates, "page")) next.delete("page");
    setParams(next, { replace: true });
  }, [paramsKey, setParams]);

  const load = useCallback(async () => {
    const query = Object.fromEntries(Object.keys(defaults).map((key) => [key, current[key]]));
    query.page = safePage(query.page);
    setLoading(true); setError("");
    try { setData(await api.platformAccounts(query)); }
    catch (failure) { setData(null); setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [current]);
  useEffect(() => { setDraftSearch(current.search); }, [current.search]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const lastPage = Math.max(1, Number(data?.pages || 0));
    if (!loading && data && Number(current.page) > lastPage) updateQuery({ page: String(lastPage) }, { resetPage: false });
  }, [current.page, data, loading, updateQuery]);

  const accountId = new URLSearchParams(paramsKey).get("account");
  const loadDetail = useCallback(async (id) => {
    if (!id) { setSelected(null); setDetailError(""); return; }
    setDetailLoading(true); setDetailError("");
    try { setSelected(await api.platformAccount(id)); }
    catch (failure) { setSelected(null); setDetailError(greenfield07ErrorMessage(failure)); }
    finally { setDetailLoading(false); }
  }, []);
  useEffect(() => { loadDetail(accountId); }, [accountId, loadDetail]);

  function showAccount(row) { updateQuery({ account: row.account_id }, { resetPage: false }); }
  function closeDetail() { updateQuery({ account: "" }, { resetPage: false }); }
  function onFilter(key, value) { updateQuery({ [key]: value, page: "1" }, { resetPage: false }); }
  function submitSearch(event) { event.preventDefault(); updateQuery({ search: draftSearch.trim(), page: "1" }, { resetPage: false }); }

  const columns = [
    { key: "display_name", label: "نام حساب", render: (row) => <button type="button" className="platform-account-name" onClick={() => showAccount(row)}>{row.display_name || "نام ثبت نشده"}</button> },
    { key: "primary_role", label: "نقش اصلی", render: (row) => <StatusBadge>{roles[row.primary_role] || "ثبت‌نشده"}</StatusBadge> },
    { key: "account_status", label: "وضعیت حساب", render: (row) => chip(statuses, row.account_status) },
    { key: "phone_verification_state", label: "تلفن", render: (row) => chip(phoneStates, row.phone_verification_state) },
    { key: "approval_state", label: "درخواست", render: (row) => chip(approvals, row.approval_state) },
    { key: "created_at", label: "تاریخ ایجاد", render: (row) => formatIsoDatePersian(row.created_at?.slice(0, 10)) },
  ];
  const summary = data?.summary || {};
  const pages = Math.max(1, data?.pages || 1);

  return <main className="platform-accounts-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title="مدیریت کاربران" description="فهرست حساب‌ها و وضعیت هویتی آن‌ها؛ این بخش فقط برای مشاهده است." />
    <section className="platform-account-kpis" aria-label="خلاصه حساب‌ها">
      <StatCard label="همه حساب‌ها" value={numberFa.format(summary.total_accounts || 0)} icon={<PeopleAltOutlined />} note="مجموع ثبت‌شده" />
      <StatCard label="حساب‌های فعال" value={numberFa.format(summary.active_accounts || 0)} icon={<VerifiedUserOutlined />} tone="success" note="وضعیت فعال حساب" />
      <StatCard label="تأیید تلفن در انتظار" value={numberFa.format(summary.pending_verification_accounts || 0)} icon={<HourglassTopOutlined />} tone="gold" note="مستقل از تأیید درخواست" />
      <StatCard label="درخواست‌های بررسی‌نشده" value={numberFa.format(summary.pending_applications || 0)} icon={<FactCheckOutlined />} note="مربی و مؤسسه" />
    </section>
    <FilterBar className="platform-accounts-filters" onSubmit={submitSearch}>
      <label className="platform-account-search">جست‌وجو<input value={draftSearch} maxLength={80} onChange={(event) => setDraftSearch(event.target.value)} placeholder="نام نمایشی یا شناسهٔ حساب" /></label>
      <label>نقش<select value={current.role} onChange={(event) => onFilter("role", event.target.value)}><option value="">همه نقش‌ها</option><option value="platform_admin">مدیر سامانه</option><option value="institution">مؤسسه</option><option value="teacher">مربی</option><option value="student">قرآن‌آموز</option></select></label>
      <label>وضعیت حساب<select value={current.status} onChange={(event) => onFilter("status", event.target.value)}><option value="">همه وضعیت‌ها</option><option value="active">فعال</option><option value="pending_verification">در انتظار تأیید تلفن</option><option value="suspended">معلق</option><option value="closed">بسته</option></select></label>
      <label>تأیید تلفن<select value={current.phone_state} onChange={(event) => onFilter("phone_state", event.target.value)}><option value="">همه</option><option value="verified">تأییدشده</option><option value="pending">تأییدنشده</option><option value="disputed">مورد اختلاف</option><option value="retired">غیرفعال</option><option value="unavailable">ثبت‌نشده</option></select></label>
      <label>تأیید درخواست<select value={current.approval_state} onChange={(event) => onFilter("approval_state", event.target.value)}><option value="">همه</option><option value="not_required">نیازی نیست</option><option value="pending">در انتظار بررسی</option><option value="approved">تأییدشده</option><option value="rejected">ردشده</option><option value="unavailable">ثبت‌نشده</option></select></label>
      <label>مرتب‌سازی<select value={current.sort} onChange={(event) => onFilter("sort", event.target.value)}><option value="created_at">تاریخ ایجاد</option><option value="display_name">نام نمایشی</option><option value="role">نقش</option><option value="status">وضعیت حساب</option></select></label>
      <label>ترتیب<select value={current.direction} onChange={(event) => onFilter("direction", event.target.value)}><option value="desc">نزولی</option><option value="asc">صعودی</option></select></label>
      <button className="al-button" type="submit">جست‌وجو</button>
      <button className="al-button al-button-secondary" type="button" onClick={() => { setDraftSearch(""); setParams(new URLSearchParams()); }}>پاک‌کردن فیلترها</button>
    </FilterBar>
    <div className="platform-accounts-results"><strong>{loading ? "در حال دریافت حساب‌ها…" : `${numberFa.format(data?.total || 0)} حساب`}</strong><label>تعداد در صفحه<select aria-label="تعداد در صفحه" value={current.page_size} onChange={(event) => onFilter("page_size", event.target.value)}><option value="10">۱۰</option><option value="20">۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label></div>
    {error ? <ErrorState title="دریافت فهرست حساب‌ها ممکن نشد" description={error} onRetry={load} retrying={loading} /> : loading ? <Skeleton lines={7} label="در حال دریافت حساب‌ها" /> : !data?.items?.length ? <EmptyState title="حسابی پیدا نشد" description="عبارت جست‌وجو یا فیلترها را تغییر دهید." /> : <>
      <DataTable className="platform-accounts-table" columns={columns} rows={data.items} rowKey={(row) => row.account_id} />
      <div className="platform-accounts-mobile" aria-label="فهرست حساب‌ها برای نمایشگر کوچک">{data.items.map((row) => <article key={row.account_id} className="platform-account-mobile-card"><button type="button" className="platform-account-name" onClick={() => showAccount(row)}>{row.display_name || "نام ثبت نشده"}</button><div>{chip({ [row.primary_role]: [roles[row.primary_role], "neutral"] }, row.primary_role)}</div><dl><div><dt>حساب</dt><dd>{chip(statuses, row.account_status)}</dd></div><div><dt>تلفن</dt><dd>{chip(phoneStates, row.phone_verification_state)}</dd></div><div><dt>درخواست</dt><dd>{chip(approvals, row.approval_state)}</dd></div></dl><small>ایجاد: {formatIsoDatePersian(row.created_at?.slice(0, 10))}</small></article>)}</div>
      <nav className="platform-accounts-pagination" aria-label="صفحه‌های کاربران"><button type="button" disabled={Number(current.page) <= 1} onClick={() => updateQuery({ page: String(Number(current.page) - 1) }, { resetPage: false })}>صفحهٔ قبل</button><span>صفحهٔ {numberFa.format(Number(current.page))} از {numberFa.format(pages)}</span><button type="button" disabled={Number(current.page) >= pages} onClick={() => updateQuery({ page: String(Number(current.page) + 1) }, { resetPage: false })}>صفحهٔ بعد</button></nav>
    </>}
    <DetailDrawer open={Boolean(accountId)} title="جزئیات حساب" onClose={closeDetail}>
      {detailLoading ? <Skeleton lines={6} /> : detailError ? <ErrorState title="جزئیات در دسترس نیست" description={detailError} onRetry={() => loadDetail(accountId)} retrying={detailLoading} /> : selected ? <div className="platform-account-detail">
        <h3>{selected.display_name || "نام ثبت نشده"}</h3><div className="platform-account-detail-badges"><StatusBadge>{roles[selected.primary_role] || "ثبت‌نشده"}</StatusBadge>{chip(statuses, selected.account_status)}</div>
        <dl><div><dt>شناسهٔ حساب</dt><dd><bdi>{selected.account_id}</bdi></dd></div><div><dt>وضعیت تأیید تلفن</dt><dd>{chip(phoneStates, selected.phone_verification_state)}</dd></div><div><dt>تأیید درخواست</dt><dd>{chip(approvals, selected.approval_state)}</dd></div><div><dt>تاریخ ایجاد</dt><dd>{formatIsoDatePersian(selected.created_at?.slice(0, 10))}</dd></div><div><dt>آخرین به‌روزرسانی</dt><dd>{formatIsoDatePersian(selected.updated_at?.slice(0, 10))}</dd></div></dl>
        {["teacher", "institution"].includes(selected.primary_role) && selected.approval_state !== "not_required" && <Link className="al-button platform-account-review-link" to={`${ROOT}/platform?state=${encodeURIComponent(selected.approval_state || "all")}`}>رفتن به بررسی درخواست‌ها</Link>}
      </div> : null}
    </DetailDrawer>
  </main>;
}
