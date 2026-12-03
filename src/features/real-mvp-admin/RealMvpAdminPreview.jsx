import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  syntheticInitialAdministrator,
  syntheticInstitution,
  syntheticMemberships,
} from "./fixtures";
import "./realMvpAdminPreview.css";

const PAGE_SIZE = 5;
const ROLES = ["مدرس", "هنرجو"];
const STATUSES = ["فعال", "در انتظار بررسی", "معلق"];
const STATUS_CLASS = {
  فعال: "real-mvp-admin__status--active",
  "در انتظار بررسی": "real-mvp-admin__status--pending",
  معلق: "real-mvp-admin__status--suspended",
};

const FOCUSABLE_SELECTOR = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

function PreviewModal({ children, onCancel, returnFocusRef }) {
  const modalRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    const modal = modalRef.current;
    const background = document.querySelector(".real-mvp-admin__app-shell");
    const opener = returnFocusRef.current;
    if (background) {
      background.setAttribute("inert", "");
      background.setAttribute("aria-hidden", "true");
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCancelRef.current();
        return;
      }
      if (event.key !== "Tab" || !modal) return;
      const focusable = [...modal.querySelectorAll(FOCUSABLE_SELECTOR)].filter((element) => (
        !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true"
      ));
      if (focusable.length === 0) {
        event.preventDefault();
        modal.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      if (background) {
        background.removeAttribute("inert");
        background.removeAttribute("aria-hidden");
      }
      if (opener?.isConnected && typeof opener.focus === "function") opener.focus();
    };
  }, [returnFocusRef]);

  return <div ref={modalRef} className="real-mvp-admin__dialog-backdrop">{children}</div>;
}

function StatusBadge({ children }) {
  return <span className={`real-mvp-admin__status ${STATUS_CLASS[children] || ""}`}>{children}</span>;
}

function MembershipForm({ member, existingRows, onCancel, onSave, returnFocusRef }) {
  const [name, setName] = useState(member?.displayName || "");
  const [accountId, setAccountId] = useState(member?.accountId || "");
  const [role, setRole] = useState(member?.roleLabel || ROLES[0]);
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanId = accountId.trim();
    if (cleanName.length < 2) { setError("نام نمایشی باید دست‌کم ۲ نویسه باشد."); return; }
    if (!/^[a-zA-Z0-9-]{3,48}$/.test(cleanId)) { setError("شناسهٔ نمونه باید ۳ تا ۴۸ نویسهٔ لاتین، عدد یا خط تیره باشد."); return; }
    if (existingRows.some((row) => row.accountId === cleanId && row.id !== member?.id)) { setError("این شناسهٔ نمونه قبلاً استفاده شده است."); return; }
    onSave({ displayName: cleanName, accountId: cleanId, roleLabel: role });
  }

  return (
    <PreviewModal onCancel={onCancel} returnFocusRef={returnFocusRef}>
      <section className="real-mvp-admin__dialog" role="dialog" aria-modal="true" aria-labelledby="membership-form-title">
        <div className="real-mvp-admin__dialog-heading">
          <div><p className="real-mvp-admin__eyebrow">فرم ساختگی · ذخیره در حافظهٔ صفحه</p><h2 id="membership-form-title">{member ? "ویرایش عضویت نمونه" : "افزودن عضویت نمونه"}</h2></div>
          <button type="button" className="real-mvp-admin__icon-button" onClick={onCancel} aria-label="بستن فرم">×</button>
        </div>
        <form onSubmit={submit} noValidate>
          <label>نام نمایشی<input autoFocus value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(error && name.trim().length < 2)} /></label>
          <label>شناسهٔ حساب نمونه<input dir="ltr" className="real-mvp-admin__ltr-input" value={accountId} onChange={(event) => setAccountId(event.target.value)} aria-invalid={Boolean(error && !/^[a-zA-Z0-9-]{3,48}$/.test(accountId.trim()))} /></label>
          <label>نقش مؤسسه‌ای<select value={role} onChange={(event) => setRole(event.target.value)}>{ROLES.map((item) => <option key={item}>{item}</option>)}</select></label>
          {error && <p className="real-mvp-admin__form-error" role="alert">{error}</p>}
          <div className="real-mvp-admin__dialog-actions"><button className="real-mvp-admin__button real-mvp-admin__button--primary" type="submit">ذخیرهٔ نمایشی</button><button className="real-mvp-admin__button real-mvp-admin__button--quiet" type="button" onClick={onCancel}>انصراف</button></div>
        </form>
      </section>
    </PreviewModal>
  );
}

function ConfirmStatus({ member, nextStatus, onCancel, onConfirm, returnFocusRef }) {
  return (
    <PreviewModal onCancel={onCancel} returnFocusRef={returnFocusRef}>
      <section className="real-mvp-admin__dialog" role="alertdialog" aria-modal="true" aria-labelledby="status-confirm-title" aria-describedby="status-confirm-copy">
        <p className="real-mvp-admin__eyebrow">تغییر وضعیت ساختگی</p><h2 id="status-confirm-title">{nextStatus === "معلق" ? "تعلیق عضویت؟" : "فعال‌سازی عضویت؟"}</h2>
        <p id="status-confirm-copy">وضعیت نمایشی عضویت «{member.displayName}» به «{nextStatus}» تغییر می‌کند. این تغییر فقط در حافظهٔ همین صفحه است.</p>
        <div className="real-mvp-admin__dialog-actions"><button className="real-mvp-admin__button real-mvp-admin__button--primary" autoFocus onClick={onConfirm} type="button">تأیید تغییر</button><button className="real-mvp-admin__button real-mvp-admin__button--quiet" onClick={onCancel} type="button">بازگشت</button></div>
      </section>
    </PreviewModal>
  );
}

function StatePanel({ state, onRetry }) {
  if (state === "loading") return <div className="real-mvp-admin__skeleton" role="status" aria-label="در حال بارگذاری اطلاعات نمونه"><span /><span /><span /><span /><span /><span /></div>;
  if (state === "error") return <div className="real-mvp-admin__state real-mvp-admin__state--error" role="alert"><div><strong>دریافت فهرست عضویت‌ها انجام نشد</strong><p>اطلاعات مؤسسه در دسترس است؛ برای فهرست ساختگی دوباره تلاش کنید.</p></div><button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={onRetry}>تلاش دوبارهٔ نمایشی</button></div>;
  if (state === "denied") return <div className="real-mvp-admin__denied" role="alert"><span aria-hidden="true">⌑</span><h2>این نمای نمونه در دسترس نیست</h2><p>نقش انتخاب‌شده اجازهٔ مشاهدهٔ پیش‌نمایش مدیریت را ندارد.</p><p>این پیام فقط بخشی از داده‌های ساختگی این نمایش است.</p></div>;
  return null;
}

export default function RealMvpAdminPreview({
  viewState = "ready",
  institution = syntheticInstitution,
  initialAdministrator = syntheticInitialAdministrator,
  memberships = syntheticMemberships,
  onMembershipAction = () => {},
  onRetry = () => {},
}) {
  const [rows, setRows] = useState(() => viewState === "empty" ? [] : memberships);
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState("");
  const [retryCompletedFor, setRetryCompletedFor] = useState(null);
  const [view, setView] = useState("overview");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [formMember, setFormMember] = useState(undefined);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const sidebarRef = useRef(null);
  const modalOpenerRef = useRef(null);
  const selectedMember = rows.find((row) => row.id === selectedId);

  useEffect(() => setRetryCompletedFor((current) => (current === viewState ? current : null)), [viewState]);
  useEffect(() => { setPage(1); }, [search, roleFilter, statusFilter]);
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar || !window.matchMedia) return undefined;
    const breakpoint = window.matchMedia("(max-width: 760px)");
    function updateInert() {
      const closedOnMobile = breakpoint.matches && !mobileNavOpen;
      sidebar.toggleAttribute("inert", closedOnMobile);
      if (closedOnMobile) sidebar.setAttribute("aria-hidden", "true");
      else sidebar.removeAttribute("aria-hidden");
    }
    updateInert();
    breakpoint.addEventListener?.("change", updateInert);
    return () => breakpoint.removeEventListener?.("change", updateInert);
  }, [mobileNavOpen]);

  const displayedViewState = retryCompletedFor === viewState ? "ready" : viewState;
  const dataRows = rows;
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return dataRows.filter((member) => {
      const matchesText = !query || `${member.displayName} ${member.accountId}`.toLocaleLowerCase().includes(query);
      return matchesText && (roleFilter === "all" || member.roleLabel === roleFilter) && (statusFilter === "all" || member.status === statusFilter);
    });
  }, [dataRows, search, roleFilter, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  useEffect(() => { setPage((current) => Math.min(current, pageCount)); }, [pageCount]);
  const currentPage = Math.min(page, pageCount);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeCount = dataRows.filter((row) => row.status === "فعال").length;
  const pendingCount = dataRows.filter((row) => row.status === "در انتظار بررسی").length;
  const suspendedCount = dataRows.filter((row) => row.status === "معلق").length;

  function retryPreview() { setRetryCompletedFor(viewState); onRetry(); }
  function openForm(member) {
    modalOpenerRef.current = document.activeElement;
    setFormMember(member ?? null);
  }
  function openStatusConfirmation(member, nextStatus) {
    modalOpenerRef.current = document.activeElement;
    setPendingStatus({ member, nextStatus });
  }
  function saveMember(values) {
    if (formMember) {
      setRows((current) => current.map((item) => item.id === formMember.id ? { ...item, ...values } : item));
      setNotice(`اطلاعات «${values.displayName}» به‌صورت نمایشی و موقت ویرایش شد.`);
    } else {
      const id = `demo-membership-new-${Date.now()}`;
      setRows((current) => [{ ...values, id, status: "فعال" }, ...current]);
      setNotice(`عضویت نمونهٔ «${values.displayName}» فقط در حافظهٔ این صفحه افزوده شد.`);
    }
    setFormMember(undefined);
  }
  function confirmStatus() {
    const { member, nextStatus } = pendingStatus;
    setRows((current) => current.map((item) => item.id === member.id ? { ...item, status: nextStatus } : item));
    setNotice(`وضعیت نمایشی «${member.displayName}» به «${nextStatus}» تغییر کرد؛ داده‌ای ذخیره نشد.`);
    onMembershipAction({ membershipId: member.id, status: nextStatus, synthetic: true });
    setPendingStatus(null);
  }
  function changeView(nextView) { setView(nextView); setMobileNavOpen(false); }

  return (
    <main className="real-mvp-admin" dir="rtl" aria-labelledby="real-mvp-admin-title">
      {displayedViewState === "denied" ? <div className="real-mvp-admin__denied-wrap"><StatePanel state="denied" /></div> : (
        <div className="real-mvp-admin__app-shell" data-testid="admin-app-shell">
          <aside ref={sidebarRef} data-testid="admin-sidebar" className={`real-mvp-admin__sidebar ${mobileNavOpen ? "is-open" : ""}`} aria-label="ناوبری پیش‌نمایش">
            <a className="real-mvp-admin__brand" href="#overview" onClick={(event) => { event.preventDefault(); changeView("overview"); }}><span className="real-mvp-admin__brand-mark">ن</span><span><strong>نور</strong><small>پنل مؤسسه</small></span></a>
            <div className="real-mvp-admin__sidebar-label">فضای نمونه</div>
            <nav aria-label="بخش‌های مدیریت">
              <button type="button" className={`real-mvp-admin__nav-item ${view === "overview" ? "is-active" : ""}`} aria-current={view === "overview" ? "page" : undefined} onClick={() => changeView("overview")}><span aria-hidden="true">◫</span> نمای کلی</button>
              <button type="button" className={`real-mvp-admin__nav-item ${view === "members" ? "is-active" : ""}`} aria-current={view === "members" ? "page" : undefined} onClick={() => changeView("members")}><span aria-hidden="true">◎</span> عضویت‌ها <span className="real-mvp-admin__nav-count">{rows.length}</span></button>
            </nav>
            <div className="real-mvp-admin__sidebar-bottom"><span className="real-mvp-admin__sidebar-dot" /> محیط آزمایشی محلی <small>فقط دادهٔ ساختگی</small></div>
          </aside>

          <section className="real-mvp-admin__workspace">
            <header className="real-mvp-admin__topbar"><button className="real-mvp-admin__menu-button" type="button" aria-label={mobileNavOpen ? "بستن ناوبری" : "بازکردن ناوبری"} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(!mobileNavOpen)}>☰</button><div className="real-mvp-admin__crumb">مؤسسه‌ها <span>/</span> {view === "overview" ? "نمای کلی" : "عضویت‌ها"}</div><div className="real-mvp-admin__topbar-meta"><span className="real-mvp-admin__live-dot" /> بدون اتصال به API <span className="real-mvp-admin__avatar" aria-label="مدیر آغازین نمونه">م</span></div></header>
            <div className="real-mvp-admin__content">
              <div className="real-mvp-admin__page-heading"><div><p className="real-mvp-admin__eyebrow">پیش‌نمایش محلی · فقط دادهٔ ساختگی</p><h1 id="real-mvp-admin-title">{view === "overview" ? "مدیریت مؤسسه" : "حساب‌ها و عضویت‌ها"}</h1><p className="real-mvp-admin__intro">{view === "overview" ? "نمایی روشن از وضعیت مؤسسه و عضویت‌های نمونه." : "جست‌وجو و بررسی عضویت‌ها در محیط نمایشی مستقل."}</p></div>{view === "members" && <button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={() => openForm(null)}>＋ افزودن عضویت نمونه</button>}</div>

              <section className="real-mvp-admin__institution-strip" aria-label="اطلاعات مؤسسه"><div className="real-mvp-admin__institution-mark" aria-hidden="true">ن</div><div className="real-mvp-admin__institution-name"><span>مؤسسهٔ فعال</span><strong>{institution.name}</strong></div><div className="real-mvp-admin__institution-facts"><div><span>شناسهٔ نمایشی</span><b dir="ltr">{institution.id}</b></div><div><span>کد مؤسسه</span><b dir="ltr">{institution.code}</b></div><div><span>محدوده</span><b>{institution.region}</b></div><StatusBadge>{institution.status}</StatusBadge></div></section>

              {displayedViewState === "loading" ? <StatePanel state="loading" /> : displayedViewState === "error" ? <StatePanel state="error" onRetry={retryPreview} /> : (
                view === "overview" ? <>
                  <section className="real-mvp-admin__stats" aria-label="آمار عضویت‌ها">
                    <article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-all">◎</span><div><span>کل عضویت‌ها</span><strong>{dataRows.length}</strong><small>عضویت نمونه در این مؤسسه</small></div></article>
                    <article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-active">✓</span><div><span>فعال</span><strong>{activeCount}</strong><small>وضعیت عضویت</small></div></article>
                    <article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-pending">◷</span><div><span>در انتظار بررسی</span><strong>{pendingCount}</strong><small>وضعیت عضویت</small></div></article>
                    <article className="real-mvp-admin__stat-card"><span className="real-mvp-admin__stat-icon stat-suspended">Ⅱ</span><div><span>معلق</span><strong>{suspendedCount}</strong><small>وضعیت عضویت</small></div></article>
                  </section>
                  <section className="real-mvp-admin__panel real-mvp-admin__overview-panel"><div className="real-mvp-admin__panel-heading"><div><h2>عضویت‌های اخیر</h2><p>فهرست ساختگی برای پیش‌نمایش تعامل‌ها</p></div><button type="button" className="real-mvp-admin__link-button" onClick={() => changeView("members")}>مشاهدهٔ همه <span aria-hidden="true">←</span></button></div>
                    <div className="real-mvp-admin__table-scroll"><table><thead><tr><th>نام نمایشی</th><th>شناسهٔ حساب</th><th>نقش مؤسسه‌ای</th><th>وضعیت</th><th><span className="sr-only">جزئیات</span></th></tr></thead><tbody>{dataRows.slice(0, 5).map((member) => <tr key={member.id}><td><span className="real-mvp-admin__member-avatar">{member.displayName.slice(-1)}</span>{member.displayName}</td><td className="real-mvp-admin__code" dir="ltr">{member.accountId}</td><td>{member.roleLabel}</td><td><StatusBadge>{member.status}</StatusBadge></td><td><button className="real-mvp-admin__text-button" type="button" onClick={() => { setSelectedId(member.id); changeView("members"); }}>جزئیات</button></td></tr>)}</tbody></table></div>
                    {dataRows.length === 0 && <div className="real-mvp-admin__empty" role="status"><span aria-hidden="true">◎</span><h3>هنوز عضوی برای نمایش وجود ندارد</h3><p>اطلاعات مؤسسه حفظ شده است. با افزودن یک عضویت نمونه، فهرست را آغاز کنید.</p><button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={(event) => { modalOpenerRef.current = event.currentTarget; changeView("members"); setFormMember(null); }}>افزودن عضویت نمونه</button></div>}
                  </section>
                  <section className="real-mvp-admin__panel real-mvp-admin__admin-summary"><div className="real-mvp-admin__avatar real-mvp-admin__avatar--large">م</div><div><p className="real-mvp-admin__eyebrow">اطلاعات مدیریتی نمونه</p><h2>{initialAdministrator.displayName}</h2><span className="real-mvp-admin__muted">شناسهٔ نمونه: <b dir="ltr">{initialAdministrator.accountId}</b></span></div><StatusBadge>{initialAdministrator.appointmentStatus}</StatusBadge><p className="real-mvp-admin__note">این نمایش، انتصاب یا اختیار واقعی ایجاد نمی‌کند.</p></section>
                </> : <>
                  <section className="real-mvp-admin__stats real-mvp-admin__stats--compact" aria-label="آمار عضویت‌ها"><article className="real-mvp-admin__stat-card"><div><span>کل عضویت‌ها</span><strong>{dataRows.length}</strong></div></article><article className="real-mvp-admin__stat-card"><div><span>فعال</span><strong>{activeCount}</strong></div></article><article className="real-mvp-admin__stat-card"><div><span>در انتظار بررسی</span><strong>{pendingCount}</strong></div></article><article className="real-mvp-admin__stat-card"><div><span>معلق</span><strong>{suspendedCount}</strong></div></article></section>
                  <section className="real-mvp-admin__panel real-mvp-admin__members-panel" aria-labelledby="real-mvp-members-title"><div className="real-mvp-admin__panel-heading"><div><h2 id="real-mvp-members-title">فهرست عضویت‌ها</h2><p>{filteredRows.length} نتیجه از {dataRows.length} عضویت نمونه</p></div></div>
                    {notice && <p className="real-mvp-admin__notice" role="status">{notice}</p>}
                    <div className="real-mvp-admin__filters"><label className="real-mvp-admin__search">جست‌وجو<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام یا شناسهٔ حساب" /></label><label>نقش<select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="all">همهٔ نقش‌ها</option>{ROLES.map((role) => <option key={role}>{role}</option>)}</select></label><label>وضعیت<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">همهٔ وضعیت‌ها</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label></div>
                    {filteredRows.length === 0 ? <div className="real-mvp-admin__empty" role="status"><span aria-hidden="true">⌕</span><h3>{dataRows.length === 0 ? "هنوز عضوی برای نمایش وجود ندارد" : "عضوی با این مشخصات پیدا نشد"}</h3><p>{dataRows.length === 0 ? "اطلاعات مؤسسه حفظ شده است. می‌توانید اولین عضویت نمونه را ایجاد کنید." : "عبارت جست‌وجو یا فیلترها را تغییر دهید."}</p>{dataRows.length === 0 ? <button className="real-mvp-admin__button real-mvp-admin__button--primary" type="button" onClick={() => openForm(null)}>افزودن عضویت نمونه</button> : <button className="real-mvp-admin__link-button" type="button" onClick={() => { setSearch(""); setRoleFilter("all"); setStatusFilter("all"); }}>پاک‌کردن فیلترها</button>}</div> : <div className="real-mvp-admin__table-scroll"><table><thead><tr><th>نام نمایشی</th><th>شناسهٔ حساب</th><th>نقش مؤسسه‌ای</th><th>وضعیت عضویت</th><th>عملیات</th></tr></thead><tbody>{pageRows.map((member) => <tr key={member.id} data-testid={`membership-row-${member.id}`}><td><span className="real-mvp-admin__member-avatar">{member.displayName.slice(-1)}</span>{member.displayName}</td><td dir="ltr" className="real-mvp-admin__code">{member.accountId}</td><td>{member.roleLabel}</td><td><StatusBadge>{member.status}</StatusBadge></td><td><div className="real-mvp-admin__row-actions"><button className="real-mvp-admin__text-button" type="button" aria-expanded={selectedId === member.id} onClick={() => setSelectedId(selectedId === member.id ? null : member.id)}>جزئیات</button><button className="real-mvp-admin__text-button" type="button" onClick={() => openForm(member)}>ویرایش</button>{member.status !== "در انتظار بررسی" && <button className="real-mvp-admin__text-button" type="button" onClick={() => openStatusConfirmation(member, member.status === "فعال" ? "معلق" : "فعال")}>{member.status === "فعال" ? "تعلیق" : "فعال‌سازی"}</button>}</div></td></tr>)}</tbody></table></div>}
                    {filteredRows.length > 0 && <div className="real-mvp-admin__pagination"><span>صفحهٔ {currentPage} از {pageCount}</span><div><button className="real-mvp-admin__button real-mvp-admin__button--quiet" type="button" onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>قبلی</button><button className="real-mvp-admin__button real-mvp-admin__button--quiet" type="button" onClick={() => setPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage === pageCount}>بعدی</button></div></div>}
                  </section>
                  {selectedMember && <aside className="real-mvp-admin__detail-panel" aria-label="جزئیات عضویت نمونه"><div><p className="real-mvp-admin__eyebrow">جزئیات عضویت نمونه</p><h2>{selectedMember.displayName}</h2></div><button className="real-mvp-admin__icon-button" type="button" aria-label="بستن جزئیات عضویت" onClick={() => setSelectedId(null)}>×</button><dl><div><dt>شناسهٔ عضویت</dt><dd dir="ltr">{selectedMember.id}</dd></div><div><dt>شناسهٔ حساب</dt><dd dir="ltr">{selectedMember.accountId}</dd></div><div><dt>نقش مؤسسه‌ای</dt><dd>{selectedMember.roleLabel}</dd></div><div><dt>وضعیت عضویت</dt><dd><StatusBadge>{selectedMember.status}</StatusBadge></dd></div><div><dt>مؤسسه</dt><dd>{institution.name}</dd></div></dl><p>این جزئیات از رکوردهای ساختگی همین صفحه نمایش داده می‌شود.</p></aside>}
                </>
              )}
              <footer className="real-mvp-admin__footer">پیش‌نمایش ساختگی است؛ تغییرات فقط در حافظهٔ همین صفحه باقی می‌ماند.</footer>
            </div>
          </section>
        </div>
      )}
      {formMember !== undefined && <MembershipForm member={formMember || undefined} existingRows={rows} returnFocusRef={modalOpenerRef} onCancel={() => setFormMember(undefined)} onSave={saveMember} />}
      {pendingStatus && <ConfirmStatus member={pendingStatus.member} nextStatus={pendingStatus.nextStatus} returnFocusRef={modalOpenerRef} onCancel={() => setPendingStatus(null)} onConfirm={confirmStatus} />}
    </main>
  );
}
