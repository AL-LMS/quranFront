import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationsNoneRounded from "@mui/icons-material/NotificationsNoneRounded";
import DoneAllRounded from "@mui/icons-material/DoneAllRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./communication.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const categories = [["all", "همه"], ["announcements", "اطلاعیه‌ها"], ["learning", "آموزشی"], ["account", "حساب"], ["messages", "پیام‌ها"]];
const nf = new Intl.NumberFormat("fa-IR");
function safeTarget(item, role) {
  if (item.kind === "account_approval" || item.kind === "application_status") return `${ROOT}/application`;
  if (item.class_id || item.resource_type === "class") {
    const id = item.class_id || item.resource_id;
    if (!id) return null;
    if (role === "teacher") return `${ROOT}/teacher/workspace/classes/${encodeURIComponent(id)}`;
    if (role === "student") return `${ROOT}/student/classes/${encodeURIComponent(id)}`;
    if (role === "institution") return `${ROOT}/dashboard`;
  }
  return null;
}

export function CommunicationCenter({ role, institutionId = "", standalone = false }) {
  const [open, setOpen] = useState(standalone); const [items, setItems] = useState([]); const [count, setCount] = useState(0);
  const [error, setError] = useState(""); const [success, setSuccess] = useState(""); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1); const [pages, setPages] = useState(1); const [category, setCategory] = useState("all"); const [selected, setSelected] = useState(null);
  const [announcementOpen, setAnnouncementOpen] = useState(false); const [teacherClasses, setTeacherClasses] = useState([]);
  const announcementKeys = useRef(new Map());
  const navigate = useNavigate(); const canAnnounce = ["institution", "teacher"].includes(role);
  const refresh = useCallback(async () => {
    setLoading(true);
    try { const [list, unread] = await Promise.all([api.notifications({ page, pageSize: 10, category }), api.notificationUnreadCount()]); setItems(list.items || []); setPages(Math.max(1, Math.ceil((list.total || 0) / 10))); setCount(unread.unread_count || 0); setError(""); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [page, category]);
  useEffect(() => { refresh(); const timer = window.setInterval(refresh, 30000); return () => window.clearInterval(timer); }, [refresh]);
  useEffect(() => { if (role !== "teacher") return; let active = true; api.teacherWorkspace().then((value) => { if (active) setTeacherClasses(value.items || []); }).catch(() => { if (active) setTeacherClasses([]); }); return () => { active = false; }; }, [role]);
  function selectCategory(value) { setCategory(value); setPage(1); setSelected(null); }
  async function markAll() { setBusy(true); setError(""); try { await api.markAllNotificationsRead(); setSelected(null); await refresh(); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  async function openItem(item) {
    setBusy(true); setError("");
    try { const detail = await api.notification(item.id); if (!item.read_at) await api.markNotificationRead(item.id); setSelected({ ...detail, read_at: detail.read_at || (!item.read_at ? new Date().toISOString() : item.read_at) }); await refresh(); const target = safeTarget(item, role); if (target) { setOpen(false); navigate(target); } }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function sendAnnouncement(event) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); setBusy(true); setError(""); setSuccess(""); let scopeType = "platform", scopeId = null;
    if (role === "institution") { scopeType = "institution"; scopeId = institutionId || null; }
    if (role === "teacher") { scopeType = "class"; scopeId = data.get("class_id") || null; }
    const payload = { scope_type: scopeType, scope_id: scopeId, title: String(data.get("title") || ""), body: String(data.get("body") || "") };
    const fingerprint = JSON.stringify(payload);
    let idempotencyKey = announcementKeys.current.get(fingerprint);
    if (!idempotencyKey) { idempotencyKey = window.crypto?.randomUUID?.() || `notice-${Date.now()}-${Math.random().toString(36).slice(2)}`; announcementKeys.current.set(fingerprint, idempotencyKey); }
    try { if (role === "institution" && !scopeId) throw new Error("مؤسسهٔ فعالی برای ارسال پیدا نشد."); const result = await api.createAnnouncement({ ...payload, idempotency_key: idempotencyKey }); announcementKeys.current.delete(fingerprint); form.reset(); setAnnouncementOpen(false); const recipients = Number.isFinite(Number(result?.recipient_count)) ? nf.format(Number(result.recipient_count)) : "—"; setSuccess(result?.replayed ? `ارسال پیشین تأیید شد؛ ${recipients} دریافت‌کننده در نسخهٔ ثبت‌شده وجود دارد.` : `اطلاعیه درون‌برنامه‌ای برای ${recipients} دریافت‌کننده ثبت شد.`); await refresh(); }
    catch (failure) { setError(failure instanceof Error && !failure.status ? failure.message : greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <details className={`al-communication-menu${standalone ? " is-standalone" : ""}`} open={standalone || open} onToggle={(event) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) refresh(); }}>
    <summary aria-label={`اعلان‌ها${count ? `، ${count} خوانده‌نشده` : ""}`}><NotificationsNoneRounded /><span>اعلان‌ها</span>{count > 0 && <b className="al-notification-badge">{count > 99 ? "۹۹+" : nf.format(count)}</b>}</summary>
    <section className="al-notification-popover" aria-label="مرکز اعلان‌ها">
      <header><strong>مرکز اعلان‌ها</strong><button type="button" disabled={busy || count === 0} onClick={markAll}><DoneAllRounded fontSize="small" /> خواندن همه</button></header>
      <div className="al-notification-categories" role="group" aria-label="فیلتر دستهٔ اعلان">{categories.map(([value, label]) => <button key={value} type="button" className={category === value ? "active" : ""} aria-pressed={category === value} onClick={() => selectCategory(value)}>{label}</button>)}</div>
      {error && <div role="alert" className="al-communication-error"><p>{error}</p><button type="button" onClick={refresh} disabled={loading}>تلاش دوباره</button></div>}
      {success && <p role="status" className="al-communication-success">{success}</p>}
      {loading && !items.length && <p className="al-communication-empty" role="status">در حال دریافت اعلان‌ها…</p>}
      {!loading && !error && !items.length && <p className="al-communication-empty">اعلانی در این دسته ندارید.</p>}
      <div className="al-notification-list">{items.map((item) => <button key={item.id} type="button" className={`al-notification-item${item.read_at ? " is-read" : ""}`} disabled={busy} onClick={() => openItem(item)}><strong>{item.title}</strong><span>{item.body}</span><time>{new Date(item.created_at).toLocaleString("fa-IR")}</time></button>)}</div>
      {selected && <article className="al-notification-detail"><strong>{selected.title}</strong><p>{selected.body}</p><time>{new Date(selected.created_at).toLocaleString("fa-IR")}</time></article>}
      {pages > 1 && <nav className="al-notification-pagination" aria-label="صفحه‌های اعلان"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>قبلی</button><span>{nf.format(page)} از {nf.format(pages)}</span><button type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))}>بعدی</button></nav>}
      {canAnnounce && <div className="al-announcement-compose"><button type="button" className="al-announcement-toggle" onClick={() => setAnnouncementOpen((value) => !value)}>{announcementOpen ? "بستن" : "ارسال اطلاعیه"}</button>{announcementOpen && <form onSubmit={sendAnnouncement}>{role === "institution" && !institutionId && <p role="alert">مؤسسهٔ فعال مشخص نیست.</p>}{role === "teacher" && <label>کلاس<select name="class_id" required defaultValue=""><option value="" disabled>انتخاب کلاس</option>{teacherClasses.map((row) => <option key={row.class_id} value={row.class_id}>{row.class_title}</option>)}</select></label>}<label>عنوان<input name="title" required maxLength={180} /></label><label>متن اطلاعیه<textarea name="body" required maxLength={1000} rows={3} /></label><button type="submit" disabled={busy}>{busy ? "در حال ارسال…" : "ارسال اطلاعیه"}</button></form>}</div>}
    </section>
  </details>;
}
