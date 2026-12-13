import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import LocationCityRounded from "@mui/icons-material/LocationCityRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import RecordVoiceOverRounded from "@mui/icons-material/RecordVoiceOverRounded";
import HeadphonesRounded from "@mui/icons-material/HeadphonesRounded";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export function PublicSectionHeading({ eyebrow, title, action, id }) {
  return <div className="public-section-heading" id={id}>
    <div><span className="public-eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action}
  </div>;
}

export function PublicCourseCard({ course }) {
  const scheduledCount = Number.isFinite(Number(course.available_class_count)) ? Number(course.available_class_count) : 0;
  const OwnerIcon = course.owner_type === "institution" ? LocationCityRounded : course.owner_type === "teacher" ? SchoolRounded : AutoStoriesRounded;
  return <Link className="public-course-card" to={`/courses/${course.id}`}>
    <div className="public-course-art"><span>{course.category}</span><AutoStoriesRounded /><i aria-hidden="true" /></div>
    <div className="public-course-body">
      <div className="public-card-meta"><span>{course.category}</span>{course.featured && <b>پیشنهاد دارالقرآن</b>}</div>
      <h3>{course.title}</h3>
      <p className="public-course-owner"><OwnerIcon fontSize="small" />{course.owner_name}</p>
      <div className="public-card-bottom"><span>{scheduledCount ? `${new Intl.NumberFormat("fa-IR").format(scheduledCount)} کلاس زمان‌بندی‌شده` : "هنوز کلاسی زمان‌بندی نشده"}</span><ArrowBackRounded /></div>
    </div>
  </Link>;
}

export function PublicProfileCard({ profile, kind }) {
  const isTeacher = kind === "teacher";
  const Icon = isTeacher ? SchoolRounded : LocationCityRounded;
  const path = isTeacher ? `/teachers/${profile.slug}` : `/institutions/${profile.slug}`;
  return <Link className="public-profile-card" to={path}>
    <span className={`public-profile-avatar ${isTeacher ? "is-teacher" : "is-institution"}`} aria-hidden="true"><i>{profile.display_name?.trim().slice(0, 1) || <Icon />}</i><Icon className="public-profile-type" /></span>
    <span className="public-profile-copy"><b>{profile.display_name}</b>{profile.tagline && <small>{profile.tagline}</small>}{profile.category && <em>{profile.category}</em>}</span>
    <ArrowBackRounded className="public-profile-arrow" />
  </Link>;
}

const CATEGORY_ICON_RULES = [
  { words: ["علوم", "مبانی", "اندیشه"], Icon: AutoAwesomeRounded },
  { words: ["تجوید", "روخوانی", "قرائت", "حفظ", "قرآن"], Icon: MenuBookRounded },
  { words: ["صوت", "تلاوت", "آوا", "خواندن"], Icon: RecordVoiceOverRounded },
  { words: ["شنید", "گوش"], Icon: HeadphonesRounded },
];

export function PublicCategoryIcon({ category }) {
  const label = String(category || "");
  const rule = CATEGORY_ICON_RULES.find(({ words }) => words.some((word) => label.includes(word)));
  const Icon = rule?.Icon || AutoAwesomeRounded;
  return <Icon aria-hidden="true" />;
}

export function PublicReveal({ children, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) { setVisible(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    observer.observe(node);
    return () => observer.disconnect();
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
