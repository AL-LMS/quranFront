import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { DataTable, DetailDrawer, EmptyState, ErrorState, FilterBar, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import { formatIsoDatePersian } from "../../analytics/jalaliDateRange";
import "./platformEntityManagementPage.css";

const api = createGreenfield07HttpApi();
const numberFa = new Intl.NumberFormat("fa-IR");
const ROOT = typeof window !== "undefined" && window.location.pathname.startsWith("/__integration/g08-admin") ? "/__integration/g08-admin" : "/__integration/g07-auth";
const institutionStatus = { active: ["فعال", "positive"], suspended: ["معلق", "warning"], closed: ["بسته", "neutral"] };
const approvalStatus = { approved: ["تأییدشده", "positive"], pending: ["در انتظار بررسی", "warning"], rejected: ["ردشده", "danger"] };
const learningStatus = { draft: "پیش‌نویس", published: "منتشرشده", scheduled: "برنامه‌ریزی‌شده", cancelled: "لغوشده" };
const tabs = {
  institution: [["overview", "نمای کلی"], ["teachers", "مربیان"], ["courses", "دوره‌ها"], ["classes", "کلاس‌ها"]],
  teacher: [["overview", "نمای کلی"], ["institutions", "مؤسسه‌ها"], ["courses", "دوره‌ها"], ["classes", "کلاس‌ها"]],
};
const pageDefaults = { search: "", status: "", approval_state: "", sort: "created_at", direction: "desc", page: "1", page_size: "20" };

const badge = (value, dictionary) => { const [label, tone] = dictionary[value] || ["نامشخص", "neutral"]; return <StatusBadge tone={tone}>{label}</StatusBadge>; };
const safePage = (value) => String(Math.max(1, Math.min(100000, Number.parseInt(value || "1", 10) || 1)));

export default function PlatformEntityManagementPage({ entity }) {
  const isInstitution = entity === "institution";
  const [params, setParams] = useSearchParams();
  const paramsKey = params.toString();
  const current = useMemo(() => { const query = new URLSearchParams(paramsKey); return Object.fromEntries(Object.keys(pageDefaults).map((key) => [key, query.get(key) || pageDefaults[key]])); }, [paramsKey]);
  const [draftSearch, setDraftSearch] = useState(current.search);
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [detail, setDetail] = useState(null); const [detailLoading, setDetailLoading] = useState(false); const [detailError, setDetailError] = useState("");
  const [section, setSection] = useState(null); const [sectionLoading, setSectionLoading] = useState(false); const [sectionError, setSectionError] = useState("");
  const itemId = new URLSearchParams(paramsKey).get("entity"); const activeTab = new URLSearchParams(paramsKey).get("tab") || "overview";

  const updateQuery = useCallback((updates, { resetPage = true } = {}) => {
    const next = new URLSearchParams(paramsKey);
    Object.entries(updates).forEach(([key, value]) => value === undefined || value === null || value === "" ? next.delete(key) : next.set(key, String(value)));
    if (resetPage && !Object.hasOwn(updates, "page")) next.delete("page");
    setParams(next, { replace: true });
  }, [paramsKey, setParams]);

  const load = useCallback(async () => {
    const query = Object.fromEntries(Object.keys(pageDefaults).map((key) => [key, current[key]])); query.page = safePage(query.page);
    if (isInstitution) delete query.approval_state; else delete query.status;
    setLoading(true); setError("");
    try { setData(isInstitution ? await api.platformInstitutions(query) : await api.platformTeachers(query)); }
    catch (failure) { setData(null); setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [current, isInstitution]);
  useEffect(() => { setDraftSearch(current.search); }, [current.search]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const pages = Math.max(1, Number(data?.pages || 0)); if (!loading && data && Number(current.page) > pages) updateQuery({ page: String(pages) }, { resetPage: false }); }, [current.page, data, loading, updateQuery]);

  const loadDetail = useCallback(async (id) => {
    if (!id) { setDetail(null); setSection(null); return; }
    setDetailLoading(true); setDetailError("");
    try { setDetail(isInstitution ? await api.platformInstitution(id) : await api.platformTeacher(id)); }
    catch (failure) { setDetail(null); setDetailError(greenfield07ErrorMessage(failure)); }
    finally { setDetailLoading(false); }
  }, [isInstitution]);
  useEffect(() => { loadDetail(itemId); }, [itemId, loadDetail]);

  const loadSection = useCallback(async (id, tab) => {
    if (!id || tab === "overview") { setSection(null); setSectionError(""); return; }
    setSectionLoading(true); setSectionError("");
    try {
      const method = isInstitution
        ? { teachers: api.platformInstitutionTeachers, courses: api.platformInstitutionCourses, classes: api.platformInstitutionClasses }[tab]
        : { institutions: api.platformTeacherInstitutions, courses: api.platformTeacherCourses, classes: api.platformTeacherClasses }[tab];
      setSection(await method(id, { page: 1, page_size: 50 }));
    } catch (failure) { setSection(null); setSectionError(greenfield07ErrorMessage(failure)); }
    finally { setSectionLoading(false); }
  }, [isInstitution]);
  useEffect(() => { loadSection(itemId, activeTab); }, [itemId, activeTab, loadSection]);

  function selectEntity(row) { updateQuery({ entity: isInstitution ? row.id : row.account_id, tab: "overview" }, { resetPage: false }); }
  function closeDetail() { updateQuery({ entity: "", tab: "" }, { resetPage: false }); }
  function changeFilter(key, value) { updateQuery({ [key]: value, page: "1" }, { resetPage: false }); }
  function submitSearch(event) { event.preventDefault(); changeFilter("search", draftSearch.trim()); }

  const summary = data?.summary || {};
  const columns = isInstitution ? [
    { key: "name", label: "نام مؤسسه", render: (row) => <button className="platform-entity-open" type="button" onClick={() => selectEntity(row)}>{row.name}</button> },
    { key: "code", label: "کد", render: (row) => <bdi>{row.code}</bdi> },
    { key: "status", label: "وضعیت", render: (row) => badge(row.status, institutionStatus) },
    { key: "responsible_account_name", label: "مدیر مسئول", render: (row) => row.responsible_account_id ? <Link to={`${ROOT}/platform/accounts?account=${encodeURIComponent(row.responsible_account_id)}`}>{row.responsible_account_name || "نمایه حساب"}</Link> : "ثبت نشده" },
    { key: "teacher_count", label: "مربیان", render: (row) => numberFa.format(row.teacher_count || 0) },
    { key: "course_count", label: "دوره‌ها", render: (row) => numberFa.format(row.course_count || 0) },
    { key: "created_at", label: "تاریخ ایجاد", render: (row) => formatIsoDatePersian(row.created_at?.slice(0, 10)) },
  ] : [
    { key: "display_name", label: "نام مربی", render: (row) => <button className="platform-entity-open" type="button" onClick={() => selectEntity(row)}>{row.display_name || "نام ثبت نشده"}</button> },
    { key: "approval_state", label: "تأیید فعالیت آموزشی", render: (row) => badge(row.approval_state, approvalStatus) },
    { key: "independent_course_count", label: "دوره‌های مستقل", render: (row) => numberFa.format(row.independent_course_count || 0) },
    { key: "institution_affiliation_count", label: "وابستگی جاری", render: (row) => numberFa.format(row.institution_affiliation_count || 0) },
    { key: "account_status", label: "وضعیت حساب", render: (row) => badge(row.account_status, institutionStatus) },
    { key: "created_at", label: "تاریخ ایجاد", render: (row) => formatIsoDatePersian(row.created_at?.slice(0, 10)) },
  ];
  const summaryCards = isInstitution ? [
    ["مجموع مؤسسه‌ها", summary.total, <AccountBalanceOutlined />], ["فعال", summary.active, <GroupsOutlined />, "success"], ["معلق", summary.suspended, <SchoolRounded />, "gold"], ["بسته", summary.closed, <MenuBookRounded />],
  ] : [
    ["مجموع مربیان", summary.total, <SchoolRounded />], ["تأییدشده", summary.approved, <GroupsOutlined />, "success"], ["در انتظار بررسی", summary.pending, <AccountBalanceOutlined />, "gold"], ["دارای وابستگی جاری", summary.affiliated, <MenuBookRounded />],
  ];
  const title = isInstitution ? "مدیریت مؤسسه‌ها" : "مدیریت مربیان";

  return <main className="platform-entity-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title={title} description={isInstitution ? "مرور وضعیت سازمان‌ها و فعالیت آموزشی ثبت‌شده؛ این بخش فقط برای مشاهده است." : "مرور تأیید فعالیت و همکاری‌های آموزشی جاری مربیان؛ این بخش فقط برای مشاهده است."} />
    <section className="platform-entity-kpis" aria-label="خلاصه">{summaryCards.map(([label, value, icon, tone]) => <StatCard key={label} label={label} value={numberFa.format(value || 0)} icon={icon} tone={tone || "purple"} />)}</section>
    <FilterBar className="platform-entity-filters" onSubmit={submitSearch}>
      <label className="platform-entity-search">جست‌وجو<input value={draftSearch} maxLength={80} onChange={(event) => setDraftSearch(event.target.value)} placeholder={isInstitution ? "نام، کد یا شناسه مؤسسه" : "نام یا شناسه حساب مربی"} /></label>
      <label>{isInstitution ? "وضعیت مؤسسه" : "وضعیت درخواست"}<select value={isInstitution ? current.status : current.approval_state} onChange={(event) => changeFilter(isInstitution ? "status" : "approval_state", event.target.value)}><option value="">همه</option>{(isInstitution ? [["active", "فعال"], ["suspended", "معلق"], ["closed", "بسته"]] : [["approved", "تأییدشده"], ["pending", "در انتظار بررسی"], ["rejected", "ردشده"]]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>مرتب‌سازی<select value={current.sort} onChange={(event) => changeFilter("sort", event.target.value)}>{(isInstitution ? [["created_at", "تاریخ ایجاد"], ["name", "نام"], ["status", "وضعیت"], ["teachers", "تعداد مربیان"]] : [["created_at", "تاریخ ایجاد"], ["display_name", "نام"], ["approval_state", "تأیید فعالیت"]]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>ترتیب<select value={current.direction} onChange={(event) => changeFilter("direction", event.target.value)}><option value="desc">نزولی</option><option value="asc">صعودی</option></select></label>
      <button className="al-button" type="submit">جست‌وجو</button><button className="al-button al-button-secondary" type="button" onClick={() => { setDraftSearch(""); setParams(new URLSearchParams()); }}>پاک‌کردن</button>
    </FilterBar>
    <div className="platform-entity-results"><strong>{loading ? "در حال دریافت فهرست…" : `${numberFa.format(data?.total || 0)} مورد`}</strong><label>تعداد در صفحه<select aria-label="تعداد در صفحه" value={current.page_size} onChange={(event) => changeFilter("page_size", event.target.value)}><option value="10">۱۰</option><option value="20">۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label></div>
    {error ? <ErrorState title="دریافت فهرست ممکن نشد" description={error} onRetry={load} retrying={loading} /> : loading ? <Skeleton lines={7} label="در حال دریافت فهرست" /> : !data?.items?.length ? <EmptyState title="موردی پیدا نشد" description="عبارت جست‌وجو یا فیلترها را تغییر دهید." /> : <>
      <DataTable className="platform-entity-table" columns={columns} rows={data.items} rowKey={(row) => isInstitution ? row.id : row.account_id} />
      <div className="platform-entity-mobile">{data.items.map((row) => <article key={isInstitution ? row.id : row.account_id} className="platform-entity-card"><button className="platform-entity-open" type="button" onClick={() => selectEntity(row)}>{isInstitution ? row.name : row.display_name || "نام ثبت نشده"}</button>{isInstitution ? <><div>{badge(row.status,institutionStatus)}</div><small>کد: <bdi>{row.code}</bdi></small><p>مدیر مسئول: {row.responsible_account_id ? <Link to={`${ROOT}/platform/accounts?account=${encodeURIComponent(row.responsible_account_id)}`}>{row.responsible_account_name || "مشاهده حساب"}</Link> : "ثبت نشده"}</p><small>{numberFa.format(row.teacher_count || 0)} مربی · {numberFa.format(row.course_count || 0)} دوره · ایجاد: {formatIsoDatePersian(row.created_at?.slice(0,10))}</small></> : <><div>{badge(row.approval_state,approvalStatus)}</div><p>{numberFa.format(row.independent_course_count || 0)} دوره مستقل · {numberFa.format(row.institution_affiliation_count || 0)} وابستگی</p><small>حساب: {badge(row.account_status,institutionStatus)} · ایجاد: {formatIsoDatePersian(row.created_at?.slice(0,10))}</small></>}</article>)}</div>
      <nav className="platform-entity-pagination" aria-label="صفحه‌های فهرست"><button type="button" disabled={Number(current.page) <= 1} onClick={() => updateQuery({ page: String(Number(current.page)-1) }, { resetPage: false })}>صفحه قبل</button><span>صفحهٔ {numberFa.format(Number(current.page))} از {numberFa.format(Math.max(1,data.pages || 1))}</span><button type="button" disabled={Number(current.page) >= (data.pages || 1)} onClick={() => updateQuery({ page: String(Number(current.page)+1) }, { resetPage: false })}>صفحه بعد</button></nav>
    </>}
    <DetailDrawer open={Boolean(itemId)} title={isInstitution ? "جزئیات مؤسسه" : "جزئیات مربی"} onClose={closeDetail}>
      {detailLoading ? <Skeleton lines={7} /> : detailError ? <ErrorState title="جزئیات در دسترس نیست" description={detailError} onRetry={() => loadDetail(itemId)} retrying={detailLoading} /> : detail ? <div className="platform-entity-detail">
        <h3>{isInstitution ? detail.name : detail.display_name || "نام ثبت نشده"}</h3>
        <nav className="platform-entity-tabs" aria-label="بخش‌های جزئیات">{tabs[entity].map(([key,label]) => <button type="button" key={key} className={activeTab===key?"is-active":""} aria-current={activeTab===key?"page":undefined} onClick={() => updateQuery({ tab: key }, { resetPage: false })}>{label}</button>)}</nav>
        {activeTab === "overview" ? <Overview entity={entity} detail={detail} /> : sectionLoading ? <Skeleton lines={6} /> : sectionError ? <ErrorState title="دریافت ارتباط‌ها ممکن نشد" description={sectionError} onRetry={() => loadSection(itemId,activeTab)} retrying={sectionLoading} /> : <RelationshipSection entity={entity} tab={activeTab} data={section} />}
      </div> : null}
    </DetailDrawer>
  </main>;
}

function Overview({ entity, detail }) {
  const institution = entity === "institution";
  const relatedAccount = institution ? detail.responsible_account_id : detail.account_id;
  const applicationAccount = institution ? detail.application_account_id : ["teacher", "institution"].includes(detail.primary_role) ? detail.account_id : null;
  const facts = institution ? [["کد مؤسسه", detail.code], ["وضعیت", badge(detail.status,institutionStatus)], ["مدیر مسئول", detail.responsible_account_name || "ثبت نشده"], ["مربیان", numberFa.format(detail.teacher_count || 0)], ["دوره‌ها", numberFa.format(detail.course_count || 0)], ["کلاس‌ها", numberFa.format(detail.class_count || 0)], ["ثبت‌نام‌ها", numberFa.format(detail.enrollment_count || 0)], ["تاریخ ایجاد", formatIsoDatePersian(detail.created_at?.slice(0,10))]] : [["نقش اصلی", "مربی"], ["تأیید فعالیت آموزشی", badge(detail.approval_state,approvalStatus)], ["وضعیت حساب", badge(detail.account_status,institutionStatus)], ["دوره‌های مستقل", numberFa.format(detail.independent_course_count || 0)], ["کلاس‌های مستقل", numberFa.format(detail.independent_class_count || 0)], ["وابستگی جاری", numberFa.format(detail.institution_affiliation_count || 0)], ["تاریخ ایجاد", formatIsoDatePersian(detail.created_at?.slice(0,10))]];
  return <section className="platform-entity-overview"><dl>{facts.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{relatedAccount && <Link className="platform-entity-related-link" to={`${ROOT}/platform/accounts?account=${encodeURIComponent(relatedAccount)}`}>مشاهده حساب مرتبط</Link>}{applicationAccount && <Link className="platform-entity-related-link" to={`${ROOT}/platform?state=${encodeURIComponent(detail.approval_state || "all")}&application=${encodeURIComponent(applicationAccount)}`}>مشاهده درخواست مرتبط</Link>}</section>;
}

function RelationshipSection({ entity, tab, data }) {
  if (!data) return <EmptyState title="اطلاعاتی برای نمایش نیست" />;
  if (tab === "courses" && entity === "teacher") return <div className="platform-entity-course-groups"><EntityRows title="دوره‌های مستقل مربی" data={data.owned_courses} kind="courses" /><EntityRows title="دوره‌های مؤسسه‌ای با تدریس این مربی" data={data.institution_courses} kind="courses" institution /></div>;
  return <EntityRows title={tabs[entity].find(([key])=>key===tab)?.[1] || "موارد مرتبط"} data={data} kind={tab} institution={entity === "institution"} />;
}

function EntityRows({ title, data, kind, institution = false }) {
  const items = data?.items || [];
  return <section className="platform-entity-related"><h4>{title}<small>{numberFa.format(data?.total || 0)} مورد</small></h4>{!items.length ? <EmptyState title="موردی برای نمایش ثبت نشده است" /> : <DataTable columns={kind === "teachers" || kind === "institutions" ? [
    { key: "display_name", label: institution ? "مربی" : "مؤسسه", render: (row) => institution ? row.display_name || "نام ثبت نشده" : row.name },
    ...(kind === "institutions" ? [{key:"code",label:"کد",render:(row)=><bdi>{row.code}</bdi>}] : [{key:"approval_state",label:"تأیید فعالیت",render:(row)=>badge(row.approval_state,approvalStatus)}]),
  ] : kind === "classes" ? [
    {key:"title",label:"کلاس"},{key:"course_title",label:"دوره"},{key:"teaching_type",label:"نوع تدریس",render:(row)=>row.teaching_type==="independent"?"مستقل":"وابسته به مؤسسه"},{key:"assigned_teacher_name",label:"مربی",render:(row)=>row.assigned_teacher_name || "ثبت نشده"},{key:"institution_name",label:"مؤسسه",render:(row)=>row.institution_name || "مستقل"},{key:"status",label:"وضعیت",render:(row)=>learningStatus[row.status] || "نامشخص"},{key:"enrollment_count",label:"ثبت‌نام",render:(row)=>numberFa.format(row.enrollment_count || 0)},{key:"capacity",label:"ظرفیت",render:(row)=>numberFa.format(row.capacity || 0)},
  ] : [
    {key:"title",label:"دوره"},{key:"institution_name",label:"مؤسسه",render:(row)=>row.institution_name || "مستقل"},{key:"status",label:"وضعیت",render:(row)=>learningStatus[row.status] || "نامشخص"},{key:"created_at",label:"تاریخ ایجاد",render:(row)=>formatIsoDatePersian(row.created_at?.slice(0,10))},
  ]} rows={items} rowKey={(row)=>row.account_id || row.id} />}</section>;
}
