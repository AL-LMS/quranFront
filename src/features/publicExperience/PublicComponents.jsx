import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import LocationCityRounded from "@mui/icons-material/LocationCityRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import RecordVoiceOverRounded from "@mui/icons-material/RecordVoiceOverRounded";
import HeadphonesRounded from "@mui/icons-material/HeadphonesRounded";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import GraphicEqRounded from "@mui/icons-material/GraphicEqRounded";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export function PublicSectionHeading({ eyebrow, title, action, id }) {
  return <div className="public-section-heading" id={id}>
    <div><span className="public-eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action}
  </div>;
}

const COURSE_ART_RULES = [
  { words: ["علوم", "مبانی", "اندیشه"], kind: "sciences", Icon: AutoAwesomeRounded },
  { words: ["تجوید", "روخوانی", "حفظ", "قرآن"], kind: "quran", Icon: MenuBookRounded },
  { words: ["قرائت", "تلاوت", "آوا", "صوت"], kind: "recitation", Icon: RecordVoiceOverRounded },
  { words: ["شنید", "گوش"], kind: "listening", Icon: HeadphonesRounded },
  { words: ["موسیقی", "آهنگ"], kind: "audio", Icon: GraphicEqRounded },
];

function courseArtFor(category) {
  const label = String(category || "");
  return COURSE_ART_RULES.find(({ words }) => words.some((word) => label.includes(word))) || { kind: "general", Icon: AutoStoriesRounded };
}

export function PublicCourseArtwork({ course }) {
  const { kind, Icon } = courseArtFor(course.category);
  return <div className={`public-course-art art-${kind}`} data-testid="public-course-art" data-art={kind} aria-hidden="true">
    <span>{course.category}</span>
    <svg className="public-course-art-geometry" viewBox="0 0 240 180" focusable="false">
      <circle cx="120" cy="90" r="68" />
      <circle cx="120" cy="90" r="51" />
      <path d="m120 14 12 27 28 12-28 12-12 27-12-27-28-12 28-12Z" />
      <path d="m120 86 8 4 4 8-4 8-8 4-8-4-4-8 4-8Z" />
      {kind === "quran" && <g className="art-motif art-motif-book"><path d="M53 62q32-12 62 3v60q-30-14-62-3Z" /><path d="M127 65q30-15 60-3v60q-32-11-60 3Z" /><path d="M120 66v62" /></g>}
      {kind === "sciences" && <g className="art-motif art-motif-nodes"><circle cx="75" cy="74" r="12" /><circle cx="164" cy="67" r="9" /><circle cx="157" cy="116" r="14" /><path d="m87 72 67-5m-61 16 53 28" /></g>}
      {kind === "recitation" && <g className="art-motif art-motif-wave"><path d="M45 94h22l9-21 13 43 12-31 13 19 13-27 13 38 13-25h42" /></g>}
      {kind === "listening" && <g className="art-motif art-motif-sound"><path d="M95 63a39 39 0 0 0 0 54m50-54a39 39 0 0 1 0 54M80 48a60 60 0 0 0 0 84m80-84a60 60 0 0 1 0 84" /></g>}
      {kind === "audio" && <g className="art-motif art-motif-bars">{[55, 76, 97, 118, 139, 160, 181].map((x, index) => <path key={x} d={`M${x} ${90 - [13, 26, 18, 38, 22, 30, 12][index]}v${[26, 52, 36, 76, 44, 60, 24][index]}`} />)}</g>}
    </svg>
    <Icon className="public-course-art-icon" />
    <i aria-hidden="true" />
  </div>;
}

function courseAvailability(course) {
  const count = course.available_class_count;
  if (!Number.isSafeInteger(count) || count < 0) return { text: "وضعیت کلاس‌ها اعلام نشده", state: "unknown" };
  if (count === 0) return { text: "کلاس زمان‌بندی‌شده‌ای موجود نیست", state: "unavailable" };
  return { text: `${new Intl.NumberFormat("fa-IR").format(count)} کلاس زمان‌بندی‌شده`, state: "available" };
}

export function PublicCourseCard({ course, detailBase = "/courses" }) {
  const { Icon: OwnerIcon } = course.owner_type === "institution"
    ? { Icon: LocationCityRounded }
    : course.owner_type === "teacher" ? { Icon: SchoolRounded } : { Icon: AutoStoriesRounded };
  const availability = courseAvailability(course);
  const detailHref = `${detailBase}/${encodeURIComponent(course.id)}`;
  return <article className="public-course-card">
    <PublicCourseArtwork course={course} />
    <div className="public-course-body">
      <div className="public-card-meta"><span>{course.category}</span>{course.featured && <b>پیشنهاد دارالقرآن</b>}</div>
      <h3><Link to={detailHref}>{course.title}</Link></h3>
      <p className="public-course-owner"><OwnerIcon fontSize="small" />{course.owner_name}</p>
      <div className="public-card-bottom">
        <span className={`public-course-availability is-${availability.state}`}><i aria-hidden="true" />{availability.text}</span>
        <Link className="public-course-detail-action" to={detailHref}>مشاهدهٔ جزئیات <ArrowBackRounded /></Link>
      </div>
    </div>
  </article>;
}

export function PublicProfileCourseCard({ course }) {
  const OwnerIcon = course.owner_type === "institution" ? LocationCityRounded : SchoolRounded;
  const detailHref = `/courses/${encodeURIComponent(course.id)}`;
  return <article className="public-profile-course-card">
    <PublicCourseArtwork course={course} />
    <div className="public-profile-course-copy">
      <span className="public-profile-course-category"><AutoAwesomeRounded />{course.category}</span>
      <h3><Link to={detailHref}>{course.title}</Link></h3>
      <p><OwnerIcon fontSize="small" />{course.owner_name}</p>
      <Link className="public-profile-course-link" to={detailHref}>جزئیات و برنامهٔ کامل دوره <ArrowBackRounded /></Link>
    </div>
  </article>;
}

export function PublicProfileCard({ profile, kind, showSummary = false }) {
  const isTeacher = kind === "teacher";
  const Icon = isTeacher ? SchoolRounded : LocationCityRounded;
  const path = isTeacher ? `/teachers/${profile.slug}` : `/institutions/${profile.slug}`;
  return <Link className={`public-profile-card ${isTeacher ? "profile-kind-teacher" : "profile-kind-institution"}`} to={path}>
    <span className={`public-profile-avatar ${isTeacher ? "is-teacher" : "is-institution"}`} aria-hidden="true"><i>{profile.display_name?.trim().slice(0, 1) || <Icon />}</i><Icon className="public-profile-type" /></span>
    <span className="public-profile-copy"><b>{profile.display_name}</b>{profile.tagline && <small>{profile.tagline}</small>}{showSummary && profile.summary && <span className="public-profile-card-summary">{profile.summary}</span>}{profile.category && <em><Icon />{profile.category}</em>}</span>
    <ArrowBackRounded className="public-profile-arrow" />
  </Link>;
}

export function PublicCategoryIcon({ category }) {
  const label = String(category || "");
  const rule = COURSE_ART_RULES.find(({ words }) => words.some((word) => label.includes(word)));
  const Icon = rule?.Icon || AutoAwesomeRounded;
  return <Icon aria-hidden="true" />;
}

export function PublicReveal({ children, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) { setVisible(true); return undefined; }
    let observer;
    try {
      observer = new IntersectionObserver((entries = []) => {
        if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
      observer.observe(node);
      return () => observer.disconnect();
    } catch {
      // Motion is decorative. If the browser exposes a broken observer, keep all content visible.
      setVisible(true);
      return undefined;
    }
  }, []);
  return <div ref={ref} className={`public-reveal ${className}`} data-visible={visible ? "true" : "false"}>{children}</div>;
}

export function PublicLoading({ rows = 3, label = "در حال بارگذاری" }) {
  return <div className="public-card-grid public-loading-grid" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <div className="public-skeleton" key={index} aria-hidden="true"><i /><i /><i /></div>)}
  </div>;
}

export function PublicError({ onRetry }) {
  return <div className="public-state public-state-error" role="alert">
    <strong>دریافت اطلاعات ممکن نشد</strong>
    <p>اتصال به فهرست عمومی در دسترس نیست. دوباره تلاش کنید.</p>
    <button className="public-button public-button-outline" type="button" onClick={onRetry}>تلاش دوباره</button>
  </div>;
}

export function PublicEmpty({ title, children, action, icon }) {
  return <div className="public-state public-empty-state">
    {icon && <span className="public-empty-icon" aria-hidden="true">{icon}</span>}
    <strong>{title}</strong>{children && <p>{children}</p>}{action}
  </div>;
}
