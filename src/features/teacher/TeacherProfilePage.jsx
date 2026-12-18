import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import SecurityRounded from "@mui/icons-material/SecurityRounded";
import DevicesRounded from "@mui/icons-material/DevicesRounded";
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../design-system/adminComponents";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./teacherProfile.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const nf = new Intl.NumberFormat("fa-IR");

export default function TeacherProfilePage() {
  const [state, setState] = useState({ loading: true, error: "", profile: null, security: null, workspace: null, sessions: [] });
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionPages, setSessionPages] = useState(1);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  const load = useCallback(async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try {
      const [profile, security, workspace, sessions] = await Promise.all([
        api.teacherProfile(), api.securityProfile(), api.teacherWorkspace(), api.ownSessions({ page: sessionPage, page_size: 5 }),
      ]);
      setState({ loading: false, error: "", profile, security, workspace, sessions: sessions.items || [] });
      setSessionPages(Math.max(1, sessions.pages || 1)); setSessionTotal(sessions.total || 0);
      if (sessionPage > Math.max(1, sessions.pages || 1)) setSessionPage(Math.max(1, sessions.pages || 1));
    } catch (failure) { setState((old) => ({ ...old, loading: false, error: greenfield07ErrorMessage(failure) })); }
  }, [sessionPage]);
  useEffect(() => { load(); }, [load]);

  async function revoke() {
    if (!selected) return;
    setBusy(true); setNotice("");
    try {
      const result = await api.revokeOwnSession(selected.session_id);
      setSelected(null);
      if (result.current_session) { navigate(`${ROOT}/login?reason=session-revoked`, { replace: true }); return; }
      setNotice("نشست انتخاب‌شده لغو شد."); await load();
    } catch (failure) { setState((old) => ({ ...old, error: greenfield07ErrorMessage(failure) })); }
    finally { setBusy(false); }
  }

  const profile = state.profile;
  const classes = state.workspace?.items || [];
  const owned = classes.filter((row) => row.teaching_relationship === "independent_owner");
  const assigned = classes.filter((row) => row.teaching_relationship === "institution_assignment");
  return <main className="teacher-profile-page al-lms-ui" dir="rtl" lang="fa">
    <PageHeader eyebrow="حساب مربی" title="پروفایل و وابستگی‌ها" description="اطلاعات هویتی و ارتباط‌های آموزشی فعلی همین حساب." />
    {state.error && <ErrorState title="اطلاعات پروفایل در دسترس نیست" description={state.error} onRetry={load} retrying={state.loading} />}
    {state.loading && !profile && <Skeleton lines={5} label="در حال دریافت پروفایل مربی" />}
    {!state.loading && profile && <>
      {notice && <p className="teacher-profile-notice" role="status">{notice}</p>}
      <section className="teacher-profile-card">
        <header><span className="teacher-profile-icon"><AccountCircleOutlined /></span><div><h2>{profile.display_name || state.security?.display_name || "نام نمایشی ثبت نشده"}</h2><p>حساب مربی · اطلاعات فقط از حساب واردشده خوانده شده است.</p></div><StatusBadge tone="success">حساب فعال</StatusBadge></header>
        <dl className="teacher-profile-details">
          <div><dt>نقش اصلی</dt><dd>مربی</dd></div>
          <div><dt>تأیید آموزشی</dt><dd><StatusBadge tone={profile.approval_state === "approved" ? "success" : "warning"}>{profile.approval_state === "approved" ? "تأییدشده" : "در انتظار بررسی"}</StatusBadge></dd></div>
          <div><dt>شمارهٔ تلفن</dt><dd><StatusBadge tone={profile.phone_verified ? "success" : "warning"}>{profile.phone_verified ? "تأییدشده" : "تأییدنشده"}</StatusBadge>{profile.masked_phone && <bdi dir="ltr">{profile.masked_phone}</bdi>}</dd></div>
          <div className="teacher-profile-id"><dt>شناسهٔ حساب</dt><dd><bdi dir="ltr">{profile.account_id}</bdi></dd></div>
        </dl>
        {profile.professional_summary && <article className="teacher-profile-summary"><h3>معرفی حرفه‌ای ثبت‌شده</h3><p>{profile.professional_summary}</p></article>}
        <div className="teacher-profile-security"><SecurityRounded /><div><strong>امنیت حساب</strong><p>بازیابی گذرواژه از مسیر شمارهٔ تأییدشده انجام می‌شود و نشست‌های جاری را لغو می‌کند.</p></div><Link className="al-button al-button-secondary" to={`${ROOT}/password-recovery`}>بازیابی گذرواژه</Link></div>
        <p className="teacher-profile-unavailable">ویرایش اطلاعات حرفه‌ای مربی در API فعلی پشتیبانی نمی‌شود.</p>
      </section>
      <section className="teacher-profile-card">
        <header><span className="teacher-profile-icon"><AccountCircleOutlined /></span><div><h2>وابستگی‌های مؤسسه‌ای</h2><p>فقط عضویت و نقش آموزشی فعال در مؤسسهٔ فعال نمایش داده می‌شود.</p></div></header>
        {profile.affiliations?.length ? <div className="teacher-affiliation-list">{profile.affiliations.map((item) => <article key={item.institution_id}><div><strong>{item.institution_name}</strong><StatusBadge tone="success">وابستگی فعال</StatusBadge></div><span>{nf.format(item.assigned_class_count)} کلاس واگذارشدهٔ فعال در فهرست تدریس</span><Link to={`${ROOT}/teacher/classes?ownership=assigned`}>مشاهدهٔ کلاس‌های واگذارشده</Link></article>)}</div> : <EmptyState title="وابستگی آموزشی فعالی ثبت نشده است" description="کلاس‌های مستقلی که خودتان مدیریت می‌کنید در بخش جداگانه دیده می‌شوند." />}
      </section>
      <div className="teacher-profile-relationship-grid">
        <section className="teacher-profile-card"><h2>دوره‌ها و کلاس‌های مستقل</h2><p>{nf.format(owned.length)} کلاس که مالک آموزشی آن مربی است.</p>{owned.length ? owned.map((row) => <Link className="teacher-profile-resource" key={row.class_id} to={`${ROOT}/teacher/workspace/classes/${row.class_id}`}><strong>{row.class_title}</strong><span>{row.course_title}</span></Link>) : <EmptyState title="کلاس مستقلی در دسترس نیست" />}</section>
        <section className="teacher-profile-card"><h2>تدریس واگذارشده</h2><p>{nf.format(assigned.length)} کلاس با دسترسی آموزشی فعلی.</p>{assigned.length ? assigned.map((row) => <Link className="teacher-profile-resource" key={row.class_id} to={`${ROOT}/teacher/workspace/classes/${row.class_id}`}><strong>{row.class_title}</strong><span>{row.course_title} · {row.institution_name}</span></Link>) : <EmptyState title="کلاس واگذارشده‌ای در دسترس نیست" />}</section>
      </div>
      <section className="teacher-profile-card teacher-profile-sessions">
        <header><span className="teacher-profile-icon"><DevicesRounded /></span><div><h2>نشست‌های فعال این حساب</h2><p>فقط نشست‌های حساب خودتان را می‌توانید لغو کنید.</p></div><button className="al-button al-button-secondary" type="button" onClick={load} disabled={state.loading}>تازه‌سازی</button></header>
        {!state.sessions.length ? <EmptyState title="نشستی در این صفحه نیست" /> : state.sessions.map((session) => <article key={session.session_id}><div><strong className={session.current ? "teacher-current-session" : ""}>{session.current ? "نشست جاری" : "نشست دیگر"}</strong><span>آخرین فعالیت: {formatIsoDateTimePersian(session.last_seen_at)}</span></div><button className="al-button al-button-danger-secondary" type="button" onClick={() => setSelected(session)}>لغو نشست</button></article>)}
        {sessionTotal > 5 && <nav aria-label="صفحه‌های نشست"><button type="button" disabled={sessionPage <= 1 || state.loading} onClick={() => setSessionPage((page) => page - 1)}>قبلی</button><span>{nf.format(sessionPage)} از {nf.format(sessionPages)} · {nf.format(sessionTotal)} نشست</span><button type="button" disabled={sessionPage >= sessionPages || state.loading} onClick={() => setSessionPage((page) => page + 1)}>بعدی</button></nav>}
      </section>
    </>}
    <ConfirmDialog open={Boolean(selected)} title="لغو نشست" description={selected?.current ? "با لغو نشست جاری، از حساب خارج می‌شوید." : "نشست انتخاب‌شدهٔ همین حساب پس از تأیید دیگر قابل استفاده نخواهد بود."} confirmLabel="لغو نشست" busy={busy} onConfirm={revoke} onCancel={() => !busy && setSelected(null)} tone="warning" />
  </main>;
}
