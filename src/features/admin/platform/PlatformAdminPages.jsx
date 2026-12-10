import { useCallback, useEffect, useState } from "react";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./platformAdminPages.css";

const api = createGreenfield07HttpApi();
const roleNames = { teacher: "معلم", institution: "مؤسسه" };
const stateNames = { pending: "در انتظار بررسی", rejected: "ردشده", approved: "تأییدشده" };

export default function PlatformAdminPages() {
  const [items, setItems] = useState([]); const [selected, setSelected] = useState(null);
  const [state, setState] = useState("pending"); const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const load = useCallback(async (nextState = state) => {
    setLoading(true); setError("");
    try { const result = await api.platformApplications(nextState); setItems(result.items); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [state]);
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
  return <main className="platform-admin-page" dir="rtl" lang="fa">
    <header className="platform-admin-heading"><div><span className="m3-card-kicker">درخواست‌های ثبت‌نام</span><h1>مدیریت متقاضیان</h1><p>تأیید آموزشی فقط از سوی مدیر سامانه انجام می‌شود.</p></div>
      <label>وضعیت <select aria-label="وضعیت درخواست" value={state} onChange={(event) => setState(event.target.value)}><option value="pending">در انتظار بررسی</option><option value="rejected">ردشده</option><option value="approved">تأییدشده</option><option value="all">همه</option></select></label>
    </header>
    {error && <div className="platform-admin-alert" role="alert">{error}</div>}{notice && <div className="platform-admin-notice" role="status">{notice}</div>}
    <div className="platform-admin-grid"><section className="platform-admin-list m3-content-card" aria-label="فهرست درخواست‌ها">
      {loading ? <p role="status">در حال دریافت درخواست‌ها…</p> : items.length ? items.map((item) => <button key={item.account_id} type="button" className={`platform-applicant-row${selected?.account_id === item.account_id ? " is-selected" : ""}`} onClick={() => open(item)}><span><strong>{item.display_name || "پروفایل تکمیل‌نشده"}</strong><small>{roleNames[item.primary_role]} · {stateNames[item.approval_state]}</small></span><bdi>{item.organization_name || item.requested_at?.slice(0, 10)}</bdi></button>) : <div className="platform-admin-empty"><h2>درخواستی وجود ندارد</h2><p>برای این فیلتر موردی ثبت نشده است.</p></div>}
    </section>
    <section className="platform-admin-detail m3-content-card" aria-label="جزئیات درخواست">
      {!selected ? <div className="platform-admin-empty"><h2>یک درخواست را انتخاب کنید</h2><p>جزئیات و عملیات مجاز در این بخش نمایش داده می‌شود.</p></div> : <>
        <div className="platform-admin-detail-heading"><span className="m3-card-kicker">{roleNames[selected.primary_role]} · {stateNames[selected.approval_state]}</span><h2>{selected.display_name || "نام ثبت نشده"}</h2></div>
        <dl><div><dt>نام مؤسسه</dt><dd>{selected.organization_name || "—"}</dd></div><div><dt>کد پیشنهادی</dt><dd dir="ltr">{selected.organization_code || "—"}</dd></div><div><dt>معرفی</dt><dd>{selected.summary || "—"}</dd></div><div><dt>دلیل بازبینی</dt><dd>{selected.review_reason || "ثبت نشده"}</dd></div></dl>
        {selected.approval_state !== "approved" && <><label className="platform-review-reason">دلیل رد، در صورت انتخاب رد<textarea rows="3" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label><div className="platform-admin-actions"><button type="button" disabled={busy} onClick={() => decide("approve")}>{busy ? "در حال ثبت…" : selected.primary_role === "institution" ? "تأیید و ایجاد مؤسسه" : "تأیید معلم"}</button><button type="button" className="is-secondary" disabled={busy} onClick={() => decide("reject")}>رد درخواست</button></div></>}
      </>}
    </section></div>
  </main>;
}
