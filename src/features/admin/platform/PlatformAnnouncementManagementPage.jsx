import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import DraftsRounded from "@mui/icons-material/DraftsRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import TaskAltRounded from "@mui/icons-material/TaskAltRounded";
import MarkEmailReadRounded from "@mui/icons-material/MarkEmailReadRounded";
import MarkEmailUnreadRounded from "@mui/icons-material/MarkEmailUnreadRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { ConfirmDialog, DataTable, DetailDrawer, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import { formatIsoDatePersian } from "../../analytics/jalaliDateRange";
import "./platformAnnouncementManagementPage.css";

const api = createGreenfield07HttpApi();
const nf = new Intl.NumberFormat("fa-IR");
const roles = [["student", "قرآن‌آموز"], ["teacher", "مربی"], ["institution", "مؤسسه"], ["platform_admin", "مدیر سامانه"]];
const categories = [["general", "عمومی"], ["education", "آموزشی"], ["service", "خدمات سامانه"], ["urgent", "فوری"]];
const priorities = [["normal", "عادی"], ["important", "مهم"], ["urgent", "فوری"]];
const statuses = { draft: ["پیش‌نویس", "neutral"], published: ["منتشرشده", "positive"], archived: ["بایگانی‌شده", "warning"] };
const priorityTones = { normal: "neutral", important: "warning", urgent: "danger" };
const initialForm = { title: "", body: "", category: "general", priority: "normal", audience_type: "all", roles: [], account_ids: [] };
const statusLabel = (value) => <StatusBadge tone={statuses[value]?.[1] || "neutral"}>{statuses[value]?.[0] || "نامشخص"}</StatusBadge>;
const roleLabel = (value) => roles.find(([key]) => key === value)?.[1] || "حساب";
const priorityLabel = (value) => <StatusBadge tone={priorityTones[value] || "neutral"}>{priorities.find(([key]) => key === value)?.[1] || "نامشخص"}</StatusBadge>;
const percentText = (value) => value === null || value === undefined ? "—" : `${nf.format(value)}٪`;

export default function PlatformAnnouncementManagementPage() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const current = useMemo(() => { const p = new URLSearchParams(query); return { search: p.get("search") || "", status: p.get("status") || "", category: p.get("category") || "", priority: p.get("priority") || "", sort: p.get("sort") || "created_at", direction: p.get("direction") || "desc", page: p.get("page") || "1", page_size: p.get("page_size") || "20" }; }, [query]);
  const selectedId = new URLSearchParams(query).get("announcement");
  const [searchText, setSearchText] = useState(current.search);
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [advanced, setAdvanced] = useState(false); const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState(null); const [detailLoading, setDetailLoading] = useState(false); const [detailError, setDetailError] = useState("");
  const [form, setForm] = useState(initialForm); const [formBusy, setFormBusy] = useState(false); const [formError, setFormError] = useState("");
  const [candidateSearch, setCandidateSearch] = useState(""); const [candidateData, setCandidateData] = useState(null); const [candidateLoading, setCandidateLoading] = useState(false);
  const [preview, setPreview] = useState(null); const [confirm, setConfirm] = useState(""); const [notice, setNotice] = useState("");
  const updateQuery = useCallback((updates, reset = true) => { const next = new URLSearchParams(query); Object.entries(updates).forEach(([key, value]) => value === "" || value == null ? next.delete(key) : next.set(key, String(value))); if (reset && !Object.hasOwn(updates, "page")) next.delete("page"); setParams(next, { replace: true }); }, [query, setParams]);
  const load = useCallback(async () => { setLoading(true); setError(""); try { setData(await api.platformAnnouncements({ ...current, page: Math.max(1, Number(current.page) || 1), page_size: Number(current.page_size) })); } catch (failure) { setData(null); setError(greenfield07ErrorMessage(failure)); } finally { setLoading(false); } }, [current]);
  useEffect(() => { setSearchText(current.search); }, [current.search]);
  useEffect(() => { load(); }, [load]);
  const loadDetail = useCallback(async (id) => { if (!id) { setDetail(null); return; } setDetailLoading(true); setDetailError(""); try { const value = await api.platformAnnouncement(id); setDetail(value); setForm({ title: value.title, body: value.body, category: value.category, priority: value.priority, audience_type: value.audience_type, roles: value.role_targets || [], account_ids: (value.account_targets || []).map((item) => item.account_id) }); setPreview(null); } catch (failure) { setDetail(null); setDetailError(greenfield07ErrorMessage(failure)); } finally { setDetailLoading(false); } }, []);
  useEffect(() => { loadDetail(selectedId); }, [selectedId, loadDetail]);
  useEffect(() => { if (form.audience_type !== "accounts" || (!createOpen && !selectedId)) return; let active = true; setCandidateLoading(true); api.platformAnnouncementCandidates({ search: candidateSearch, page: 1, page_size: 30 }).then((value) => { if (active) setCandidateData(value); }).catch((failure) => { if (active) { setCandidateData(null); setFormError(greenfield07ErrorMessage(failure)); } }).finally(() => { if (active) setCandidateLoading(false); }); return () => { active = false; }; }, [form.audience_type, candidateSearch, createOpen, selectedId]);
  const change = (key, value) => updateQuery({ [key]: value, page: "1" });
  const openNew = () => { setForm(initialForm); setFormError(""); setPreview(null); setCreateOpen(true); };
  const closeDetail = () => { updateQuery({ announcement: "" }, false); setPreview(null); };
  async function saveDraft(event) { event.preventDefault(); setFormBusy(true); setFormError(""); try { if (selectedId) await api.updatePlatformAnnouncement(selectedId, form); else { const result = await api.createPlatformAnnouncement(form); updateQuery({ announcement: result.id }, false); setCreateOpen(false); } setNotice("پیش‌نویس ذخیره شد."); await load(); if (selectedId) await loadDetail(selectedId); } catch (failure) { setFormError(greenfield07ErrorMessage(failure)); } finally { setFormBusy(false); } }
  async function showPreview() { setFormBusy(true); setFormError(""); try { if (selectedId) { await api.updatePlatformAnnouncement(selectedId, form); setDetail(await api.platformAnnouncement(selectedId)); setPreview(await api.previewPlatformAnnouncement(selectedId)); } else { const result = await api.createPlatformAnnouncement(form); updateQuery({ announcement: result.id }, false); setCreateOpen(false); setDetail(await api.platformAnnouncement(result.id)); setPreview(await api.previewPlatformAnnouncement(result.id)); } } catch (failure) { setFormError(greenfield07ErrorMessage(failure)); } finally { setFormBusy(false); } }
  async function applyConfirmed() { if (!selectedId) return; setFormBusy(true); setFormError(""); try { if (confirm === "publish") { const result = await api.publishPlatformAnnouncement(selectedId); setNotice(`اطلاعیه برای ${nf.format(result.recipient_count)} گیرنده منتشر شد.`); } else { await api.archivePlatformAnnouncement(selectedId); setNotice("اطلاعیه بایگانی شد."); } setConfirm(""); await load(); await loadDetail(selectedId); } catch (failure) { setFormError(greenfield07ErrorMessage(failure)); } finally { setFormBusy(false); } }
  const columns = [
    { key: "title", label: "عنوان", render: (row) => <button className="pa7-open" type="button" onClick={() => updateQuery({ announcement: row.id }, false)}>{row.title}</button> },
    { key: "status", label: "وضعیت", render: (row) => statusLabel(row.status) },
    { key: "category", label: "دسته", render: (row) => categories.find(([key]) => key === row.category)?.[1] || "عمومی" },
    { key: "priority", label: "اولویت", render: (row) => priorityLabel(row.priority) },
    { key: "delivery_count", label: "ارسال‌ها", render: (row) => nf.format(row.delivery_count ?? row.recipient_count ?? 0) },
    { key: "unique_recipient_count", label: "گیرندگان یکتا", render: (row) => nf.format(row.unique_recipient_count ?? row.recipient_count ?? 0) },
    { key: "read_count", label: "خوانده‌شده", render: (row) => nf.format(row.read_count || 0) },
    { key: "read_percent", label: "درصد مطالعه", render: (row) => percentText(row.read_percent) },
    { key: "created_at", label: "تاریخ", render: (row) => formatIsoDatePersian(row.created_at?.slice(0, 10)) },
  ];
  const summary = data?.summary || {};
  const formOpen = createOpen || Boolean(selectedId && detail?.status === "draft");
  return <main className="pa7-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title="مدیریت اطلاعیه‌ها" description="پیش‌نویس، انتشار و آمار دریافت اطلاعیه‌های سامانه." actions={<button type="button" className="al-button" onClick={openNew}><CampaignRounded fontSize="small" /> اطلاعیهٔ تازه</button>} />
    <section className="pa7-kpis" aria-label="خلاصهٔ اطلاعیه‌ها"><StatCard label="همهٔ اطلاعیه‌ها" value={nf.format(summary.total || 0)} icon={<CampaignRounded />} /><StatCard label="پیش‌نویس" value={nf.format(summary.drafts || 0)} icon={<DraftsRounded />} tone="gold" /><StatCard label="منتشرشده" value={nf.format(summary.published || 0)} icon={<TaskAltRounded />} tone="success" /><StatCard label="کل ارسال‌ها" value={nf.format(summary.deliveries || 0)} note={`${nf.format(summary.unique_recipients || 0)} گیرندهٔ یکتا`} icon={<GroupsRounded />} /><StatCard label="خوانده‌شده" value={nf.format(summary.read_count || 0)} icon={<MarkEmailReadRounded />} tone="success" /><StatCard label="خوانده‌نشده" value={nf.format(summary.unread_count || 0)} icon={<MarkEmailUnreadRounded />} tone="gold" /></section>
    {summary.deliveries > 0 && <p className="pa7-read-rate">درصد مطالعهٔ کل ارسال‌ها: <strong>{percentText(100 * summary.read_count / summary.deliveries)}</strong></p>}
    {notice && <p className="pa7-notice" role="status">{notice}</p>}
    <form className="pa7-filters" onSubmit={(event) => { event.preventDefault(); change("search", searchText.trim()); }}>
      <label className="pa7-search">جست‌وجو<input value={searchText} maxLength={80} onChange={(event) => setSearchText(event.target.value)} placeholder="عنوان یا متن اطلاعیه" /></label>
      <button className="pa7-filter-toggle" type="button" aria-expanded={advanced} onClick={() => setAdvanced((value) => !value)}>فیلترها</button>
      <div className={`pa7-advanced${advanced ? " open" : ""}`}>
        <label>وضعیت<select value={current.status} onChange={(event) => change("status", event.target.value)}><option value="">همه</option>{Object.entries(statuses).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>دسته<select value={current.category} onChange={(event) => change("category", event.target.value)}><option value="">همه</option>{categories.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>اولویت<select value={current.priority} onChange={(event) => change("priority", event.target.value)}><option value="">همه</option>{priorities.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>مرتب‌سازی<select value={current.sort} onChange={(event) => change("sort", event.target.value)}><option value="created_at">تاریخ</option><option value="title">عنوان</option><option value="status">وضعیت</option><option value="recipient_count">گیرندگان</option></select></label>
        <label>ترتیب<select value={current.direction} onChange={(event) => change("direction", event.target.value)}><option value="desc">نزولی</option><option value="asc">صعودی</option></select></label>
      </div>
      <button className="al-button" type="submit">جست‌وجو</button><button className="al-button al-button-secondary" type="button" onClick={() => { setSearchText(""); setParams(new URLSearchParams(), { replace: true }); }}>پاک‌کردن</button>
    </form>
    <div className="pa7-results"><strong>{loading ? "در حال دریافت فهرست…" : `${nf.format(data?.total || 0)} اطلاعیه`}</strong><label>در صفحه <select value={current.page_size} onChange={(event) => change("page_size", event.target.value)}><option value="10">۱۰</option><option value="20">۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label></div>
    {error ? <ErrorState title="فهرست اطلاعیه‌ها در دسترس نیست" description={error} onRetry={load} retrying={loading} /> : loading ? <Skeleton lines={6} /> : !data?.items?.length ? <EmptyState title="اطلاعیه‌ای پیدا نشد" description="فیلترها را تغییر دهید یا یک پیش‌نویس تازه بسازید." /> : <>
      <DataTable className="pa7-table" columns={columns} rows={data.items} rowKey={(row) => row.id} />
      <div className="pa7-mobile-list">{data.items.map((row) => <article key={row.id}>
        <button className="pa7-open" type="button" onClick={() => updateQuery({ announcement: row.id }, false)}>{row.title}</button>
        <div className="pa7-mobile-badges">{statusLabel(row.status)} {priorityLabel(row.priority)} <span>{categories.find(([key]) => key === row.category)?.[1]}</span></div>
        <dl className="pa7-mobile-stats"><div><dt>ارسال</dt><dd>{nf.format(row.delivery_count ?? row.recipient_count ?? 0)}</dd></div><div><dt>گیرندهٔ یکتا</dt><dd>{nf.format(row.unique_recipient_count ?? row.recipient_count ?? 0)}</dd></div><div><dt>خوانده‌شده</dt><dd>{nf.format(row.read_count || 0)}</dd></div><div><dt>مطالعه</dt><dd>{percentText(row.read_percent)}</dd></div></dl>
        <div className="pa7-mobile-progress" role="img" aria-label={`درصد مطالعه ${percentText(row.read_percent)}`}><i style={{ width: `${Math.min(100, Math.max(0, Number(row.read_percent) || 0))}%` }} /></div>
        <small>{formatIsoDatePersian(row.created_at?.slice(0, 10))}</small>
      </article>)}</div>
      {data.pages > 1 && <nav className="pa7-pagination" aria-label="صفحه‌های اطلاعیه‌ها"><button type="button" disabled={Number(current.page) <= 1} onClick={() => updateQuery({ page: String(Number(current.page) - 1) }, false)}>قبلی</button><span>صفحهٔ {nf.format(Number(current.page))} از {nf.format(data.pages)}</span><button type="button" disabled={Number(current.page) >= data.pages} onClick={() => updateQuery({ page: String(Number(current.page) + 1) }, false)}>بعدی</button></nav>}
    </>}
    <DetailDrawer open={createOpen || Boolean(selectedId)} title={createOpen ? "ساخت پیش‌نویس اطلاعیه" : "جزئیات اطلاعیه"} onClose={() => { setCreateOpen(false); closeDetail(); }} actions={formOpen ? <div className="pa7-actions">{formError && <p role="alert">{formError}</p>}{preview && <p role="status">پیش‌نمایش: {nf.format(preview.recipient_count)} گیرنده</p>}<button type="button" className="al-button al-button-secondary" disabled={formBusy} onClick={saveDraft}>{formBusy ? "در حال ذخیره…" : "ذخیرهٔ پیش‌نویس"}</button><button type="button" className="al-button" disabled={formBusy} onClick={showPreview}>{formBusy ? "در حال محاسبه…" : "پیش‌نمایش گیرندگان"}</button>{selectedId && <button type="button" className="al-button pa7-publish" disabled={formBusy || !preview?.recipient_count} onClick={() => setConfirm("publish")}>انتشار و ثبت گیرندگان</button>}</div> : detail?.status === "published" ? <div className="pa7-actions">{formError && <p role="alert">{formError}</p>}<button className="al-button al-button-secondary" type="button" disabled={formBusy} onClick={() => setConfirm("archive")}>بایگانی</button></div> : null}>
      {detailLoading ? <Skeleton lines={6} /> : detailError ? <ErrorState title="جزئیات در دسترس نیست" description={detailError} onRetry={() => loadDetail(selectedId)} retrying={detailLoading} /> : selectedId && detail && !formOpen ? <AnnouncementDetails detail={detail} /> : <AnnouncementForm form={form} setForm={setForm} candidates={candidateData?.items || []} candidateLoading={candidateLoading} candidateSearch={candidateSearch} setCandidateSearch={setCandidateSearch} />}
    </DetailDrawer>
    <ConfirmDialog open={Boolean(confirm)} title={confirm === "publish" ? "انتشار اطلاعیه؟" : "بایگانی اطلاعیه؟"} description={confirm === "publish" ? `متن و فهرست ${nf.format(preview?.recipient_count || 0)} گیرنده در اعلان‌های آن‌ها ثبت می‌شود و پس از انتشار قابل ویرایش نیست.` : "اطلاعیه از وضعیت فعال خارج می‌شود؛ سابقهٔ اعلان‌های دریافت‌کنندگان باقی می‌ماند."} confirmLabel={confirm === "publish" ? "انتشار" : "بایگانی"} busy={formBusy} onCancel={() => setConfirm("")} onConfirm={applyConfirmed} tone={confirm === "publish" ? "warning" : "neutral"} />
  </main>;
}

function AnnouncementForm({ form, setForm, candidates, candidateLoading, candidateSearch, setCandidateSearch }) {
  const patch = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const toggle = (key, value) => patch(key, form[key].includes(value) ? form[key].filter((item) => item !== value) : [...form[key], value]);
  return <form className="pa7-form" onSubmit={(event) => event.preventDefault()}>
    <label>عنوان<input value={form.title} maxLength={180} required onChange={(event) => patch("title", event.target.value)} /></label>
    <label>متن ساده<textarea value={form.body} maxLength={1000} rows={6} required onChange={(event) => patch("body", event.target.value)} /><small>{nf.format(form.body.length)} از ۱۰۰۰ نویسه</small></label>
    <div className="pa7-two-fields"><label>دسته<select value={form.category} onChange={(event) => patch("category", event.target.value)}>{categories.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>اولویت<select value={form.priority} onChange={(event) => patch("priority", event.target.value)}>{priorities.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    <label>مخاطبان<select value={form.audience_type} onChange={(event) => patch("audience_type", event.target.value)}><option value="all">همهٔ کاربران واجد شرایط</option><option value="roles">نقش‌های انتخاب‌شده</option><option value="accounts">حساب‌های انتخاب‌شده</option></select></label>
    {form.audience_type === "roles" && <fieldset className="pa7-choice-list"><legend>نقش‌های اصلی</legend>{roles.map(([role, label]) => <label key={role}><input type="checkbox" checked={form.roles.includes(role)} onChange={() => toggle("roles", role)} />{label}</label>)}</fieldset>}
    {form.audience_type === "accounts" && <section className="pa7-candidates"><label>جست‌وجوی حساب<input value={candidateSearch} onChange={(event) => setCandidateSearch(event.target.value)} placeholder="نام نمایشی" /></label><small>فقط حساب‌های واجد شرایط نمایش داده می‌شوند.</small>{candidateLoading ? <Skeleton lines={3} /> : <div>{candidates.map((item) => <label key={item.account_id}><input type="checkbox" checked={form.account_ids.includes(item.account_id)} onChange={() => toggle("account_ids", item.account_id)} /><span>{item.display_name}<small>{roleLabel(item.primary_role)}</small></span></label>)}</div>}<p>{nf.format(form.account_ids.length)} حساب انتخاب شده</p></section>}
  </form>;
}

function AnnouncementDetails({ detail }) {
  const stats = detail.stats || {};
  return <article className="pa7-detail"><div className="pa7-detail-status">{statusLabel(detail.status)} {priorityLabel(detail.priority)}</div><h2>{detail.title}</h2><p className="pa7-detail-body">{detail.body}</p><dl><div><dt>دسته</dt><dd>{categories.find(([key]) => key === detail.category)?.[1]}</dd></div><div><dt>کل ارسال‌ها</dt><dd>{nf.format(stats.delivery_count ?? stats.recipient_count ?? 0)}</dd></div><div><dt>گیرندگان یکتا</dt><dd>{nf.format(stats.unique_recipient_count ?? stats.recipient_count ?? 0)}</dd></div><div><dt>خوانده‌شده</dt><dd>{nf.format(stats.read_count || 0)}</dd></div><div><dt>خوانده‌نشده</dt><dd>{nf.format(stats.unread_count || 0)}</dd></div><div><dt>درصد مطالعه</dt><dd>{percentText(stats.read_percent)}</dd></div><div><dt>ایجاد</dt><dd>{formatIsoDatePersian(detail.created_at?.slice(0, 10))}</dd></div>{detail.published_at && <div><dt>انتشار</dt><dd>{formatIsoDatePersian(detail.published_at.slice(0, 10))}</dd></div>}</dl><section><h3>مخاطبان ذخیره‌شده</h3>{detail.audience_type === "all" ? <p>همهٔ کاربران واجد شرایط در زمان انتشار</p> : detail.audience_type === "roles" ? <p>{(detail.role_targets || []).map(roleLabel).join("، ") || "نقشی ثبت نشده"}</p> : <ul>{(detail.account_targets || []).map((item) => <li key={item.account_id}>{item.display_name} · {roleLabel(item.primary_role)}</li>)}</ul>}</section><p className="pa7-snapshot-note">متن اعلان و گیرندگان زمان انتشار در سابقه حفظ می‌شوند.</p></article>;
}
