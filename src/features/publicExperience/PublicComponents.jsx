import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import LocationCityRounded from "@mui/icons-material/LocationCityRounded";
import SchoolRounded from "@mui/icons-material/SchoolRounded";
import { Link } from "react-router-dom";

export function PublicSectionHeading({ eyebrow, title, action, id }) {
  return <div className="public-section-heading" id={id}>
    <div><span className="public-eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action}
  </div>;
}

export function PublicCourseCard({ course }) {
  return <Link className="public-course-card" to={`/courses/${course.id}`}>
    <div className="public-course-art"><span>{course.category}</span><AutoStoriesRounded /></div>
    <div className="public-course-body">
      <div className="public-card-meta"><span>{course.category}</span>{course.featured && <b>پیشنهاد دارالقرآن</b>}</div>
      <h3>{course.title}</h3>
      <p className="public-course-owner"><SchoolRounded fontSize="small" />{course.owner_name}</p>
      <div className="public-card-bottom"><span>{course.available_class_count} کلاس برنامه‌ریزی‌شده</span><ArrowBackRounded /></div>
    </div>
  </Link>;
}

export function PublicProfileCard({ profile, kind }) {
  const isTeacher = kind === "teacher";
  const Icon = isTeacher ? SchoolRounded : LocationCityRounded;
  const path = isTeacher ? `/teachers/${profile.slug}` : `/institutions/${profile.slug}`;
  return <Link className="public-profile-card" to={path}>
    <span className="public-profile-icon"><Icon /></span>
    <span className="public-profile-copy"><b>{profile.display_name}</b><small>{profile.tagline}</small><em>{profile.category}</em></span>
    <ArrowBackRounded className="public-profile-arrow" />
  </Link>;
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
