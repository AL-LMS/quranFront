import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  assertRealMvpAdminDataSource,
  createSyntheticRealMvpAdminDataSource,
  membershipKey,
  RealMvpAdminSourceError,
  validateInstitutionOverview,
  validateMembershipPage,
} from "./realMvpAdminDataSource";
import "./realMvpAdminPreview.css";

const PAGE_SIZE = 5;
const DISPLAY_CATEGORIES = ["teacher", "student"];
const MEMBERSHIP_STATUSES = ["active", "suspended", "removed"];
const STATUS_LABELS = { active: "فعال", suspended: "معلق", removed: "حذف‌شده" };
const STATUS_CLASS = {
  active: "real-mvp-admin__status--active",
  suspended: "real-mvp-admin__status--suspended",
  removed: "real-mvp-admin__status--removed",
};
const CATEGORY_LABELS = { teacher: "مدرس", student: "هنرجو" };
const FOCUSABLE_SELECTOR = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

function PreviewModal({ children, onCancel, returnFocusRef }) {
  const modalRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  useEffect(() => {
    const modal = modalRef.current;
    const background = document.querySelector(".real-mvp-admin__app-shell");
    const opener = returnFocusRef.current;
    if (background) { background.setAttribute("inert", ""); background.setAttribute("aria-hidden", "true"); }
    function onKeyDown(event) {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onCancelRef.current(); return; }
      if (event.key !== "Tab" || !modal) return;
      const focusable = [...modal.querySelectorAll(FOCUSABLE_SELECTOR)].filter((element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true");
      if (!focusable.length) { event.preventDefault(); modal.focus(); return; }
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      if (background) { background.removeAttribute("inert"); background.removeAttribute("aria-hidden"); }
      if (opener?.isConnected && typeof opener.focus === "function") opener.focus();
    };
  }, [returnFocusRef]);
  return <div ref={modalRef} className="real-mvp-admin__dialog-backdrop">{children}</div>;
}

function StatusBadge({ children }) {
  return <span className={`real-mvp-admin__status ${STATUS_CLASS[children] || ""}`}>{STATUS_LABELS[children] || children}</span>;
}

function DisplayValue({ value, source, unavailableLabel = "در منبع داده موجود نیست" }) {
  if (source !== "synthetic" || value == null) return <span className="real-mvp-admin__unavailable">{unavailableLabel}</span>;
  return <>{value}</>;
}

function MembershipForm({ member, onCancel, onSave, returnFocusRef, saving }) {
  const [name, setName] = useState(member?.displayName || "");
  const [accountId, setAccountId] = useState(member?.accountId || "");
  const [displayCategory, setDisplayCategory] = useState(member?.displayCategory || "");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    const cleanName = name.trim(); const cleanId = accountId.trim();
    if (cleanName.length < 2) { setError("نام نمایشی باید دست‌کم ۲ نویسه باشد."); return; }
    if (!/^[a-zA-Z0-9-]{3,48}$/.test(cleanId)) { setError("شناسهٔ حساب باید ۳ تا ۴۸ نویسهٔ لاتین، عدد یا خط تیره باشد."); return; }
    try { await onSave({ displayName: cleanName, accountId: cleanId, displayCategory: displayCategory || null }); }
    catch (sourceError) { setError(sourceError.message || "ذخیرهٔ نمایشی انجام نشد."); }
  }
  return (
    <PreviewModal onCancel={onCancel} returnFocusRef={returnFocusRef}>
      <section className="real-mvp-admin__dialog" role="dialog" aria-modal="true" aria-labelledby="membership-form-title">
        <div className="real-mvp-admin__dialog-heading"><div><p className="real-mvp-admin__eyebrow">فرم ساختگی · منبع محلی حافظه‌ای</p><h2 id="membership-form-title">{member ? "ویرایش عضویت نمونه" : "افزودن عضویت نمونه"}</h2></div><button type="button" className="real-mvp-admin__icon-button" onClick={onCancel} aria-label="بستن فرم">×</button></div>
        <form onSubmit={submit} noValidate>
          <label>نام نمایشی نمونه<input autoFocus value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(error && name.trim().length < 2)} /></label>
          <label>شناسهٔ حساب<input dir="ltr" className="real-mvp-admin__ltr-input" value={accountId} readOnly={Boolean(member)} onChange={(event) => setAccountId(event.target.value)} aria-describedby={member ? "identity-immutable-note" : undefined} /></label>
          {member && <small id="identity-immutable-note" className="real-mvp-admin__muted">شناسهٔ حساب بخشی از هویت مرکب مؤسسه و حساب است و در ویرایش تغییر نمی‌کند.</small>}
          <label>برچسب نمایشی (مجوز دسترسی نیست)<select value={displayCategory} onChange={(event) => setDisplayCategory(event.target.value)}><option value="">در دسترس نیست</option>{DISPLAY_CATEGORIES.map((item) => <option key={item} value={item}>{CATEGORY_LABELS[item]}</option>)}</select></label>
          {error && <p className="real-mvp-admin__form-error" role="alert">{error}</p>}
          <div className="real-mvp-admin__dialog-actions"><button className="real-mvp-admin__button real-mvp-admin__button--primary" type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیرهٔ نمایشی"}</button><button className="real-mvp-admin__button real-mvp-admin__button--quiet" type="button" onClick={onCancel}>انصراف</button></div>
        </form>
      </section>
    </PreviewModal>
  );
}

function ConfirmMutation({ action, member, onCancel, onConfirm, returnFocusRef, saving }) {
  const isRemoval = action === "remove";
  const nextStatus = action === "suspend" ? "suspended" : "active";
  return (
    <PreviewModal onCancel={onCancel} returnFocusRef={returnFocusRef}>
      <section className="real-mvp-admin__dialog" role="alertdialog" aria-modal="true" aria-labelledby="status-confirm-title" aria-describedby="status-confirm-copy">
        <p className="real-mvp-admin__eyebrow">تغییر ساختگی · فقط حافظهٔ صفحه</p><h2 id="status-confirm-title">{isRemoval ? "حذف عضویت نمونه؟" : nextStatus === "suspended" ? "تعلیق عضویت؟" : "فعال‌سازی عضویت؟"}</h2>
        <p id="status-confirm-copy">{isRemoval ? `عضویت «${member.displayName || member.accountId}» به وضعیت حذف‌شده می‌رود و در این نمایش قابل بازگردانی نیست.` : `وضعیت عضویت «${member.displayName || member.accountId}» به «${STATUS_LABELS[nextStatus]}» تغییر می‌کند.`} این تغییر واقعی نیست و به خدمتی ارسال نمی‌شود.</p>
        <div className="real-mvp-admin__dialog-actions"><button className="real-mvp-admin__button real-mvp-admin__button--primary" autoFocus onClick={onConfirm} type="button" disabled={saving}>{saving ? "در حال انجام…" : "تأیید تغییر"}</button><button className="real-mvp-admin__button real-mvp-admin__button--quiet" onClick={onCancel} type="button">بازگشت</button></div>
      </section>
    </PreviewModal>
  );
}

function StatePanel({ state, onRetry }) {
  if (state === "loading") return <div className="real-mvp-admin__skeleton" role="status" aria-label="در حال بارگذاری اطلاعات نمونه"><span /><span /><span /><span /><span /><span /></div>;
  if (state === "unavailable") return <div className="real-mvp-admin__state real-mvp-admin__state--error" role="alert"><div><strong>فهرست عضویت‌ها در دسترس نیست</strong><p>داده‌ای از نمونه جایگزین نشده است. منبع داده را بررسی و دوباره تلاش کنید.</p></div><button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={onRetry}>تلاش دوبارهٔ نمایشی</button></div>;
  if (state === "denied") return <div className="real-mvp-admin__denied" role="alert"><span aria-hidden="true">⌑</span><h2>این نمای نمونه در دسترس نیست</h2><p>منبع داده برای این محدوده دسترسی خواندن ارائه نکرده است.</p><p>این نمایش مرجع تصمیم‌گیری مجوز واقعی نیست.</p></div>;
  return null;
}

function sourceErrorState(error) {
  return error instanceof RealMvpAdminSourceError && error.state === "denied" ? "denied" : "unavailable";
}

export default function RealMvpAdminPreview({ viewState = "ready", dataSource, onRetry = () => {} }) {
  const defaultDataSource = useMemo(() => createSyntheticRealMvpAdminDataSource(viewState === "empty" ? { memberships: [] } : undefined), [viewState]);
  const source = useMemo(() => assertRealMvpAdminDataSource(dataSource || defaultDataSource), [dataSource, defaultDataSource]);
  const [overview, setOverview] = useState(null);
  const [overviewState, setOverviewState] = useState("loading");
  const [membershipPage, setMembershipPage] = useState(null);
  const [membershipState, setMembershipState] = useState("loading");
  const [retryCompletedFor, setRetryCompletedFor] = useState(null);
  const [view, setView] = useState("overview");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [selectedKey, setSelectedKey] = useState(null);
  const [notice, setNotice] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [formMember, setFormMember] = useState(undefined);
  const [pendingMutation, setPendingMutation] = useState(null);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const sidebarRef = useRef(null);
  const modalOpenerRef = useRef(null);
  const displayedViewState = retryCompletedFor === viewState ? "ready" : viewState;
  const mutationEnabled = source.capabilities.syntheticMutations && source.kind === "synthetic";

  useEffect(() => {
    if (displayedViewState === "denied") { setOverviewState("denied"); setMembershipState("denied"); return undefined; }
    let cancelled = false;
    setOverviewState("loading");
    source.readOverview().then((result) => {
      if (cancelled) return;
      const validatedOverview = validateInstitutionOverview(result);
      setOverview(validatedOverview); setOverviewState("ready");
    }).catch((error) => { if (!cancelled) setOverviewState(sourceErrorState(error)); });
    return () => { cancelled = true; };
  }, [source, displayedViewState === "denied"]);

  useEffect(() => { setPage(1); setSelectedKey(null); }, [search, categoryFilter, statusFilter]);
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar || !window.matchMedia) return undefined;
    const breakpoint = window.matchMedia("(max-width: 760px)");
    function updateInert() {
      const closedOnMobile = breakpoint.matches && !mobileNavOpen;
      sidebar.toggleAttribute("inert", closedOnMobile);
      if (closedOnMobile) sidebar.setAttribute("aria-hidden", "true"); else sidebar.removeAttribute("aria-hidden");
    }
    updateInert(); breakpoint.addEventListener?.("change", updateInert);
    return () => breakpoint.removeEventListener?.("change", updateInert);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (displayedViewState === "denied") { setMembershipState("denied"); return undefined; }
    if (displayedViewState === "loading") { setMembershipState("loading"); return undefined; }
    if (displayedViewState === "error") { setMembershipState("unavailable"); return undefined; }
    if (overviewState !== "ready") {
      setMembershipState(overviewState === "loading" ? "loading" : overviewState);
      return undefined;
    }
    if (typeof overview?.institution.id !== "string") {
      setMembershipState("unavailable");
      return undefined;
    }
    let cancelled = false;
    setMembershipState("loading");
    source.listMemberships({
      institutionId: overview?.institution.id,
      page,
      pageSize: PAGE_SIZE,
      search,
      displayCategory: categoryFilter,
      status: statusFilter,
    }).then((result) => {
      if (cancelled) return;
      const validatedPage = validateMembershipPage(result, overview.institution.id);
      setMembershipPage(validatedPage);
      setMembershipState(validatedPage.summary.source === "synthetic" && validatedPage.summary.total === 0 ? "empty" : "ready");
    }).catch((error) => { if (!cancelled) setMembershipState(sourceErrorState(error)); });
    return () => { cancelled = true; };
  }, [source, overviewState, overview?.institution.id, page, search, categoryFilter, statusFilter, displayedViewState, reloadVersion]);

  const rows = membershipPage?.items || [];
  const selectedMember = rows.find((row) => membershipKey(row) === selectedKey);
  const filteredTotal = membershipPage?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));
  useEffect(() => { setPage((current) => Math.min(current, pageCount)); }, [pageCount]);
  const summary = membershipPage?.summary;
  const totalCount = summary?.source === "synthetic" ? summary.total : null;
  const statusCount = (status) => summary?.source === "synthetic" ? summary.byStatus[status] : null;
  const overallState = displayedViewState === "denied" || overviewState === "denied" || membershipState === "denied"
    ? "denied"
    : displayedViewState === "loading" || overviewState === "loading" || membershipState === "loading"
      ? "loading"
      : overviewState !== "ready" || membershipState === "unavailable"
        ? "unavailable"
        : membershipState;

  function retryPreview() { setRetryCompletedFor(viewState); setMembershipPage(null); onRetry(); }
  function openForm(member) { modalOpenerRef.current = document.activeElement; setMutationError(""); setFormMember(member ?? null); }
  function openMutation(member, action) { modalOpenerRef.current = document.activeElement; setMutationError(""); setPendingMutation({ member, action }); }
  function changeView(nextView) { setView(nextView); setMobileNavOpen(false); }
  async function saveMembership(values) {
    setMutationBusy(true); setMutationError("");
    try {
      if (formMember) {
        await source.updateMembership({ institutionId: formMember.institutionId, accountId: formMember.accountId, displayName: values.displayName, displayCategory: values.displayCategory });
        setNotice(`اطلاعات «${values.displayName}» فقط در منبع ساختگی و موقت ویرایش شد.`);
      } else {
        await source.createMembership({ institutionId: overview.institution.id, accountId: values.accountId, displayName: values.displayName, displayCategory: values.displayCategory });
        setNotice(`عضویت نمونهٔ «${values.displayName}» فقط در منبع ساختگی این صفحه افزوده شد.`);
        setPage(1); setSearch(""); setCategoryFilter("all"); setStatusFilter("all");
      }
      setFormMember(undefined); setMembershipPage(null); setMembershipState("loading"); setReloadVersion((current) => current + 1);
    } catch (error) { setMutationError(error.message || "ذخیرهٔ نمایشی انجام نشد."); throw error; }
    finally { setMutationBusy(false); }
  }
  async function confirmMutation() {
    const { member, action } = pendingMutation;
    setMutationBusy(true); setMutationError("");
    try {
      if (action === "remove") await source.removeMembership({ institutionId: member.institutionId, accountId: member.accountId });
      else await source.changeMembershipStatus({ institutionId: member.institutionId, accountId: member.accountId, status: action === "suspend" ? "suspended" : "active" });
      setNotice(`وضعیت «${member.displayName || member.accountId}» فقط در منبع ساختگی تغییر کرد؛ داده‌ای به خدمتی ارسال نشد.`);
      setPendingMutation(null); setMembershipPage(null); setMembershipState("loading"); setReloadVersion((current) => current + 1);
    } catch (error) { setMutationError(error.message || "تغییر ساختگی انجام نشد."); }
    finally { setMutationBusy(false); }
  }

  return (
    <main className="real-mvp-admin" dir="rtl" aria-labelledby="real-mvp-admin-title">
      {overallState === "denied" ? <div className="real-mvp-admin__denied-wrap"><StatePanel state="denied" /></div> : (
        <div className="real-mvp-admin__app-shell" data-testid="admin-app-shell">
          <aside ref={sidebarRef} data-testid="admin-sidebar" className={`real-mvp-admin__sidebar ${mobileNavOpen ? "is-open" : ""}`} aria-label="ناوبری پیش‌نمایش">
            <a className="real-mvp-admin__brand" href="#overview" onClick={(event) => { event.preventDefault(); changeView("overview"); }}><span className="real-mvp-admin__brand-mark">ن</span><span><strong>نور</strong><small>پنل مؤسسه</small></span></a>
            <div className="real-mvp-admin__sidebar-label">فضای نمونه</div>
            <nav aria-label="بخش‌های مدیریت"><button type="button" className={`real-mvp-admin__nav-item ${view === "overview" ? "is-active" : ""}`} aria-current={view === "overview" ? "page" : undefined} onClick={() => changeView("overview")}><span aria-hidden="true">◫</span> نمای کلی</button><button type="button" className={`real-mvp-admin__nav-item ${view === "members" ? "is-active" : ""}`} aria-current={view === "members" ? "page" : undefined} onClick={() => changeView("members")}><span aria-hidden="true">◎</span> عضویت‌ها <span className="real-mvp-admin__nav-count">{totalCount ?? "—"}</span></button></nav>
            <div className="real-mvp-admin__sidebar-bottom"><span className="real-mvp-admin__sidebar-dot" /> محیط آزمایشی محلی <small>فقط دادهٔ ساختگی</small></div>
          </aside>
          <section className="real-mvp-admin__workspace">
            <header className="real-mvp-admin__topbar"><button className="real-mvp-admin__menu-button" type="button" aria-label={mobileNavOpen ? "بستن ناوبری" : "بازکردن ناوبری"} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(!mobileNavOpen)}>☰</button><div className="real-mvp-admin__crumb">مؤسسه‌ها <span>/</span> {view === "overview" ? "نمای کلی" : "عضویت‌ها"}</div><div className="real-mvp-admin__topbar-meta"><span className="real-mvp-admin__live-dot" /> پیش‌نمایش داده <span className="real-mvp-admin__avatar" aria-label="پیش‌نمایش محلی">ن</span></div></header>
            <div className="real-mvp-admin__content">
              <div className="real-mvp-admin__page-heading"><div><p className="real-mvp-admin__eyebrow">پیش‌نمایش محلی · فقط دادهٔ ساختگی</p><h1 id="real-mvp-admin-title">{view === "overview" ? "مدیریت مؤسسه" : "حساب‌ها و عضویت‌ها"}</h1><p className="real-mvp-admin__intro">{view === "overview" ? "نمایی روشن از وضعیت مؤسسه و عضویت‌های نمونه." : "جست‌وجو و بررسی عضویت‌ها در منبع دادهٔ این پیش‌نمایش."}</p></div>{view === "members" && mutationEnabled && <button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={() => openForm(null)}>＋ افزودن عضویت نمونه</button>}</div>
              {overviewState === "ready" && overview && <section className="real-mvp-admin__institution-strip" aria-label="اطلاعات مؤسسه"><div className="real-mvp-admin__institution-mark" aria-hidden="true">ن</div><div className="real-mvp-admin__institution-name"><span>وضعیت مؤسسه</span><strong>{overview.institution.name}</strong></div><div className="real-mvp-admin__institution-facts"><div><span>شناسهٔ مؤسسه</span><b dir="ltr">{overview.institution.id}</b></div><div><span>کد مؤسسه</span><b dir="ltr">{overview.institution.code}</b></div><div><span>محدوده</span><b><DisplayValue value={overview.institution.region} source={overview.institution.regionSource} /></b></div><StatusBadge>{overview.institution.status}</StatusBadge></div></section>}
              {overallState === "loading" ? <StatePanel state="loading" /> : overallState === "unavailable" ? <StatePanel state="unavailable" onRetry={retryPreview} /> : (
                view === "overview" ? <>
                  <section className="real-mvp-admin__stats" aria-label="آمار عضویت‌ها"><article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-all">◎</span><div><span>کل عضویت‌ها</span><strong>{totalCount ?? "—"}</strong><small>از منبع دادهٔ جاری</small></div></article><article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-active">✓</span><div><span>فعال</span><strong>{statusCount("active") ?? "—"}</strong><small>وضعیت عضویت</small></div></article><article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-suspended">Ⅱ</span><div><span>معلق</span><strong>{statusCount("suspended") ?? "—"}</strong><small>وضعیت عضویت</small></div></article><article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-removed">×</span><div><span>حذف‌شده</span><strong>{statusCount("removed") ?? "—"}</strong><small>وضعیت عضویت</small></div></article></section>
                  <section className="real-mvp-admin__panel real-mvp-admin__overview-panel"><div className="real-mvp-admin__panel-heading"><div><h2>عضویت‌های اخیر</h2><p>اطلاعات نمایشی مدرس و هنرجو مجوز دسترسی نیست.</p></div><button type="button" className="real-mvp-admin__link-button" onClick={() => changeView("members")}>مشاهدهٔ همه <span aria-hidden="true">←</span></button></div><div className="real-mvp-admin__table-scroll"><table><thead><tr><th>نام نمایشی</th><th>شناسهٔ حساب</th><th>ردهٔ نمایشی</th><th>وضعیت</th><th><span className="sr-only">جزئیات</span></th></tr></thead><tbody>{rows.slice(0, 5).map((member) => <tr key={membershipKey(member)}><td><span className="real-mvp-admin__member-avatar">{member.displayName?.slice(-1) || "؟"}</span><DisplayValue value={member.displayName} source={member.displayNameSource} /></td><td className="real-mvp-admin__code" dir="ltr">{member.accountId}</td><td><DisplayValue value={CATEGORY_LABELS[member.displayCategory]} source={member.displayCategorySource} unavailableLabel="در metadata موجود نیست" /></td><td><StatusBadge>{member.status}</StatusBadge></td><td><button className="real-mvp-admin__text-button" type="button" onClick={() => { setSelectedKey(membershipKey(member)); changeView("members"); }}>جزئیات</button></td></tr>)}</tbody></table></div>{membershipState === "empty" && <div className="real-mvp-admin__empty" role="status"><span aria-hidden="true">◎</span><h3>هنوز عضوی برای نمایش وجود ندارد</h3><p>اطلاعات مؤسسه حفظ شده است. این preview داده‌ای به منبع واقعی نمی‌افزاید.</p></div>}</section>
                  <section className="real-mvp-admin__panel real-mvp-admin__admin-summary"><div className="real-mvp-admin__avatar real-mvp-admin__avatar--large">م</div><div><p className="real-mvp-admin__eyebrow">انتصاب آغازین</p>{overview.initialAdministrator.source === "synthetic" ? <><h2>{overview.initialAdministrator.displayName || "مدیر آغازین نمونه"}</h2><span className="real-mvp-admin__muted">شناسهٔ حساب: <b dir="ltr">{overview.initialAdministrator.accountId}</b></span></> : <h2 className="real-mvp-admin__unavailable">اطلاعات انتصاب در منبع تأییدشده موجود نیست</h2>}</div>{overview.initialAdministrator.source === "synthetic" && <span className="real-mvp-admin__status">ساختگی</span>}<p className="real-mvp-admin__note">نمایش دادهٔ ساختگی، انتصاب یا اختیار واقعی را اثبات نمی‌کند.</p></section>
                </> : <>
                  <section className="real-mvp-admin__stats real-mvp-admin__stats--compact" aria-label="آمار عضویت‌ها"><article className="real-mvp-admin__stat-card"><div><span>کل عضویت‌ها</span><strong>{totalCount ?? "—"}</strong></div></article><article className="real-mvp-admin__stat-card"><div><span>فعال</span><strong>{statusCount("active") ?? "—"}</strong></div></article><article className="real-mvp-admin__stat-card"><div><span>معلق</span><strong>{statusCount("suspended") ?? "—"}</strong></div></article><article className="real-mvp-admin__stat-card"><div><span>حذف‌شده</span><strong>{statusCount("removed") ?? "—"}</strong></div></article></section>
                  <section className="real-mvp-admin__panel real-mvp-admin__members-panel" aria-labelledby="real-mvp-members-title"><div className="real-mvp-admin__panel-heading"><div><h2 id="real-mvp-members-title">فهرست عضویت‌ها</h2><p>{filteredTotal} نتیجه از {totalCount ?? "—"} رکورد موجود</p></div></div>{notice && <p className="real-mvp-admin__notice" role="status">{notice}</p>}{mutationError && <p className="real-mvp-admin__form-error" role="alert">{mutationError}</p>}
                    <p className="real-mvp-admin__contract-note">«مدرس» و «هنرجو» برچسب نمایشی ساختگی‌اند، نه نقش احراز هویت یا مجوز. metadata عضویت فعلی فیلد نقش یا نام نمایشی ندارد.</p>
                    <div className="real-mvp-admin__filters"><label className="real-mvp-admin__search">جست‌وجو<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام نمونه یا شناسهٔ حساب" /></label><label>ردهٔ نمایشی<select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">همه</option>{DISPLAY_CATEGORIES.map((item) => <option key={item} value={item}>{CATEGORY_LABELS[item]}</option>)}<option value="unavailable">در منبع موجود نیست</option></select></label><label>وضعیت عضویت<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">همهٔ وضعیت‌ها</option>{MEMBERSHIP_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select></label></div>
                    {membershipState === "empty" || (membershipState === "ready" && rows.length === 0) ? <div className="real-mvp-admin__empty" role="status"><span aria-hidden="true">◎</span><h3>{totalCount === 0 ? "هنوز عضوی برای نمایش وجود ندارد" : "عضوی با این مشخصات پیدا نشد"}</h3><p>{totalCount === 0 ? "اطلاعات مؤسسه حفظ شده است؛ فهرست عضویت خالی است." : "فیلترهای دیگر را بررسی کنید. دادهٔ جایگزین نمایش داده نمی‌شود."}</p>{mutationEnabled && totalCount === 0 && <button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={() => openForm(null)}>افزودن عضویت نمونه</button>}{totalCount !== 0 && <button className="real-mvp-admin__link-button" type="button" onClick={() => { setSearch(""); setCategoryFilter("all"); setStatusFilter("all"); }}>پاک‌کردن فیلترها</button>}</div> : <div className="real-mvp-admin__table-scroll"><table><thead><tr><th>نام نمایشی</th><th>شناسهٔ حساب</th><th>ردهٔ نمایشی</th><th>وضعیت عضویت</th><th>عملیات</th></tr></thead><tbody>{rows.map((member) => <tr key={membershipKey(member)} data-testid={`membership-row-${member.accountId}`}><td><span className="real-mvp-admin__member-avatar">{member.displayName?.slice(-1) || "؟"}</span><DisplayValue value={member.displayName} source={member.displayNameSource} /></td><td dir="ltr" className="real-mvp-admin__code">{member.accountId}</td><td><DisplayValue value={CATEGORY_LABELS[member.displayCategory]} source={member.displayCategorySource} unavailableLabel="در metadata موجود نیست" /></td><td><StatusBadge>{member.status}</StatusBadge></td><td><div className="real-mvp-admin__row-actions"><button className="real-mvp-admin__text-button" type="button" aria-expanded={selectedKey === membershipKey(member)} onClick={() => setSelectedKey(selectedKey === membershipKey(member) ? null : membershipKey(member))}>جزئیات</button>{mutationEnabled && member.status !== "removed" && <><button className="real-mvp-admin__text-button" type="button" onClick={() => openForm(member)}>ویرایش نمونه</button><button className="real-mvp-admin__text-button" type="button" onClick={() => openMutation(member, member.status === "active" ? "suspend" : "reactivate")}>{member.status === "active" ? "تعلیق نمایشی" : "فعال‌سازی نمایشی"}</button><button className="real-mvp-admin__text-button" type="button" onClick={() => openMutation(member, "remove")}>حذف نمایشی</button></>}</div></td></tr>)}</tbody></table></div>}
                    {filteredTotal > 0 && <div className="real-mvp-admin__pagination"><span>صفحهٔ {Math.min(page, pageCount)} از {pageCount}</span><div><button className="real-mvp-admin__button real-mvp-admin__button--quiet" type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>قبلی</button><button className="real-mvp-admin__button real-mvp-admin__button--quiet" type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount}>بعدی</button></div></div>}
                  </section>
                  {selectedMember && <aside className="real-mvp-admin__detail-panel" aria-label="جزئیات عضویت نمونه"><div><p className="real-mvp-admin__eyebrow">جزئیات عضویت</p><h2><DisplayValue value={selectedMember.displayName} source={selectedMember.displayNameSource} /></h2></div><button className="real-mvp-admin__icon-button" type="button" aria-label="بستن جزئیات عضویت" onClick={() => setSelectedKey(null)}>×</button><dl><div><dt>شناسهٔ مؤسسه</dt><dd dir="ltr">{selectedMember.institutionId}</dd></div><div><dt>شناسهٔ حساب</dt><dd dir="ltr">{selectedMember.accountId}</dd></div><div><dt>ردهٔ نمایشی</dt><dd><DisplayValue value={CATEGORY_LABELS[selectedMember.displayCategory]} source={selectedMember.displayCategorySource} unavailableLabel="در metadata موجود نیست" /></dd></div><div><dt>وضعیت عضویت</dt><dd><StatusBadge>{selectedMember.status}</StatusBadge></dd></div><div><dt>بازبینی رکورد</dt><dd>{selectedMember.revision}</dd></div></dl><p>هویت عضویت از ترکیب شناسهٔ مؤسسه و شناسهٔ حساب تشکیل می‌شود؛ نقش نمایشی مجوز دسترسی نیست.</p></aside>}
                </>
              )}
              <footer className="real-mvp-admin__footer">داده و تغییرات این منبع ساختگی و درون حافظه است؛ هیچ اتصال یا mutation واقعی وجود ندارد.</footer>
            </div>
          </section>
        </div>
      )}
      {formMember !== undefined && <MembershipForm member={formMember || undefined} saving={mutationBusy} returnFocusRef={modalOpenerRef} onCancel={() => setFormMember(undefined)} onSave={saveMembership} />}
      {pendingMutation && <ConfirmMutation member={pendingMutation.member} action={pendingMutation.action} saving={mutationBusy} returnFocusRef={modalOpenerRef} onCancel={() => setPendingMutation(null)} onConfirm={confirmMutation} />}
    </main>
  );
}
