import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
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
  return <section className="learning-page" dir="rtl" lang="fa">
    <span className="g08-kicker">فضای یادگیری</span><h1>کلاس‌های من</h1>
    <p className="learning-intro">کلاس‌های مستقل و کلاس‌هایی که در مؤسسه به شما سپرده شده‌اند، در یک نما.</p>
    <StatePanel state={state} empty="هنوز کلاسی به شما اختصاص نیافته است." />
    {state.data && <><div className="learning-summary"><article><strong>{state.data.class_count}</strong><span>کلاس فعال</span></article><article><strong>{state.data.enrolled_count}</strong><span>قرآن‌آموز ثبت‌نام‌شده</span></article></div>
      {state.data.items.length ? <div className="learning-grid">{state.data.items.map((row) => <ClassCard key={row.class_id} row={row} audience="teacher" />)}</div>
        : <div className="learning-panel">کلاسی با دسترسی آموزشی فعلی پیدا نشد.</div>}</>}
  </section>;
}

export function StudentLearningDashboard({ kind = "classes" }) {
  const state = useResource(() => api.studentWorkspace(), []);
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
    {state.data && <><div className="learning-summary"><article><strong>{state.data.class_count}</strong><span>کلاس ثبت‌نام‌شده</span></article></div>
      {state.data.items.length ? <div className="learning-grid">{state.data.items.map((row) => <ClassCard key={row.class_id} row={row} audience="student" />)}</div>
        : <div className="learning-panel learning-empty"><h2>هنوز کلاسی ندارید</h2><p>پس از پذیرفته‌شدن درخواست ثبت‌نام، کلاس در اینجا دیده می‌شود.</p><Link className="public-button" to="/courses">دیدن دوره‌های عمومی</Link></div>}</>}
    {kind === "home" && <form className="learning-profile" onSubmit={saveProfile}><label htmlFor="student-display-name">نام نمایشی شما</label>{profileError && <p role="alert">{profileError}</p>}<div><input id="student-display-name" maxLength={80} value={profile} onChange={(event) => { setProfile(event.target.value); setProfileState("idle"); }} placeholder="نامی که مربی در فهرست کلاس می‌بیند" /><button className="g08-course-submit" disabled={profileState === "saving" || !profile.trim()}>ذخیره</button></div>
      {profileState === "saved" && <small role="status">نام نمایشی ذخیره شد.</small>}{profileState !== "idle" && profileState !== "saved" && profileState !== "saving" && <small role="alert">{profileState}</small>}</form>}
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

function ClassWorkspace({ audience }) {
  const { classId } = useParams();
  const state = useResource(() => audience === "teacher"
    ? Promise.all([api.teacherWorkspaceClass(classId), api.teacherWorkspaceRoster(classId), api.teacherWorkspaceSessions(classId)]).then(([detail, roster, sessions]) => ({ detail, roster, sessions }))
    : api.studentWorkspaceClass(classId).then((detail) => ({ detail })), [classId, audience]);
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
      <div className="learning-detail-grid"><article className="learning-panel"><h2>نمای کلی کلاس</h2><p>وضعیت: {detail.class_status === "scheduled" ? "برنامه‌ریزی‌شده" : detail.class_status}</p><p>مربی: {detail.teacher_name || "مربی"}</p>{detail.capacity != null && <p>ظرفیت: {detail.enrolled_count ?? 0} از {detail.capacity}</p>}<p>بازهٔ برگزاری: {detail.start_date} تا {detail.end_date}</p><p>برنامهٔ هفتگی: {formatWeeklySchedule(detail.weekly_schedule)}</p></article>
        {isTeacher ? <article className="learning-panel"><h2><GroupsOutlined /> فهرست قرآن‌آموزان</h2>{workspace.roster.items.length ? <ul className="learning-roster">{workspace.roster.items.map((student) => <li key={student.account_id}><span>{student.display_name}</span><small>{new Date(student.enrolled_at).toLocaleDateString("fa-IR")}</small></li>)}</ul> : <p>هنوز قرآن‌آموزی در این کلاس ثبت‌نام نشده است.</p>}</article> : null}</div>
      <section className="learning-sessions"><header><div><span className="g08-kicker">برنامهٔ کلاس</span><h2>جلسه‌ها</h2></div>{isTeacher && <button className="g08-course-submit" onClick={() => setEditing({})}>افزودن جلسه</button>}</header>
        {actionError && <p className="learning-error-text" role="alert">{actionError}</p>}
        {editing && <SessionEditor key={editing.session_id || "new"} classId={classId} session={editing.session_id ? editing : null} onSaved={async () => { setEditing(null); await state.refresh(); }} onCancel={() => setEditing(null)} />}
        {sessions.length ? <div className="learning-session-list">{sessions.map((session) => <article className="learning-session-card" key={session.session_id}><div><strong>{session.title}</strong><span>{new Date(session.starts_at).toLocaleString("fa-IR")}</span><span>{session.status === "scheduled" ? "برنامه‌ریزی‌شده" : session.status === "completed" ? "برگزارشده" : "لغوشده"}</span></div>
          {isTeacher && session.status === "scheduled" && <div className="learning-actions"><button className="learning-secondary" onClick={() => setEditing(session)}>ویرایش</button><button className="learning-secondary" disabled={busySession === session.session_id} onClick={() => setStatus(session, "completed")}>ثبت برگزاری</button><button className="learning-danger" disabled={busySession === session.session_id} onClick={() => setStatus(session, "cancelled")}>لغو جلسه</button></div>}</article>)}</div> : <div className="learning-panel learning-empty">هنوز جلسه‌ای برای این کلاس زمان‌بندی نشده است.</div>}
      </section></>}
  </section>;
}

export function TeacherClassWorkspace() { return <ClassWorkspace audience="teacher" />; }
export function StudentClassWorkspace() { return <ClassWorkspace audience="student" />; }
