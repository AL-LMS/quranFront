import { authenticatedRootFromPathname } from "../../publicExperience/publicExperienceGate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import EventNoteRounded from "@mui/icons-material/EventNoteRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import PublicRounded from "@mui/icons-material/PublicRounded";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../../authV2/greenfield07HttpApi";
import { ConfirmDialog, DataTable, DetailDrawer, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge } from "../../../design-system/adminComponents";
import { formatIsoDatePersian } from "../../analytics/jalaliDateRange";
import "./platformCourseClassManagementPage.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";
const nf = new Intl.NumberFormat("fa-IR");
const courseStatus = { draft: ["پیش‌نویس", "neutral"], published: ["فعال آموزشی", "positive"] };
const classStatus = { draft: ["پیش‌نویس", "neutral"], scheduled: ["برنامه‌ریزی‌شده", "positive"], cancelled: ["لغوشده", "danger"] };
const publicationStatus = { not_submitted: ["ارسال نشده", "neutral"], pending: ["در انتظار بررسی", "warning"], approved: ["تأییدشده", "positive"], rejected: ["نیازمند اصلاح", "danger"], revoked: ["انتشار لغوشده", "danger"] };
const defaults = { search: "", owner_type: "", status: "", publication_status: "", sort: "created_at", direction: "desc", page: "1", page_size: "20" };
const badge = (value, map) => { const [label, tone] = map[value] || ["نامشخص", "neutral"]; return <StatusBadge tone={tone}>{label}</StatusBadge>; };
const shortId = (id) => id ? <bdi dir="ltr">{`${id.slice(0, 8)}…`}</bdi> : "—";
function CapacityIndicator({ used = 0, capacity = 0 }) {
  const total = Math.max(0, Number(capacity) || 0); const value = Math.max(0, Number(used) || 0);
  const percent = total ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return <span className="platform-capacity" aria-label={`${nf.format(value)} ثبت‌نام از ظرفیت ${nf.format(total)}`}><span>{nf.format(value)} / {nf.format(total)}</span><i aria-hidden="true"><b style={{ width: `${percent}%` }} /></i></span>;
}

export default function PlatformCourseClassManagementPage({ kind }) {
  const isCourse = kind === "courses";
  const [params, setParams] = useSearchParams();
  const key = params.toString();
  const current = useMemo(() => { const query = new URLSearchParams(key); return Object.fromEntries(Object.keys(defaults).map((field) => [field, query.get(field) || defaults[field]])); }, [key]);
  const itemId = new URLSearchParams(key).get(isCourse ? "course" : "class");
  const reviewMode = isCourse && new URLSearchParams(key).get("view") === "review";
  const [draftSearch, setDraftSearch] = useState(current.search);
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [detail, setDetail] = useState(null); const [detailLoading, setDetailLoading] = useState(false); const [detailError, setDetailError] = useState("");
  const [tab, setTab] = useState("overview"); const [advancedOpen, setAdvancedOpen] = useState(false);
  const [feedback, setFeedback] = useState(""); const [decision, setDecision] = useState(""); const [busy, setBusy] = useState(false); const [actionError, setActionError] = useState(""); const [notice, setNotice] = useState("");
  const busyRef = useRef(false); const reviewOperationRef = useRef(null);
  const updateQuery = useCallback((updates, reset = true) => { const next = new URLSearchParams(key); Object.entries(updates).forEach(([k,v]) => !v ? next.delete(k) : next.set(k,String(v))); if (reset && !Object.hasOwn(updates,"page")) next.delete("page"); setParams(next,{replace:true}); },[key,setParams]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const filters = { ...current, page: Math.max(1, Number.parseInt(current.page,10)||1), page_size: Number(current.page_size) };
      if (reviewMode && filters.sort === "created_at") filters.sort = "submitted_at";
      Object.keys(filters).forEach((field) => ["search","owner_type","status","publication_status"].includes(field) && !filters[field] && delete filters[field]);
      const result = isCourse ? (reviewMode ? await api.platformCoursePublications(filters) : await api.platformCourses(filters)) : await api.platformClasses(filters);
      setData(result);
    } catch (failure) { setData(null); setError(greenfield07ErrorMessage(failure)); }
    finally { setLoading(false); }
  }, [current,isCourse,reviewMode]);
  useEffect(() => { setDraftSearch(current.search); },[current.search]);
  useEffect(() => { load(); },[load]);
  useEffect(() => { const pages=Math.max(1,Number(data?.pages||0)); if (!loading && data && Number(current.page)>pages) updateQuery({page:String(pages)},false); },[data,loading,current.page,updateQuery]);
  const loadDetail = useCallback(async (id) => { if (!id) {setDetail(null);return;} setDetailLoading(true);setDetailError("");try {setDetail(isCourse?await (reviewMode?api.platformCoursePublication(id):api.platformCourse(id)):await api.platformClass(id));}catch(failure){setDetail(null);setDetailError(greenfield07ErrorMessage(failure));}finally{setDetailLoading(false);} },[isCourse,reviewMode]);
  useEffect(()=>{loadDetail(itemId);setTab("overview");setFeedback("");setActionError("");},[itemId,loadDetail]);
  const open = (row) => updateQuery({[isCourse?"course":"class"]:isCourse?(row.course_id||row.id):row.id},false);
  const close = () => updateQuery({[isCourse?"course":"class"]:""},false);
  const change = (field,value) => updateQuery({[field]:value,page:"1"},false);
  const submitSearch = (event) => {event.preventDefault();change("search",draftSearch.trim());};
  async function applyDecision() {
    const normalizedFeedback = feedback.trim();
    if (!decision || busyRef.current || (decision === "reject" && !normalizedFeedback)) return;
    busyRef.current = true; setBusy(true);setActionError("");setNotice("");
    try {
      const { account_id: actorId } = await api.profile();
      if (typeof actorId !== "string" || !actorId) throw new Error("شناسهٔ حساب تأیید نشد.");
      const payload = { feedback: normalizedFeedback || null };
      const signature = JSON.stringify([actorId, itemId, decision, payload]);
      if (reviewOperationRef.current?.signature !== signature) {
        reviewOperationRef.current = { signature, key: crypto.randomUUID() };
      }
      await api.reviewCoursePublication(itemId, decision, payload.feedback, reviewOperationRef.current.key);
      reviewOperationRef.current = null;
      setDecision("");setNotice("وضعیت انتشار ثبت شد.");await load();await loadDetail(itemId);
    } catch (failure) {
      if (failure?.status && failure.status < 500 && failure.status !== 409) reviewOperationRef.current = null;
      setActionError(failure?.status===409?"وضعیت دوره تغییر کرده است. وضعیت تازه بارگذاری شد؛ پیش از هر تلاش دوباره، تصمیم را بازبینی کنید.":greenfield07ErrorMessage(failure));
      await load(); await loadDetail(itemId);
    }
    finally {busyRef.current = false;setBusy(false);}
  }
  const s=data?.summary||{};
  const cards = isCourse ? (reviewMode ? [["در انتظار بررسی",s.pending,<PublicRounded/>],["تأییدشده",s.approved,<MenuBookRounded/>],["نیازمند اصلاح",s.rejected,<GroupsOutlined/>],["انتشار لغوشده",s.revoked,<EventNoteRounded/>]] : [["مجموع دوره‌ها",s.total,<MenuBookRounded/>],["پیش‌نویس",s.draft,<EventNoteRounded/>],["وضعیت آموزشی منتشرشده",s.published,<GroupsOutlined/>],["نمایش عمومی فعلی",s.publicly_visible,<PublicRounded/>]]) : [["مجموع کلاس‌ها",s.total,<EventNoteRounded/>],["برنامه‌ریزی‌شده",s.scheduled,<GroupsOutlined/>],["ظرفیت کل",s.capacity,<MenuBookRounded/>],["ثبت‌نام‌های فعال",s.enrollments,<PublicRounded/>]];
  const columns = isCourse && reviewMode ? [
    {key:"title",label:"دوره",render:(r)=><button className="platform-course-open" onClick={()=>open(r)} type="button">{r.title}</button>},
    {key:"category",label:"دسته‌بندی",render:(r)=>r.category||"ثبت نشده"},
    {key:"owner_type",label:"مالک",render:(r)=>r.owner_type==="teacher"?<Link to={`${ROOT}/platform/teachers?entity=${encodeURIComponent(r.owner_account_id)}`}>مربی: {r.teacher_name||shortId(r.owner_account_id)}</Link>:<Link to={`${ROOT}/platform/institutions?entity=${encodeURIComponent(r.institution_id)}`}>مؤسسه: {r.institution_name||shortId(r.institution_id)}</Link>},
    {key:"event_type",label:"وضعیت بررسی",render:(r)=>badge(r.event_type,publicationStatus)},
    {key:"course_status",label:"چرخهٔ آموزشی",render:(r)=>badge(r.course_status,courseStatus)},
    {key:"created_at",label:"ارسال",render:(r)=>formatIsoDatePersian(r.created_at?.slice(0,10))},
  ] : isCourse ? [
    {key:"title",label:"دوره",render:(r)=><button className="platform-course-open" onClick={()=>open(r)} type="button">{r.title}</button>},
    {key:"category",label:"دسته‌بندی",render:(r)=>r.category||"ثبت نشده"},
    {key:"owner_type",label:"مالک",render:(r)=>r.owner_type==="teacher"?<Link to={`${ROOT}/platform/teachers?entity=${encodeURIComponent(r.owner_account_id)}`}>مربی: {r.teacher_name||shortId(r.owner_account_id)}</Link>:<Link to={`${ROOT}/platform/institutions?entity=${encodeURIComponent(r.institution_id)}`}>مؤسسه: {r.institution_name||shortId(r.institution_id)}</Link>},
    {key:"status",label:"چرخهٔ آموزشی",render:(r)=>badge(r.status,courseStatus)},
    {key:"publication_status",label:"انتشار عمومی",render:(r)=>badge(r.publication_status,publicationStatus)},
    {key:"class_count",label:"کلاس‌ها",render:(r)=>nf.format(r.class_count||0)},
    {key:"created_at",label:"ایجاد",render:(r)=>formatIsoDatePersian(r.created_at?.slice(0,10))},
  ] : [
    {key:"title",label:"کلاس",render:(r)=><button className="platform-course-open" onClick={()=>open(r)} type="button">{r.title}</button>},
    {key:"course_title",label:"دوره",render:(r)=><Link to={`${ROOT}/platform/courses?course=${encodeURIComponent(r.course_id)}`}>{r.course_title}</Link>},
    {key:"institution_name",label:"مؤسسه",render:(r)=>r.institution_id?<Link to={`${ROOT}/platform/institutions?entity=${encodeURIComponent(r.institution_id)}`}>{r.institution_name||shortId(r.institution_id)}</Link>:"دورهٔ مستقل"},
    {key:"teacher_name",label:"مربی",render:(r)=>r.assigned_teacher_account_id?<Link to={`${ROOT}/platform/teachers?entity=${encodeURIComponent(r.assigned_teacher_account_id)}`}>{r.teacher_name||shortId(r.assigned_teacher_account_id)}</Link>:"تعیین نشده"},
    {key:"schedule",label:"برنامه",render:(r)=>`${formatIsoDatePersian(r.start_date)} – ${formatIsoDatePersian(r.end_date)}`},
    {key:"capacity",label:"ثبت‌نام / ظرفیت",render:(r)=><CapacityIndicator used={r.enrollment_count} capacity={r.capacity}/>},
    {key:"status",label:"وضعیت",render:(r)=>badge(r.status,classStatus)},
  ];
  const title = isCourse ? "مدیریت دوره‌ها" : "مدیریت کلاس‌ها";
  const selectedSort = reviewMode && current.sort === "created_at" ? "submitted_at" : current.sort;
  return <main className="platform-course-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title={title} description={isCourse?"مرور مالکیت، چرخهٔ آموزشی و انتشار عمومی دوره‌ها.":"مرور برنامه، ظرفیت و ثبت‌نام کلاس‌های موجود؛ عملیات این بخش فقط خواندنی است."} />
    {isCourse && <nav className="platform-course-views" aria-label="بخش‌های مدیریت دوره"><button type="button" className={!reviewMode?"active":""} onClick={()=>updateQuery({view:"directory",course:""},false)}>فهرست دوره‌ها</button><button type="button" className={reviewMode?"active":""} onClick={()=>updateQuery({view:"review",course:""},false)}>بررسی انتشار عمومی</button></nav>}
    <section className="platform-course-kpis" aria-label="خلاصه">{cards.map(([label,value,icon],index)=><StatCard key={label} label={label} value={nf.format(value||0)} icon={icon} tone={["purple","gold","success","purple"][index]} />)}</section>
    <form className="platform-course-filters" onSubmit={submitSearch}>
      <label className="platform-course-search">جست‌وجو<input maxLength={80} value={draftSearch} onChange={(e)=>setDraftSearch(e.target.value)} placeholder="عنوان، شناسه یا نام مالک" /></label>
      <button className="platform-course-filter-toggle" type="button" aria-expanded={advancedOpen} onClick={()=>setAdvancedOpen((value)=>!value)}>فیلترهای بیشتر</button>
      <div className={`platform-course-advanced ${advancedOpen?"open":""}`}>
        {isCourse && !reviewMode && <label>نوع مالکیت<select value={current.owner_type} onChange={(e)=>change("owner_type",e.target.value)}><option value="">همه</option><option value="institution">مؤسسه</option><option value="teacher">مربی مستقل</option></select></label>}
        {reviewMode ? <label>وضعیت بررسی<select value={current.publication_status||current.status} onChange={(e)=>change("status",e.target.value)}><option value="">همهٔ موارد</option><option value="pending">در انتظار بررسی</option><option value="approved">تأییدشده</option><option value="rejected">نیازمند اصلاح</option><option value="revoked">لغوشده</option></select></label> : <label>وضعیت دوره<select value={current.status} onChange={(e)=>change("status",e.target.value)}><option value="">همه</option>{(isCourse?[["draft","پیش‌نویس"],["published","فعال آموزشی"]]:[["draft","پیش‌نویس"],["scheduled","برنامه‌ریزی‌شده"],["cancelled","لغوشده"]]).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>}
        {isCourse&&!reviewMode&&<label>انتشار عمومی<select value={current.publication_status} onChange={(e)=>change("publication_status",e.target.value)}><option value="">همه</option>{Object.entries(publicationStatus).map(([v,[l]])=><option key={v} value={v}>{l}</option>)}</select></label>}
        <label>مرتب‌سازی<select value={selectedSort} onChange={(e)=>change("sort",e.target.value)}>{(reviewMode?[["submitted_at","تاریخ ارسال"],["title","عنوان"],["status","وضعیت"]]:isCourse?[["created_at","تاریخ ایجاد"],["title","عنوان"],["status","وضعیت"],["classes","تعداد کلاس"]]:[["created_at","تاریخ ایجاد"],["title","عنوان"],["start_date","شروع"],["capacity","ظرفیت"],["enrollments","ثبت‌نام"]]).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label>ترتیب<select value={current.direction} onChange={(e)=>change("direction",e.target.value)}><option value="desc">نزولی</option><option value="asc">صعودی</option></select></label>
      </div>
      <button className="al-button" type="submit">جست‌وجو</button><button className="al-button al-button-secondary" type="button" onClick={()=>{setDraftSearch("");setParams(new URLSearchParams(reviewMode?"view=review":""),{replace:true});}}>پاک‌کردن</button>
    </form>
    <div className="platform-course-results"><strong>{loading?"در حال دریافت فهرست…":`${nf.format(data?.total||0)} مورد`}</strong><label>تعداد در صفحه<select aria-label="تعداد در صفحه" value={current.page_size} onChange={(e)=>change("page_size",e.target.value)}><option value="10">۱۰</option><option value="20">۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label></div>
    {notice&&<p role="status" className="platform-course-notice">{notice}</p>}
    {error?<ErrorState title="دریافت فهرست ممکن نشد" description={error} onRetry={load} retrying={loading}/>:loading?<Skeleton lines={7}/>:!data?.items?.length?<EmptyState title="موردی پیدا نشد" description="جست‌وجو یا فیلترها را تغییر دهید."/>:<>
      <DataTable className="platform-course-table" columns={columns} rows={data.items} rowKey={(r)=>r.id||r.course_id||r.event_id}/>
      <div className="platform-course-mobile">{data.items.map((row)=><article className="platform-course-card" key={row.id||row.course_id||row.event_id}>
        <button type="button" className="platform-course-open" onClick={()=>open(row)}>{row.title}</button>
        {isCourse && reviewMode ? <><div>{badge(row.event_type,publicationStatus)} {badge(row.course_status,courseStatus)}</div><p>{row.owner_type==="teacher"?`مربی: ${row.teacher_name||"نام ثبت نشده"}`:`مؤسسه: ${row.institution_name||"نام ثبت نشده"}`}</p><small>{row.category||"دسته‌بندی ثبت نشده"} · {formatIsoDatePersian(row.created_at?.slice(0,10))}</small></> : isCourse? <><div>{badge(row.status,courseStatus)} {badge(row.publication_status,publicationStatus)}</div><p>{row.owner_type==="teacher"?`مربی: ${row.teacher_name||"نام ثبت نشده"}`:`مؤسسه: ${row.institution_name||"نام ثبت نشده"}`}</p><small>{row.category||"دسته‌بندی ثبت نشده"} · {nf.format(row.class_count||0)} کلاس · {formatIsoDatePersian(row.created_at?.slice(0,10))}</small></> : <><p>{row.course_title}</p><div>{badge(row.status,classStatus)}</div><small>{row.institution_name||"دورهٔ مستقل"} · {row.teacher_name||"مربی تعیین نشده"}</small><small>{formatIsoDatePersian(row.start_date)} – {formatIsoDatePersian(row.end_date)} · <CapacityIndicator used={row.enrollment_count} capacity={row.capacity}/></small></>}
      </article>)}</div>
      {data.pages>1&&<nav className="platform-course-pagination" aria-label="صفحه‌های فهرست"><button type="button" disabled={Number(current.page)<=1} onClick={()=>updateQuery({page:String(Number(current.page)-1)},false)}>صفحهٔ قبل</button><span>صفحهٔ {nf.format(Number(current.page))} از {nf.format(data.pages)}</span><button type="button" disabled={Number(current.page)>=data.pages} onClick={()=>updateQuery({page:String(Number(current.page)+1)},false)}>صفحهٔ بعد</button></nav>}
    </>}
    <DetailDrawer open={Boolean(itemId)} title={isCourse?"جزئیات دوره":"جزئیات کلاس"} onClose={close} actions={reviewMode&&detail&&<div className="platform-course-review-actions">{actionError&&<p role="alert">{actionError}</p>}<label>بازخورد بررسی<textarea value={feedback} onChange={(e)=>setFeedback(e.target.value)} maxLength={500} placeholder="برای رد درخواست، دلیل اصلاح را بنویسید." /></label><div>{detail.publication_status==="pending"&&<><button type="button" className="al-button al-button-secondary" disabled={busy||!feedback.trim()} onClick={()=>setDecision("reject")}>رد با بازخورد</button><button type="button" className="al-button" disabled={busy||detail.course_status!=="published"||detail.revision!==detail.publication_history?.[0]?.course_revision} onClick={()=>setDecision("approve")}>تأیید انتشار</button></>}{detail.publication_status==="approved"&&<button type="button" className="al-button al-button-secondary" disabled={busy} onClick={()=>setDecision("revoke")}>لغو انتشار عمومی</button>}</div></div>}>
      {detailLoading?<Skeleton lines={8}/>:detailError?<ErrorState title="جزئیات در دسترس نیست" description={detailError} onRetry={()=>loadDetail(itemId)} retrying={detailLoading}/>:detail?<DetailContent kind={kind} reviewMode={reviewMode} detail={detail} tab={tab} setTab={setTab}/>:null}
    </DetailDrawer>
    <ConfirmDialog open={Boolean(decision)} title={decision==="approve"?"تأیید انتشار عمومی":"ثبت تصمیم انتشار"} description={decision==="approve"?"این نسخهٔ دوره در صورت احراز شرایط مالک در کاتالوگ عمومی قابل مشاهده می‌شود.":decision==="reject"?"درخواست با بازخورد اصلاح برای مالک ثبت می‌شود.":"نمایش عمومی دوره فوراً متوقف می‌شود."} confirmLabel={decision==="approve"?"تأیید انتشار":decision==="reject"?"ثبت رد":"لغو انتشار"} busy={busy} onCancel={()=>setDecision("")} onConfirm={applyDecision} tone={decision==="revoke"?"danger":"warning"}/>
  </main>;
}

function DetailContent({kind,reviewMode,detail,tab,setTab}) {
  const isCourse=kind==="courses";
  const tabs=isCourse?[["overview","نمای کلی"],["classes","کلاس‌ها"],["history","تاریخچهٔ انتشار"]]:[["overview","نمای کلی"]];
  const ownerLink=detail.owner_type==="teacher"?`${ROOT}/platform/teachers?entity=${encodeURIComponent(detail.owner_account_id)}`:`${ROOT}/platform/institutions?entity=${encodeURIComponent(detail.institution_id)}`;
  return <div className="platform-course-detail"><h3>{isCourse?detail.title:detail.title}</h3><nav className="platform-course-tabs" aria-label="بخش‌های جزئیات">{tabs.map(([v,l])=><button type="button" className={tab===v?"active":""} key={v} onClick={()=>setTab(v)}>{l}</button>)}</nav>
    {tab==="overview"&&<dl className="platform-course-facts">{isCourse?<><Fact label="چرخهٔ آموزشی">{badge(detail.status,courseStatus)}</Fact><Fact label="انتشار عمومی">{badge(detail.publication_status,publicationStatus)}</Fact><Fact label="مالکیت">{detail.owner_type==="teacher"?"دورهٔ مستقل مربی":"دورهٔ مؤسسه"}</Fact><Fact label="مالک مرتبط"><Link to={ownerLink}>{detail.owner_type==="teacher"?detail.teacher_name||"مشاهدهٔ مربی":detail.institution_name||"مشاهدهٔ مؤسسه"}</Link></Fact><Fact label="دسته‌بندی">{detail.category||"ثبت نشده"}</Fact><Fact label="کلاس‌ها">{nf.format(detail.class_count||0)}</Fact><Fact label="ثبت‌نام‌ها">{nf.format(detail.enrollment_count||0)}</Fact><Fact label="نسخهٔ دوره">{nf.format(detail.revision)}</Fact><Fact label="تاریخ ایجاد">{formatIsoDatePersian(detail.created_at?.slice(0,10))}</Fact><Fact label="معرفی عمومی">{detail.public_summary||"ثبت نشده"}</Fact>{detail.latest_feedback&&<Fact label="آخرین بازخورد">{detail.latest_feedback}</Fact>}</>:<><Fact label="دوره"><Link to={`${ROOT}/platform/courses?course=${encodeURIComponent(detail.course_id)}`}>{detail.course_title}</Link></Fact><Fact label="مؤسسه">{detail.institution_id?<Link to={`${ROOT}/platform/institutions?entity=${encodeURIComponent(detail.institution_id)}`}>{detail.institution_name}</Link>:"دورهٔ مستقل"}</Fact><Fact label="مربی">{detail.assigned_teacher_account_id?<Link to={`${ROOT}/platform/teachers?entity=${encodeURIComponent(detail.assigned_teacher_account_id)}`}>{detail.teacher_name||shortId(detail.assigned_teacher_account_id)}</Link>:"تعیین نشده"}</Fact><Fact label="وضعیت کلاس">{badge(detail.status,classStatus)}</Fact><Fact label="وضعیت دوره">{badge(detail.course_status,courseStatus)}</Fact><Fact label="برنامه">{formatIsoDatePersian(detail.start_date)} – {formatIsoDatePersian(detail.end_date)}</Fact><Fact label="ظرفیت">{nf.format(detail.capacity)}</Fact><Fact label="ثبت‌نام فعال">{nf.format(detail.enrollment_count)}</Fact><Fact label="جلسه‌ها">{nf.format(detail.session_count||0)}</Fact><Fact label="سوابق حضور ثبت‌شده">{nf.format(detail.attendance_records||0)}</Fact><Fact label="زمان‌بندی هفتگی"><pre>{JSON.stringify(detail.weekly_schedule,null,2)}</pre></Fact></>}</dl>}
    {tab==="classes"&&<div className="platform-course-related-cards">{detail.classes?.length?detail.classes.map((item)=><article key={item.id}><strong>{item.title}</strong><span>{badge(item.status,classStatus)}</span><small>{formatIsoDatePersian(item.start_date)} – {formatIsoDatePersian(item.end_date)} · ظرفیت {nf.format(item.capacity)} · ثبت‌نام {nf.format(item.enrollment_count)}</small><Link to={`${ROOT}/platform/classes?class=${encodeURIComponent(item.id)}`}>مشاهدهٔ جزئیات کلاس</Link></article>):<EmptyState title="کلاسی ثبت نشده است"/>}</div>}
    {tab==="history"&&<div className="platform-course-related-cards">{detail.publication_history?.length?detail.publication_history.map((item)=><article key={item.id}><strong>{badge(item.event_type==="submitted"?"pending":item.event_type,publicationStatus)} · نسخه {nf.format(item.course_revision)}</strong><small>{formatIsoDatePersian(item.created_at?.slice(0,10))} · {item.category}</small>{item.feedback&&<p>{item.feedback}</p>}</article>):<EmptyState title="سابقهٔ تصمیمی ثبت نشده است" description="وضعیت تأییدشدهٔ قدیمی ممکن است پیش از ثبت تاریخچهٔ جدید ایجاد شده باشد."/>}</div>}
  </div>;
}
function Fact({label,children}) { return <div><dt>{label}</dt><dd>{children}</dd></div>; }
