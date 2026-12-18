import { authenticatedRootFromPathname } from "../../publicExperience/publicExperienceGate";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import PersonOffOutlined from "@mui/icons-material/PersonOffOutlined";
import PersonOutlineOutlined from "@mui/icons-material/PersonOutlineOutlined";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import { Brand } from "../../authV2/V2PreviewExperience";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { ConfirmDialog, DetailDrawer, EmptyState, ErrorState, FormField, PageHeader, Skeleton, StatCard, StatusBadge as SharedStatusBadge } from "../../../design-system/adminComponents";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import "./institutionMembers.css";

export function adminIntegrationRoot(pathname = window.location.pathname) {
  return authenticatedRootFromPathname(pathname);
}
const ROOT = adminIntegrationRoot();
const G08_SCOPES_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true";
export function isG08AdminMutationModeEnabled(environment = import.meta.env) {
  return environment.DEV === true && environment.VITE_ENABLE_G08_ADMIN_HTTP === "true" && environment.VITE_ENABLE_G08_ADMIN_MUTATIONS === "true";
}
export function isG08AdministratorSuccessionEnabled(environment = import.meta.env) {
  return isG08AdminMutationModeEnabled(environment) && environment.VITE_ENABLE_G08_ADMIN_SUCCESSION === "true";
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
const stateLabel = { active: "فعال", suspended: "متوقف", removed: "خارج‌شده", pending_verification: "در انتظار تأیید تلفن", closed: "بسته", suspended_account: "معلق" };
const roleLabel = { institution_administrator: "مدیر مؤسسه", member: "عضو", teacher: "مربی", student: "قرآن‌آموز" };
const numberFa = (value) => new Intl.NumberFormat("fa-IR").format(value);
const dateFa = (value, style = "medium") => value ? new Intl.DateTimeFormat("fa-IR", { dateStyle: style }).format(new Date(value)) : "—";

export function adminMutationErrorMessage(error) {
  if (error?.status === 403) return "دسترسی جاری مدیریت مؤسسه تأیید نشد.";
  if (error?.status === 401) return "نشست پایان یافته است. دوباره وارد شوید.";
  if (error?.code === "mutation_outcome_unknown") return "نتیجهٔ تغییر مشخص نیست. درخواست را دوباره ارسال نکنید؛ ابتدا وضعیت را تازه‌سازی کنید.";
  if (error?.status === 409) return "وضعیت تغییر کرده یا با درخواست قبلی ناسازگار است؛ اطلاعات را تازه‌سازی کنید.";
  return greenfield07ErrorMessage(error);
}
const safeError = adminMutationErrorMessage;

function Badge({ value, label }) {
  const tone = value === "active" ? "positive" : ["suspended", "closed", "suspended_account"].includes(value) ? "warning" : "neutral";
  return <SharedStatusBadge tone={tone}>{label || stateLabel[value] || "نامشخص"}</SharedStatusBadge>;
}

async function withStableIdempotency(keys, intent, operation) {
  const key = keys.current.get(intent) || crypto.randomUUID();
  keys.current.set(intent, key);
  try { const result = await operation(key); keys.current.delete(intent); return result; }
  catch (failure) { if (failure?.status >= 400 && failure.status < 500) keys.current.delete(intent); throw failure; }
}

function AdminNavigation({ institutionId }) {
  const query = G08_SCOPES_ENABLED && institutionId ? `?institution=${encodeURIComponent(institutionId)}` : "";
  return <div className="g08-admin-topbar"><Brand /><nav aria-label="ناوبری مدیریت مؤسسه"><Link to={`${ROOT}/dashboard${query}`}>نمای کلی</Link><Link to={`${ROOT}/members${query}`}>اعضا</Link><Link to={`${ROOT}/institution${query}`}>اطلاعات مؤسسه</Link></nav></div>;
}

function TeamNavigation({ institutionId, active }) {
  const query = G08_SCOPES_ENABLED && institutionId ? `?institution=${encodeURIComponent(institutionId)}` : "";
  const items = [
    { id: "members", to: `${ROOT}/members${query}`, label: "همه اعضا" },
    { id: "invitations", to: `${ROOT}/members/invitations${query}`, label: "دعوت عضو" },
    { id: "roles", to: `${ROOT}/members/roles${query}`, label: "وابستگی‌های آموزشی" },
  ];
  return <nav className="g08-team-tabs" aria-label="بخش‌های مدیریت اعضا">{items.map((item) => <Link key={item.id} to={item.to} aria-current={active === item.id ? "page" : undefined} className={active === item.id ? "is-active" : ""}>{item.label}</Link>)}</nav>;
}

function useAdminSession() { return useInstitutionAdminContext() || { loading: true }; }
function ScopeSelection({ scopes }) {
  return <main className="g08-members-page" dir="rtl"><section className="g08-members-card"><h1>انتخاب مؤسسه</h1><p>برای ادامه، یک محدودهٔ مدیریتی جاری را انتخاب کنید.</p>{scopes?.map((scope) => <p key={scope.institution_id}><Link to={`${window.location.pathname}?institution=${encodeURIComponent(scope.institution_id)}`}>{scope.name} · {scope.code}</Link></p>)}</section></main>;
}
function SessionGate({ session, children }) {
  if (session.loading) return <main className="g08-members-page" role="status"><Skeleton lines={3} label="در حال بررسی دسترسی" /></main>;
  if (G08_SCOPES_ENABLED && session.needsSelection) return <ScopeSelection scopes={session.scopes} />;
  if (session.forbidden || session.error) return <main className="g08-members-page"><ErrorState title="دسترسی در دسترس نیست" description={safeError(session.error || { status: 403 })} /><Link to={`${ROOT}/login`}>ورود دوباره</Link></main>;
  return children;
}
function teamPath(session, leaf = "") {
  const base = `${ROOT}/members${leaf ? `/${leaf}` : ""}`;
  return G08_SCOPES_ENABLED && session.authority?.institution_id ? `${base}?institution=${encodeURIComponent(session.authority.institution_id)}` : base;
}

function MembersList({ mode = "all", selectedMemberId = null }) {
  const session = useAdminSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestedView = params.get("view");
  const allowedViews = ["all", "teachers", "students"];
  const view = mode === "roles" ? (requestedView === "students" ? "students" : "teachers") : (allowedViews.includes(requestedView) ? requestedView : "all");
  const requestedPage = Number(params.get("page") || 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const appliedStatus = params.get("status") || "";
  const requestedRole = params.get("role") || "";
  const validRoles = ["", "institution_administrator", "member", "teacher", "student"];
  const appliedRole = view === "teachers" ? "teacher" : view === "students" ? "student" : (validRoles.includes(requestedRole) ? requestedRole : "");
  const appliedSearch = params.get("q") || "";
  const sort = ["joined_at", "status", "role", "account_id"].includes(params.get("sort")) ? params.get("sort") : "joined_at";
  const direction = ["asc", "desc"].includes(params.get("direction")) ? params.get("direction") : "desc";
  const [status, setStatus] = useState(appliedStatus);
  const [role, setRole] = useState(params.get("role") || "");
  const [search, setSearch] = useState(appliedSearch);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => { setStatus(appliedStatus); setRole(params.get("role") || ""); setSearch(appliedSearch); }, [appliedStatus, appliedSearch, params]);
  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    if (G08_SCOPES_ENABLED && !session.authority?.institution_id) return undefined;
    let active = true;
    setBusy(true); setError("");
    const filters = { page, pageSize: 25, status: appliedStatus || undefined, role: appliedRole || undefined, search: appliedSearch || undefined, sort, direction };
    (G08_SCOPES_ENABLED ? api.adminScopedMembers(session.authority.institution_id, filters) : api.adminMembers(filters))
      .then((value) => { if (active) setResult(value); }).catch((failure) => { if (active) setError(safeError(failure)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [session.loading, session.error, session.forbidden, session.authority?.institution_id, page, appliedStatus, appliedRole, appliedSearch, sort, direction, reload]);
  function update(patch, resetPage = true) {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => value ? next.set(key, String(value)) : next.delete(key));
    if (resetPage && !Object.hasOwn(patch, "page")) next.delete("page");
    setParams(next, { replace: true });
  }
  function submit(event) { event.preventDefault(); update({ q: search.trim(), status, role: view === "all" ? role : "" }); }
  function memberHref(accountId) {
    const query = new URLSearchParams(params);
    if (G08_SCOPES_ENABLED) query.set("institution", session.authority.institution_id);
    return `${ROOT}/members/${accountId}${query.size ? `?${query}` : ""}`;
  }
  const listQuery = new URLSearchParams(params);
  if (G08_SCOPES_ENABLED && session.authority?.institution_id) listQuery.set("institution", session.authority.institution_id);
  const listHref = `${ROOT}/members${listQuery.size ? `?${listQuery}` : ""}`;
  const activeTab = mode === "roles" ? "roles" : "members";
  const title = mode === "roles" ? "مدیریت وابستگی‌های آموزشی" : view === "teachers" ? "مربیان مؤسسه" : view === "students" ? "قرآن‌آموزان مؤسسه" : "اعضای مؤسسه";
  const roleTabs = mode === "all" ? [{ id: "all", label: "همه اعضا" }, { id: "teachers", label: "مربیان" }, { id: "students", label: "قرآن‌آموزان" }] : [{ id: "teachers", label: "مربیان" }, { id: "students", label: "قرآن‌آموزان" }];
  const rows = result?.items || [];
  const activeCount = session.summary?.members?.active;
  return <SessionGate session={session}><main className="g08-members-page" dir="rtl">
    <PageHeader eyebrow="مدیریت مؤسسه" title={title} description={mode === "roles" ? "وابستگی مربی یا قرآن‌آموز فقط در همین مؤسسه اعمال می‌شود و نقش اصلی حساب را تغییر نمی‌دهد." : "فهرست بر پایهٔ عضویت و دسترسی جاری همین مؤسسه نمایش داده می‌شود."} actions={<Link className="g08-back-link" to={`${ROOT}/dashboard${session.query || ""}`}><ChevronLeftRounded /> بازگشت به داشبورد</Link>} />
    <TeamNavigation institutionId={session.authority?.institution_id} active={activeTab} />
    {session.summary?.members && <section className="g08-members-summary" aria-label="خلاصه عضویت‌های مؤسسه">
      <StatCard label="همه عضویت‌ها" value={numberFa(session.summary.total)} note="در همین مؤسسه؛ نه تعداد حساب‌های یکتا" icon={<GroupsOutlined />} />
      <StatCard label="عضویت فعال" value={numberFa(activeCount)} note="دسترسی جاری در این مؤسسه" icon={<PersonOutlineOutlined />} tone="success" />
      <StatCard label={view === "teachers" ? "مربی در نتیجه‌ها" : view === "students" ? "قرآن‌آموز در نتیجه‌ها" : "نتیجهٔ فهرست"} value={numberFa(result?.total || 0)} note="متناسب با فیلترهای جاری" icon={view === "students" ? <PersonOutlineOutlined /> : <SchoolOutlined />} />
      <StatCard label="عضویت تعلیق‌شده" value={numberFa(session.summary.members.suspended)} note="تعلیق فقط در این مؤسسه" icon={<PersonOffOutlined />} tone="gold" />
    </section>}
    <section className="g08-members-card" aria-label="فهرست اعضا">
      <div className="g08-member-view-tabs" role="tablist" aria-label="نوع اعضا">{roleTabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={view === tab.id} onClick={() => update({ view: tab.id === "all" ? "" : tab.id, role: "" })}>{tab.label}</button>)}</div>
      <form className="g08-member-filters" onSubmit={submit}>
        <FormField label="جست‌وجوی کد حساب" hint="برای حفظ حریم خصوصی فقط پیشوند شناسهٔ حساب جست‌وجو می‌شود." id="member-search"><input id="member-search" value={search} maxLength={36} pattern="[0-9a-fA-F-]+" onChange={(event) => setSearch(event.target.value)} placeholder="چند نویسهٔ ابتدایی کد" dir="ltr" inputMode="text" /></FormField>
        <FormField label="وضعیت عضویت" id="member-status"><select id="member-status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">همه وضعیت‌ها</option><option value="active">فعال</option><option value="suspended">متوقف</option><option value="removed">خارج‌شده</option></select></FormField>
        {view === "all" && <FormField label="نقش مؤسسه" id="member-role"><select id="member-role" value={role} onChange={(event) => setRole(event.target.value)}><option value="">همه نقش‌ها</option><option value="institution_administrator">مدیر مؤسسه</option>{G08_SCOPES_ENABLED && <><option value="teacher">مربی</option><option value="student">قرآن‌آموز</option></>}<option value="member">عضو عادی</option></select></FormField>}
        <FormField label="مرتب‌سازی" id="member-sort"><select id="member-sort" value={`${sort}:${direction}`} onChange={(event) => { const [nextSort, nextDirection] = event.target.value.split(":"); update({ sort: nextSort, direction: nextDirection }); }}><option value="joined_at:desc">تازه‌ترین عضویت</option><option value="joined_at:asc">قدیمی‌ترین عضویت</option><option value="status:asc">وضعیت عضویت</option><option value="role:asc">نقش مؤسسه</option><option value="account_id:asc">کد حساب</option></select></FormField>
        <button className="al-button" type="submit" disabled={busy}>اعمال فیلترها</button>
      </form>
      {error && <ErrorState description={error} onRetry={() => setReload((value) => value + 1)} />}
      {busy && !result && <Skeleton lines={5} label="در حال دریافت فهرست اعضا" />}
      {busy && result && <p className="g08-soft-loading" role="status">در حال به‌روزرسانی فهرست…</p>}
      {!busy && !error && rows.length === 0 && <EmptyState title="عضوی پیدا نشد" description="با فیلترهای دیگری دوباره جست‌وجو کنید." />}
      {rows.length > 0 && <>
        <div className="g08-member-table-wrap"><table className="g08-member-table"><thead><tr><th>عضو</th><th>نقش مؤسسه</th><th>وضعیت حساب</th><th>وضعیت عضویت</th><th>تاریخ پیوستن</th><th><span className="g08-visually-hidden">جزئیات</span></th></tr></thead><tbody>{rows.map((member, index) => <tr key={member.account_id}><td>عضو {numberFa((page - 1) * (result?.page_size || 25) + index + 1)}</td><td><div className="g08-role-badges">{(member.institution_roles || [member.institution_role]).map((value) => <Badge key={value} value={value} label={roleLabel[value] || "نامشخص"} />)}</div></td><td><Badge value={member.account_status} /></td><td><Badge value={member.membership_status} /></td><td>{dateFa(member.joined_at)}</td><td><Link className="g08-row-action" to={memberHref(member.account_id)}>جزئیات</Link></td></tr>)}</tbody></table></div>
        <div className="g08-member-cards" aria-label="فهرست اعضا برای نمایشگر کوچک">{rows.map((member, index) => <article className="g08-member-card" key={`mobile-${member.account_id}`}><div className="g08-member-card-title"><strong>عضو {numberFa((page - 1) * (result?.page_size || 25) + index + 1)}</strong><Badge value={member.membership_status} /></div><div className="g08-role-badges">{(member.institution_roles || [member.institution_role]).map((value) => <Badge key={value} value={value} label={roleLabel[value] || "نامشخص"} />)}</div><dl><div><dt>وضعیت حساب</dt><dd><Badge value={member.account_status} /></dd></div><div><dt>تاریخ پیوستن</dt><dd>{dateFa(member.joined_at)}</dd></div></dl><Link className="g08-row-action" to={memberHref(member.account_id)}>مشاهدهٔ جزئیات</Link></article>)}</div>
        <div className="g08-pagination"><span>{numberFa(result.total)} نتیجه</span><div><button type="button" disabled={page <= 1 || busy} onClick={() => update({ page: page - 1 }, false)}>قبلی</button><span>صفحهٔ {numberFa(page)}</span><button type="button" disabled={page * result.page_size >= result.total || busy} onClick={() => update({ page: page + 1 }, false)}>بعدی</button></div></div>
      </>}
    </section>
    {selectedMemberId && <MemberDetails accountId={selectedMemberId} onClose={() => navigate(listHref)} onUpdated={() => setReload((value) => value + 1)} />}
  </main></SessionGate>;
}

function MemberDetails({ accountId, onClose, onUpdated }) {
  const session = useAdminSession();
  const [params] = useSearchParams();
  const [member, setMember] = useState(null);
  const [error, setError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationNotice, setMutationNotice] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [reload, setReload] = useState(0);
  const mutationKeys = useRef(new Map());
  useEffect(() => {
    if (session.loading || session.error || session.forbidden || (G08_SCOPES_ENABLED && !session.authority?.institution_id)) return undefined;
    let active = true;
    (G08_SCOPES_ENABLED ? api.adminScopedMember(session.authority.institution_id, accountId) : api.adminMember(accountId))
      .then((value) => { if (active) { setMember(value); setError(""); } }).catch((failure) => { if (active) setError(safeError(failure)); });
    return () => { active = false; };
  }, [accountId, session.loading, session.error, session.forbidden, session.authority?.institution_id, reload]);
  async function mutate(intent, action, notice) {
    setMutationBusy(true); setMutationError(""); setMutationNotice("");
    try {
      await withStableIdempotency(mutationKeys, intent, action);
      const refreshed = await api.adminScopedMember(session.authority.institution_id, accountId);
      setMember(refreshed); setMutationNotice(notice); setPendingAction(null); onUpdated?.();
    } catch (failure) { setMutationError(safeError(failure)); setPendingAction(null); }
    finally { setMutationBusy(false); }
  }
  const institutionId = session.authority?.institution_id;
  const currentRoles = member?.institution_roles || [member?.institution_role];
  const nextStatus = member?.membership_status === "active" ? "suspended" : "active";
  async function confirmAction() {
    if (!pendingAction || !member) return;
    if (pendingAction.kind === "membership") return mutate(`membership:${accountId}:${member.membership_status}:${member.revision}`,
      (idempotencyKey) => api.adminSetMembership(institutionId, accountId, { status: nextStatus, expectedRevision: member.revision, reasonCode: "administrator_decision", idempotencyKey }),
      nextStatus === "suspended" ? "عضویت در این مؤسسه متوقف شد." : "عضویت در این مؤسسه دوباره فعال شد.");
    if (pendingAction.kind === "assign") return mutate(`assign:${accountId}:${pendingAction.role}`,
      (idempotencyKey) => api.adminAssignRole(institutionId, accountId, pendingAction.role, idempotencyKey), `وابستگی ${roleLabel[pendingAction.role]} در این مؤسسه ثبت شد.`);
    if (pendingAction.kind === "revoke") {
      const assignment = member.role_assignments?.find((item) => item.assignment_id === pendingAction.target);
      if (assignment) return mutate(`revoke-role:${assignment.assignment_id}:${assignment.revision}`,
        (idempotencyKey) => api.adminRevokeRole(institutionId, assignment.assignment_id, { expectedRevision: assignment.revision, reasonCode: "administrator_decision", idempotencyKey }), `وابستگی ${roleLabel[assignment.role]} لغو شد.`);
    }
  }
  const prompt = pendingAction?.kind === "membership"
    ? { title: nextStatus === "suspended" ? "توقف عضویت؟" : "فعال‌سازی دوباره عضویت؟", description: nextStatus === "suspended" ? "دسترسی این حساب فقط به همین مؤسسه متوقف می‌شود؛ وضعیت سراسری حساب تغییر نمی‌کند." : "دسترسی این حساب به همین مؤسسه دوباره فعال می‌شود.", confirmLabel: nextStatus === "suspended" ? "توقف عضویت" : "فعال‌سازی عضویت", tone: "warning" }
    : pendingAction?.kind === "assign" ? { title: `افزودن وابستگی ${roleLabel[pendingAction.role]}؟`, description: "این وابستگی فقط در محدودهٔ این مؤسسه اعمال می‌شود و نقش اصلی حساب را تغییر نمی‌دهد.", confirmLabel: "افزودن وابستگی", tone: "warning" }
      : pendingAction?.kind === "revoke" ? { title: "لغو وابستگی؟", description: "این وابستگی آموزشی در همین مؤسسه لغو می‌شود. نقش اصلی حساب و عضویت در مؤسسات دیگر تغییر نمی‌کند.", confirmLabel: "لغو وابستگی", tone: "warning" } : {};
  const closeParams = new URLSearchParams(params);
  if (G08_SCOPES_ENABLED && institutionId) closeParams.set("institution", institutionId);
  const closeTo = `${ROOT}/members${closeParams.size ? `?${closeParams}` : ""}`;
  return <>
    <DetailDrawer open title="اطلاعات عضو" onClose={onClose} actions={<><Link className="al-button al-button-secondary" to={closeTo}>بازگشت به فهرست</Link>{MUTATIONS_ENABLED && member && <button className="al-button" type="button" disabled={!canChangeMembership(member, mutationBusy)} onClick={() => setPendingAction({ kind: "membership" })}>{member.membership_status === "active" ? "توقف عضویت" : member.membership_status === "suspended" ? "فعال‌سازی دوباره" : "عضویت پایان‌یافته"}</button>}</>}>
      {error ? <ErrorState description={error} onRetry={() => setReload((value) => value + 1)} /> : member ? <div className="g08-member-detail g08-drawer-member-detail">
        <div className="g08-detail-intro"><span className="g08-member-avatar" aria-hidden="true"><PersonOutlineOutlined /></span><div><span className="g08-kicker">عضویت در همین مؤسسه</span><h2>عضو مؤسسه</h2><p>جزئیات فقط از مرجع مجاز همین مؤسسه خوانده شده است.</p></div></div>
        <dl><div><dt>نقش‌های مؤسسه</dt><dd>{currentRoles.map((value) => roleLabel[value] || "نامشخص").join("، ")}</dd></div><div><dt>وضعیت حساب</dt><dd><Badge value={member.account_status} /></dd></div><div><dt>وضعیت عضویت</dt><dd><Badge value={member.membership_status} /></dd></div><div><dt>تاریخ پیوستن</dt><dd>{dateFa(member.joined_at, "long")}</dd></div></dl>
        {MUTATIONS_ENABLED && <div className="g08-admin-actions"><h2>وابستگی‌های آموزشی</h2><p>این تغییرها فقط به مؤسسهٔ جاری مربوط‌اند؛ نقش اصلی حساب یا وابستگی او در مؤسسات دیگر عوض نمی‌شود.</p>
          {!currentRoles.includes("teacher") && member.membership_status === "active" && member.account_status === "active" && <button className="al-button al-button-secondary" type="button" disabled={mutationBusy} onClick={() => setPendingAction({ kind: "assign", role: "teacher" })}>افزودن وابستگی مربی</button>}
          {!currentRoles.includes("student") && member.membership_status === "active" && member.account_status === "active" && <button className="al-button al-button-secondary" type="button" disabled={mutationBusy} onClick={() => setPendingAction({ kind: "assign", role: "student" })}>افزودن وابستگی قرآن‌آموز</button>}
          {member.role_assignments?.map((assignment) => <button className="al-button al-button-danger" key={assignment.assignment_id} type="button" disabled={mutationBusy} onClick={() => setPendingAction({ kind: "revoke", target: assignment.assignment_id })}>لغو وابستگی {roleLabel[assignment.role]}</button>)}
          {member.membership_status === "active" && member.account_status === "active" && accountId !== session.authority.account_id && ADMIN_SUCCESSION_ENABLED && <button className="al-button al-button-danger" type="button" disabled={mutationBusy || !session.authority.appointment_revision} onClick={async () => { if (!window.confirm("مسئولیت مدیریت مؤسسه به این عضو منتقل شود؟")) return; setMutationBusy(true); setMutationError(""); try { await withStableIdempotency(mutationKeys, `succession:${accountId}:${session.authority.appointment_revision}`, (idempotencyKey) => api.adminSucceedAdministrator(institutionId, accountId, session.authority.appointment_revision, idempotencyKey)); setMutationNotice("جانشینی مدیر ثبت شد."); onClose(); } catch (failure) { setMutationError(safeError(failure)); } finally { setMutationBusy(false); } }}>انتقال مسئولیت مدیریت به این عضو</button>}
        </div>}
        {!MUTATIONS_ENABLED && <p className="g08-unavailable-note">تغییر وضعیت عضویت و وابستگی‌های آموزشی در این حالت غیرفعال است.</p>}
        {mutationError && <p role="alert" className="g08-admin-alert">{mutationError}</p>}{mutationNotice && <p role="status" className="g08-success-note">{mutationNotice}</p>}
      </div> : <Skeleton lines={5} label="در حال دریافت اطلاعات عضو" />}
    </DetailDrawer>
    <ConfirmDialog open={Boolean(pendingAction)} {...prompt} busy={mutationBusy} onConfirm={confirmAction} onCancel={() => !mutationBusy && setPendingAction(null)} />
  </>;
}

export default function InstitutionMembers() {
  const { accountId } = useParams();
  return <MembersList selectedMemberId={accountId || null} />;
}
export function InstitutionRoleManagement() {
  if (!G08_SCOPES_ENABLED) return <main className="g08-members-page" dir="rtl"><EmptyState title="این فهرست در اتصال جاری در دسترس نیست" description="نمایش وابستگی‌های مربی و قرآن‌آموز به پاسخ مؤسسه‌محور نیاز دارد." /></main>;
  return <MembersList mode="roles" />;
}

export function InstitutionInvitations() {
  const session = useAdminSession();
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const keys = useRef(new Map());
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setResult(null);
    try {
      const accountId = target.trim();
      setResult(await withStableIdempotency(keys, `invite:${session.authority.institution_id}:${accountId}`, (idempotencyKey) => api.adminCreateInvitation(session.authority.institution_id, accountId, idempotencyKey)));
    } catch (failure) { setError(safeError(failure)); }
    finally { setBusy(false); }
  }
  return <SessionGate session={session}><main className="g08-members-page" dir="rtl"><PageHeader eyebrow="مدیریت مؤسسه" title="دعوت عضو موجود" description="دعوت فقط برای حساب فعال و شناخته‌شده صادر می‌شود." actions={<Link className="g08-back-link" to={teamPath(session)}><ChevronLeftRounded /> بازگشت به اعضا</Link>} /><TeamNavigation institutionId={session.authority?.institution_id} active="invitations" />
    <section className="g08-members-card g08-invitation-card"><div className="g08-delivery-notice"><strong>ارسال پیام در این نسخه فعال نیست</strong><p>سامانه برای دعوت، پیامک یا ایمیل ارسال نمی‌کند. توکن یک‌بارنمایش را پس از ثبت فقط از راهی امن به خود صاحب حساب برسانید.</p></div>
      {MUTATIONS_ENABLED ? <form className="g08-invitation-form" onSubmit={submit}><FormField label="شناسهٔ حساب موجود" hint="برای حفظ حریم خصوصی، جست‌وجوی سراسری حساب‌ها در دسترس نیست؛ شناسه را مستقیماً از صاحب حساب بگیرید. حساب باید فعال باشد و دعوت، نقش اصلی آن را تغییر نمی‌دهد." id="invite-target"><input id="invite-target" aria-label="شناسه حساب موجود" value={target} onChange={(event) => setTarget(event.target.value)} maxLength={36} required pattern="[0-9a-fA-F-]{36}" placeholder="شناسهٔ حساب با قالب UUID" dir="ltr" autoComplete="off" /></FormField><button className="al-button" type="submit" disabled={busy || !session.authority?.institution_id}>{busy ? "در حال ثبت…" : "ایجاد دعوت"}</button></form> : <p className="g08-unavailable-note">ایجاد دعوت فقط در محیط توسعهٔ صریحاً مجاز در دسترس است.</p>}
      {error && <ErrorState description={error} />}
      {result?.invitation_token ? <div className="g08-invitation-result" role="status"><h2>دعوت آماده است</h2><p>توکن تنها همین بار نمایش داده می‌شود. آن را در نشانی صفحه یا پیام عمومی قرار ندهید.</p><Link className="g08-row-action" to={invitationAcceptancePath(session.authority.institution_id, result.invitation_id)}>باز کردن صفحهٔ پذیرش دعوت</Link><code dir="ltr">{result.invitation_token}</code></div> : result?.replayed && <p role="status" className="g08-admin-alert">دعوت قبلی ثبت شده، اما توکن یک‌بارنمایش آن قابل بازیابی نیست. توکن تازه صادر نشده است.</p>}
    </section>
  </main></SessionGate>;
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
  const [reload, setReload] = useState(0);
  const mutationKeys = useRef(new Map());
  useEffect(() => {
    if (session.loading || session.error || session.forbidden) return undefined;
    if (G08_SCOPES_ENABLED && !session.authority?.institution_id) return undefined;
    let active = true;
    const read = G08_SCOPES_ENABLED ? api.adminScopedInstitution(session.authority?.institution_id) : api.adminInstitution();
    read.then((value) => {
      if (!active) return;
      if (G08_SCOPES_ENABLED && (value?.institution_id !== session.authority.institution_id || value?.name !== session.authority.institution_name || value?.code !== session.authority.institution_code)) setError("اطلاعات مؤسسه با دسترسی جاری هم‌خوان نیست.");
      else { setInstitution(value); setName(value.name); setError(""); }
    }).catch((failure) => { if (active) setError(safeError(failure)); });
    return () => { active = false; };
  }, [session.loading, session.error, session.forbidden, session.authority, reload]);
  async function saveName(event) {
    event.preventDefault(); setSaving(true); setSaveError(""); setSaveNotice("");
    try {
      await withStableIdempotency(mutationKeys, `rename:${institution.institution_id}:${institution.revision}:${name.trim()}`, (idempotencyKey) => api.adminUpdateInstitution(institution.institution_id, { name: name.trim(), expectedRevision: institution.revision, idempotencyKey }));
      const updated = await api.adminScopedInstitution(institution.institution_id); setInstitution(updated); setName(updated.name); setEditing(false); setSaveNotice("نام مؤسسه به‌روزرسانی شد.");
    } catch (failure) { setSaveError(safeError(failure)); }
    finally { setSaving(false); }
  }
  return <SessionGate session={session}><main className="g08-members-page" dir="rtl"><PageHeader eyebrow="مدیریت مؤسسه" title="اطلاعات مؤسسه" description="مشخصات و وضعیت جاری از مرجع اصلی مؤسسه خوانده می‌شود." actions={<Link className="g08-back-link" to={`${ROOT}/dashboard${session.query || ""}`}><ChevronLeftRounded /> بازگشت به داشبورد</Link>} />
    {error ? <ErrorState description={error} onRetry={() => setReload((value) => value + 1)} /> : institution ? <section className="g08-members-card g08-institution-profile">
      <div className="g08-institution-identity"><span className="g08-institution-icon"><AccountBalanceOutlined /></span><div><span className="g08-kicker">هویت مؤسسه</span><h2>{institution.name}</h2><p>کد مؤسسه <bdi dir="ltr">{institution.code}</bdi></p></div><Badge value={institution.status} /></div>
      <dl className="g08-institution-facts"><div><dt>نام نمایشی</dt><dd>{institution.name}</dd></div><div><dt>کد مؤسسه</dt><dd><bdi dir="ltr">{institution.code}</bdi></dd></div><div><dt>وضعیت جاری</dt><dd><Badge value={institution.status} /></dd></div><div><dt>آخرین به‌روزرسانی</dt><dd>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short" }).format(new Date(institution.updated_at))}</dd></div></dl>
      {MUTATIONS_ENABLED ? <div className="g08-admin-actions"><button className="al-button al-button-secondary" type="button" onClick={() => { setEditing((current) => !current); setName(institution.name); setSaveError(""); }}>{editing ? "بستن ویرایش" : "ویرایش نام مؤسسه"}</button>{editing && <form className="g08-profile-edit" onSubmit={saveName}><FormField label="نام نمایشی مؤسسه" hint="کد و وضعیت مؤسسه در این صفحه قابل ویرایش نیست." id="institution-name"><input id="institution-name" aria-label="نام نمایشی مؤسسه" value={name} onChange={(event) => setName(event.target.value)} minLength={1} maxLength={256} required /></FormField><div className="g08-form-actions"><button className="al-button" type="submit" disabled={saving || !name.trim()}>{saving ? "در حال ذخیره…" : "ذخیرهٔ نام"}</button><button className="al-button al-button-secondary" type="button" disabled={saving} onClick={() => { setEditing(false); setName(institution.name); }}>انصراف</button></div></form>}</div> : <p className="g08-unavailable-note">ویرایش نام فقط در محیط توسعهٔ صریحاً مجاز فعال است.</p>}
      {saveError && <p role="alert" className="g08-admin-alert">{saveError}</p>}{saveNotice && <p role="status" className="g08-success-note">{saveNotice}</p>}
    </section> : <Skeleton lines={5} label="در حال دریافت اطلاعات مؤسسه" />}
  </main></SessionGate>;
}

export function InvitationAcceptance() {
  const { institutionId, invitationId } = useParams();
  const [token, setToken] = useState(""); const [loading, setLoading] = useState(true); const [authenticated, setAuthenticated] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [accepted, setAccepted] = useState(false);
  const mutationKeys = useRef(new Map());
  useEffect(() => { let active = true; api.session().then((session) => { if (active) { setAuthenticated(session?.authenticated === true); setLoading(false); } }).catch((failure) => { if (active) { setError(safeError(failure)); setLoading(false); } }); return () => { active = false; }; }, []);
  if (!MUTATIONS_ENABLED) return <main className="g08-members-page" dir="rtl"><div role="alert" className="g08-admin-alert">پذیرش دعوت فقط در مسیر HTTP مدیریت مؤسسه فعال است.</div></main>;
  if (loading) return <main className="g08-members-page" role="status">در حال بررسی نشست…</main>;
  if (!authenticated) return <main className="g08-members-page" dir="rtl"><p>برای پذیرش دعوت ابتدا وارد حساب مقصد شوید.</p><Link to={`${ROOT}/login`}>ورود</Link></main>;
  return <main className="g08-members-page" dir="rtl"><AdminNavigation institutionId={institutionId} /><section className="g08-members-card"><h1>پذیرش دعوت عضویت</h1><p>این دعوت به حساب واردشده متصل است. پذیرش، فقط عضویت عادی در مؤسسهٔ مشخص‌شده ایجاد می‌کند.</p>{accepted ? <p role="status" className="g08-success-note">دعوت پذیرفته شد. عضویت عادی مؤسسه ثبت شد.</p> : <form onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); try { await withStableIdempotency(mutationKeys, `accept:${invitationId}:${token}`, (idempotencyKey) => api.adminAcceptInvitation(institutionId, invitationId, token, idempotencyKey)); setAccepted(true); } catch (failure) { setError(safeError(failure)); } finally { setBusy(false); } }}><FormField id="invitation-token" label="توکن دعوت"><input id="invitation-token" aria-label="توکن دعوت" value={token} onChange={(event) => setToken(event.target.value)} minLength={16} maxLength={128} required autoComplete="off" /></FormField><button className="al-button" type="submit" disabled={busy}>{busy ? "در حال ثبت…" : "پذیرش دعوت"}</button></form>}{error && <p role="alert" className="g08-admin-alert">{error}</p>}</section></main>;
}
