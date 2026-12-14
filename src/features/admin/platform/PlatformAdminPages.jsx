import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./platformAdminPages.css";
import { FilterBar, PageHeader, StatusBadge } from "../../../design-system/adminComponents";

const api = createGreenfield07HttpApi();
const roleNames = { teacher: "مربی", institution: "مؤسسه" };
const stateNames = { pending: "در انتظار بررسی", rejected: "ردشده", approved: "تأییدشده" };

export function applicationApprovalEligibility(application) {
  if (!application || !["pending", "rejected"].includes(application.approval_state)) {
    return { eligible: false, reason: "این درخواست در وضعیت قابل بررسی نیست." };
  }
  const missing = [];
  if (typeof application.display_name !== "string" || !application.display_name.trim()) missing.push("نام نمایشی");
  if (typeof application.summary !== "string" || !application.summary.trim()) missing.push("معرفی کوتاه");
  if (application.primary_role === "institution") {
    if (typeof application.organization_name !== "string" || !application.organization_name.trim()) missing.push("نام مؤسسه");
    if (typeof application.organization_code !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(application.organization_code.trim())) missing.push("کد پیشنهادی مؤسسه");
  } else if (application.primary_role !== "teacher") {
    return { eligible: false, reason: "نوع این درخواست قابل بررسی نیست." };
  }
  return missing.length
    ? { eligible: false, reason: `برای تأیید، این موارد را تکمیل کنید: ${missing.join("، ")}.` }
    : { eligible: true, reason: "" };
}

export default function PlatformAdminPages() {
  const [items, setItems] = useState([]); const [selected, setSelected] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedState = ["pending", "rejected", "approved", "all"].includes(searchParams.get("state")) ? searchParams.get("state") : "pending";
  const [state, setState] = useState(requestedState); const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const load = useCallback(async (nextState = state) => {
    setLoading(true); setError("");
    try { const result = await api.platformApplications(nextState); setItems(result.items); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [state]);
  useEffect(() => { if (state !== requestedState) setState(requestedState); }, [requestedState, state]);
  useEffect(() => { load(state); }, [load, state]);
  async function open(item) {
    setError("");
    try { setSelected(await api.platformApplication(item.account_id)); setReason(""); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
  }
  async function decide(action) {
    if (!selected || busy) return;
    if (action === "reject" && !reason.trim()) { setError("برای رد درخواست، دلیل بررسی را وارد کنید."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const result = action === "approve" ? await api.approvePlatformApplication(selected.account_id) : await api.rejectPlatformApplication(selected.account_id, reason.trim());
      setSelected(result); setNotice(action === "approve" ? "درخواست تأیید شد." : "درخواست با دلیل ثبت‌شده رد شد.");
      await load(state);
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  const eligibility = applicationApprovalEligibility(selected);
  function changeState(nextState) {
    setState(nextState);
    setSearchParams(nextState === "pending" ? {} : { state: nextState }, { replace: true });
  }
  return <main className="platform-admin-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیریت درخواست‌ها" title="مدیریت متقاضیان" description="تأیید آموزشی فقط از سوی مدیر سامانه انجام می‌شود." />
    <FilterBar className="platform-admin-filter-bar" onSubmit={(event) => event.preventDefault()}>
      <label>وضعیت درخواست<select aria-label="وضعیت درخواست" value={state} onChange={(event) => changeState(event.target.value)}><option value="pending">در انتظار بررسی</option><option value="rejected">ردشده</option><option value="approved">تأییدشده</option><option value="all">همه</option></select></label>
      <span className="platform-admin-result-count">{loading ? "در حال دریافت…" : `${items.length.toLocaleString("fa-IR")} درخواست در این فهرست`}</span>
    </FilterBar>
    {error && <div className="platform-admin-alert" role="alert">{error}</div>}{notice && <div className="platform-admin-notice" role="status">{notice}</div>}
    <div className="platform-admin-grid"><section className="platform-admin-list m3-content-card" aria-label="فهرست درخواست‌ها">
      {loading ? <p role="status">در حال دریافت درخواست‌ها…</p> : items.length ? items.map((item) => <button key={item.account_id} type="button" className={`platform-applicant-row${selected?.account_id === item.account_id ? " is-selected" : ""}`} onClick={() => open(item)}><span><strong>{item.display_name?.trim() || "پروفایل تکمیل‌نشده"}</strong><small>{roleNames[item.primary_role]} · <StatusBadge tone={item.approval_state === "approved" ? "positive" : item.approval_state === "rejected" ? "danger" : "warning"}>{stateNames[item.approval_state]}</StatusBadge></small></span><bdi>{item.primary_role === "institution" ? item.organization_name : item.requested_at?.slice(0, 10)}</bdi></button>) : <div className="platform-admin-empty"><h2>درخواستی وجود ندارد</h2><p>برای این فیلتر موردی ثبت نشده است.</p></div>}
    </section>
    <section className="platform-admin-detail m3-content-card" aria-label="جزئیات درخواست">
      {!selected ? <div className="platform-admin-empty"><h2>یک درخواست را انتخاب کنید</h2><p>جزئیات و عملیات مجاز در این بخش نمایش داده می‌شود.</p></div> : <>
        <div className="platform-admin-detail-heading"><span className="m3-card-kicker">{roleNames[selected.primary_role]} · {stateNames[selected.approval_state]}</span><h2>{selected.display_name?.trim() || "نام ثبت نشده"}</h2></div>
        <dl>{selected.primary_role === "institution" && <><div><dt>نام مؤسسه</dt><dd>{selected.organization_name || "—"}</dd></div><div><dt>کد پیشنهادی</dt><dd dir="ltr">{selected.organization_code || "—"}</dd></div></>}<div><dt>معرفی</dt><dd>{selected.summary || "—"}</dd></div><div><dt>دلیل بازبینی</dt><dd>{selected.review_reason || "ثبت نشده"}</dd></div></dl>
        {selected.approval_state !== "approved" && <><label className="platform-review-reason">دلیل رد، در صورت انتخاب رد<textarea rows="3" maxLength="500" value={reason} onChange={(event) => setReason(event.target.value)} /></label>{!eligibility.eligible && <p className="platform-admin-alert" role="status">{eligibility.reason}</p>}<div className="platform-admin-actions"><button type="button" disabled={busy || !eligibility.eligible} onClick={() => decide("approve")}>{busy ? "در حال ثبت…" : selected.primary_role === "institution" ? "تأیید و ایجاد مؤسسه" : "تأیید مربی"}</button><button type="button" className="is-secondary" disabled={busy} onClick={() => decide("reject")}>رد درخواست</button></div></>}
      </>}
    </section></div>
  </main>;
}
