import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import PersonOffOutlined from "@mui/icons-material/PersonOffOutlined";
import PersonOutlineOutlined from "@mui/icons-material/PersonOutlineOutlined";
import { Brand } from "../../authV2/V2PreviewExperience";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { StatCard } from "../../../design-system/adminComponents";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import "./institutionMembers.css";

export function adminIntegrationRoot(pathname = window.location.pathname) {
  return pathname.startsWith("/__integration/g08-admin")
    ? "/__integration/g08-admin"
    : "/__integration/g07-auth";
}
const ROOT = adminIntegrationRoot();
const G08_SCOPES_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true";
export function isG08AdminMutationModeEnabled(environment = import.meta.env) {
  return environment.DEV === true && environment.VITE_ENABLE_G08_ADMIN_HTTP === "true" &&
    environment.VITE_ENABLE_G08_ADMIN_MUTATIONS === "true";
}
export function isG08AdministratorSuccessionEnabled(environment = import.meta.env) {
  return isG08AdminMutationModeEnabled(environment) &&
    environment.VITE_ENABLE_G08_ADMIN_SUCCESSION === "true";
}
export function invitationAcceptancePath(institutionId, invitationId, root = ROOT) {
  return `${root}/invitation/${encodeURIComponent(institutionId)}/${encodeURIComponent(invitationId)}`;
}
export function canChangeMembership(member, busy = false) {
  return !busy && member?.account_status === "active" && member?.membership_status !== "removed" &&
    member?.institution_role !== "institution_administrator";
}
const MUTATIONS_ENABLED = G08_SCOPES_ENABLED && isG08AdminMutationModeEnabled();
const ADMIN_SUCCESSION_ENABLED = MUTATIONS_ENABLED && isG08AdministratorSuccessionEnabled();
const api = createGreenfield07HttpApi();
const stateLabel = { active: "فعال", suspended: "متوقف", removed: "خارج‌شده", pending_verification: "در انتظار تأیید", closed: "بسته", suspended_account: "معلق" };
const roleLabel = { institution_administrator: "مدیر مؤسسه", member: "عضو", teacher: "مربی", student: "قرآن‌آموز" };

export function adminMutationErrorMessage(error) {
  if (error?.status === 403) return "دسترسی جاری مدیریت مؤسسه تأیید نشد.";
  if (error?.status === 401) return "نشست پایان یافته است. دوباره وارد شوید.";
  if (error?.code === "mutation_outcome_unknown") return "نتیجهٔ تغییر مشخص نیست. درخواست را دوباره ارسال نکنید؛ ابتدا وضعیت را تازه‌سازی کنید.";
  if (error?.status === 409) return "وضعیت تغییر کرده یا با درخواست قبلی ناسازگار است؛ اطلاعات را تازه‌سازی کنید.";
  return greenfield07ErrorMessage(error);
}

const safeError = adminMutationErrorMessage;

function StatusBadge({ value, label }) {
  const tone = value === "active" ? "positive" : ["suspended", "closed", "suspended_account"].includes(value) ? "warning" : "neutral";
  return <span className={`g08-status-badge g08-status-${tone}`}>{label || stateLabel[value] || "نامشخص"}</span>;
}

async function withStableIdempotency(keys, intent, operation) {
  const key = keys.current.get(intent) || crypto.randomUUID();
  keys.current.set(intent, key);
  try {
    const result = await operation(key);
    keys.current.delete(intent);
    return result;
  } catch (failure) {
    if (failure?.status >= 400 && failure.status < 500) keys.current.delete(intent);
    throw failure;
  }
}

function AdminNavigation({ institutionId }) {
  const query = G08_SCOPES_ENABLED && institutionId ? `?institution=${encodeURIComponent(institutionId)}` : "";
  return <div className="g08-admin-topbar"><Brand /><nav aria-label="ناوبری مدیریت مؤسسه"><Link to={`${ROOT}/dashboard${query}`}>نمای کلی</Link><Link to={`${ROOT}/members${query}`}>اعضا</Link><Link to={`${ROOT}/institution${query}`}>اطلاعات مؤسسه</Link></nav></div>;
}

function useAdminSession() {
  return useInstitutionAdminContext() || { loading: true };
}

function ScopeSelection({ scopes }) {
  return <main className="g08-members-page" dir="rtl"><AdminNavigation /><section className="g08-members-card"><h1>انتخاب مؤسسه</h1><p>برای ادامه، یک محدودهٔ مدیریتی جاری را انتخاب کنید.</p>{scopes?.map((scope) => <p key={scope.institution_id}><Link to={`${window.location.pathname}?institution=${encodeURIComponent(scope.institution_id)}`}>{scope.name} · {scope.code}</Link></p>)}</section></main>;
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
  const [inviteTarget, setInviteTarget] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteResult, setInviteResult] = useState(null);
  const inviteMutationKeys = useRef(new Map());

  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    let active = true;
    setBusy(true); setError("");
    setResult(null);
    if (G08_SCOPES_ENABLED && !session.authority?.institution_id) return undefined;
    (G08_SCOPES_ENABLED
      ? api.adminScopedMembers(session.authority.institution_id, { page, pageSize: 25, status: appliedStatus || undefined, role: appliedRole || undefined, search: appliedSearch || undefined })
      : api.adminMembers({ page, pageSize: 25, status: appliedStatus || undefined, role: appliedRole || undefined, search: appliedSearch || undefined }))
      .then((value) => { if (active) setResult(value); })
      .catch((failure) => { if (active) setError(safeError(failure)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [session.loading, session.error, session.forbidden, session.authority?.institution_id, page, appliedStatus, appliedRole, appliedSearch]);

  if (session.loading) return <main className="g08-members-page" role="status">در حال بررسی دسترسی امن…</main>;
  if (G08_SCOPES_ENABLED && session.needsSelection) return <ScopeSelection scopes={session.scopes} />;
  if (session.forbidden || session.error) return <main className="g08-members-page"><div role="alert" className="g08-admin-alert">{safeError(session.error || { status: 403 })}</div><Link to={`${ROOT}/login`}>ورود دوباره</Link></main>;
  return <main className="g08-members-page" dir="rtl">
    <header className="g08-members-heading"><div><span className="g08-kicker">مدیریت مؤسسه</span><h1>اعضای مؤسسه</h1><p>وضعیت عضویت‌ها از دادهٔ جاری مؤسسه دریافت می‌شود.</p></div><Link className="g08-back-link" to={`${ROOT}/dashboard`}><ChevronLeftRounded /> بازگشت به داشبورد</Link></header>
    {session.summary?.members && <section className="g08-members-summary" aria-label="خلاصهٔ عضویت‌های مؤسسه">
      <StatCard label="همهٔ عضویت‌ها" value={new Intl.NumberFormat("fa-IR").format(session.summary.total)} note="عضویت در همین مؤسسه؛ نه تعداد حساب‌های یکتا" icon={<GroupsOutlined />} />
      <StatCard label="عضویت فعال" value={new Intl.NumberFormat("fa-IR").format(session.summary.members.active)} note="دسترسی جاری در این مؤسسه" icon={<PersonOutlineOutlined />} tone="success" />
      <StatCard label="عضویت تعلیق‌شده" value={new Intl.NumberFormat("fa-IR").format(session.summary.members.suspended)} note="تعلیق فقط در این مؤسسه" icon={<PersonOffOutlined />} tone="gold" />
      <StatCard label="عضویت پایان‌یافته" value={new Intl.NumberFormat("fa-IR").format(session.summary.members.removed)} note="حساب کاربری حذف نمی‌شود" icon={<GroupsOutlined />} />
    </section>}
    <section className="g08-members-card" aria-label="فهرست اعضا">
      <form className="g08-member-filters" onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedStatus(status); setAppliedRole(role); setAppliedSearch(search.trim()); }}>
        <label>جست‌وجوی کد عضو<input value={search} maxLength={36} onChange={(event) => setSearch(event.target.value)} placeholder="کد داخلی عضو" /></label>
        <label>وضعیت عضویت<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">همهٔ وضعیت‌ها</option><option value="active">فعال</option><option value="suspended">متوقف</option><option value="removed">خارج‌شده</option></select></label>
        <label>نقش مؤسسه<select value={role} onChange={(event) => setRole(event.target.value)}><option value="">همهٔ نقش‌ها</option><option value="institution_administrator">مدیر مؤسسه</option>{MUTATIONS_ENABLED && <><option value="teacher">مربی</option><option value="student">قرآن‌آموز</option></>}<option value="member">عضو عادی</option></select></label>
        <button type="submit" disabled={busy}>جست‌وجو</button>
      </form>
      {error && <div className="g08-admin-alert" role="alert">{error}</div>}
      {busy && <div className="g08-loading" role="status">در حال دریافت فهرست…</div>}
      {!busy && result?.items?.length === 0 && <div className="g08-empty"><GroupsOutlined /><h2>عضوی پیدا نشد</h2><p>با فیلترهای دیگری دوباره جست‌وجو کنید.</p></div>}
      {result?.items?.length > 0 && <>
        <div className="g08-member-table-wrap"><table className="g08-member-table"><thead><tr><th>عضو</th><th>نقش مؤسسه</th><th>وضعیت حساب</th><th>وضعیت عضویت</th><th>تاریخ پیوستن</th><th><span className="g08-visually-hidden">جزئیات</span></th></tr></thead>
          <tbody>{result.items.map((member, index) => <tr key={member.account_id}><td>عضو {new Intl.NumberFormat("fa-IR").format((page - 1) * result.page_size + index + 1)}</td><td><div className="g08-role-badges">{(member.institution_roles || [member.institution_role]).map((value) => <StatusBadge key={value} value={value} label={roleLabel[value] || "نامشخص"} />)}</div></td><td><StatusBadge value={member.account_status} /></td><td><StatusBadge value={member.membership_status} /></td><td>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(member.joined_at))}</td><td><Link className="g08-row-action" to={`${ROOT}/members/${member.account_id}${G08_SCOPES_ENABLED ? `?institution=${encodeURIComponent(session.authority.institution_id)}` : ""}`}>مشاهده</Link></td></tr>)}</tbody>
        </table></div>
        <div className="g08-member-cards" aria-label="فهرست اعضا برای نمایشگر کوچک">{result.items.map((member, index) => <article className="g08-member-card" key={`mobile-${member.account_id}`}>
          <div className="g08-member-card-title"><strong>عضو {new Intl.NumberFormat("fa-IR").format((page - 1) * result.page_size + index + 1)}</strong><StatusBadge value={member.membership_status} /></div>
          <div className="g08-role-badges">{(member.institution_roles || [member.institution_role]).map((value) => <StatusBadge key={value} value={value} label={roleLabel[value] || "نامشخص"} />)}</div>
          <dl><div><dt>وضعیت حساب</dt><dd><StatusBadge value={member.account_status} /></dd></div><div><dt>تاریخ پیوستن</dt><dd>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(member.joined_at))}</dd></div></dl>
          <Link className="g08-row-action" to={`${ROOT}/members/${member.account_id}${G08_SCOPES_ENABLED ? `?institution=${encodeURIComponent(session.authority.institution_id)}` : ""}`}>مشاهدهٔ جزئیات</Link>
        </article>)}</div>
        <div className="g08-pagination"><span>{new Intl.NumberFormat("fa-IR").format(result.total)} عضو</span><div><button type="button" disabled={page <= 1 || busy} onClick={() => setPage((value) => value - 1)}>قبلی</button><span>صفحهٔ {new Intl.NumberFormat("fa-IR").format(page)}</span><button type="button" disabled={page * result.page_size >= result.total || busy} onClick={() => setPage((value) => value + 1)}>بعدی</button></div></div>
      </>}
    </section>
    {MUTATIONS_ENABLED ? <section className="g08-members-card" aria-label="دعوت عضو"><h2>دعوت عضو موجود</h2><p>شناسهٔ حساب باید متعلق به یک حساب فعال باشد؛ پذیرش فقط با ورود همان حساب ممکن است. برای وابستگی مربی، حساب باید از قبل با نقش اصلی مربی تأیید شده باشد؛ پذیرش دعوت نقش اصلی حساب را تغییر نمی‌دهد.</p><form onSubmit={async (event) => { event.preventDefault(); setInviteBusy(true); setInviteError(""); setInviteResult(null); try { const target = inviteTarget.trim(); setInviteResult(await withStableIdempotency(inviteMutationKeys, `invite:${target}`, (idempotencyKey) => api.adminCreateInvitation(session.authority.institution_id, target, idempotencyKey))); } catch (failure) { setInviteError(safeError(failure)); } finally { setInviteBusy(false); } }}><label>شناسهٔ حساب<input value={inviteTarget} onChange={(event) => setInviteTarget(event.target.value)} maxLength={36} required pattern="[0-9a-fA-F-]{36}" /></label><button type="submit" disabled={inviteBusy}>{inviteBusy ? "در حال ثبت…" : "ایجاد دعوت"}</button></form>{inviteError && <p role="alert" className="g08-admin-alert">{inviteError}</p>}{inviteResult?.invitation_token ? <div role="status" className="g08-admin-alert"><p>این توکن یک‌بار نمایش داده می‌شود. آن را فقط به حساب دعوت‌شده برسانید.</p><Link className="g08-row-action" to={invitationAcceptancePath(session.authority.institution_id, inviteResult.invitation_id)}>باز کردن صفحهٔ پذیرش دعوت</Link><code dir="ltr">{inviteResult.invitation_token}</code></div> : inviteResult?.replayed && <p role="status" className="g08-admin-alert">دعوت قبلی ثبت شده، اما توکن یک‌بارنمایش آن قابل بازیابی نیست. توکن تازه صادر نشده است.</p>}</section> : <p className="g08-unavailable-note">تغییر وضعیت عضویت و نقش در این نسخهٔ جاری غیرفعال است.</p>}
  </main>;
}

function MemberDetails() {
  const { accountId } = useParams();
  const session = useAdminSession();
  const [member, setMember] = useState(null);
  const [error, setError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationNotice, setMutationNotice] = useState("");
  const navigate = useNavigate();
  const mutationKeys = useRef(new Map());
  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    let active = true;
    if (G08_SCOPES_ENABLED && !session.authority?.institution_id) return undefined;
    const read = G08_SCOPES_ENABLED ? api.adminScopedMember(session.authority.institution_id, accountId) : api.adminMember(accountId);
    read.then((value) => { if (active) setMember(value); }).catch((failure) => { if (active) setError(safeError(failure)); });
    return () => { active = false; };
  }, [accountId, session.loading, session.error, session.forbidden, session.authority?.institution_id]);
  if (session.loading) return <main className="g08-members-page" role="status">در حال بررسی دسترسی امن…</main>;
  if (G08_SCOPES_ENABLED && session.needsSelection) return <ScopeSelection scopes={session.scopes} />;
  if (session.error || session.forbidden || error) return <main className="g08-members-page"><div role="alert" className="g08-admin-alert">{error || safeError(session.error || { status: 403 })}</div><Link to={`${ROOT}/members`}>بازگشت به اعضا</Link></main>;
  async function mutate(intent, action, notice) {
    setMutationBusy(true); setMutationError(""); setMutationNotice("");
    try {
      await withStableIdempotency(mutationKeys, intent, action);
      const refreshed = await api.adminScopedMember(session.authority.institution_id, accountId);
      setMember(refreshed); setMutationNotice(notice);
    } catch (failure) { setMutationError(safeError(failure)); }
    finally { setMutationBusy(false); }
  }
  const institutionId = session.authority?.institution_id;
  const currentRoles = member?.institution_roles || [member?.institution_role];
  return <main className="g08-members-page" dir="rtl"><header className="g08-members-heading"><div><span className="g08-kicker">جزئیات عضویت</span><h1>اطلاعات عضو</h1><p>اطلاعات قابل نمایش بر اساس قرارداد فعلی محدود است.</p></div><Link className="g08-back-link" to={`${ROOT}/members${G08_SCOPES_ENABLED ? `?institution=${encodeURIComponent(institutionId)}` : ""}`}>بازگشت به فهرست</Link></header>
    {member ? <section className="g08-members-card g08-member-detail"><dl><div><dt>نقش‌های مؤسسه</dt><dd>{currentRoles.map((value) => roleLabel[value] || "نامشخص").join("، ")}</dd></div><div><dt>وضعیت حساب</dt><dd>{stateLabel[member.account_status] || "نامشخص"}</dd></div><div><dt>وضعیت عضویت</dt><dd>{stateLabel[member.membership_status] || "نامشخص"}</dd></div><div><dt>تاریخ پیوستن</dt><dd>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(new Date(member.joined_at))}</dd></div></dl>
      {MUTATIONS_ENABLED && <div className="g08-admin-actions"><h2>گردش‌کارهای مجاز</h2><button type="button" disabled={!canChangeMembership(member, mutationBusy)} onClick={() => mutate(`membership:${accountId}:${member.membership_status}:${member.revision}`, (idempotencyKey) => api.adminSetMembership(institutionId, accountId, { status: member.membership_status === "active" ? "suspended" : "active", expectedRevision: member.revision, reasonCode: "administrator_decision", idempotencyKey }), "وضعیت عضویت ثبت شد.")}>{member.membership_status === "active" ? "تعلیق عضویت در این مؤسسه" : member.membership_status === "suspended" ? "فعال‌سازی دوباره عضویت" : "عضویت خارج‌شده قابل فعال‌سازی نیست"}</button>
        {!["teacher", "student"].every((role) => currentRoles.includes(role)) && <div className="g08-role-actions"><span>افزودن وابستگی مؤسسه:</span>{["teacher", "student"].filter((role) => !currentRoles.includes(role)).map((role) => <button key={role} type="button" disabled={mutationBusy || member.membership_status !== "active" || member.account_status !== "active" || accountId === session.authority.account_id} onClick={() => mutate(`assign:${accountId}:${role}`, (idempotencyKey) => api.adminAssignRole(institutionId, accountId, role, idempotencyKey), `وابستگی ${roleLabel[role]} ثبت شد.`)}>{role === "teacher" ? "وابستگی مربی" : roleLabel[role]}</button>)}</div>}
        {member.role_assignments?.map((assignment) => <button key={assignment.assignment_id} type="button" disabled={mutationBusy} onClick={() => mutate(`revoke-role:${assignment.assignment_id}:${assignment.revision}`, (idempotencyKey) => api.adminRevokeRole(institutionId, assignment.assignment_id, { expectedRevision: assignment.revision, reasonCode: "administrator_decision", idempotencyKey }), `نقش ${roleLabel[assignment.role]} لغو شد.`)}>لغو نقش {roleLabel[assignment.role]}</button>)}
        {member.membership_status === "active" && member.account_status === "active" && accountId !== session.authority.account_id && ADMIN_SUCCESSION_ENABLED && <button type="button" disabled={mutationBusy || !session.authority.appointment_revision} onClick={async () => { if (!window.confirm("مسئولیت مدیریت مؤسسه به این عضو منتقل شود؟")) return; setMutationBusy(true); setMutationError(""); try { await withStableIdempotency(mutationKeys, `succession:${accountId}:${session.authority.appointment_revision}`, (idempotencyKey) => api.adminSucceedAdministrator(institutionId, accountId, session.authority.appointment_revision, idempotencyKey)); setMutationNotice("جانشینی مدیر ثبت شد."); navigate(`${ROOT}/members?institution=${encodeURIComponent(institutionId)}`); } catch (failure) { setMutationError(safeError(failure)); } finally { setMutationBusy(false); } }}>انتقال مسئولیت مدیریت به این عضو</button>}
      </div>}
      {member.membership_status === "active" && member.account_status === "active" && accountId !== session.authority.account_id && !ADMIN_SUCCESSION_ENABLED && <p className="g08-unavailable-note">جانشینی مدیر در نسخهٔ جاری غیرفعال است.</p>}
      {!MUTATIONS_ENABLED && <button type="button" disabled title="گردش‌کار تغییرات مجاز در حالت فعلی فعال نیست">تغییر وضعیت عضویت — غیرفعال</button>}
      {mutationError && <p role="alert" className="g08-admin-alert">{mutationError}</p>}{mutationNotice && <p role="status" className="g08-success-note">{mutationNotice}</p>}
    </section> : <div role="status" className="g08-loading">در حال دریافت اطلاعات…</div>}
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
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const mutationKeys = useRef(new Map());
  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    let active = true;
    const read = G08_SCOPES_ENABLED ? api.adminScopedInstitution(session.authority?.institution_id) : api.adminInstitution();
    read.then((value) => {
      if (!active) return;
      const expectedName = session.authority.institution_name || session.authority.name;
      const expectedCode = session.authority.institution_code || session.authority.code;
      if (value?.institution_id !== session.authority.institution_id || value?.name !== expectedName || value?.code !== expectedCode) {
        setError("اطلاعات مؤسسه با دسترسی جاری هم‌خوان نیست.");
      } else { setInstitution(value); setName(value.name); }
    }).catch((failure) => { if (active) setError(safeError(failure)); });
    return () => { active = false; };
  }, [session.loading, session.error, session.forbidden, session.authority]);
  if (session.loading) return <main className="g08-members-page" role="status">در حال بررسی دسترسی امن…</main>;
  if (G08_SCOPES_ENABLED && session.needsSelection) return <ScopeSelection scopes={session.scopes} />;
  if (session.error || session.forbidden || error) return <main className="g08-members-page"><div role="alert" className="g08-admin-alert">{error || safeError(session.error || { status: 403 })}</div><Link to={`${ROOT}/dashboard`}>بازگشت به داشبورد</Link></main>;
  return <main className="g08-members-page" dir="rtl"><header className="g08-members-heading"><div><span className="g08-kicker">مدیریت مؤسسه</span><h1>اطلاعات مؤسسه</h1><p>مشخصات فعلی از مرجع اصلی مؤسسه خوانده می‌شود.</p></div><Link className="g08-back-link" to={`${ROOT}/dashboard${G08_SCOPES_ENABLED ? `?institution=${encodeURIComponent(session.authority.institution_id)}` : ""}`}>بازگشت به داشبورد</Link></header>
    {institution ? <section className="g08-members-card g08-member-detail"><dl><div><dt>نام مؤسسه</dt><dd>{institution.name}</dd></div><div><dt>کد مؤسسه</dt><dd dir="ltr">{institution.code}</dd></div><div><dt>وضعیت</dt><dd>{stateLabel[institution.status] || "نامشخص"}</dd></div><div><dt>آخرین به‌روزرسانی</dt><dd>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short" }).format(new Date(institution.updated_at))}</dd></div></dl>
      {MUTATIONS_ENABLED ? <div className="g08-admin-actions"><button type="button" onClick={() => { setEditing((current) => !current); setName(institution.name); setSaveError(""); }}>{editing ? "بستن ویرایش" : "ویرایش نام مؤسسه"}</button>{editing && <form onSubmit={async (event) => { event.preventDefault(); setSaving(true); setSaveError(""); setSaveNotice(""); try { await withStableIdempotency(mutationKeys, `rename:${institution.institution_id}:${institution.revision}:${name}`, (idempotencyKey) => api.adminUpdateInstitution(institution.institution_id, { name, expectedRevision: institution.revision, idempotencyKey })); const updated = await api.adminScopedInstitution(institution.institution_id); setInstitution(updated); setName(updated.name); setEditing(false); setSaveNotice("نام مؤسسه به‌روزرسانی شد."); } catch (failure) { setSaveError(safeError(failure)); } finally { setSaving(false); } }}><label>نام نمایشی<input value={name} onChange={(event) => setName(event.target.value)} minLength={1} maxLength={256} required /></label><button type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیرهٔ نام"}</button></form>}</div> : <button type="button" disabled title="گردش‌کار تغییرات مجاز در نسخهٔ جاری در دسترس نیست">ویرایش اطلاعات — غیرفعال</button>}
      {saveError && <p role="alert" className="g08-admin-alert">{saveError}</p>}{saveNotice && <p role="status" className="g08-success-note">{saveNotice}</p>}
    </section> : <div role="status" className="g08-loading">در حال دریافت اطلاعات…</div>}
  </main>;
}

export function InvitationAcceptance() {
  const { institutionId, invitationId } = useParams();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const mutationKeys = useRef(new Map());
  useEffect(() => {
    let active = true;
    api.session().then((session) => { if (active) { setAuthenticated(session?.authenticated === true); setLoading(false); } })
      .catch((failure) => { if (active) { setError(safeError(failure)); setLoading(false); } });
    return () => { active = false; };
  }, []);
  if (!MUTATIONS_ENABLED) return <main className="g08-members-page" dir="rtl"><div role="alert" className="g08-admin-alert">پذیرش دعوت فقط در مسیر HTTP مدیریت مؤسسه فعال است.</div></main>;
  if (loading) return <main className="g08-members-page" role="status">در حال بررسی نشست…</main>;
  if (!authenticated) return <main className="g08-members-page" dir="rtl"><p>برای پذیرش دعوت ابتدا وارد حساب مقصد شوید.</p><Link to={`${ROOT}/login`}>ورود</Link></main>;
  return <main className="g08-members-page" dir="rtl"><AdminNavigation /><section className="g08-members-card"><h1>پذیرش دعوت عضویت</h1><p>این دعوت به حساب واردشده متصل است. پذیرش، فقط عضویت عادی در مؤسسهٔ مشخص‌شده ایجاد می‌کند.</p>{accepted ? <p role="status" className="g08-success-note">دعوت پذیرفته شد. عضویت عادی مؤسسه ثبت شد.</p> : <form onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); try { await withStableIdempotency(mutationKeys, `accept:${invitationId}:${token}`, (idempotencyKey) => api.adminAcceptInvitation(institutionId, invitationId, token, idempotencyKey)); setAccepted(true); } catch (failure) { setError(safeError(failure)); } finally { setBusy(false); } }}><label>توکن دعوت<input value={token} onChange={(event) => setToken(event.target.value)} minLength={16} maxLength={128} required autoComplete="off" /></label><button type="submit" disabled={busy}>{busy ? "در حال ثبت…" : "پذیرش دعوت"}</button></form>}{error && <p role="alert" className="g08-admin-alert">{error}</p>}</section></main>;
}
