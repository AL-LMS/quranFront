import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import { Brand } from "../../authV2/V2PreviewExperience";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import "./institutionMembers.css";

export function adminIntegrationRoot(pathname = window.location.pathname) {
  return pathname.startsWith("/__integration/g08-admin")
    ? "/__integration/g08-admin"
    : "/__integration/g07-auth";
}
const ROOT = adminIntegrationRoot();
const api = createGreenfield07HttpApi();
const stateLabel = { active: "فعال", suspended: "متوقف", removed: "خارج‌شده", pending_verification: "در انتظار تأیید", closed: "بسته", suspended_account: "معلق" };
const roleLabel = { institution_administrator: "مدیر مؤسسه", member: "عضو" };

function safeError(error) {
  if (error?.status === 403) return "دسترسی جاری مدیریت مؤسسه تأیید نشد.";
  if (error?.status === 401) return "نشست پایان یافته است. دوباره وارد شوید.";
  return greenfield07ErrorMessage(error);
}

function AdminNavigation() {
  return <div className="g08-admin-topbar"><Brand /><nav aria-label="ناوبری مدیریت مؤسسه"><Link to={`${ROOT}/dashboard`}>نمای کلی</Link><Link to={`${ROOT}/members`}>اعضا</Link><Link to={`${ROOT}/institution`}>اطلاعات مؤسسه</Link></nav></div>;
}

function useAdminSession() {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    Promise.all([api.session(), api.institutionAuthority()]).then(([session, authority]) => {
      const valid = session?.authenticated === true && session.account_id === authority?.account_id && authority.scope === "institution";
      if (active) setState(valid ? { loading: false, authority } : { loading: false, forbidden: true });
    }).catch((error) => { if (active) setState({ loading: false, error, forbidden: error?.status === 403 }); });
    return () => { active = false; };
  }, []);
  return state;
}

function MembersList() {
  const session = useAdminSession();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [appliedStatus, setAppliedStatus] = useState("");
  const [role, setRole] = useState("");
  const [appliedRole, setAppliedRole] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    let active = true;
    setBusy(true); setError("");
    setResult(null);
    api.adminMembers({ page, pageSize: 25, status: appliedStatus || undefined, role: appliedRole || undefined, search: appliedSearch || undefined })
      .then((value) => { if (active) setResult(value); })
      .catch((failure) => { if (active) setError(safeError(failure)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [session.loading, session.error, session.forbidden, page, appliedStatus, appliedRole, appliedSearch]);

  if (session.loading) return <main className="g08-members-page" role="status">در حال بررسی دسترسی امن…</main>;
  if (session.forbidden || session.error) return <main className="g08-members-page"><div role="alert" className="g08-admin-alert">{safeError(session.error || { status: 403 })}</div><Link to={`${ROOT}/login`}>ورود دوباره</Link></main>;
  return <main className="g08-members-page" dir="rtl"><AdminNavigation />
    <header className="g08-members-heading"><div><span className="g08-kicker">مدیریت مؤسسه</span><h1>اعضای مؤسسه</h1><p>وضعیت عضویت‌ها از دادهٔ جاری مؤسسه دریافت می‌شود.</p></div><Link className="g08-back-link" to={`${ROOT}/dashboard`}><ChevronLeftRounded /> بازگشت به داشبورد</Link></header>
    <section className="g08-members-card" aria-label="فهرست اعضا">
      <form className="g08-member-filters" onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedStatus(status); setAppliedRole(role); setAppliedSearch(search.trim()); }}>
        <label>جست‌وجوی کد عضو<input value={search} maxLength={36} onChange={(event) => setSearch(event.target.value)} placeholder="کد داخلی عضو" /></label>
        <label>وضعیت عضویت<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">همهٔ وضعیت‌ها</option><option value="active">فعال</option><option value="suspended">متوقف</option><option value="removed">خارج‌شده</option></select></label>
        <label>نقش مؤسسه<select value={role} onChange={(event) => setRole(event.target.value)}><option value="">همهٔ نقش‌ها</option><option value="institution_administrator">مدیر مؤسسه</option><option value="member">عضو</option></select></label>
        <button type="submit" disabled={busy}>جست‌وجو</button>
      </form>
      {error && <div className="g08-admin-alert" role="alert">{error}</div>}
      {busy && <div className="g08-loading" role="status">در حال دریافت فهرست…</div>}
      {!busy && result?.items?.length === 0 && <div className="g08-empty"><GroupsOutlined /><h2>عضوی پیدا نشد</h2><p>با فیلترهای دیگری دوباره جست‌وجو کنید.</p></div>}
      {result?.items?.length > 0 && <>
        <div className="g08-member-table-wrap"><table className="g08-member-table"><thead><tr><th>عضو</th><th>نقش مؤسسه</th><th>وضعیت حساب</th><th>وضعیت عضویت</th><th>تاریخ پیوستن</th><th><span className="g08-visually-hidden">جزئیات</span></th></tr></thead>
          <tbody>{result.items.map((member, index) => <tr key={member.account_id}><td>عضو {new Intl.NumberFormat("fa-IR").format((page - 1) * result.page_size + index + 1)}</td><td>{roleLabel[member.institution_role] || "نامشخص"}</td><td>{stateLabel[member.account_status] || "نامشخص"}</td><td>{stateLabel[member.membership_status] || "نامشخص"}</td><td>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(member.joined_at))}</td><td><Link to={`${ROOT}/members/${member.account_id}`}>مشاهده</Link></td></tr>)}</tbody>
        </table></div>
        <div className="g08-pagination"><span>{new Intl.NumberFormat("fa-IR").format(result.total)} عضو</span><div><button type="button" disabled={page <= 1 || busy} onClick={() => setPage((value) => value - 1)}>قبلی</button><span>صفحهٔ {new Intl.NumberFormat("fa-IR").format(page)}</span><button type="button" disabled={page * result.page_size >= result.total || busy} onClick={() => setPage((value) => value + 1)}>بعدی</button></div></div>
      </>}
    </section>
    <p className="g08-unavailable-note">تغییر وضعیت عضویت و نقش در این نسخه غیرفعال است؛ گردش کار مجوز و ثبت رویداد آن هنوز در قرارداد داده تعریف نشده است.</p>
  </main>;
}

function MemberDetails() {
  const { accountId } = useParams();
  const session = useAdminSession();
  const [member, setMember] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    let active = true;
    api.adminMember(accountId).then((value) => { if (active) setMember(value); }).catch((failure) => { if (active) setError(safeError(failure)); });
    return () => { active = false; };
  }, [accountId, session.loading, session.error, session.forbidden]);
  if (session.loading) return <main className="g08-members-page" role="status">در حال بررسی دسترسی امن…</main>;
  if (session.error || session.forbidden || error) return <main className="g08-members-page"><AdminNavigation /><div role="alert" className="g08-admin-alert">{error || safeError(session.error || { status: 403 })}</div><Link to={`${ROOT}/members`}>بازگشت به اعضا</Link></main>;
  return <main className="g08-members-page" dir="rtl"><AdminNavigation /><header className="g08-members-heading"><div><span className="g08-kicker">جزئیات عضویت</span><h1>اطلاعات عضو</h1><p>اطلاعات قابل نمایش بر اساس قرارداد فعلی محدود است.</p></div><Link className="g08-back-link" to={`${ROOT}/members`}>بازگشت به فهرست</Link></header>
    {member ? <section className="g08-members-card g08-member-detail"><dl><div><dt>نقش در مؤسسه</dt><dd>{roleLabel[member.institution_role] || "نامشخص"}</dd></div><div><dt>وضعیت حساب</dt><dd>{stateLabel[member.account_status] || "نامشخص"}</dd></div><div><dt>وضعیت عضویت</dt><dd>{stateLabel[member.membership_status] || "نامشخص"}</dd></div><div><dt>تاریخ پیوستن</dt><dd>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(new Date(member.joined_at))}</dd></div></dl><button type="button" disabled title="گردش‌کار مجاز تغییر عضویت در دسترس نیست">تغییر وضعیت عضویت — غیرفعال</button></section> : <div role="status" className="g08-loading">در حال دریافت اطلاعات…</div>}
  </main>;
}

export default function InstitutionMembers() {
  const { accountId } = useParams();
  return accountId ? <MemberDetails /> : <MembersList />;
}

export function InstitutionDetails() {
  const session = useAdminSession();
  const [institution, setInstitution] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    let active = true;
    api.adminInstitution().then((value) => {
      if (!active) return;
      if (value?.institution_id !== session.authority.institution_id || value?.name !== session.authority.institution_name || value?.code !== session.authority.institution_code) {
        setError("اطلاعات مؤسسه با دسترسی جاری هم‌خوان نیست.");
      } else setInstitution(value);
    }).catch((failure) => { if (active) setError(safeError(failure)); });
    return () => { active = false; };
  }, [session.loading, session.error, session.forbidden, session.authority]);
  if (session.loading) return <main className="g08-members-page" role="status">در حال بررسی دسترسی امن…</main>;
  if (session.error || session.forbidden || error) return <main className="g08-members-page"><div role="alert" className="g08-admin-alert">{error || safeError(session.error || { status: 403 })}</div><Link to={`${ROOT}/dashboard`}>بازگشت به داشبورد</Link></main>;
  return <main className="g08-members-page" dir="rtl"><AdminNavigation /><header className="g08-members-heading"><div><span className="g08-kicker">مدیریت مؤسسه</span><h1>اطلاعات مؤسسه</h1><p>مشخصات فعلی از مرجع اصلی مؤسسه خوانده می‌شود.</p></div><Link className="g08-back-link" to={`${ROOT}/dashboard`}>بازگشت به داشبورد</Link></header>
    {institution ? <section className="g08-members-card g08-member-detail"><dl><div><dt>نام مؤسسه</dt><dd>{institution.name}</dd></div><div><dt>کد مؤسسه</dt><dd dir="ltr">{institution.code}</dd></div><div><dt>وضعیت</dt><dd>{stateLabel[institution.status] || "نامشخص"}</dd></div><div><dt>آخرین به‌روزرسانی</dt><dd>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short" }).format(new Date(institution.updated_at))}</dd></div></dl><button type="button" disabled title="مسیر تغییرات دارای مجوز و ثبت رویداد هنوز تعریف نشده است">ویرایش اطلاعات — غیرفعال</button></section> : <div role="status" className="g08-loading">در حال دریافت اطلاعات…</div>}
  </main>;
}
