import { useCallback, useEffect, useRef, useState } from "react";
import ForumRounded from "@mui/icons-material/ForumRounded";
import SendRounded from "@mui/icons-material/SendRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./communication.css";

const api = createGreenfield07HttpApi();

export default function ClassMessagingPanel({ classId, audience, roster = [] }) {
  const [peerId, setPeerId] = useState("");
  const [items, setItems] = useState([]);
  const pageRef = useRef(1);
  const [hasMore, setHasMore] = useState(false);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const teacher = audience === "teacher";
  useEffect(() => { if (teacher && !peerId && roster.length) setPeerId(roster[0].account_id); }, [teacher, peerId, roster]);
  const load = useCallback(async (older = false) => {
    if (teacher && !peerId) { setItems([]); setLoading(false); return; }
    const targetPage = older ? pageRef.current + 1 : 1;
    if (!older) setLoading(true);
    setError("");
    try {
      let result = await api.classMessages(classId, teacher ? peerId : null, { page: targetPage, pageSize: 30 });
      if (!older && result.unread_count > 0) {
        await api.markClassMessagesRead(classId, teacher ? peerId : null);
        result = await api.classMessages(classId, teacher ? peerId : null, { page: targetPage, pageSize: 30 });
      }
      setItems((current) => older ? [...result.items, ...current] : result.items);
      pageRef.current = result.page; setHasMore(result.has_more);
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [classId, teacher, peerId]);
  useEffect(() => { load(false); const timer = window.setInterval(() => load(false), 12000); return () => window.clearInterval(timer); }, [load]);
  async function send(event) {
    event.preventDefault(); if (!body.trim() || busy) return;
    setBusy(true); setError("");
    try { await api.sendClassMessage(classId, teacher ? peerId : null, body); setBody(""); await load(false); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <section className="learning-panel al-class-messaging" aria-label="گفت‌وگوی کلاس">
    <header><div><span className="learning-card-icon"><ForumRounded /></span><h2>گفت‌وگوی کلاس</h2></div>{teacher && <label>گفت‌وگو با قرآن‌آموز<select aria-label="انتخاب قرآن‌آموز" value={peerId} onChange={(event) => { pageRef.current = 1; setPeerId(event.target.value); setItems([]); }}><option value="">انتخاب قرآن‌آموز</option>{roster.map((student) => <option key={student.account_id} value={student.account_id}>{student.display_name} — گفت‌وگو</option>)}</select></label>}</header>
    {error && <p role="alert" className="learning-error-text">{error}</p>}
    {hasMore && <button type="button" className="learning-secondary" disabled={loading} onClick={() => load(true)}>نمایش پیام‌های قدیمی‌تر</button>}
    <div className="al-message-list" aria-live="polite">{loading && !items.length ? <p role="status">در حال دریافت پیام‌ها…</p> : items.length ? items.map((item) => <article key={item.id} className="al-message"><strong>{item.sender_name || (item.sender_account_id === peerId ? "قرآن‌آموز" : "مربی")}</strong><p>{item.body}</p><time>{new Date(item.created_at).toLocaleString("fa-IR")}</time></article>) : <p className="learning-material-empty">هنوز پیامی در این گفت‌وگو نیست.</p>}</div>
    <form className="al-message-compose" onSubmit={send}><label className="al-visually-hidden" htmlFor={`message-${classId}`}>متن پیام</label><textarea id={`message-${classId}`} value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} rows={2} placeholder="پیام خود را بنویسید…" disabled={teacher && !peerId} required /><button className="g08-course-submit" disabled={busy || !body.trim() || (teacher && !peerId)}><SendRounded fontSize="small" />{busy ? "در حال ارسال…" : "ارسال"}</button></form>
  </section>;
}
