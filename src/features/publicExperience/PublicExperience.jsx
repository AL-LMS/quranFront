import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import LocationCityRounded from "@mui/icons-material/LocationCityRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import ScheduleRounded from "@mui/icons-material/ScheduleRounded";
import LibraryBooksRounded from "@mui/icons-material/LibraryBooksRounded";
import AssignmentTurnedInRounded from "@mui/icons-material/AssignmentTurnedInRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import OndemandVideoRounded from "@mui/icons-material/OndemandVideoRounded";
import { publicRequest } from "./publicApi";
import { PublicLayout } from "./PublicLayout";
import { PublicCategoryIcon, PublicCourseCard, PublicEmpty, PublicError, PublicLoading, PublicProfileCard, PublicReveal, PublicSectionHeading } from "./PublicComponents";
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
  const navigate = useNavigate();
  const [courseSearch, setCourseSearch] = useState("");
  const [retry, setRetry] = useRetryKey();
  const categories = usePublicResource(`/categories?retry=${retry}`);
  const courses = usePublicResource(`/courses?featured=true&limit=6&retry=${retry}`);
  const teachers = usePublicResource(`/teachers?limit=4&retry=${retry}`);
  const institutions = usePublicResource(`/institutions?limit=4&retry=${retry}`);
  function searchCourses(event) {
    event.preventDefault();
    const query = courseSearch.trim();
    navigate(query ? `/courses?search=${encodeURIComponent(query)}` : "/courses");
  }
  return <PublicLayout>
    <section className="public-hero"><div className="public-hero-inner">
      <div className="public-hero-copy"><span className="public-eyebrow public-hero-eyebrow">مسیر تازه‌ای برای یادگیری</span>
        <h1>راهی روشن برای<br /><em>یادگیریِ قرآن</em></h1>
        <p>دوره‌های تأییدشده را پیدا کنید، برنامهٔ کلاس‌ها را ببینید و مسیر یادگیری را با همراهی مربیان و مؤسسه‌ها آغاز کنید.</p>
        <form className="public-hero-search" onSubmit={searchCourses} role="search">
          <SearchRounded aria-hidden="true" />
          <input aria-label="جست‌وجوی دوره در صفحهٔ نخست" value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="جست‌وجو در دوره‌های عمومی" />
          <button type="submit" aria-label="جست‌وجوی دوره‌ها"><span>جست‌وجو</span><ArrowBackRounded /></button>
        </form>
        <div className="public-hero-actions"><Link className="public-button" to="/courses">مشاهدهٔ دوره‌ها <ArrowBackRounded /></Link><Link className="public-button public-button-glass" to={`${AUTH_ROOT}/signup`}>ساخت حساب</Link></div>
        <div className="public-hero-trust"><span><i /> محتوای عمومی تأییدشده</span><span><i /> انتخاب آگاهانهٔ کلاس</span></div>
      </div>
      <div className="public-hero-visual" aria-hidden="true"><div className="public-hero-orbit orbit-one" /><div className="public-hero-orbit orbit-two" />
        <svg className="public-quran-art" viewBox="0 0 560 460" role="presentation" focusable="false">
          <defs>
            <linearGradient id="quran-cover" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7669dc" /><stop offset="1" stopColor="#332b89" /></linearGradient>
            <linearGradient id="quran-pages" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffdf5" /><stop offset="1" stopColor="#e5d7b6" /></linearGradient>
            <pattern id="quran-geometry" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M18 1 23 13 35 18 23 23 18 35 13 23 1 18 13 13Z" fill="none" stroke="#d8c28c" strokeOpacity=".42" strokeWidth="1" /><circle cx="18" cy="18" r="3" fill="#d8c28c" fillOpacity=".55" /></pattern>
            <filter id="quran-shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="22" stdDeviation="17" floodColor="#151044" floodOpacity=".32" /></filter>
          </defs>
          <circle cx="280" cy="230" r="184" fill="none" stroke="#d7c58f" strokeOpacity=".38" strokeDasharray="3 9" />
          <circle cx="280" cy="230" r="152" fill="none" stroke="#fff" strokeOpacity=".18" />
          <g className="quran-art-float" filter="url(#quran-shadow)" transform="rotate(-8 280 230)">
            <path d="M140 112Q209 83 277 119v224q-68-34-137-6Z" fill="url(#quran-cover)" stroke="#d8c28c" strokeWidth="3" />
            <path d="M283 119q68-36 137-7v233q-69-28-137 6Z" fill="url(#quran-cover)" stroke="#d8c28c" strokeWidth="3" />
            <path d="M153 125Q214 103 268 133v194q-57-25-115-5Z" fill="url(#quran-pages)" />
            <path d="M292 133q54-30 115-8v197q-58-20-115 5Z" fill="url(#quran-pages)" />
            <path d="M153 125Q214 103 268 133v194q-57-25-115-5Z" fill="url(#quran-geometry)" opacity=".8" />
            <path d="M292 133q54-30 115-8v197q-58-20-115 5Z" fill="url(#quran-geometry)" opacity=".8" />
            <path d="M280 122v220" stroke="#d8c28c" strokeWidth="5" />
            <path d="M177 157q42-13 72-1M177 180q42-13 72-1M177 203q42-13 72-1M311 156q42-12 73 1M311 179q42-12 73 1M311 202q42-12 73 1" fill="none" stroke="#8c7953" strokeOpacity=".42" strokeWidth="2" />
            <path d="m280 75 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2Z" fill="#d9c18a" />
          </g>
        </svg>
        <div className="public-hero-mini mini-top"><span>✦</span><b>محتوای تأییدشده</b></div><div className="public-hero-mini mini-bottom"><SchoolRounded /><b>یادگیری همراه</b></div>
      </div>
    </div></section>
    <PublicReveal><section className="public-section public-categories-section"><div className="public-container">
      <PublicSectionHeading eyebrow="انتخاب مسیر" title="دسته‌بندی‌های آموزشی" action={<Link className="public-text-link" to="/courses">همهٔ دوره‌ها <ArrowBackRounded /></Link>} />
      {categories.loading ? <PublicLoading rows={3} /> : categories.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        categories.data.items.length ? <div className="public-category-list">{categories.data.items.map((category, index) => <Link key={category} to={`/courses?category=${encodeURIComponent(category)}`} className={`public-category category-${index % 4}`}><span><PublicCategoryIcon category={category} /></span><b>{category}</b><ArrowBackRounded /></Link>)}</div> : <PublicEmpty title="دسته‌بندی عمومی هنوز ثبت نشده است." />}
    </div></section></PublicReveal>
    <PublicReveal><section className="public-section public-featured-section"><div className="public-container">
      <PublicSectionHeading eyebrow="منتخب‌های امروز" title="دوره‌های پیشنهادی" action={<Link className="public-text-link" to="/courses">مشاهدهٔ کاتالوگ <ArrowBackRounded /></Link>} />
      {courses.loading ? <PublicLoading /> : courses.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        courses.data.items.length ? <div className="public-card-grid">{courses.data.items.map((course) => <PublicCourseCard key={course.id} course={course} />)}</div> : <PublicEmpty title="در حال حاضر دورهٔ برگزیده‌ای برای نمایش وجود ندارد." />}
    </div></section></PublicReveal>
    <PublicReveal><section className="public-section public-how-section"><div className="public-container">
      <PublicSectionHeading eyebrow="شروعی ساده و روشن" title="چطور مسیرتان را آغاز کنید؟" />
      <div className="public-how-grid">
        {[{ step: "۰۱", title: "دوره را پیدا کنید", text: "دسته‌بندی‌ها و دوره‌های عمومی را بر اساس علاقه‌تان مرور کنید.", Icon: SearchRounded }, { step: "۰۲", title: "برنامه را بررسی کنید", text: "جزئیات دوره و کلاس‌های زمان‌بندی‌شده را ببینید.", Icon: ScheduleRounded }, { step: "۰۳", title: "درخواست بفرستید", text: "برای کلاس مناسب درخواست دهید تا مالک کلاس آن را بررسی کند.", Icon: ArrowForwardRounded }].map(({ step, title, text, Icon }) => <article className="public-how-card" key={step}><span className="public-how-step">{step}</span><span className="public-how-icon"><Icon /></span><h3>{title}</h3><p>{text}</p></article>)}
      </div>
    </div></section></PublicReveal>
    <PublicReveal><section className="public-section public-capabilities-section"><div className="public-container">
      <PublicSectionHeading eyebrow="برای یادگیری پیوسته" title="همراهی در کلاس، فراتر از یک جلسه" />
      <p className="public-capabilities-intro">پس از پیوستن به کلاس، ابزارهای یادگیری متناسب با نقش شما در فضای آموزشی در دسترس‌اند.</p>
      <div className="public-capabilities-grid">
        <article className="public-capability capability-main"><span className="public-capability-icon"><LibraryBooksRounded /></span><small>کلاس و برنامه</small><h3>مسیر هر کلاس را یک‌جا دنبال کنید</h3><p>برنامهٔ جلسه‌ها و اطلاعات کلاس در فضای آموزشی شما کنار هم قرار می‌گیرند.</p><span className="public-capability-art"><CalendarMonthRounded /><i /><i /><i /></span></article>
        <article className="public-capability"><span className="public-capability-icon"><OndemandVideoRounded /></span><small>محتوای جلسه</small><h3>منابع آموزشی در دسترس</h3><p>مربی می‌تواند محتوای هر جلسه را با قرآن‌آموزان همان کلاس به‌اشتراک بگذارد.</p></article>
        <article className="public-capability"><span className="public-capability-icon"><AssignmentTurnedInRounded /></span><small>تمرین و بازخورد</small><h3>تمرین‌ها را پیگیری کنید</h3><p>تکلیف، پاسخ و بازخورد در مسیر همان کلاس ثبت می‌شوند.</p></article>
        <article className="public-capability capability-wide"><span className="public-capability-icon"><InsightsRounded /></span><small>پیشرفت یادگیری</small><h3>روند یادگیری را روشن‌تر ببینید</h3><p>حضور و نتیجه‌های منتشرشده، هر کدام در جای خود، به پیگیری بهتر مسیر کمک می‌کنند.</p><span className="public-progress-art" aria-hidden="true"><i /><i /><i /><i /><i /></span></article>
      </div>
    </div></section></PublicReveal>
    <PublicReveal><section className="public-section public-community-section" id="teachers"><div className="public-container">
      <PublicSectionHeading eyebrow="همراهان یادگیری" title="مربیان تأییدشده" />
      {teachers.loading ? <PublicLoading rows={2} /> : teachers.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        teachers.data.items.length ? <div className="public-profile-grid">{teachers.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind="teacher" />)}</div> : <PublicEmpty title="پروفایل عمومی مربیان در دسترس نیست." />}
    </div></section></PublicReveal>
    <PublicReveal><section className="public-section public-institutions-section" id="institutions"><div className="public-container">
      <PublicSectionHeading eyebrow="آموزشگاه‌های همراه" title="مؤسسه‌های فعال" />
      {institutions.loading ? <PublicLoading rows={2} /> : institutions.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        institutions.data.items.length ? <div className="public-profile-grid">{institutions.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind="institution" />)}</div> : <PublicEmpty title="مؤسسهٔ عمومی برای نمایش وجود ندارد." />}
    </div></section></PublicReveal>
    <PublicReveal><section className="public-join-cta"><span className="public-cta-ornament" aria-hidden="true">۞</span><div><span className="public-eyebrow">یادگیری را آغاز کنید</span><h2>قدم بعدی را با اطمینان بردارید</h2><p>دوره‌ها را ببینید یا برای ساخت حساب وارد مسیر شوید.</p></div><div className="public-join-actions"><Link className="public-button public-button-gold" to="/courses">کاوش دوره‌ها <ArrowBackRounded /></Link><Link className="public-button public-button-glass" to={`${AUTH_ROOT}/signup`}>ثبت‌نام</Link></div></section></PublicReveal>
  </PublicLayout>;
}

export function PublicCourseCatalogPage() {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get("search") || "");
  const [retry, setRetry] = useRetryKey();
  useEffect(() => setInput(params.get("search") || ""), [params]);
  const searchTerm = params.get("search")?.trim() || "";
  const category = params.get("category") || "";
  const requestedOffset = Number(params.get("offset") || 0);
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0 ? requestedOffset : 0;
  const pageSize = 24;
  const query = new URLSearchParams();
  if (searchTerm) query.set("search", searchTerm);
  if (category) query.set("category", category);
  query.set("limit", String(pageSize));
  query.set("offset", String(offset));
  query.set("retry", String(retry));
  const resource = usePublicResource(`/courses?${query}`);
  const cats = usePublicResource(`/categories?retry=${retry}`);
  function search(event) { event.preventDefault(); const next = new URLSearchParams(params); input.trim() ? next.set("search", input.trim()) : next.delete("search"); next.delete("offset"); setParams(next); }
  const hasActiveFilters = Boolean(searchTerm || category);
  function resetFilters() { setInput(""); setParams({}); }
  function changePage(nextOffset) {
    const next = new URLSearchParams(params);
    next.set("offset", String(Math.max(0, nextOffset)));
    setParams(next);
  }
  const resetAction = (hasActiveFilters || input.trim())
    ? <button className="public-button public-button-outline" type="button" onClick={resetFilters}>پاک‌کردن فیلترها</button>
    : null;
  return <PublicLayout><div className="public-container public-page-space">
    <div className="public-page-intro public-catalog-header"><span className="public-eyebrow">کاتالوگ عمومی</span><h1>دوره‌ای برای مسیر شما</h1><p>دوره‌هایی را می‌بینید که انتشار عمومی آن‌ها تأیید شده است.</p></div>
    <div className="public-catalog-controls">
      <form className="public-search-bar public-catalog-search" onSubmit={search} role="search"><SearchRounded aria-hidden="true" /><input aria-label="جست‌وجوی دوره" value={input} onChange={(event) => setInput(event.target.value)} placeholder="عنوان یا موضوع دوره را جست‌وجو کنید" /><button className="public-button" type="submit">جست‌وجو</button></form>
      <div className="public-catalog-filter-row">
        <label className="public-catalog-filter">دسته‌بندی <select aria-label="دسته‌بندی" value={category} disabled={cats.loading || cats.error} onChange={(event) => { const next = new URLSearchParams(params); event.target.value ? next.set("category", event.target.value) : next.delete("category"); next.delete("offset"); setParams(next); }}><option value="">همهٔ دسته‌ها</option>{!cats.loading && !cats.error && cats.data.items.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        {resource.data && <span className="public-catalog-count" role="status">{new Intl.NumberFormat("fa-IR").format(resource.data.total)} دوره</span>}
        {(hasActiveFilters || input.trim()) && <button className="public-catalog-reset" type="button" onClick={resetFilters}>پاک‌کردن فیلترها</button>}
      </div>
      {cats.error && <p className="public-catalog-filter-error" role="status">دسته‌بندی‌ها دریافت نشدند؛ می‌توانید با جست‌وجو ادامه دهید.</p>}
    </div>
    {resource.loading ? (
      <PublicLoading />
    ) : resource.error ? (
      <PublicError onRetry={() => setRetry(retry + 1)} />
    ) : resource.data.items.length ? (
      <>
        <div className="public-card-grid">
          {resource.data.items.map((course) => <PublicCourseCard key={course.id} course={course} />)}
        </div>
        {resource.data.total > pageSize && <nav className="public-pagination" aria-label="صفحه‌بندی کاتالوگ">
          <button type="button" className="public-button public-button-outline" disabled={offset === 0} onClick={() => changePage(offset - pageSize)}>صفحهٔ قبل</button>
          <span>{new Intl.NumberFormat("fa-IR").format(offset + 1)}–{new Intl.NumberFormat("fa-IR").format(Math.min(offset + pageSize, resource.data.total))} از {new Intl.NumberFormat("fa-IR").format(resource.data.total)}</span>
          <button type="button" className="public-button public-button-outline" disabled={offset + pageSize >= resource.data.total} onClick={() => changePage(offset + pageSize)}>صفحهٔ بعد</button>
        </nav>}
      </>
    ) : (
      <PublicEmpty title="دوره‌ای پیدا نشد" icon={<AutoStoriesRounded />} action={resetAction}>
        عبارت جست‌وجو یا دسته‌بندی را تغییر دهید.
      </PublicEmpty>
    )}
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
