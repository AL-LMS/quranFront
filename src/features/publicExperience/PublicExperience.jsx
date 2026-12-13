import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import LocationCityRounded from "@mui/icons-material/LocationCityRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import { publicRequest } from "./publicApi";
import { PublicLayout } from "./PublicLayout";
import { PublicCourseCard, PublicEmpty, PublicError, PublicLoading, PublicProfileCard, PublicSectionHeading } from "./PublicComponents";
import "./publicExperience.css";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";

const AUTH_ROOT = import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true"
  ? "/__integration/g08-admin"
  : "";
const WEEK_DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const authApi = createGreenfield07HttpApi();

function usePublicResource(path) {
  const [state, setState] = useState({ loading: true, data: null, error: false });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, data: null, error: false });
    publicRequest(path, { signal: controller.signal })
      .then((data) => setState({ loading: false, data, error: false }))
      .catch((error) => {
        if (error.name !== "AbortError") setState({ loading: false, data: null, error: true });
      });
    return () => controller.abort();
  }, [path]);
  return state;
}

function useRetryKey() { return useState(0); }

export function PublicHomePage() {
  const [retry, setRetry] = useRetryKey();
  const categories = usePublicResource(`/categories?retry=${retry}`);
  const courses = usePublicResource(`/courses?featured=true&limit=6&retry=${retry}`);
  const teachers = usePublicResource(`/teachers?limit=4&retry=${retry}`);
  const institutions = usePublicResource(`/institutions?limit=4&retry=${retry}`);
  return <PublicLayout>
    <section className="public-hero"><div className="public-hero-inner">
      <div className="public-hero-copy"><span className="public-eyebrow public-hero-eyebrow">مسیر تازه‌ای برای یادگیری</span>
        <h1>دانش را با <em>آرامش</em><br />و معنا دنبال کنید</h1>
        <p>دوره‌های قرآنی و آموزشیِ تأییدشده، از مربیان و مؤسسه‌های معتبر؛ همه در یک فضای روشن برای یادگیری.</p>
        <div className="public-hero-actions"><Link className="public-button" to="/courses">کاوش دوره‌ها <ArrowBackRounded /></Link><Link className="public-button public-button-glass" to={`${AUTH_ROOT}/signup`}>شروع یادگیری</Link></div>
        <div className="public-hero-trust"><span><i /> محتوای عمومی تأییدشده</span><span><i /> مربیان و مؤسسه‌های فعال</span></div>
      </div>
      <div className="public-hero-visual" aria-hidden="true"><div className="public-hero-orbit orbit-one" /><div className="public-hero-orbit orbit-two" />
        <div className="public-hero-book"><AutoStoriesRounded /><b>یادگیریِ پیوسته</b><small>قدم‌به‌قدم، با همراهی مربیان تأییدشده</small></div>
        <div className="public-hero-mini mini-top"><span>✦</span><b>دوره‌های برگزیده</b></div><div className="public-hero-mini mini-bottom"><SchoolRounded /><b>جامعهٔ یادگیری</b></div>
      </div>
    </div></section>
    <section className="public-section public-categories-section"><div className="public-container">
      <PublicSectionHeading eyebrow="انتخاب مسیر" title="دسته‌بندی‌های آموزشی" action={<Link className="public-text-link" to="/courses">همهٔ دوره‌ها <ArrowBackRounded /></Link>} />
      {categories.loading ? <PublicLoading rows={3} /> : categories.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        categories.data.items.length ? <div className="public-category-list">{categories.data.items.map((category, index) => <Link key={category} to={`/courses?category=${encodeURIComponent(category)}`} className={`public-category category-${index % 4}`}><span>{String(index + 1).replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[digit])}</span><b>{category}</b><ArrowBackRounded /></Link>)}</div> : <PublicEmpty title="دسته‌بندی عمومی هنوز ثبت نشده است." />}
    </div></section>
    <section className="public-section public-featured-section"><div className="public-container">
      <PublicSectionHeading eyebrow="منتخب‌های امروز" title="دوره‌های پیشنهادی" action={<Link className="public-text-link" to="/courses">مشاهدهٔ کاتالوگ <ArrowBackRounded /></Link>} />
      {courses.loading ? <PublicLoading /> : courses.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        courses.data.items.length ? <div className="public-card-grid">{courses.data.items.map((course) => <PublicCourseCard key={course.id} course={course} />)}</div> : <PublicEmpty title="در حال حاضر دورهٔ برگزیده‌ای برای نمایش وجود ندارد." />}
    </div></section>
    <section className="public-section public-community-section" id="teachers"><div className="public-container">
      <PublicSectionHeading eyebrow="همراهان یادگیری" title="مربیان تأییدشده" />
      {teachers.loading ? <PublicLoading rows={2} /> : teachers.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        teachers.data.items.length ? <div className="public-profile-grid">{teachers.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind="teacher" />)}</div> : <PublicEmpty title="پروفایل عمومی مربیان در دسترس نیست." />}
    </div></section>
    <section className="public-section public-institutions-section" id="institutions"><div className="public-container">
      <PublicSectionHeading eyebrow="آموزشگاه‌های همراه" title="مؤسسه‌های فعال" />
      {institutions.loading ? <PublicLoading rows={2} /> : institutions.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        institutions.data.items.length ? <div className="public-profile-grid">{institutions.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind="institution" />)}</div> : <PublicEmpty title="مؤسسهٔ عمومی برای نمایش وجود ندارد." />}
    </div></section>
    <section className="public-join-cta"><div><span className="public-eyebrow">یادگیری را آغاز کنید</span><h2>برای مسیر خود آماده‌اید؟</h2><p>حساب بسازید و مسیر مناسب خود را پیدا کنید.</p></div><Link className="public-button" to={`${AUTH_ROOT}/signup`}>ثبت‌نام در دارالقرآن <ArrowBackRounded /></Link></section>
  </PublicLayout>;
}

export function PublicCourseCatalogPage() {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get("search") || "");
  const [retry, setRetry] = useRetryKey();
  useEffect(() => setInput(params.get("search") || ""), [params]);
  const category = params.get("category") || "";
  const requestedOffset = Number(params.get("offset") || 0);
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0 ? requestedOffset : 0;
  const pageSize = 24;
  const query = new URLSearchParams();
  if (input.trim()) query.set("search", input.trim());
  if (category) query.set("category", category);
  query.set("limit", String(pageSize));
  query.set("offset", String(offset));
  query.set("retry", String(retry));
  const resource = usePublicResource(`/courses?${query}`);
  const cats = usePublicResource(`/categories?retry=${retry}`);
  function search(event) { event.preventDefault(); const next = new URLSearchParams(params); input.trim() ? next.set("search", input.trim()) : next.delete("search"); next.delete("offset"); setParams(next); }
  return <PublicLayout><div className="public-container public-page-space">
    <div className="public-page-intro"><span className="public-eyebrow">کاتالوگ عمومی</span><h1>دوره‌ای برای مسیر شما</h1><p>دوره‌هایی را می‌بینید که انتشار عمومی آن‌ها تأیید شده است.</p></div>
    <form className="public-search-bar" onSubmit={search}><SearchRounded /><input aria-label="جست‌وجوی دوره" value={input} onChange={(event) => setInput(event.target.value)} placeholder="عنوان یا موضوع دوره را جست‌وجو کنید" /><button className="public-button" type="submit">جست‌وجو</button></form>
    <div className="public-filter-row"><label>دسته‌بندی <select aria-label="دسته‌بندی" value={category} onChange={(event) => { const next = new URLSearchParams(params); event.target.value ? next.set("category", event.target.value) : next.delete("category"); next.delete("offset"); setParams(next); }}><option value="">همهٔ دسته‌ها</option>{!cats.loading && !cats.error && cats.data.items.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><span>{resource.data ? `${resource.data.total} دوره` : ""}</span></div>
    {resource.loading ? <PublicLoading /> : resource.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> : resource.data.items.length ? <><div className="public-card-grid">{resource.data.items.map((course) => <PublicCourseCard key={course.id} course={course} />)}</div>{resource.data.total > pageSize && <nav className="public-pagination" aria-label="صفحه‌بندی کاتالوگ"><button type="button" className="public-button public-button-outline" disabled={offset === 0} onClick={() => { const next = new URLSearchParams(params); next.set("offset", String(Math.max(0, offset - pageSize))); setParams(next); }}>صفحهٔ قبل</button><span>{offset + 1}–{Math.min(offset + pageSize, resource.data.total)} از {resource.data.total}</span><button type="button" className="public-button public-button-outline" disabled={offset + pageSize >= resource.data.total} onClick={() => { const next = new URLSearchParams(params); next.set("offset", String(offset + pageSize)); setParams(next); }}>صفحهٔ بعد</button></nav>}</> : <PublicEmpty title="دوره‌ای پیدا نشد" icon={<AutoStoriesRounded />}
      action={<button className="public-button public-button-outline" type="button" onClick={() => { setInput(""); setParams({}); }}>پاک‌کردن فیلترها</button>}>
      عبارت جست‌وجو یا دسته‌بندی را تغییر دهید.
    </PublicEmpty>}
  </div></PublicLayout>;
}

export function PublicCourseDetailPage() {
  const { courseId } = useParams(); const [retry, setRetry] = useRetryKey();
  const resource = usePublicResource(`/courses/${encodeURIComponent(courseId)}?retry=${retry}`);
  const [student, setStudent] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [requestState, setRequestState] = useState({});
  const [requestBusy, setRequestBusy] = useState({});
  const [requestError, setRequestError] = useState("");
  useEffect(() => {
    let active = true;
    authApi.profile().then(async (profile) => {
      const isStudent = profile?.primary_role === "student" && profile?.approval_state === "not_required";
      if (!active) return;
      setStudent(isStudent);
      if (isStudent) {
        try {
          const result = await authApi.studentEnrollmentRequests();
          if (active) setRequestState(Object.fromEntries(result.items.map((row) => [row.class_id, row.status])));
        } catch { /* Public page remains usable; a protected request will return the authoritative error. */ }
      }
    }).catch(() => { if (active) setStudent(false); }).finally(() => { if (active) setAuthChecked(true); });
    return () => { active = false; };
  }, [courseId]);
  async function requestSeat(classId) {
    setRequestError("");
    setRequestBusy((current) => ({ ...current, [classId]: true }));
    try {
      const result = await authApi.requestClassEnrollment(classId);
      setRequestState((current) => ({ ...current, [classId]: result.status || "pending" }));
    } catch (error) {
      setRequestError(error?.status === 409 ? "ظرفیت این کلاس تکمیل شده یا درخواست تکراری است." : greenfield07ErrorMessage(error));
    } finally {
      setRequestBusy((current) => ({ ...current, [classId]: false }));
    }
  }
  return <PublicLayout><div className="public-container public-page-space">
    {resource.loading ? <PublicLoading rows={1} /> : resource.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> : <>
      <Link className="public-back-link" to="/courses"><ArrowBackRounded /> بازگشت به دوره‌ها</Link>
      <article className="public-course-detail"><div className="public-detail-art"><span>{resource.data.category}</span><AutoStoriesRounded /></div>
        <div className="public-detail-copy"><span className="public-eyebrow">دورهٔ عمومی تأییدشده</span><h1>{resource.data.title}</h1><p>{resource.data.summary}</p>
          <Link className="public-owner-link" to={resource.data.owner_type === "teacher" ? `/teachers/${resource.data.owner_slug}` : `/institutions/${resource.data.owner_slug}`}>
            {resource.data.owner_type === "teacher" ? <SchoolRounded /> : <LocationCityRounded />}{resource.data.owner_name}<ArrowBackRounded />
          </Link>
        </div></article>
      <section className="public-available-classes"><div className="public-section-heading"><div><span className="public-eyebrow">زمان‌های پیش رو</span><h2>کلاس‌های در دسترس</h2></div></div>
        {requestError && <p className="public-state" role="alert">{requestError}</p>}
        {resource.data.classes.length ? <div className="public-classes-list">{resource.data.classes.map((item) => <article className="public-class-card" key={item.id}><CalendarMonthRounded /><div><b>{item.title}</b><span>{item.start_date} تا {item.end_date}</span><small>{item.weekly_schedule.map((slot) => `${WEEK_DAYS[slot.day_of_week]}، ${slot.starts_at}`).join(" · ")}</small></div><span>{item.capacity} نفر ظرفیت</span>
          {requestState[item.id] ? <span className="enrollment-state">{{ pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" }[requestState[item.id]] || "درخواست ثبت‌شده"}</span>
            : student ? <button className="public-button public-button-outline" type="button" disabled={Boolean(requestBusy[item.id])} onClick={() => requestSeat(item.id)}>{requestBusy[item.id] ? "در حال ثبت…" : "درخواست ثبت‌نام"}</button>
              : authChecked ? <Link className="public-button public-button-outline" to={`${AUTH_ROOT}/login`}>ورود قرآن‌آموز</Link>
                : <span className="enrollment-state">برای درخواست ثبت‌نام وارد شوید</span>}
        </article>)}</div> : <PublicEmpty title="کلاس زمان‌بندی‌شده‌ای برای این دوره در دسترس نیست." />}
      </section>
      <p className="public-no-enrollment">درخواست ثبت‌نام پس از تأیید مالک کلاس نهایی می‌شود. پرداخت و محتوای آموزشی در این نسخه ارائه نمی‌شود.</p>
    </>}
  </div></PublicLayout>;
}

function PublicProfilePage({ kind }) {
  const { slug } = useParams(); const [retry, setRetry] = useRetryKey();
  const profile = usePublicResource(`/${kind}s/${encodeURIComponent(slug)}?retry=${retry}`);
  const courses = usePublicResource(`/courses?owner_slug=${encodeURIComponent(slug)}&limit=24&retry=${retry}`);
  const teacher = kind === "teacher";
  return <PublicLayout><div className="public-container public-page-space">
    {profile.loading ? <PublicLoading rows={1} /> : profile.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> : <>
      <Link className="public-back-link" to="/">بازگشت به خانه</Link>
      <section className="public-profile-hero"><span className="public-profile-hero-icon">{teacher ? <SchoolRounded /> : <LocationCityRounded />}</span>
        <span className="public-eyebrow">{teacher ? "مربی تأییدشده" : "مؤسسهٔ فعال"}</span><h1>{profile.data.display_name}</h1><p>{profile.data.tagline}</p><div>{profile.data.category}</div>
      </section><div className="public-profile-summary"><h2>درباره</h2><p>{profile.data.summary}</p></div>
      <section><PublicSectionHeading eyebrow="محتوای عمومی" title="دوره‌های تأییدشده" />
        {courses.loading ? <PublicLoading /> : courses.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> : courses.data.items.length ? <div className="public-card-grid">{courses.data.items.map((course) => <PublicCourseCard key={course.id} course={course} />)}</div> : <PublicEmpty title="دورهٔ عمومی فعالی برای نمایش وجود ندارد." />}
      </section>
    </>}
  </div></PublicLayout>;
}

export function PublicTeacherProfilePage() { return <PublicProfilePage kind="teacher" />; }
export function PublicInstitutionProfilePage() { return <PublicProfilePage kind="institution" />; }
