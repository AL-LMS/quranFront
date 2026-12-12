import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationsNoneRounded from "@mui/icons-material/NotificationsNoneRounded";
import DoneAllRounded from "@mui/icons-material/DoneAllRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./communication.css";

const api = createGreenfield07HttpApi();
const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";

function safeTarget(item, role) {
  if (item.kind === "account_approval") return `${ROOT}/application`;
  if (item.class_id || item.resource_type === "class") {
    const id = item.class_id || item.resource_id;
    if (!id) return null;
    if (role === "teacher") return `${ROOT}/teacher/workspace/classes/${encodeURIComponent(id)}`;
    if (role === "student") return `${ROOT}/student/classes/${encodeURIComponent(id)}`;
    if (role === "institution") return `${ROOT}/dashboard`;
  }
  return null;
}

export function CommunicationCenter({ role, institutionId = "" }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [teacherClasses, setTeacherClasses] = useState([]);
  const navigate = useNavigate();
  const canAnnounce = ["platform_admin", "institution", "teacher"].includes(role);

  const refresh = useCallback(async () => {
    try {
      const [list, unread] = await Promise.all([api.notifications({ pageSize: 15 }), api.notificationUnreadCount()]);
      setItems(list.items || []); setCount(unread.unread_count || 0); setError("");
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
  }, []);
  useEffect(() => { refresh(); const timer = window.setInterval(refresh, 30000); return () => window.clearInterval(timer); }, [refresh]);
  useEffect(() => { if (role !== "teacher") return; let active = true; api.teacherWorkspace().then((value) => { if (active) setTeacherClasses(value.items || []); }).catch(() => { if (active) setTeacherClasses([]); }); return () => { active = false; }; }, [role]);

  async function markAll() {
    setBusy(true); setError("");
    try { await api.markAllNotificationsRead(); await refresh(); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function openItem(item) {
    setBusy(true); setError("");
    try { if (!item.read_at) await api.markNotificationRead(item.id); await refresh();
      const target = safeTarget(item, role); if (target) { setOpen(false); navigate(target); }
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function sendAnnouncement(event) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError("");
    let scopeType = "platform", scopeId = null;
    if (role === "institution") { scopeType = "institution"; scopeId = institutionId || null; }
    if (role === "teacher") { scopeType = "class"; scopeId = data.get("class_id") || null; }
    try {
      if (role === "institution" && !scopeId) throw new Error("مؤسسهٔ فعالی برای ارسال پیدا نشد.");
      await api.createAnnouncement({ scope_type: scopeType, scope_id: scopeId, title: data.get("title"), body: data.get("body") });
      event.currentTarget.reset(); setAnnouncementOpen(false); await refresh();
    } catch (failure) { setError(failure instanceof Error && !failure.status ? failure.message : greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <details className="al-communication-menu" open={open} onToggle={(event) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) refresh(); }}>
    <summary aria-label={`اعلان‌ها${count ? `، ${count} خوانده‌نشده` : ""}`}><NotificationsNoneRounded /><span>اعلان‌ها</span>{count > 0 && <b className="al-notification-badge">{count > 99 ? "۹۹+" : new Intl.NumberFormat("fa-IR").format(count)}</b>}</summary>
    <section className="al-notification-popover" aria-label="مرکز اعلان‌ها">
      <header><strong>اعلان‌ها</strong><button type="button" disabled={busy || count === 0} onClick={markAll}><DoneAllRounded fontSize="small" /> خواندن همه</button></header>
      {error && <p role="alert" className="al-communication-error">{error}</p>}
      {!items.length && !error && <p className="al-communication-empty">اعلان تازه‌ای ندارید.</p>}
      <div className="al-notification-list">{items.map((item) => <button key={item.id} type="button" className={`al-notification-item${item.read_at ? " is-read" : ""}`} disabled={busy} onClick={() => openItem(item)}>
        <strong>{item.title}</strong><span>{item.body}</span><time>{new Date(item.created_at).toLocaleString("fa-IR")}</time>
      </button>)}</div>
      {canAnnounce && <div className="al-announcement-compose">
        <button type="button" className="al-announcement-toggle" onClick={() => setAnnouncementOpen((value) => !value)}>{announcementOpen ? "بستن" : "ارسال اطلاعیه"}</button>
        {announcementOpen && <form onSubmit={sendAnnouncement}>
          {role === "institution" && !institutionId && <p role="alert">مؤسسهٔ فعال مشخص نیست.</p>}
          {role === "teacher" && <label>کلاس<select name="class_id" required defaultValue=""><option value="" disabled>انتخاب کلاس</option>{teacherClasses.map((row) => <option key={row.class_id} value={row.class_id}>{row.class_title}</option>)}</select></label>}
          <label>عنوان<input name="title" required maxLength={180} /></label><label>متن اطلاعیه<textarea name="body" required maxLength={1000} rows={3} /></label>
          <button type="submit" disabled={busy}>{busy ? "در حال ارسال…" : "ارسال اطلاعیه"}</button>
        </form>}
      </div>}
    </section>
  </details>;
}
