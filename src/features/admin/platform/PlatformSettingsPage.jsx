import { authenticatedRootFromPathname } from "../../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SecurityRounded from "@mui/icons-material/SecurityRounded";
import PhoneIphoneRounded from "@mui/icons-material/PhoneIphoneRounded";
import DevicesRounded from "@mui/icons-material/DevicesRounded";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "../../../design-system/adminComponents";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { formatIsoDateTimePersian } from "../../analytics/jalaliDateRange";
import "./platformPhase9.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const roleNames = { platform_admin: "مدیر سامانه", institution: "مؤسسه", teacher: "مربی", student: "قرآن‌آموز" };
const accountStates = { active: "فعال", pending_verification: "در انتظار تأیید تلفن", suspended: "معلق", closed: "بسته‌شده" };

export default function PlatformSettingsPage() {
  const [profile, setProfile] = useState(null); const [sessions, setSessions] = useState([]);
  const [sessionPage, setSessionPage] = useState(1); const [sessionTotal, setSessionTotal] = useState(0); const [sessionPages, setSessionPages] = useState(1);
  const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [selected, setSelected] = useState(null); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [account, activeSessions] = await Promise.all([api.securityProfile(), api.ownSessions({ page: sessionPage, page_size: 5 })]);
      setProfile(account); setSessionTotal(activeSessions.total || 0); setSessionPages(Math.max(1, activeSessions.pages || 1));
      if (sessionPage > Math.max(1, activeSessions.pages || 1)) { setSessionPage(Math.max(1, activeSessions.pages || 1)); return; }
      setSessions(activeSessions.items || []);
    }
    catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [sessionPage]);
  useEffect(() => { load(); }, [load]);
  async function revoke() {
    if (!selected) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api.revokeOwnSession(selected.session_id);
      setSelected(null);
      if (result.current_session) { navigate(`${ROOT}/login?reason=session-revoked`, { replace: true }); return; }
      setNotice("نشست انتخاب‌شده لغو شد."); await load();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <main className="p9-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title="تنظیمات" description="اطلاعات حساب و نشست‌های فعال شما؛ فقط گزینه‌هایی نمایش داده می‌شوند که اکنون پشتیبانی می‌شوند." />
    {error && <ErrorState title="اطلاعات تنظیمات در دسترس نیست" description={error} onRetry={load} retrying={loading} />}
    {notice && <p className="p9-notice" role="status">{notice}</p>}
    {loading && <Skeleton lines={5} label="در حال دریافت اطلاعات حساب و نشست‌ها" />}
    {!loading && profile && <>
      <section className="p9-card" aria-labelledby="p9-profile-title">
        <header className="p9-card-heading"><span><SecurityRounded /></span><div><h2 id="p9-profile-title">پروفایل و امنیت مدیر سامانه</h2><p>اطلاعات از حساب احراز‌شدهٔ فعلی خوانده شده است.</p></div></header>
        <dl className="p9-profile-grid">
          <div><dt>نام نمایشی</dt><dd>{profile.display_name || "ثبت نشده"}</dd></div>
          <div><dt>نقش اصلی</dt><dd>{roleNames[profile.primary_role] || "نامشخص"}</dd></div>
          <div><dt>وضعیت حساب</dt><dd>{accountStates[profile.account_status] || "نامشخص"}</dd></div>
          <div><dt>تأیید تلفن</dt><dd><StatusBadge tone={profile.phone_verified ? "success" : "warning"}>{profile.phone_verified ? "تأییدشده" : "تأییدنشده"}</StatusBadge>{profile.masked_phone && <span className="p9-masked-phone" dir="ltr">{profile.masked_phone}</span>}</dd></div>
          <div className="p9-account-id"><dt>شناسهٔ حساب</dt><dd><bdi dir="ltr">{profile.account_id}</bdi></dd></div>
        </dl>
        <div className="p9-password-guidance"><SecurityRounded /><p>تغییر گذرواژهٔ ورود از مسیر بازیابی امن شمارهٔ تأییدشده انجام می‌شود و نشست‌های جاری را لغو می‌کند.</p><Link className="al-button al-button-secondary" to={`${ROOT}/password-recovery`}>بازیابی گذرواژه</Link></div>
      </section>
      <section className="p9-card" aria-labelledby="p9-sessions-title">
        <header className="p9-card-heading"><span><DevicesRounded /></span><div><h2 id="p9-sessions-title">نشست‌های فعال این حساب</h2><p>فقط نشست‌های همین حساب نمایش داده می‌شوند؛ لغو نشست‌های دیگر روی حساب‌های دیگر اثر ندارد.</p></div><button className="al-button al-button-secondary" type="button" onClick={load} disabled={loading}>تازه‌سازی</button></header>
        {sessions.length === 0 ? <EmptyState title="نشست فعال دیگری ثبت نشده است" description="نشست منقضی یا لغوشده در این فهرست نشان داده نمی‌شود." /> : <div className="p9-session-list">{sessions.map((item) => <article key={item.session_id} className="p9-session-card">
          <div className="p9-session-icon"><PhoneIphoneRounded /></div><div className="p9-session-info"><strong>{item.current ? "نشست جاری" : "نشست دیگر این حساب"}</strong><span>آخرین فعالیت: {formatIsoDateTimePersian(item.last_seen_at)}</span><small>ایجاد: {formatIsoDateTimePersian(item.issued_at)} · پایان قطعی: {formatIsoDateTimePersian(item.absolute_expires_at)}</small></div>
          <button type="button" className="al-button al-button-danger-secondary" onClick={() => setSelected(item)}>لغو نشست</button>
        </article>)}</div>}
        {sessionTotal > 5 && <nav className="p9-pagination p9-session-pagination" aria-label="صفحه‌های نشست‌های فعال">
          <button type="button" disabled={sessionPage <= 1 || loading} onClick={() => setSessionPage((page) => page - 1)}>صفحهٔ قبل</button>
          <span>{new Intl.NumberFormat("fa-IR").format(sessionPage)} / {new Intl.NumberFormat("fa-IR").format(sessionPages)} · {new Intl.NumberFormat("fa-IR").format(sessionTotal)} نشست</span>
          <button type="button" disabled={sessionPage >= sessionPages || loading} onClick={() => setSessionPage((page) => page + 1)}>صفحهٔ بعد</button>
        </nav>}
      </section>
      <section className="p9-card p9-settings-empty" aria-labelledby="p9-platform-settings-title"><header className="p9-card-heading"><span><SettingsOutlined /></span><div><h2 id="p9-platform-settings-title">تنظیمات سامانه</h2><p>تنظیم قابل‌ویرایش و تأییدشده‌ای در این نسخه تعریف نشده است.</p></div></header><EmptyState title="تنظیم قابل تغییری وجود ندارد" description="کلیدهای امنیتی، ارائه‌دهندگان احراز هویت و تنظیمات عملیاتی در این صفحه قابل ویرایش نیستند." /></section>
    </>}
    <ConfirmDialog open={Boolean(selected)} title="لغو نشست" description={selected?.current ? "با لغو نشست جاری، از حساب خارج می‌شوید." : "نشست انتخاب‌شدهٔ این حساب پس از تأیید دیگر قابل استفاده نخواهد بود."} confirmLabel="لغو نشست" busy={busy} onConfirm={revoke} onCancel={() => !busy && setSelected(null)} tone="warning" />
  </main>;
}
