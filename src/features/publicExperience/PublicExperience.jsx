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
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import HighlightOffRounded from "@mui/icons-material/HighlightOffRounded";
import LockOutlined from "@mui/icons-material/LockOutlined";
import HelpOutlineRounded from "@mui/icons-material/HelpOutlineRounded";
import VerifiedRounded from "@mui/icons-material/VerifiedRounded";
import PersonAddAlt1Rounded from "@mui/icons-material/PersonAddAlt1Rounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import OndemandVideoRounded from "@mui/icons-material/OndemandVideoRounded";
import { publicRequest } from "./publicApi";
import { PublicLayout } from "./PublicLayout";
import { PublicCategoryIcon, PublicCourseArtwork, PublicCourseCard, PublicEmpty, PublicError, PublicLoading, PublicProfileCard, PublicProfileCourseCard, PublicReveal, PublicSectionHeading } from "./PublicComponents";
import { formatPersianDate, formatPersianNumber, formatTehranTime } from "./publicFormatting";
import { authHrefWithReturn, createPublicCourseReturn, validatePublicCourseReturn } from "../authV2/internalReturnDestination";
import "./publicExperience.css";
import { createGreenfield07HttpApi } from "../authV2/greenfield07HttpApi";
import { publicAuthRoot } from "./publicExperienceGate";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";

const AUTH_ROOT = publicAuthRoot({
  dev: import.meta.env.DEV,
  publicFlag: import.meta.env.VITE_ENABLE_PUBLIC_EXPERIENCE,
  g07Flag: import.meta.env.VITE_ENABLE_G07_HTTP_AUTH,
  g08Flag: import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP,
});
const WEEK_DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const authApi = createGreenfield07HttpApi();

function usePublicResource(path) {
  const [state, setState] = useState({ loading: true, data: null, error: false, status: null });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, data: null, error: false, status: null });
    publicRequest(path, { signal: controller.signal })
      .then((data) => setState({ loading: false, data, error: false, status: null }))
      .catch((error) => {
        if (error.name !== "AbortError") setState({ loading: false, data: null, error: true, status: error.status || null });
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
  return <PublicLayout metadata={{ indexable: !categories.loading && !categories.error && !courses.loading && !courses.error && !teachers.loading && !teachers.error && !institutions.loading && !institutions.error }}>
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
      <PublicSectionHeading eyebrow="همراهان یادگیری" title="مربیان تأییدشده" action={<Link className="public-text-action" to="/teachers">همهٔ مربیان <ArrowBackRounded /></Link>} />
      {teachers.loading ? <PublicLoading rows={2} /> : teachers.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        teachers.data.items.length ? <div className="public-profile-grid">{teachers.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind="teacher" />)}</div> : <PublicEmpty title="پروفایل عمومی مربیان در دسترس نیست." />}
    </div></section></PublicReveal>
    <PublicReveal><section className="public-section public-institutions-section" id="institutions"><div className="public-container">
      <PublicSectionHeading eyebrow="آموزشگاه‌های همراه" title="مؤسسه‌های فعال" action={<Link className="public-text-action" to="/institutions">همهٔ مؤسسه‌ها <ArrowBackRounded /></Link>} />
      {institutions.loading ? <PublicLoading rows={2} /> : institutions.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> :
        institutions.data.items.length ? <div className="public-profile-grid">{institutions.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind="institution" />)}</div> : <PublicEmpty title="مؤسسهٔ عمومی برای نمایش وجود ندارد." />}
    </div></section></PublicReveal>
    <PublicReveal><section className="public-join-cta"><span className="public-cta-ornament" aria-hidden="true">۞</span><div><span className="public-eyebrow">یادگیری را آغاز کنید</span><h2>قدم بعدی را با اطمینان بردارید</h2><p>دوره‌ها را ببینید یا برای ساخت حساب وارد مسیر شوید.</p></div><div className="public-join-actions"><Link className="public-button public-button-gold" to="/courses">کاوش دوره‌ها <ArrowBackRounded /></Link><Link className="public-button public-button-glass" to={`${AUTH_ROOT}/signup`}>ثبت‌نام</Link></div></section></PublicReveal>
  </PublicLayout>;
}

const PUBLIC_FAQ_ITEMS = [
  {
    question: "دوره‌های این فهرست چگونه نمایش داده می‌شوند؟",
    answer: "کاتالوگ فقط اطلاعات عمومی دوره‌هایی را نشان می‌دهد که انتشارشان تأیید شده و ارائه‌دهندهٔ آن‌ها واجد شرایط است. زمان‌بندی کلاس‌ها نیز از اطلاعات ثبت‌شدهٔ همان کلاس می‌آید.",
  },
  {
    question: "چطور درخواست ثبت‌نام در یک کلاس را بفرستم؟",
    answer: "با حساب فعال قرآن‌آموز وارد شوید، کلاس زمان‌بندی‌شده را در جزئیات دوره انتخاب کنید و درخواست را بفرستید. تا زمانی که مالک کلاس درخواست را نپذیرد، دسترسی به فضای آموزشی آن کلاس ایجاد نمی‌شود.",
  },
  {
    question: "پس از ثبت‌نام، دسترسی به کلاس خودکار است؟",
    answer: "خیر. درخواست ابتدا برای بررسی ظرفیت و پذیرش به مالک کلاس می‌رسد. وضعیت درخواست را از بخش درخواست‌های ثبت‌نام پیگیری کنید.",
  },
  {
    question: "آیا نمایش ظرفیت به معنی ظرفیت خالی است؟",
    answer: "خیر. صفحهٔ عمومی ظرفیت کل ثبت‌شدهٔ کلاس را نشان می‌دهد، نه تعداد جای خالی. مالک کلاس هنگام بررسی درخواست، ظرفیت فعلی را دوباره بررسی می‌کند.",
  },
  {
    question: "تفاوت ثبت‌نام مربی و مؤسسه با حساب قرآن‌آموز چیست؟",
    answer: "برای حساب قرآن‌آموز، تأیید شمارهٔ همراه حساب را فعال می‌کند. درخواست حساب مربی یا مؤسسه پس از تأیید شماره همچنان نیازمند بررسی و تأیید مدیر سامانه است.",
  },
  {
    question: "اگر رمز عبور را فراموش کنم چه کار کنم؟",
    answer: "از صفحهٔ ورود، گزینهٔ بازیابی رمز را انتخاب کنید. پاسخ سامانه دربارهٔ وجود حساب عمومی است و کد بازیابی فقط به شمارهٔ همراه تأییدشدهٔ ثبت‌شده فرستاده می‌شود.",
  },
  {
    question: "آیا اطلاعات یا فایل‌های خصوصی کلاس در صفحات عمومی دیده می‌شوند؟",
    answer: "خیر. صفحات عمومی شامل اطلاعات تأییدشدهٔ دوره و پروفایل عمومی هستند. محتوای جلسه‌ها و فایل‌های آموزشی پس از داشتن دسترسی مجاز به کلاس ارائه می‌شوند.",
  },
];

export function PublicAboutPage() {
  return <PublicLayout><div className="public-container public-page-space public-information-page">
    <header className="public-information-hero">
      <span className="public-information-icon"><AutoStoriesRounded /></span>
      <div><span className="public-eyebrow">دارالقرآن · فضای یادگیری</span><h1>یادگیری را با اطلاعات روشن آغاز کنید</h1>
        <p>دارالقرآن مسیر پیدا کردن دوره‌های عمومی، دیدن برنامهٔ کلاس‌ها و درخواست پیوستن به کلاس را در یک تجربهٔ یکپارچه فراهم می‌کند.</p></div>
      <div className="public-information-actions"><Link className="public-button" to="/courses">دیدن دوره‌های عمومی <ArrowBackRounded /></Link><Link className="public-button public-button-outline" to={`${AUTH_ROOT}/signup`}>ساخت حساب</Link></div>
    </header>
    <section className="public-information-section" aria-labelledby="public-about-process">
      <PublicSectionHeading eyebrow="یک مسیر قابل پیگیری" title="از انتخاب دوره تا فضای کلاس" id="public-about-process" />
      <div className="public-information-grid">
        <article className="public-information-card"><span><SearchRounded /></span><small>گام ۱</small><h2>دورهٔ عمومی را پیدا کنید</h2><p>جست‌وجو و دسته‌بندی، دوره‌های منتشرشدهٔ قابل مشاهده را از API عمومی نشان می‌دهد.</p></article>
        <article className="public-information-card"><span><ScheduleRounded /></span><small>گام ۲</small><h2>اطلاعات کلاس را بخوانید</h2><p>برنامه، تاریخ و ظرفیت کل ثبت‌شدهٔ کلاس را پیش از فرستادن درخواست بررسی کنید.</p></article>
        <article className="public-information-card"><span><CheckCircleRounded /></span><small>گام ۳</small><h2>درخواست را پیگیری کنید</h2><p>مالک کلاس درخواست را بررسی می‌کند؛ دسترسی آموزشی پس از پذیرش معتبر می‌شود.</p></article>
      </div>
    </section>
    <section className="public-information-section public-information-roles" aria-labelledby="public-about-roles">
      <PublicSectionHeading eyebrow="نقش‌های حساب" title="هر حساب، دسترسی متناسب با نقش خود" id="public-about-roles" />
      <div className="public-role-facts">
        <article><PersonAddAlt1Rounded /><div><h2>قرآن‌آموز</h2><p>پس از تأیید شمارهٔ همراه، می‌تواند برای کلاس‌های قابل درخواست، ثبت‌نام بفرستد.</p></div></article>
        <article><SchoolRounded /><div><h2>مربی</h2><p>ثبت‌نام مربی پس از تأیید شماره همچنان برای فعالیت آموزشی به تأیید مدیر سامانه نیاز دارد.</p></div></article>
        <article><LocationCityRounded /><div><h2>مؤسسه</h2><p>حساب مؤسسه پس از تأیید شماره و بررسی درخواست می‌تواند از امکانات مجاز مؤسسه استفاده کند.</p></div></article>
      </div>
      <p className="public-information-boundary"><VerifiedRounded /> فهرست عمومی محتوای تأییدشده را نشان می‌دهد؛ دسترسی آموزشی و اطلاعات خصوصی با مجوز حساب و کلاس کنترل می‌شود.</p>
    </section>
  </div></PublicLayout>;
}

export function PublicHelpPage() {
  return <PublicLayout><div className="public-container public-page-space public-information-page public-help-page">
    <header className="public-page-intro"><span className="public-eyebrow">راهنمای استفاده</span><h1>پرسش‌های پرتکرار</h1><p>پاسخ‌ها بر پایهٔ فرایندهای فعلی ثبت‌نام، انتشار عمومی و دسترسی به کلاس نوشته شده‌اند.</p></header>
    <div className="public-faq-list">{PUBLIC_FAQ_ITEMS.map(({ question, answer }, index) => <details className="public-faq-item" key={question} open={index === 0}>
      <summary><span><HelpOutlineRounded />{question}</span><b aria-hidden="true">+</b></summary><p>{answer}</p>
    </details>)}</div>
    <p className="public-information-boundary"><LockOutlined /> در صفحات عمومی، شمارهٔ پشتیبانی یا نشانی تماس نمایش داده نمی‌شود؛ مقصد تماس تأییدشده‌ای در اطلاعات عمومی موجود نیست.</p>
    <div className="public-help-actions"><Link className="public-button" to="/courses">بازگشت به دوره‌ها <ArrowBackRounded /></Link><Link className="public-button public-button-outline" to={`${AUTH_ROOT}/login`}>ورود به حساب</Link></div>
  </div></PublicLayout>;
}

export function PublicCourseCatalogPage({ authenticated = false }) {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get("search") || "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [retry, setRetry] = useRetryKey();
  useEffect(() => setInput(params.get("search") || ""), [params]);
  const searchTerm = params.get("search")?.trim() || "";
  const category = params.get("category") || "";
  const ownerType = params.get("provider") || "";
  const requestedOffset = Number(params.get("offset") || 0);
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0 ? requestedOffset : 0;
  const pageSize = 24;
  const query = new URLSearchParams();
  if (searchTerm) query.set("search", searchTerm);
  if (category) query.set("category", category);
  if (["teacher", "institution"].includes(ownerType)) query.set("owner_type", ownerType);
  query.set("limit", String(pageSize));
  query.set("offset", String(offset));
  query.set("retry", String(retry));
  const resource = usePublicResource(`/courses?${query}`);
  const cats = usePublicResource(`/categories?retry=${retry}`);
  function search(event) { event.preventDefault(); const next = new URLSearchParams(params); input.trim() ? next.set("search", input.trim()) : next.delete("search"); next.delete("offset"); setParams(next); }
  const hasActiveFilters = Boolean(searchTerm || category || ownerType);
  function resetFilters() { setInput(""); setParams({}); }
  function changePage(nextOffset) {
    const next = new URLSearchParams(params);
    next.set("offset", String(Math.max(0, nextOffset)));
    setParams(next);
  }
  const resetAction = (hasActiveFilters || input.trim())
    ? <button className="public-button public-button-outline" type="button" onClick={resetFilters}>پاک‌کردن فیلترها</button>
    : null;
  const content = <div className="public-container public-page-space student-discovery-page">
    <div className="public-page-intro public-catalog-header"><span className="public-eyebrow">کاتالوگ عمومی</span><h1>دوره‌ای برای مسیر شما</h1><p>دوره‌هایی را می‌بینید که انتشار عمومی آن‌ها تأیید شده است.</p></div>
    <div className="public-catalog-controls">
      <form className="public-search-bar public-catalog-search" onSubmit={search} role="search"><SearchRounded aria-hidden="true" /><input aria-label="جست‌وجوی دوره" value={input} onChange={(event) => setInput(event.target.value)} placeholder="عنوان یا موضوع دوره را جست‌وجو کنید" /><button className="public-button" type="submit">جست‌وجو</button></form>
      <div className="public-catalog-filter-toolbar">
        <button className="public-filter-toggle" type="button" aria-expanded={filtersOpen} aria-controls="public-course-filters" onClick={() => setFiltersOpen((open) => !open)}><TuneRounded /> فیلترها <ExpandMoreRounded className={filtersOpen ? "is-open" : ""} /></button>
        {resource.data && <span className="public-catalog-count" role="status">{new Intl.NumberFormat("fa-IR").format(resource.data.total)} دوره</span>}
        {(hasActiveFilters || input.trim()) && <button className="public-catalog-reset" type="button" onClick={resetFilters}>پاک‌کردن فیلترها</button>}
      </div>
      <div className={`public-catalog-filter-row${filtersOpen ? " is-open" : ""}`} id="public-course-filters">
        <label className="public-catalog-filter">دسته‌بندی <select aria-label="دسته‌بندی" value={category} disabled={cats.loading || cats.error} onChange={(event) => { const next = new URLSearchParams(params); event.target.value ? next.set("category", event.target.value) : next.delete("category"); next.delete("offset"); setParams(next); }}><option value="">همهٔ دسته‌ها</option>{!cats.loading && !cats.error && cats.data.items.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <label className="public-catalog-filter">ارائه‌دهنده <select aria-label="ارائه‌دهنده" value={ownerType} onChange={(event) => { const next = new URLSearchParams(params); event.target.value ? next.set("provider", event.target.value) : next.delete("provider"); next.delete("offset"); setParams(next); }}><option value="">همهٔ ارائه‌دهندگان</option><option value="institution">مؤسسه</option><option value="teacher">مربی مستقل</option></select></label>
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
          {resource.data.items.map((course) => <PublicCourseCard key={course.id} course={course} detailBase={authenticated ? `${AUTH_ROOT}/student/discovery/courses` : "/courses"} />)}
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
  </div>;
  return authenticated ? <div className="public-experience">{content}</div> : <PublicLayout metadata={{ indexable: Boolean(resource.data) && !resource.error }}>{content}</PublicLayout>;
}

export function PublicCourseDetailPage({ authenticated = false }) {
  const { courseId } = useParams();
  const [searchParams] = useSearchParams();
  const [retry, setRetry] = useRetryKey();
  const resource = usePublicResource(`/courses/${encodeURIComponent(courseId)}?retry=${retry}`);
  const [student, setStudent] = useState(false);
  const [authState, setAuthState] = useState("checking");
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsReady, setRequestsReady] = useState(false);
  const [requestsError, setRequestsError] = useState(false);
  const [requestState, setRequestState] = useState({});
  const [requestReasons, setRequestReasons] = useState({});
  const [requestBusy, setRequestBusy] = useState({});
  const [classIssues, setClassIssues] = useState({});
  const [confirmClassId, setConfirmClassId] = useState("");
  const selectedClassId = searchParams.get("class");
  const selectedReturn = resource.data && validatePublicCourseReturn(`/courses/${resource.data.id}?class=${encodeURIComponent(selectedClassId || "")}`);
  const selectedClass = selectedReturn ? resource.data.classes.find((item) => item.id === selectedClassId) : null;

  async function loadMyRequests() {
    setRequestsLoading(true);
    setRequestsError(false);
    try {
      const result = await authApi.studentEnrollmentRequests();
      setRequestState(Object.fromEntries(result.items.map((row) => [row.class_id, row.status])));
      setRequestReasons(Object.fromEntries(result.items.map((row) => [row.class_id, row.rejection_reason || ""]).filter(([, reason]) => reason)));
      setRequestsReady(true);
      return result.items;
    } catch {
      setRequestsReady(false);
      setRequestsError(true);
      return null;
    } finally {
      setRequestsLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    setAuthState("checking");
    setRequestsReady(false);
    authApi.profile().then(async (profile) => {
      const isStudent = profile?.primary_role === "student" && profile?.approval_state === "not_required";
      if (!active) return;
      setStudent(isStudent);
      if (!isStudent) {
        setAuthState("other");
        return;
      }
      setAuthState("student");
      setRequestsLoading(true);
      try {
        const result = await authApi.studentEnrollmentRequests();
        if (active) {
          setRequestState(Object.fromEntries(result.items.map((row) => [row.class_id, row.status])));
          setRequestReasons(Object.fromEntries(result.items.map((row) => [row.class_id, row.rejection_reason || ""]).filter(([, reason]) => reason)));
          setRequestsReady(true);
          setRequestsError(false);
        }
      } catch {
        if (active) { setRequestsReady(false); setRequestsError(true); }
      } finally { if (active) setRequestsLoading(false); }
    }).catch((error) => {
      if (active) {
        setStudent(false);
        setAuthState(error?.status === 401 ? "guest" : "error");
      }
    }).then(() => {
      if (active) setAuthState((current) => current === "checking" ? "error" : current);
    });
    return () => { active = false; };
  }, [courseId]);

  async function requestSeat(classId) {
    if (!student || !requestsReady || requestBusy[classId] || requestState[classId]) return;
    setClassIssues((current) => ({ ...current, [classId]: null }));
    setRequestBusy((current) => ({ ...current, [classId]: true }));
    try {
      const result = await authApi.requestClassEnrollment(classId);
      setRequestState((current) => ({ ...current, [classId]: result.status || "pending" }));
      setRequestReasons((current) => ({ ...current, [classId]: "" }));
      setClassIssues((current) => ({ ...current, [classId]: null }));
      setConfirmClassId("");
    } catch (error) {
      setConfirmClassId("");
      if (error?.code === "class_full") {
        setClassIssues((current) => ({ ...current, [classId]: "full" }));
      } else if (error?.status === 409) {
        try {
          const requests = await authApi.studentEnrollmentRequests();
          const existing = requests.items.find((row) => row.class_id === classId);
          if (existing) {
            setRequestState((current) => ({ ...current, [classId]: existing.status }));
            setRequestReasons((current) => ({ ...current, [classId]: existing.rejection_reason || "" }));
            setClassIssues((current) => ({ ...current, [classId]: null }));
            setConfirmClassId("");
          } else {
            setClassIssues((current) => ({ ...current, [classId]: "conflict" }));
          }
        } catch {
          setClassIssues((current) => ({ ...current, [classId]: "conflict" }));
        }
      } else if (error?.status === 404 || error?.code === "not_found") {
        setClassIssues((current) => ({ ...current, [classId]: "unavailable" }));
      } else if (error?.code === "enrollment_outcome_unknown") {
        setClassIssues((current) => ({ ...current, [classId]: "unknown" }));
      } else {
        setClassIssues((current) => ({ ...current, [classId]: "error" }));
      }
    } finally {
      setRequestBusy((current) => ({ ...current, [classId]: false }));
    }
  }

  async function reconcileEnrollment(classId) {
    const items = await loadMyRequests();
    if (!items) return;
    const existing = items.find((row) => row.class_id === classId);
    if (existing) {
      setRequestState((current) => ({ ...current, [classId]: existing.status }));
      setRequestReasons((current) => ({ ...current, [classId]: existing.rejection_reason || "" }));
      setClassIssues((current) => ({ ...current, [classId]: null }));
    } else {
      setClassIssues((current) => ({ ...current, [classId]: "confirmed-not-found" }));
    }
  }

  function enrollmentAction(item) {
    const returnTo = createPublicCourseReturn(resource.data.id, item.id);
    if (requestState[item.id]) {
      const labels = { pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" };
      const StatusIcon = { pending: ScheduleRounded, approved: CheckCircleRounded, rejected: HighlightOffRounded }[requestState[item.id]] || CheckCircleRounded;
      return <div className="public-enrollment-existing-state"><span className={`public-enrollment-status status-${requestState[item.id]}`} role="status">
        <StatusIcon />{labels[requestState[item.id]] || "درخواست ثبت‌شده"}
      </span>{requestState[item.id] === "rejected" && requestReasons[item.id] && <small className="public-enrollment-rejection-reason">دلیل رد: {requestReasons[item.id]}</small>}{requestState[item.id] === "approved" && <Link to={`${AUTH_ROOT}/student/classes/${encodeURIComponent(item.id)}`}>ورود به فضای کلاس</Link>}<Link to={`${AUTH_ROOT}/student/requests`}>پیگیری درخواست‌ها</Link></div>;
    }
    if (classIssues[item.id] === "full") return <span className="public-enrollment-status status-full" role="status">ظرفیت این کلاس تکمیل شده است</span>;
    if (classIssues[item.id] === "unavailable") return <span className="public-enrollment-status status-unavailable" role="status">این کلاس دیگر در دسترس نیست</span>;
    if (classIssues[item.id] === "unknown") return <div className="public-enrollment-recovery" role="alert"><span>نتیجهٔ درخواست مشخص نیست؛ برای جلوگیری از ثبت تکراری، ابتدا وضعیت را از سرور بررسی کنید.</span><button type="button" className="public-enrollment-reconcile" disabled={requestsLoading} onClick={() => reconcileEnrollment(item.id)}>بررسی وضعیت ثبت</button></div>;
    if (classIssues[item.id] === "conflict") return <div className="public-enrollment-recovery" role="alert"><span>ثبت درخواست تأیید نشد. ابتدا وضعیت درخواست را دوباره بررسی کنید.</span><button type="button" className="public-enrollment-reconcile" disabled={requestsLoading} onClick={() => reconcileEnrollment(item.id)}>بررسی وضعیت</button></div>;
    if (classIssues[item.id] === "confirmed-not-found") return <div className="public-enrollment-recovery" role="status"><span>درخواست قبلی در فهرست ثبت‌شده نیست؛ در صورت تمایل می‌توانید درخواست تازه‌ای ثبت کنید.</span><button type="button" className="public-button public-button-course" disabled={Boolean(requestBusy[item.id])} onClick={() => requestSeat(item.id)}>ثبت درخواست تازه <ArrowBackRounded /></button></div>;
    if (classIssues[item.id] === "error") return <span className="public-enrollment-feedback" role="alert">درخواست ثبت نشد. اتصال را بررسی کنید و وضعیت درخواست‌ها را دوباره بخوانید.</span>;
    if (student) {
      if (requestsError) return <button className="public-button public-button-outline" type="button" disabled={requestsLoading} onClick={loadMyRequests}>{requestsLoading ? "در حال بررسی…" : "بررسی دوبارهٔ درخواست‌ها"}</button>;
      return <button className="public-button public-button-course" type="button" disabled={!requestsReady || Boolean(requestBusy[item.id]) || requestsLoading} onClick={() => setConfirmClassId(item.id)}>
        درخواست ثبت‌نام<ArrowBackRounded />
      </button>;
    }
    if (authState === "checking") return <span className="public-enrollment-wait" role="status">در حال بررسی وضعیت ورود…</span>;
    if (authState === "other") return <span className="public-enrollment-feedback" role="status">ثبت درخواست برای حساب قرآن‌آموز فعال است.</span>;
    if (authState === "error") return <span className="public-enrollment-feedback" role="alert">وضعیت ورود بررسی نشد؛ برای ادامه، پس از برقراری اتصال صفحه را تازه‌سازی کنید.</span>;
    return <div className="public-enrollment-guest-actions">
      <Link className="public-button public-button-course" to={authHrefWithReturn(AUTH_ROOT, "login", returnTo)}>ورود و ادامه <ArrowBackRounded /></Link>
      <Link className="public-enrollment-signup" to={authHrefWithReturn(AUTH_ROOT, "signup", returnTo)}>ساخت حساب قرآن‌آموز</Link>
    </div>;
  }

  function selectedClassMessage() {
    if (!selectedClass) return null;
    if (authState === "checking") return `کلاس انتخابی شما: ${selectedClass.title}. در حال بررسی وضعیت ورود هستیم.`;
    if (authState === "error") return `کلاس انتخابی شما: ${selectedClass.title}. وضعیت ورود بررسی نشد؛ برای دیدن امکان ثبت درخواست، اتصال را بررسی کنید.`;
    if (authState === "other") return `کلاس انتخابی شما: ${selectedClass.title}. ثبت درخواست فقط با حساب فعال قرآن‌آموز امکان‌پذیر است.`;
    if (student && requestsError) return `کلاس انتخابی شما: ${selectedClass.title}. وضعیت درخواست قبلی دریافت نشد؛ ابتدا آن را دوباره بررسی کنید.`;
    if (student && requestsLoading) return `کلاس انتخابی شما: ${selectedClass.title}. در حال دریافت وضعیت درخواست شما هستیم.`;
    const status = requestState[selectedClass.id];
    const statusLabel = { pending: "در انتظار بررسی", approved: "پذیرفته‌شده", rejected: "ردشده" }[status];
    if (statusLabel) return `وضعیت درخواست کلاس «${selectedClass.title}»: ${statusLabel}.`;
    if (student && requestsReady) return `کلاس انتخابی شما: ${selectedClass.title}. هنوز درخواستی برای این کلاس ثبت نکرده‌اید.`;
    return `کلاس انتخابی شما: ${selectedClass.title}. پس از ورود با حساب قرآن‌آموز می‌توانید وضعیت و امکان ثبت درخواست را بررسی کنید.`;
  }

  const content = <div className="public-container public-page-space public-course-detail-page student-course-detail-page">
    {resource.loading ? <PublicLoading rows={1} /> : resource.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> : <>
      <Link className="public-back-link" to={authenticated ? `${AUTH_ROOT}/student/discovery` : "/courses"}><ArrowBackRounded /> بازگشت به دوره‌ها</Link>
      <article className="public-course-detail">
        <PublicCourseArtwork course={resource.data} />
        <div className="public-detail-copy">
          <span className="public-eyebrow">دورهٔ عمومی تأییدشده</span>
          <span className="public-detail-category">{resource.data.category}</span>
          <h1>{resource.data.title}</h1>
          <p>{resource.data.summary}</p>
          <Link className="public-owner-link" to={resource.data.owner_type === "teacher" ? `/teachers/${resource.data.owner_slug}` : `/institutions/${resource.data.owner_slug}`}>
            {resource.data.owner_type === "teacher" ? <SchoolRounded /> : <LocationCityRounded />}
            <span><small>{resource.data.owner_type === "teacher" ? "ارائه‌شده توسط مربی" : "ارائه‌شده توسط مؤسسه"}</small><b>{resource.data.owner_name}</b></span>
            <ArrowBackRounded />
          </Link>
          <div className="public-course-facts" aria-label="اطلاعات دوره">
            <div><GroupsRounded /><span><b>{formatPersianNumber(resource.data.available_class_count)}</b><small>کلاس زمان‌بندی‌شده</small></span></div>
            <div><ScheduleRounded /><span><b>{resource.data.classes.length ? "برنامهٔ کلاس موجود است" : "بدون کلاس زمان‌بندی‌شده"}</b><small>بر پایهٔ برنامهٔ ثبت‌شده</small></span></div>
          </div>
        </div>
      </article>
      <section className="public-available-classes">
        <PublicSectionHeading eyebrow="برنامه و ثبت‌نام" title="کلاس‌های زمان‌بندی‌شده" />
        {selectedClass && <p className="public-selected-class-note" role="status">{selectedClassMessage()}</p>}
        {requestsError && student && <p className="public-request-read-error" role="alert">وضعیت درخواست‌های قبلی دریافت نشد؛ برای جلوگیری از ثبت درخواست تکراری، ابتدا دوباره آن‌ها را بررسی کنید.</p>}
        {resource.data.classes.length ? <div className="public-classes-list">{resource.data.classes.map((item) => {
          const isSelected = selectedClass?.id === item.id;
          return <article className={`public-class-card${isSelected ? " is-selected" : ""}`} key={item.id} id={`public-class-${item.id}`}>
            <span className="public-class-icon" aria-hidden="true"><CalendarMonthRounded /></span>
            <div className="public-class-main">
              <div className="public-class-title-row"><h3>{item.title}</h3>{isSelected && <span className="public-class-selected-badge">انتخاب شما</span>}</div>
              <div className="public-class-dates"><span>{formatPersianDate(item.start_date)}</span><i>تا</i><span>{formatPersianDate(item.end_date)}</span></div>
              <div className="public-class-schedule">
                {item.weekly_schedule.map((slot, index) => <span className="public-schedule-chip" key={`${slot.day_of_week}-${slot.starts_at}-${index}`}>
                  <ScheduleRounded />{WEEK_DAYS[slot.day_of_week]} · {formatTehranTime(slot.starts_at)} تا {formatTehranTime(slot.ends_at)} <small>به‌وقت تهران</small>
                </span>)}
                {!item.weekly_schedule.length && <span className="public-class-no-schedule">جزئیات زمان هفتگی ثبت نشده است.</span>}
              </div>
            </div>
            <div className="public-class-action-area">
              <span className="public-class-capacity"><GroupsRounded />ظرفیت کلاس: {formatPersianNumber(item.capacity)} نفر</span>
              {enrollmentAction(item)}
            </div>
          </article>;
        })}</div> : <PublicEmpty title="کلاس زمان‌بندی‌شده‌ای برای این دوره در دسترس نیست." icon={<ScheduleRounded />}>
          زمان‌بندی تازه‌ای برای ثبت‌نام عمومی وجود ندارد.
        </PublicEmpty>}
      </section>
      <p className="public-no-enrollment"><LockOutlined /> درخواست فقط پس از بررسی ظرفیت و تأیید مالک کلاس نهایی می‌شود. تعداد ظرفیت نمایش‌داده‌شده، ظرفیت کل کلاس است.</p>
      {confirmClassId && (() => {
        const item = resource.data.classes.find((candidate) => candidate.id === confirmClassId);
        if (!item) return null;
        return <Dialog open onClose={() => { if (!requestBusy[item.id]) setConfirmClassId(""); }} aria-labelledby="public-enrollment-dialog-title" aria-describedby="public-enrollment-dialog-description" PaperProps={{ className: "public-enrollment-dialog" }}>
          <DialogTitle id="public-enrollment-dialog-title">درخواست ثبت‌نام در این کلاس؟</DialogTitle>
          <DialogContent id="public-enrollment-dialog-description">
            <p><strong>{item.title}</strong> · ظرفیت کل: {formatPersianNumber(item.capacity)} نفر</p>
            {item.weekly_schedule.length > 0 && <p>{item.weekly_schedule.map((slot, index) => <span className="public-enrollment-dialog-schedule" key={`${slot.day_of_week}-${slot.starts_at}-${index}`}>{WEEK_DAYS[slot.day_of_week]} · {formatTehranTime(slot.starts_at)} تا {formatTehranTime(slot.ends_at)} به‌وقت تهران</span>)}</p>}
            <p>با ارسال درخواست، مالک کلاس وضعیت و ظرفیت را بررسی می‌کند. تا پذیرش درخواست، محتوای کلاس در دسترس نیست.</p>
          </DialogContent>
          <DialogActions><button type="button" className="public-button public-button-outline" disabled={Boolean(requestBusy[item.id])} onClick={() => setConfirmClassId("")}>بازگشت</button><button type="button" className="public-button public-button-course" disabled={Boolean(requestBusy[item.id])} onClick={() => requestSeat(item.id)}>{requestBusy[item.id] ? "در حال ثبت…" : "ارسال درخواست"}</button></DialogActions>
        </Dialog>;
      })()}
    </>}
  </div>;
  return authenticated ? <div className="public-experience">{content}</div> : <PublicLayout metadata={{
    indexable: Boolean(resource.data) && !resource.error,
    ...(resource.data ? {
      title: `${resource.data.title} | دارالقرآن`,
      description: resource.data.public_summary || `اطلاعات عمومی دورهٔ ${resource.data.title} و کلاس‌های زمان‌بندی‌شدهٔ آن را بررسی کنید.`,
    } : {}),
  }}>{content}</PublicLayout>;
}
function PublicProfilePage({ kind }) {
  const { slug } = useParams(); const [retry, setRetry] = useRetryKey();
  const profile = usePublicResource(`/${kind}s/${encodeURIComponent(slug)}?retry=${retry}`);
  const teacher = kind === "teacher";
  return <PublicLayout metadata={{
    indexable: Boolean(profile.data) && !profile.error,
    ...(profile.data ? {
      title: `${profile.data.display_name} | ${teacher ? "مربی" : "مؤسسه"} | دارالقرآن`,
      description: profile.data.summary || profile.data.tagline || `پروفایل عمومی ${teacher ? "مربی" : "مؤسسه"} و دوره‌های تأییدشدهٔ آن را ببینید.`,
    } : {}),
  }}><div className="public-container public-page-space">
    {profile.loading ? <PublicLoading rows={1} /> : profile.error ? profile.status === 404 ? <PublicEmpty title="این صفحهٔ عمومی پیدا نشد." action={<Link className="public-button public-button-outline" to={`/${kind}s`}>بازگشت به فهرست</Link>} /> : <PublicError onRetry={() => setRetry(retry + 1)} /> : <>
      <Link className="public-back-link" to={`/${kind}s`}>بازگشت به فهرست {teacher ? "مربیان" : "مؤسسه‌ها"}</Link>
      <section className={`public-profile-hero${teacher ? " is-teacher" : " is-institution"}`}>
        <div className="public-profile-identity"><span className="public-eyebrow">{teacher ? "مربی تأییدشده" : "مؤسسهٔ فعال"}</span><h1>{profile.data.display_name}</h1>
          {profile.data.tagline && <p>{profile.data.tagline}</p>}<div className="public-profile-category"><AutoAwesomeRounded />{profile.data.category}</div>
          <a className="public-profile-courses-cta" href="#public-profile-courses">دیدن دوره‌های تأییدشده <ArrowBackRounded /></a>
        </div><span className="public-profile-hero-icon" aria-hidden="true">{teacher ? <SchoolRounded /> : <LocationCityRounded />}</span>
      </section>{profile.data.summary && <div className="public-profile-summary"><h2>درباره</h2><p>{profile.data.summary}</p></div>}
      {!teacher && <section className="public-profile-related"><PublicSectionHeading eyebrow="همراهان مؤسسه" title="مربیان تأییدشدهٔ این مؤسسه" />
        {profile.data.affiliated_teachers?.length ? <div className="public-profile-grid">{profile.data.affiliated_teachers.map((item) => <PublicProfileCard key={item.slug} profile={item} kind="teacher" />)}</div> : <PublicEmpty title="مربی عمومی تأییدشده‌ای برای نمایش وجود ندارد." />}
      </section>}
      <section id="public-profile-courses"><PublicSectionHeading eyebrow="محتوای عمومی" title="دوره‌های تأییدشده" />
        <p className="public-profile-list-note">این فهرست عمومی حداکثر ۳۶ دورهٔ تأییدشدهٔ ارائه‌دهنده را نمایش می‌دهد.</p>
        {profile.data.courses?.length ? <div className="public-profile-course-list">{profile.data.courses.map((course) => <PublicProfileCourse key={course.id} course={course} />)}</div> : <PublicEmpty title="دورهٔ عمومی فعالی برای نمایش وجود ندارد." />}
      </section>
    </>}
  </div></PublicLayout>;
}

function PublicProfileCourse({ course }) {
  const [expanded, setExpanded] = useState(false);
  const classes = course.classes || [];
  const previewLimit = 2;
  const visibleClasses = expanded ? classes : classes.slice(0, previewLimit);
  return <article className="public-profile-course">
    <PublicProfileCourseCard course={course} />
    {classes.length > 0 && <section className="public-profile-course-classes" aria-label={`کلاس‌های زمان‌بندی‌شدهٔ ${course.title}`}>
      <div className="public-profile-classes-heading"><h3>کلاس‌های زمان‌بندی‌شده</h3><Link to={`/courses/${encodeURIComponent(course.id)}`}>جزئیات کامل دوره <ArrowBackRounded /></Link></div>
      <div>{visibleClasses.map((item) => <div className="public-profile-class" key={item.id}>
        <b>{item.title}</b><span>{formatPersianDate(item.start_date)} تا {formatPersianDate(item.end_date)}</span>
        {item.weekly_schedule?.length > 0 && <small>{item.weekly_schedule.map((slot) => `${WEEK_DAYS[slot.day_of_week]} ${formatTehranTime(slot.starts_at)} تا ${formatTehranTime(slot.ends_at)}`).join(" · ")}</small>}
        <small>ظرفیت کل: {formatPersianNumber(item.capacity)} نفر</small>
      </div>)}</div>
      {classes.length > previewLimit && <button className="public-profile-classes-toggle" type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
        {expanded ? "نمایش کمتر" : `نمایش همهٔ ${formatPersianNumber(classes.length)} کلاس`}<span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>}
    </section>}
  </article>;
}

function PublicDirectoryPage({ kind }) {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get("search") || "");
  const [retry, setRetry] = useRetryKey();
  useEffect(() => setInput(params.get("search") || ""), [params]);
  const search = params.get("search")?.trim() || "";
  const category = params.get("category") || "";
  const parsedOffset = Number(params.get("offset") || 0);
  const offset = Number.isSafeInteger(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0;
  const limit = 12;
  const query = new URLSearchParams();
  if (search) query.set("search", search);
  if (category) query.set("category", category);
  query.set("limit", String(limit)); query.set("offset", String(offset)); query.set("retry", String(retry));
  const resource = usePublicResource(`/${kind}s?${query}`);
  const teacher = kind === "teacher";
  const title = teacher ? "مربیان تأییدشده" : "مؤسسه‌های فعال";
  const heading = teacher ? "همراه یادگیری خود را پیدا کنید" : "مؤسسه‌های آموزشی را بشناسید";
  const total = resource.data?.total || 0;
  const hasFilters = Boolean(search || category || input.trim());
  function submit(event) {
    event.preventDefault(); const next = new URLSearchParams(params);
    input.trim() ? next.set("search", input.trim()) : next.delete("search"); next.delete("offset"); setParams(next);
  }
  function reset() { setInput(""); setParams({}); }
  function firstPage() { const next = new URLSearchParams(params); next.delete("offset"); setParams(next); }
  function page(nextOffset) { const next = new URLSearchParams(params); next.set("offset", String(Math.max(0, nextOffset))); setParams(next); }
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + limit, total);
  return <PublicLayout metadata={{ indexable: Boolean(resource.data) && !resource.error }}><div className="public-container public-page-space public-directory-page">
    <header className="public-page-intro public-directory-intro"><span className="public-eyebrow">فهرست عمومی دارالقرآن</span><h1>{heading}</h1><p>پروفایل‌های تأییدشده و اطلاعات عمومی منتشرشده را جست‌وجو کنید.</p></header>
    <section className="public-directory-controls" aria-label={`جست‌وجوی ${title}`}>
      <form className="public-search-bar public-directory-search" onSubmit={submit} role="search"><SearchRounded aria-hidden="true" /><input aria-label={`جست‌وجو در ${title}`} value={input} onChange={(event) => setInput(event.target.value)} placeholder={teacher ? "نام، موضوع یا دسته‌بندی مربی" : "نام، موضوع یا دسته‌بندی مؤسسه"} /><button className="public-button" type="submit">جست‌وجو</button></form>
      <div className="public-directory-filter-row">
        <label className="public-catalog-filter">دسته‌بندی <select aria-label="فیلتر دسته‌بندی" value={category} disabled={resource.loading || resource.error} onChange={(event) => { const next = new URLSearchParams(params); event.target.value ? next.set("category", event.target.value) : next.delete("category"); next.delete("offset"); setParams(next); }}><option value="">همهٔ دسته‌ها</option>{resource.data?.categories?.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
        {resource.data && <span className="public-catalog-count" role="status">{formatPersianNumber(total)} {teacher ? "مربی" : "مؤسسه"}</span>}
        {hasFilters && <button className="public-catalog-reset" type="button" onClick={reset}>پاک‌کردن فیلترها</button>}
      </div>
    </section>
    {resource.loading ? <PublicLoading rows={3} /> : resource.error ? <PublicError onRetry={() => setRetry(retry + 1)} /> : resource.data.items.length ? <>
      <div className="public-profile-grid public-directory-grid">{resource.data.items.map((profile) => <PublicProfileCard key={profile.slug} profile={profile} kind={kind} showSummary />)}</div>
      {total > limit && <nav className="public-directory-pagination" aria-label={`صفحه‌بندی ${teacher ? "مربیان" : "مؤسسه‌ها"}`}><span>{formatPersianNumber(start)}–{formatPersianNumber(end)} از {formatPersianNumber(total)}</span><div>
        <button type="button" className="public-button public-button-outline" disabled={offset === 0} onClick={() => page(offset - limit)}>قبلی</button>
        <button type="button" className="public-button public-button-outline" disabled={offset + limit >= total} onClick={() => page(offset + limit)}>بعدی</button>
      </div></nav>}
    </> : <PublicEmpty title={hasFilters ? "نتیجه‌ای با این جست‌وجو پیدا نشد." : `${title} عمومی برای نمایش وجود ندارد.`} action={offset > 0
      ? <button className="public-button public-button-outline" type="button" onClick={firstPage}>بازگشت به صفحهٔ نخست</button>
      : hasFilters ? <button className="public-button public-button-outline" type="button" onClick={reset}>پاک‌کردن فیلترها</button> : null} />}
  </div></PublicLayout>;
}

export function PublicTeacherProfilePage() { return <PublicProfilePage kind="teacher" />; }
export function PublicInstitutionProfilePage() { return <PublicProfilePage kind="institution" />; }
export function PublicTeacherDirectoryPage() { return <PublicDirectoryPage kind="teacher" />; }
export function PublicInstitutionDirectoryPage() { return <PublicDirectoryPage kind="institution" />; }
