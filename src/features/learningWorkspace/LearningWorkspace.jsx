import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import ExamPanel from "./ExamPanel";
import GradebookPanel, { StudentReportCards } from "./GradebookPanel";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import ClassMessagingPanel from "../communication/ClassMessagingPanel";
import AnalyticsPanel from "../analytics/AnalyticsPanel";
import "./learningWorkspace.css";

const api = createGreenfield07HttpApi();
const ROOT = window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";

function useResource(loader, dependencies = []) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const refresh = useCallback(async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try { setState({ loading: false, data: await loader(), error: "" }); }
    catch (error) { setState({ loading: false, data: null, error: greenfield07ErrorMessage(error) }); }
  // loader is stable within each page and dependencies describe its identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
  useEffect(() => { refresh(); }, [refresh]);
  return { ...state, refresh };
}

function StatePanel({ state, empty = "موردی برای نمایش وجود ندارد." }) {
  if (state.loading) return <div className="learning-panel" role="status">در حال دریافت اطلاعات…</div>;
  if (state.error) return <div className="learning-panel learning-error" role="alert">{state.error}</div>;
  if (!state.data) return <div className="learning-panel">{empty}</div>;
  return null;
}

function ClassCard({ row, audience }) {
  const href = audience === "teacher"
    ? `${ROOT}/teacher/workspace/classes/${encodeURIComponent(row.class_id)}`
    : `${ROOT}/student/classes/${encodeURIComponent(row.class_id)}`;
  return <Link className="learning-class-card" to={href}>
    <span className="learning-card-icon"><EventNoteRounded /></span>
    <span className="learning-card-copy"><small>{row.course_title}</small><strong>{row.class_title}</strong>
      <span>{row.institution_name || (row.owner_type === "teacher" ? `مربی: ${row.teacher_name || "مربی"}` : "کلاس مؤسسه")}</span>
      <span>{row.start_date} تا {row.end_date}</span></span>
    <span className="learning-card-meta"><span className={`learning-status learning-status-${row.class_status}`}>{({ scheduled: "برنامه‌ریزی‌شده", draft: "پیش‌نویس", active: "فعال", cancelled: "لغوشده" })[row.class_status] || row.class_status}</span>
      <span className="learning-card-count">{audience === "teacher" ? `${row.enrolled_count} قرآن‌آموز` : `${row.session_count} جلسه`}</span></span>
  </Link>;
}

export function TeacherLearningDashboard() {
  const state = useResource(() => api.teacherWorkspace(), []);
  const assignments = useResource(() => api.teacherAssignmentSummary(), []);
  const exams = useResource(() => api.teacherExamSummary(), []);
  return <section className="learning-page" dir="rtl" lang="fa">
    <span className="g08-kicker">فضای یادگیری</span><h1>کلاس‌های من</h1>
    <p className="learning-intro">کلاس‌های مستقل و کلاس‌هایی که در مؤسسه به شما سپرده شده‌اند، در یک نما.</p>
    <AnalyticsPanel role="teacher" />
    <StatePanel state={state} empty="هنوز کلاسی به شما اختصاص نیافته است." />
    {state.data && <><div className="learning-summary"><article><strong>{state.data.class_count}</strong><span>کلاس فعال</span></article><article><strong>{state.data.enrolled_count}</strong><span>قرآن‌آموز ثبت‌نام‌شده</span></article><article><strong>{assignments.data?.published ?? "—"}</strong><span>تکلیف منتشرشده</span></article><article><strong>{exams.data?.attempts_pending_review ?? "—"}</strong><span>آزمون در انتظار تصحیح</span></article></div>
      {state.data.items.length ? <div className="learning-grid">{state.data.items.map((row) => <ClassCard key={row.class_id} row={row} audience="teacher" />)}</div>
        : <div className="learning-panel">کلاسی با دسترسی آموزشی فعلی پیدا نشد.</div>}</>}
  </section>;
}

export function StudentLearningDashboard({ kind = "classes" }) {
  const state = useResource(() => api.studentWorkspace(), []);
  const attendance = useResource(() => api.studentAttendance(), []);
  const assignments = useResource(() => api.studentAssignmentSummary(), []);
  const exams = useResource(() => api.studentExamSummary(), []);
  const [profile, setProfile] = useState("");
  const [profileState, setProfileState] = useState("idle");
  const [profileError, setProfileError] = useState("");
  useEffect(() => { api.studentDisplayName().then((value) => setProfile(value.display_name || "")).catch((error) => setProfileError(greenfield07ErrorMessage(error))); }, []);
  async function saveProfile(event) {
    event.preventDefault(); setProfileState("saving");
    try { const result = await api.updateStudentDisplayName(profile); setProfile(result.display_name); setProfileState("saved"); }
    catch (error) { setProfileState(greenfield07ErrorMessage(error)); }
  }
  return <section className="learning-page" dir="rtl" lang="fa">
    <span className="g08-kicker">فضای قرآن‌آموزی</span><h1>{kind === "home" ? "فضای یادگیری من" : "کلاس‌های من"}</h1>
    {kind === "home" && <p className="learning-intro">کلاس‌های پذیرفته‌شده و برنامهٔ جلسات شما.</p>}
    <StatePanel state={state} empty="کلاسی برای نمایش وجود ندارد." />
    {state.data && <><div className="learning-summary"><article><strong>{state.data.class_count}</strong><span>کلاس ثبت‌نام‌شده</span></article><article><strong>{assignments.data?.needs_work ?? "—"}</strong><span>تکلیف نیازمند بازبینی</span></article><article><strong>{exams.data?.available ?? "—"}</strong><span>آزمون در دسترس</span></article><article><strong>{exams.data?.results ?? "—"}</strong><span>نتیجهٔ منتشرشده</span></article></div>
      {state.data.items.length ? <div className="learning-grid">{state.data.items.map((row) => <ClassCard key={row.class_id} row={row} audience="student" />)}</div>
        : <div className="learning-panel learning-empty"><h2>هنوز کلاسی ندارید</h2><p>پس از پذیرفته‌شدن درخواست ثبت‌نام، کلاس در اینجا دیده می‌شود.</p><Link className="public-button" to="/courses">دیدن دوره‌های عمومی</Link></div>}</>}
    {kind === "home" && <><StudentAttendancePanel state={attendance} /><StudentReportCards /></>}
    {kind === "home" && <AnalyticsPanel role="student" />}
    {kind === "home" && <form className="learning-profile" onSubmit={saveProfile}><label htmlFor="student-display-name">نام نمایشی شما</label>{profileError && <p role="alert">{profileError}</p>}<div><input id="student-display-name" maxLength={80} value={profile} onChange={(event) => { setProfile(event.target.value); setProfileState("idle"); }} placeholder="نامی که مربی در فهرست کلاس می‌بیند" /><button className="g08-course-submit" disabled={profileState === "saving" || !profile.trim()}>ذخیره</button></div>
      {profileState === "saved" && <small role="status">نام نمایشی ذخیره شد.</small>}{profileState !== "idle" && profileState !== "saved" && profileState !== "saving" && <small role="alert">{profileState}</small>}</form>}
  </section>;
}

const STATUS_LABELS = { present: "حاضر", absent: "غایب", late: "با تأخیر", excused: "موجه", unrecorded: "ثبت‌نشده" };

function AttendanceSummary({ summary }) {
  if (!summary) return null;
  return <div className="attendance-summary" aria-label="خلاصهٔ حضور و غیاب">
    {["present", "absent", "late", "excused", "unrecorded"].map((status) => <span key={status} className={`attendance-stat attendance-${status}`}><strong>{summary[status] ?? 0}</strong>{STATUS_LABELS[status]}</span>)}
    {Number.isInteger(summary.enrolled) && <span className="attendance-total">از {summary.enrolled} قرآن‌آموز</span>}
  </div>;
}

function StudentAttendancePanel({ state }) {
  return <section className="learning-panel attendance-history" aria-labelledby="student-attendance-title">
    <h2 id="student-attendance-title">گزارش حضور من</h2>
    {state.loading && <p role="status">در حال دریافت سابقهٔ حضور…</p>}
    {state.error && <p className="learning-error-text" role="alert">{state.error}</p>}
    {state.data && <><AttendanceSummary summary={state.data.summary} />
      {state.data.items.length ? <ul>{state.data.items.slice(0, 8).map((item) => <li key={item.session_id}><span><strong>{item.class_title}</strong><small>{item.session_title} · {new Date(item.starts_at).toLocaleDateString("fa-IR")}</small></span><b className={`attendance-badge attendance-${item.attendance_status}`}>{STATUS_LABELS[item.attendance_status]}</b></li>)}</ul> : <p className="learning-material-empty">هنوز سابقه‌ای برای جلسه‌های کلاس‌های شما ثبت نشده است.</p>}</>}
  </section>;
}

function TeacherAttendancePanel({ classId, session }) {
  const state = useResource(() => api.teacherSessionAttendance(classId, session.session_id), [classId, session.session_id]);
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!state.data) return;
    setValues(Object.fromEntries(state.data.items.map((row) => [row.enrollment_id, { status: row.attendance_status, note: row.note || "" }])));
  }, [state.data]);
  const changed = (state.data?.items || []).filter((row) => {
    const value = values[row.enrollment_id];
    return value && (value.status !== row.attendance_status || value.note !== (row.note || ""));
  });
  function update(id, field, value) { setValues((current) => ({ ...current, [id]: { ...current[id], [field]: value } })); }
  async function save() {
    if (!changed.length || busy) return;
    setBusy(true); setError("");
    try {
      await api.teacherRecordAttendanceBulk(classId, session.session_id, changed.map((row) => ({
        enrollment_id: row.enrollment_id,
        status: values[row.enrollment_id].status,
        note: values[row.enrollment_id].note.trim() || null,
        expected_revision: row.revision ?? null,
      })));
      await state.refresh();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function saveOne(row) {
    if (busy || savingId) return;
    const value = values[row.enrollment_id];
    setSavingId(row.enrollment_id); setError("");
    try {
      await api.teacherRecordAttendance(classId, session.session_id, row.enrollment_id, {
        status: value.status, note: value.note.trim() || null, expected_revision: row.revision ?? null,
      });
      await state.refresh();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setSavingId(""); }
  }
  return <section className="attendance-panel" aria-label={`حضور و غیاب ${session.title}`}>
    <header><div><h3>حضور و غیاب</h3><span>{state.data?.items.length ?? 0} قرآن‌آموز</span></div>{changed.length > 0 && <button className="g08-course-submit" type="button" disabled={busy || !state.data?.can_record} onClick={save}>{busy ? "در حال ذخیره…" : `ذخیرهٔ ${changed.length} تغییر`}</button>}</header>
    {state.loading && <p role="status">در حال دریافت فهرست حضور…</p>}{state.error && <p role="alert" className="learning-error-text">{state.error}</p>}{error && <p role="alert" className="learning-error-text">{error}</p>}
    {state.data && <><AttendanceSummary summary={state.data.summary} />
      {!state.data.items.length ? <p className="learning-material-empty">برای این جلسه قرآن‌آموز ثبت‌نام‌شده‌ای نیست.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>قرآن‌آموز</th><th>وضعیت و ثبت</th><th>یادداشت</th><th>تاریخچه</th></tr></thead><tbody>{state.data.items.map((row) => <tr key={row.enrollment_id}>
        <td>{row.student_name}</td>
        <td><select aria-label={`وضعیت ${row.student_name}`} value={values[row.enrollment_id]?.status || row.attendance_status} disabled={!state.data.can_record || busy || savingId !== ""} onChange={(event) => update(row.enrollment_id, "status", event.target.value)}><option value="unrecorded">ثبت‌نشده</option>{Object.entries(STATUS_LABELS).filter(([key]) => key !== "unrecorded").map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{changed.some((item) => item.enrollment_id === row.enrollment_id) && <button className="attendance-save-row" type="button" disabled={!state.data.can_record || busy || savingId !== ""} onClick={() => saveOne(row)}>{savingId === row.enrollment_id ? "…" : "ثبت این مورد"}</button>}</td>
        <td><input aria-label={`یادداشت ${row.student_name}`} maxLength={500} value={values[row.enrollment_id]?.note || ""} disabled={!state.data.can_record || busy || savingId !== ""} onChange={(event) => update(row.enrollment_id, "note", event.target.value)} placeholder="اختیاری" /></td>
        <td><details><summary>{row.history.length} تغییر</summary><ol>{row.history.map((event) => <li key={event.revision}>{event.event_type === "recorded" ? "ثبت" : "اصلاح"}: {STATUS_LABELS[event.new_status]} · {new Date(event.changed_at).toLocaleString("fa-IR")}</li>)}</ol></details></td>
      </tr>)}</tbody></table></div>}
      {!state.data.can_record && <p className="learning-material-empty">برای جلسهٔ لغوشده امکان ثبت حضور وجود ندارد.</p>}
    </>}
  </section>;
}

function toLocal(value) { if (!value) return ""; const date = new Date(value); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function toIso(value) { return value ? new Date(value).toISOString() : ""; }
function formatWeeklySchedule(value) {
  if (!Array.isArray(value) || !value.length) return "ثبت نشده";
  const days = { saturday: "شنبه", sunday: "یکشنبه", monday: "دوشنبه", tuesday: "سه‌شنبه", wednesday: "چهارشنبه", thursday: "پنجشنبه", friday: "جمعه" };
  return value.map(({ day, start, end }) => `${days[day] || day}، ${start} تا ${end}`).join(" · ");
}
function SessionEditor({ classId, session, onSaved, onCancel }) {
  const [title, setTitle] = useState(session?.title || "");
  const [startsAt, setStartsAt] = useState(toLocal(session?.starts_at));
  const [endsAt, setEndsAt] = useState(toLocal(session?.ends_at));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const payload = { title, startsAt: toIso(startsAt), endsAt: toIso(endsAt) };
      if (session) await api.teacherUpdateSession(classId, session.session_id, { ...payload, expectedRevision: session.revision });
      else await api.teacherCreateSession(classId, payload);
      onSaved();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <form className="learning-panel learning-session-form" onSubmit={submit}><h3>{session ? "ویرایش جلسه" : "افزودن جلسه"}</h3>
    <label>عنوان جلسه<input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <div className="learning-form-row"><label>شروع<input required type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label><label>پایان<input required type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label></div>
    {error && <p className="learning-error-text" role="alert">{error}</p>}<div className="learning-actions"><button className="g08-course-submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیرهٔ جلسه"}</button><button type="button" className="learning-secondary" onClick={onCancel}>انصراف</button></div>
  </form>;
}

function MaterialPanel({ audience, classId, session }) {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [kind, setKind] = useState("text"); const [title, setTitle] = useState(""); const [body, setBody] = useState("");
  const [url, setUrl] = useState(""); const [file, setFile] = useState(null); const [progress, setProgress] = useState(0); const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const teacher = audience === "teacher";
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = teacher ? await api.teacherSessionMaterials(classId, session.session_id) : await api.studentSessionMaterials(classId, session.session_id); setItems(result.items || []); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [teacher, classId, session.session_id]);
  useEffect(() => { refresh(); }, [refresh]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setProgress(0);
    try {
      if (["audio", "video", "pdf", "image"].includes(kind)) {
        if (!file) throw new Error("فایل را انتخاب کنید.");
        await api.teacherUploadMaterial(classId, session.session_id, { title, kind, file, onProgress: setProgress });
      } else {
        await api.teacherCreateMaterial(classId, session.session_id, { title, kind, body: kind === "text" ? body : null, external_url: kind === "link" ? url : null });
      }
      setTitle(""); setBody(""); setUrl(""); setFile(null); await refresh();
    } catch (failure) { setError(failure instanceof Error && failure.message.startsWith("فایل") ? failure.message : greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function status(item, value) { setBusy(true); setError(""); try { await api.teacherSetMaterialStatus(classId, session.session_id, item.material_id, value, item.revision); await refresh(); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  async function saveEdit(event) { event.preventDefault(); setBusy(true); setError(""); try { await api.teacherUpdateMaterial(classId, session.session_id, editing.material_id, { title: editing.title, expected_revision: editing.revision, body: editing.kind === "text" ? editing.body : null, external_url: editing.kind === "link" ? editing.external_url : null }); setEditing(null); await refresh(); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  async function reorder(item, delta) { const index = items.findIndex((value) => value.material_id === item.material_id); const next = [...items]; const target = index + delta; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; setBusy(true); setError(""); try { const saved = await api.teacherReorderMaterials(classId, session.session_id, next.map((value) => value.material_id)); setItems(saved.items); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  const base = teacher ? "/api/v2/teacher" : "/api/v2/student";
  return <section className="learning-materials" aria-label={`محتوای جلسه ${session.title}`}>
    <header><h3>محتوای آموزشی</h3><span>{items.length} مورد</span></header>
    {loading && <p role="status">در حال دریافت محتوا…</p>}{error && <p className="learning-error-text" role="alert">{error}</p>}
    {!loading && !items.length && <p className="learning-material-empty">هنوز محتوای منتشرشده‌ای برای این جلسه وجود ندارد.</p>}
    <div className="learning-material-list">{items.map((item) => {
      const fileUrl = `${base}/materials/${encodeURIComponent(item.material_id)}/file`;
      return <article className="learning-material-card" key={item.material_id}>
        <div className="learning-material-heading"><strong>{item.title}</strong>{teacher && <span className={`learning-status ${item.status === "published" ? "learning-status-scheduled" : "learning-status-draft"}`}>{item.status === "published" ? "منتشرشده" : "پیش‌نویس"}</span>}</div>
        {item.kind === "text" && <p className="learning-material-text">{item.body}</p>}
        {item.kind === "link" && <a href={item.external_url} target="_blank" rel="noopener noreferrer">باز کردن پیوند آموزشی</a>}
        {item.kind === "audio" && <audio controls preload="none" src={`${fileUrl}?inline=true`}>مرورگر شما پخش صوت را پشتیبانی نمی‌کند.</audio>}
        {item.kind === "video" && <video controls preload="metadata" src={`${fileUrl}?inline=true`}>مرورگر شما پخش ویدئو را پشتیبانی نمی‌کند.</video>}
        {item.kind === "pdf" && <a href={`${fileUrl}?inline=true`} target="_blank" rel="noopener noreferrer">مشاهدهٔ فایل PDF</a>}
        {item.kind === "image" && <a href={`${fileUrl}?inline=true`} target="_blank" rel="noopener noreferrer"><img className="learning-material-image" src={`${fileUrl}?inline=true`} alt={item.title} /></a>}
        {item.has_file && <a className="learning-material-download" href={fileUrl}>دریافت فایل {item.filename ? `(${item.filename})` : ""}</a>}
        {teacher && <div className="learning-actions"><button type="button" className="learning-secondary" disabled={busy || item.sort_order === 0} onClick={() => reorder(item, -1)} aria-label="انتقال به بالا">↑</button><button type="button" className="learning-secondary" disabled={busy} onClick={() => reorder(item, 1)} aria-label="انتقال به پایین">↓</button><button type="button" className="learning-secondary" disabled={busy} onClick={() => setEditing({ ...item })}>ویرایش</button>{item.status === "published" ? <button type="button" className="learning-secondary" disabled={busy} onClick={() => status(item, "draft")}>لغو انتشار</button> : <button type="button" className="learning-secondary" disabled={busy} onClick={() => status(item, "published")}>انتشار</button>}<button type="button" className="learning-danger" disabled={busy} onClick={() => status(item, "removed")}>حذف</button></div>}
        {teacher && editing?.material_id === item.material_id && <form className="learning-material-form" onSubmit={saveEdit}><label>عنوان<input required maxLength={180} value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} /></label>{editing.kind === "text" && <label>متن آموزشی<textarea required maxLength={50000} rows={4} value={editing.body || ""} onChange={(event) => setEditing({ ...editing, body: event.target.value })} /></label>}{editing.kind === "link" && <label>نشانی HTTPS<input required type="url" pattern="https://.*" value={editing.external_url || ""} onChange={(event) => setEditing({ ...editing, external_url: event.target.value })} /></label>}<div className="learning-actions"><button className="g08-course-submit" disabled={busy}>ذخیرهٔ تغییرات</button><button type="button" className="learning-secondary" onClick={() => setEditing(null)}>انصراف</button></div></form>}
      </article>;
    })}</div>
    {teacher && <form className="learning-material-form" onSubmit={submit}><h4>افزودن محتوای جلسه</h4>
      <label>نوع محتوا<select value={kind} onChange={(event) => { setKind(event.target.value); setFile(null); }}><option value="text">متن</option><option value="audio">صوت</option><option value="video">ویدئو</option><option value="pdf">PDF</option><option value="image">تصویر</option><option value="link">پیوند خارجی</option></select></label>
      <label>عنوان<input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      {kind === "text" && <label>متن آموزشی<textarea required maxLength={50000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} /></label>}
      {kind === "link" && <label>نشانی HTTPS<input required type="url" pattern="https://.*" value={url} onChange={(event) => setUrl(event.target.value)} /></label>}
      {["audio", "video", "pdf", "image"].includes(kind) && <label>انتخاب فایل<input required type="file" accept={{ audio: ".mp3,.wav,.ogg,.m4a", video: ".mp4,.webm", pdf: ".pdf", image: ".png,.jpg,.jpeg,.webp" }[kind]} onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>}
      {busy && ["audio", "video", "pdf", "image"].includes(kind) && <progress max="100" value={progress} aria-label="پیشرفت بارگذاری فایل" />}
      <button className="g08-course-submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره به‌صورت پیش‌نویس"}</button>
    </form>}
  </section>;
}

const ASSIGNMENT_STATUS = { draft: "پیش‌نویس", published: "منتشرشده", submitted: "ارسال‌شده", graded: "نمره‌گذاری‌شده", revision_requested: "نیازمند بازبینی" };

export function AudioRecorder({ onRecording }) {
  const [recorder, setRecorder] = useState(null);
  const [recordedUrl, setRecordedUrl] = useState("");
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (recordedUrl) URL.revokeObjectURL(recordedUrl); }, [recordedUrl]);
  async function start() {
    setError("");
    onRecording(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("ضبط صوت در این مرورگر پشتیبانی نمی‌شود؛ فایل صوتی را بارگذاری کنید."); return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supported = MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : undefined;
      const active = new MediaRecorder(stream, supported ? { mimeType: supported } : undefined);
      const chunks = [];
      active.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      active.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const type = active.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        const extension = type.includes("ogg") ? "ogg" : "webm";
        const next = new File([blob], `assignment-recording.${extension}`, { type });
        const url = URL.createObjectURL(blob);
        setRecordedUrl((old) => { if (old) URL.revokeObjectURL(old); return url; });
        onRecording(next); setRecording(false); setRecorder(null);
      };
      active.start(); setRecorder(active); setRecording(true);
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      setError(cause?.name === "NotAllowedError" ? "دسترسی میکروفون داده نشد؛ فایل صوتی را بارگذاری کنید." : "ضبط صوت در دسترس نیست؛ فایل صوتی را بارگذاری کنید.");
    }
  }
  function stop() { if (recorder?.state === "recording") recorder.stop(); }
  function retake() { if (recordedUrl) URL.revokeObjectURL(recordedUrl); setRecordedUrl(""); onRecording(null); }
  return <div className="assignment-recorder">
    <div className="learning-actions"><button type="button" className={recording ? "learning-danger" : "learning-secondary"} onClick={recording ? stop : start}>{recording ? "پایان ضبط" : recordedUrl ? "ضبط دوباره" : "ضبط پاسخ صوتی"}</button>{recordedUrl && <button type="button" className="learning-secondary" onClick={retake}>حذف ضبط</button>}</div>
    {recordedUrl && <audio controls src={recordedUrl} aria-label="پیش‌نمایش پاسخ صوتی" />}
    {error && <p className="learning-error-text" role="alert">{error}</p>}
  </div>;
}

function AssignmentPanel({ audience, classId, sessions = [] }) {
  const teacher = audience === "teacher";
  const state = useResource(() => teacher ? api.teacherAssignments(classId) : api.studentAssignments(classId), [teacher, classId]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [submissionText, setSubmissionText] = useState("");
  const [submissionKind, setSubmissionKind] = useState("text");
  const [submissionFile, setSubmissionFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [reviews, setReviews] = useState({});
  const [submissionsVersion, setSubmissionsVersion] = useState(0);
  async function publish(item) {
    setBusy(true); setError("");
    try { await api.teacherPublishAssignment(classId, item.assignment_id, item.revision); await state.refresh(); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function saveAssignment(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const payload = { title: editing.title, instructions: editing.instructions, deadline: new Date(editing.deadline).toISOString(), max_score: Number(editing.max_score), session_id: editing.session_id || null };
      if (editing.assignment_id) await api.teacherUpdateAssignment(classId, editing.assignment_id, { ...payload, expected_revision: editing.revision });
      else await api.teacherCreateAssignment(classId, payload);
      setEditing(null); await state.refresh();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function openSubmission(item) {
    setError("");
    try { setSubmission({ assignment: item, data: await api.studentAssignmentSubmission(classId, item.assignment_id) }); }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
  }
  async function submitAnswer(event) {
    event.preventDefault(); if (!submission || busy) return;
    setBusy(true); setError(""); setProgress(0);
    try {
      if (submissionKind === "text") await api.studentSubmitAssignmentText(classId, submission.assignment.assignment_id, submissionText);
      else {
        if (!submissionFile) throw new Error("فایل پاسخ را انتخاب کنید.");
        await api.studentUploadAssignment(classId, submission.assignment.assignment_id, { kind: submissionKind, file: submissionFile, onProgress: setProgress });
      }
      setSubmissionText(""); setSubmissionFile(null); setSubmissionKind("text"); setSubmission({ assignment: submission.assignment, data: await api.studentAssignmentSubmission(classId, submission.assignment.assignment_id) }); await state.refresh();
    } catch (failure) { setError(failure instanceof Error && failure.message.startsWith("فایل") ? failure.message : greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function review(item, attempt, decision) {
    const form = reviews[`${item.submission_id}:${attempt.attempt_number}`] || {};
    setBusy(true); setError("");
    try {
      await api.teacherReviewAssignment(classId, item.assignment_id, item.submission_id, {
        attempt_number: attempt.attempt_number, decision,
        score: decision === "graded" ? Number(form.score) : null, feedback: form.feedback || null,
      }); await state.refresh(); setSubmissionsVersion((version) => version + 1);
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  function updateReview(item, attempt, field, value) { const key = `${item.submission_id}:${attempt.attempt_number}`; setReviews((old) => ({ ...old, [key]: { ...old[key], [field]: value } })); }
  return <section className="assignment-panel" aria-label="تکلیف‌های کلاس">
    <header><div><span className="g08-kicker">تمرین و بازخورد</span><h2>تکلیف‌ها</h2></div>{teacher && <button className="g08-course-submit" type="button" onClick={() => setEditing({ title: "", instructions: "", deadline: "", max_score: 20, session_id: "" })}>افزودن تکلیف</button>}</header>
    {state.loading && <p role="status">در حال دریافت تکلیف‌ها…</p>}{state.error && <p role="alert" className="learning-error-text">{state.error}</p>}{error && <p role="alert" className="learning-error-text">{error}</p>}
    {!state.loading && !state.error && !state.data?.items?.length && <p className="learning-material-empty">تکلیفی برای نمایش وجود ندارد.</p>}
    {editing && <form className="learning-panel assignment-form" onSubmit={saveAssignment}>
      <label>عنوان<input required maxLength={180} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label>
      <label>راهنمای تکلیف<textarea required maxLength={20000} rows={4} value={editing.instructions} onChange={(e) => setEditing({ ...editing, instructions: e.target.value })} /></label>
      <div className="learning-form-row"><label>مهلت ارسال<input required type="datetime-local" value={toLocal(editing.deadline)} onChange={(e) => setEditing({ ...editing, deadline: e.target.value })} /></label><label>حداکثر نمره<input required type="number" min="1" max="100000" step="0.25" value={editing.max_score} onChange={(e) => setEditing({ ...editing, max_score: e.target.value })} /></label></div>
      <label>جلسهٔ مرتبط<select value={editing.session_id || ""} onChange={(e) => setEditing({ ...editing, session_id: e.target.value })}><option value="">بدون پیوند به جلسه</option>{sessions.map((session) => <option key={session.session_id} value={session.session_id}>{session.title}</option>)}</select></label>
      <div className="learning-actions"><button className="g08-course-submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیرهٔ پیش‌نویس"}</button><button type="button" className="learning-secondary" onClick={() => setEditing(null)}>انصراف</button></div>
    </form>}
    <div className="assignment-list">{(state.data?.items || []).map((item) => <article className="learning-panel assignment-card" key={item.assignment_id}>
      <header><div><span className={`learning-status ${item.status === "published" ? "learning-status-scheduled" : "learning-status-draft"}`}>{ASSIGNMENT_STATUS[item.status] || item.status}</span><h3>{item.title}</h3></div><span>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.deadline))}</span></header>
      <p className="assignment-instructions">{item.instructions}</p><p className="assignment-meta">حداکثر نمره: {item.max_score}{teacher && ` · ${item.submission_count || 0} پاسخ`}{!teacher && item.score && ` · نمره: ${item.score}`}</p>
      {teacher && <div className="learning-actions"><button type="button" className="learning-secondary" disabled={busy || item.status === "published"} onClick={() => setEditing({ ...item, deadline: toLocal(item.deadline) })}>ویرایش</button>{item.status === "draft" && <button type="button" className="g08-course-submit" disabled={busy} onClick={() => publish(item)}>انتشار</button>}</div>}
      {!teacher && item.status === "published" && <div className="learning-actions"><button type="button" className="g08-course-submit" onClick={() => openSubmission(item)}>پاسخ و تاریخچه</button>{item.submission_status && <span className="learning-status">{ASSIGNMENT_STATUS[item.submission_status] || item.submission_status}</span>}</div>}
      {teacher && <TeacherAssignmentSubmissions api={api} classId={classId} item={item} version={submissionsVersion} reviews={reviews} busy={busy} updateReview={updateReview} review={review} />}
    </article>)}</div>
    {submission && <div className="assignment-dialog-backdrop"><section className="learning-panel assignment-dialog" role="dialog" aria-modal="true" aria-labelledby="assignment-dialog-title"><header><h2 id="assignment-dialog-title">{submission.assignment.title}</h2><button className="learning-secondary" onClick={() => setSubmission(null)}>بستن</button></header>
      <p>{submission.assignment.instructions}</p><ol className="assignment-attempts">{submission.data.attempts.map((attempt) => <li key={attempt.attempt_number}><div><strong>تلاش {attempt.attempt_number}</strong><span className="learning-status">{ASSIGNMENT_STATUS[attempt.status]}</span>{attempt.score != null && <span> · {attempt.score} نمره</span>}</div>{attempt.text_response && <p>{attempt.text_response}</p>}{attempt.kind === "audio" && <audio controls preload="none" src={api.studentAssignmentFileUrl(submission.assignment.assignment_id, attempt.submission_id, attempt.attempt_number)} />}{["image", "pdf"].includes(attempt.kind) && <a href={api.studentAssignmentFileUrl(submission.assignment.assignment_id, attempt.submission_id, attempt.attempt_number)} target="_blank" rel="noreferrer">مشاهدهٔ فایل پاسخ</a>}{attempt.feedback && <p className="assignment-feedback">بازخورد مربی: {attempt.feedback}</p>}</li>)}</ol>
      {(!submission.data.attempts.length || submission.data.attempts.at(-1)?.status === "revision_requested") && new Date(submission.assignment.deadline) >= new Date() && <form className="assignment-form" onSubmit={submitAnswer}><label>نوع پاسخ<select value={submissionKind} onChange={(e) => { setSubmissionKind(e.target.value); setSubmissionFile(null); }}><option value="text">متنی</option><option value="audio">صوتی</option><option value="image">تصویر</option><option value="pdf">PDF</option></select></label>{submissionKind === "text" ? <label>پاسخ<textarea required maxLength={50000} rows={5} value={submissionText} onChange={(e) => setSubmissionText(e.target.value)} /></label> : <>{submissionKind === "audio" && <AudioRecorder onRecording={setSubmissionFile} />}<label>بارگذاری فایل پاسخ<input required={!submissionFile} type="file" accept={{ audio: ".mp3,.wav,.ogg,.m4a,.webm", image: ".png,.jpg,.jpeg,.webp", pdf: ".pdf" }[submissionKind]} onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)} /></label></>}{busy && submissionKind !== "text" && <progress max="100" value={progress} aria-label="پیشرفت بارگذاری پاسخ" />}<button className="g08-course-submit" disabled={busy}>{busy ? "در حال ارسال…" : "ارسال پاسخ"}</button></form>}
      {error && <p role="alert" className="learning-error-text">{error}</p>}
    </section></div>}
  </section>;
}

function TeacherAssignmentSubmissions({ api: assignmentApi, classId, item, version, reviews, busy, updateReview, review }) {
  const state = useResource(() => assignmentApi.teacherAssignmentSubmissions(classId, item.assignment_id), [classId, item.assignment_id, version]);
  if (state.loading) return <p role="status">در حال دریافت پاسخ‌ها…</p>;
  if (state.error) return <p role="alert" className="learning-error-text">{state.error}</p>;
  return <div className="assignment-submissions"><h4>پاسخ‌های قرآن‌آموزان</h4>{!state.data?.items?.length && <p>هنوز پاسخی ارسال نشده است.</p>}{state.data?.items?.map((row) => <article key={row.submission_id}><header><strong>{row.student_name}</strong><span>تلاش {row.attempt_count} · {ASSIGNMENT_STATUS[row.status]}</span></header>{row.attempts.map((attempt) => <div className="assignment-attempt" key={attempt.attempt_number}><div><strong>تلاش {attempt.attempt_number}</strong><span className="learning-status">{ASSIGNMENT_STATUS[attempt.status]}</span>{attempt.text_response && <p>{attempt.text_response}</p>}{attempt.kind === "audio" && <audio controls preload="none" src={assignmentApi.teacherAssignmentFileUrl(item.assignment_id, row.submission_id, attempt.attempt_number)} />}{["image", "pdf"].includes(attempt.kind) && <a href={assignmentApi.teacherAssignmentFileUrl(item.assignment_id, row.submission_id, attempt.attempt_number)} target="_blank" rel="noreferrer">مشاهدهٔ فایل پاسخ</a>}</div>{attempt.status === "submitted" && <div className="assignment-review"><label>نمره<input type="number" min="0" max={item.max_score} step="0.25" value={reviews[`${row.submission_id}:${attempt.attempt_number}`]?.score ?? ""} onChange={(e) => updateReview(row, attempt, "score", e.target.value)} /></label><label>بازخورد<textarea maxLength={20000} value={reviews[`${row.submission_id}:${attempt.attempt_number}`]?.feedback || ""} onChange={(e) => updateReview(row, attempt, "feedback", e.target.value)} /></label><div className="learning-actions"><button type="button" className="g08-course-submit" disabled={busy} onClick={() => review(row, attempt, "graded")}>ثبت نمره</button><button type="button" className="learning-secondary" disabled={busy} onClick={() => review(row, attempt, "revision_requested")}>درخواست اصلاح</button></div></div>}</div>)}</article>)}</div>;
}

function ClassWorkspace({ audience }) {
  const { classId } = useParams();
  const state = useResource(() => audience === "teacher"
    ? Promise.all([api.teacherWorkspaceClass(classId), api.teacherWorkspaceRoster(classId), api.teacherWorkspaceSessions(classId)]).then(([detail, roster, sessions]) => ({ detail, roster, sessions }))
    : Promise.all([api.studentWorkspaceClass(classId), api.studentClassAttendance(classId)]).then(([detail, attendance]) => ({ detail: { ...detail, attendance } })), [classId, audience]);
  const attendanceSummary = useResource(() => audience === "teacher" ? api.teacherClassAttendanceSummary(classId) : Promise.resolve(null), [classId, audience]);
  const [editing, setEditing] = useState(null);
  const [busySession, setBusySession] = useState("");
  const [actionError, setActionError] = useState("");
  const isTeacher = audience === "teacher";
  async function setStatus(session, status) {
    setBusySession(session.session_id); setActionError("");
    try { await api.teacherSetSessionStatus(classId, session.session_id, status, session.revision); await state.refresh(); }
    catch (error) { setActionError(greenfield07ErrorMessage(error)); }
    finally { setBusySession(""); }
  }
  const workspace = state.data;
  const detail = workspace?.detail;
  const sessions = isTeacher ? workspace?.sessions?.items || [] : detail?.sessions || [];
  return <section className="learning-page" dir="rtl" lang="fa">
    <Link className="learning-back-link" to={isTeacher ? `${ROOT}/teacher` : `${ROOT}/student/classes`}>بازگشت به کلاس‌ها</Link>
    <StatePanel state={state} />
    {detail && <><header className="learning-workspace-heading"><span className="learning-card-icon"><EventNoteRounded /></span><div><span className="g08-kicker">{detail.course_title}</span><h1>{detail.class_title}</h1><p>{detail.institution_name || (detail.owner_type === "teacher" ? "کلاس مستقل مربی" : "کلاس مؤسسه")}</p></div></header>
      <ClassMessagingPanel classId={classId} audience={audience} roster={workspace.roster?.items || []} />
      <div className="learning-detail-grid"><article className="learning-panel"><h2>نمای کلی کلاس</h2><p>وضعیت: {detail.class_status === "scheduled" ? "برنامه‌ریزی‌شده" : detail.class_status}</p><p>مربی: {detail.teacher_name || "مربی"}</p>{detail.capacity != null && <p>ظرفیت: {detail.enrolled_count ?? 0} از {detail.capacity}</p>}<p>بازهٔ برگزاری: {detail.start_date} تا {detail.end_date}</p><p>برنامهٔ هفتگی: {formatWeeklySchedule(detail.weekly_schedule)}</p></article>
        {isTeacher ? <article className="learning-panel"><h2><GroupsOutlined /> فهرست قرآن‌آموزان</h2>{workspace.roster.items.length ? <ul className="learning-roster">{workspace.roster.items.map((student) => <li key={student.account_id}><span>{student.display_name}</span><small>{new Date(student.enrolled_at).toLocaleDateString("fa-IR")}</small></li>)}</ul> : <p>هنوز قرآن‌آموزی در این کلاس ثبت‌نام نشده است.</p>}</article> : null}</div>
      <section className="learning-sessions"><header><div><span className="g08-kicker">برنامهٔ کلاس</span><h2>جلسه‌ها</h2></div>{isTeacher && <button className="g08-course-submit" onClick={() => setEditing({})}>افزودن جلسه</button>}</header>
        {isTeacher && attendanceSummary.data && <article className="learning-panel"><h3>خلاصهٔ حضور کلاس</h3>{attendanceSummary.data.sessions.length ? <AttendanceSummary summary={attendanceSummary.data.sessions.reduce((sum, item) => ({
          enrolled: sum.enrolled + item.enrolled, recorded: sum.recorded + item.recorded,
          present: sum.present + item.present, absent: sum.absent + item.absent, late: sum.late + item.late,
          excused: sum.excused + item.excused, unrecorded: sum.unrecorded + item.enrolled - item.recorded,
        }), { enrolled: 0, recorded: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 })} /> : <p className="learning-material-empty">هنوز جلسه‌ای برای خلاصهٔ حضور وجود ندارد.</p>}</article>}
        {actionError && <p className="learning-error-text" role="alert">{actionError}</p>}
        {editing && <SessionEditor key={editing.session_id || "new"} classId={classId} session={editing.session_id ? editing : null} onSaved={async () => { setEditing(null); await state.refresh(); }} onCancel={() => setEditing(null)} />}
        {sessions.length ? <div className="learning-session-list">{sessions.map((session) => <article className="learning-session-card" key={session.session_id}><div><strong>{session.title}</strong><span>{new Date(session.starts_at).toLocaleString("fa-IR")}</span><span>{session.status === "scheduled" ? "برنامه‌ریزی‌شده" : session.status === "completed" ? "برگزارشده" : "لغوشده"}</span></div>
            {isTeacher && session.status === "scheduled" && <div className="learning-actions"><button className="learning-secondary" onClick={() => setEditing(session)}>ویرایش</button><button className="learning-secondary" disabled={busySession === session.session_id} onClick={() => setStatus(session, "completed")}>ثبت برگزاری</button><button className="learning-danger" disabled={busySession === session.session_id} onClick={() => setStatus(session, "cancelled")}>لغو جلسه</button></div>}
            {isTeacher && <TeacherAttendancePanel classId={classId} session={session} />}{!isTeacher && workspace.detail.attendance?.items.filter((item) => item.session_id === session.session_id).map((item) => <p key={item.session_id} className={`attendance-badge attendance-${item.attendance_status}`}>حضور شما: {STATUS_LABELS[item.attendance_status]}</p>)}<MaterialPanel audience={audience} classId={classId} session={session} /></article>)}</div> : <div className="learning-panel learning-empty">هنوز جلسه‌ای برای این کلاس زمان‌بندی نشده است.</div>}
      </section><AssignmentPanel audience={audience} classId={classId} sessions={sessions} /><ExamPanel audience={audience} classId={classId} /><GradebookPanel audience={audience} classId={classId} /> </>}
  </section>;
}

export function TeacherClassWorkspace() { return <ClassWorkspace audience="teacher" />; }
export function StudentClassWorkspace() { return <ClassWorkspace audience="student" />; }
