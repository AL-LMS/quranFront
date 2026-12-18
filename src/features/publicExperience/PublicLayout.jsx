import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import AutoStoriesRounded from "@mui/icons-material/AutoStoriesRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { ThemeProvider } from "../../design-system/ThemeProvider";
import ThemeSwitcher from "../../design-system/ThemeSwitcher";
import { createGreenfield07HttpApi } from "../authV2/greenfield07HttpApi";
import { clearPublicMetadata, publicAuthRoot, publicIndexingEnabled } from "./publicExperienceGate";
import "../../design-system/alLmsDesignSystem.css";
import "./publicExperience.css";

const DEFAULT_PUBLIC_METADATA = {
  "/": { title: "دارالقرآن | مسیر روشن یادگیری قرآن", description: "دوره‌های عمومی تأییدشده را پیدا کنید، برنامهٔ کلاس‌ها را ببینید و درخواست پیوستن به کلاس را دنبال کنید." },
  "/courses": { title: "دوره‌های عمومی | دارالقرآن", description: "دوره‌های عمومی تأییدشده را با جست‌وجو، دسته‌بندی و ارائه‌دهنده پیدا کنید." },
  "/teachers": { title: "مربیان تأییدشده | دارالقرآن", description: "پروفایل‌های عمومی تأییدشدهٔ مربیان و دوره‌های منتشرشدهٔ آنان را ببینید." },
  "/institutions": { title: "مؤسسه‌های فعال | دارالقرآن", description: "پروفایل‌های عمومی تأییدشدهٔ مؤسسه‌ها و دوره‌های منتشرشدهٔ آن‌ها را ببینید." },
  "/about": { title: "دربارهٔ دارالقرآن", description: "با مسیر پیدا کردن دورهٔ عمومی، بررسی برنامهٔ کلاس و پیگیری درخواست ثبت‌نام آشنا شوید." },
  "/help": { title: "راهنمای استفاده و پرسش‌های پرتکرار | دارالقرآن", description: "پاسخ فرایندهای فعلی انتشار عمومی، درخواست ثبت‌نام، دسترسی به کلاس و حساب کاربری." },
};

function configuredPublicOrigin() {
  try {
    const url = new URL(import.meta.env.VITE_PUBLIC_SITE_URL || "");
    return url.protocol === "https:" && !url.pathname.replace(/\/$/, "") && !url.search && !url.hash ? url.origin : "";
  } catch { return ""; }
}

function setMeta(attribute, content, property = false) {
  const selector = `meta[${property ? "property" : "name"}="${attribute}"]`;
  let node = document.head.querySelector(selector);
  if (!node) { node = document.createElement("meta"); node.setAttribute(property ? "property" : "name", attribute); document.head.appendChild(node); }
  if (content) node.setAttribute("content", content);
  else node.remove();
  return node;
}

function PublicMetadata({ metadata }) {
  const location = useLocation();
  const defaults = DEFAULT_PUBLIC_METADATA[location.pathname]
    || (location.pathname.startsWith("/courses/")
      ? { title: "جزئیات دوره | دارالقرآن", description: "اطلاعات عمومی دوره و کلاس‌های زمان‌بندی‌شدهٔ آن را بررسی کنید." }
      : location.pathname.startsWith("/teachers/")
        ? { title: "پروفایل عمومی مربی | دارالقرآن", description: "معرفی عمومی و دوره‌های تأییدشدهٔ مربی را ببینید." }
        : location.pathname.startsWith("/institutions/")
          ? { title: "پروفایل عمومی مؤسسه | دارالقرآن", description: "معرفی عمومی مؤسسه و دوره‌های تأییدشدهٔ آن را ببینید." }
          : DEFAULT_PUBLIC_METADATA["/"]);
  const title = metadata?.title || defaults.title;
  const description = String(metadata?.description || defaults.description).slice(0, 280);
  const origin = configuredPublicOrigin();
  const indexable = publicIndexingEnabled({
    mode: import.meta.env.MODE,
    publicFlag: import.meta.env.VITE_ENABLE_PUBLIC_EXPERIENCE,
    indexingFlag: import.meta.env.VITE_ENABLE_PUBLIC_INDEXING,
    publicSiteUrl: import.meta.env.VITE_PUBLIC_SITE_URL,
  }) && metadata?.indexable !== false;
  useEffect(() => {
    document.title = title;
    setMeta("description", description);
    setMeta("robots", indexable ? "index,follow,max-image-preview:large" : "noindex,nofollow");
    if (indexable) {
      setMeta("og:title", title, true);
      setMeta("og:description", description, true);
      setMeta("og:type", "website", true);
      setMeta("og:locale", "fa_IR", true);
      setMeta("og:url", origin ? `${origin}${location.pathname}` : "", true);
    } else {
      clearPublicMetadata(document);
    }
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (indexable && origin) {
      if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
      canonical.href = `${origin}${location.pathname}`;
    } else canonical?.remove();
  }, [title, description, origin, indexable, location.pathname]);
  return null;
}

const AUTH_ROOT = typeof window !== "undefined" && window.location.pathname.startsWith("/account")
  ? "/account"
  : publicAuthRoot({
      dev: import.meta.env.DEV,
      publicFlag: import.meta.env.VITE_ENABLE_PUBLIC_EXPERIENCE,
      g07Flag: import.meta.env.VITE_ENABLE_G07_HTTP_AUTH,
      g08Flag: import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP,
    });
const AUTH_API = createGreenfield07HttpApi();

function RouteLinks({ onNavigate }) {
  const location = useLocation();
  const teachersActive = location.pathname === "/teachers" || location.pathname.startsWith("/teachers/");
  const institutionsActive = location.pathname === "/institutions" || location.pathname.startsWith("/institutions/");
  return <>
    <NavLink to="/" end className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`} onClick={onNavigate}>خانه</NavLink>
    <NavLink to="/courses" className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`} onClick={onNavigate}>دوره‌ها</NavLink>
    <NavLink to="/teachers" className={`public-nav-link${teachersActive ? " active" : ""}`} onClick={onNavigate}>مربیان</NavLink>
    <NavLink to="/institutions" className={`public-nav-link${institutionsActive ? " active" : ""}`} onClick={onNavigate}>مؤسسه‌ها</NavLink>
    <NavLink to="/about" className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`} onClick={onNavigate}>درباره</NavLink>
    <NavLink to="/help" className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`} onClick={onNavigate}>راهنما</NavLink>
  </>;
}

export function PublicNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const location = useLocation();
  const [dashboardHref, setDashboardHref] = useState(null);

  useEffect(() => {
    let active = true;
    AUTH_API.profile().then((profile) => {
      if (!active || !profile) return;
      const { primary_role: role, approval_state: approval } = profile;
      if (["pending", "rejected"].includes(approval) && ["teacher", "institution"].includes(role)) {
        setDashboardHref(`${AUTH_ROOT}/application`);
        return;
      }
      if (!["approved", "not_required"].includes(approval)) return;
      const route = { institution: "dashboard", teacher: "teacher", student: "student", platform_admin: "platform" }[role];
      if (route) setDashboardHref(`${AUTH_ROOT}/${route}`);
    }).catch(() => { if (active) setDashboardHref(null); });
    return () => { active = false; };
  }, [location.pathname]);

  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    function onPointerDown(event) {
      if (!headerRef.current?.contains(event.target)) setMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    mobileMenuRef.current?.querySelector("a")?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);
  return <header className="public-nav-wrap" ref={headerRef}>
    <nav className="public-nav" aria-label="ناوبری عمومی">
      <Link to="/" className="public-brand" aria-label="دارالقرآن، خانه">
        <span className="public-brand-mark"><AutoStoriesRounded /></span>
        <span><b>دارالقرآن</b><small>یادگیری، با ریشه‌ای روشن</small></span>
      </Link>
      <div className="public-desktop-links"><div className="public-nav-links"><RouteLinks /></div></div>
      <div className="public-nav-actions">
        <ThemeSwitcher compact />
        {dashboardHref ? <Link className="public-signup-link public-dashboard-link" to={dashboardHref}>پنل من <ArrowBackRounded fontSize="small" /></Link> : <>
          <Link className="public-login-link" to={`${AUTH_ROOT}/login`}>ورود</Link>
          <Link className="public-signup-link" to={`${AUTH_ROOT}/signup`}>ثبت‌نام <ArrowBackRounded fontSize="small" /></Link>
        </>}
        <button ref={menuButtonRef} className="public-menu-button" type="button"
          aria-label={menuOpen ? "بستن فهرست" : "نمایش فهرست"} aria-expanded={menuOpen}
          aria-controls="public-mobile-menu" onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <CloseRounded /> : <MenuRounded />}
        </button>
      </div>
    </nav>
    <div id="public-mobile-menu" ref={mobileMenuRef}
      className={`public-mobile-panel${menuOpen ? " is-open" : ""}`}
      aria-hidden={!menuOpen} inert={menuOpen ? undefined : ""}>
      <nav className="public-mobile-links" aria-label="فهرست موبایل">
        <RouteLinks onNavigate={closeMenu} />
        {dashboardHref ? <Link className="public-mobile-login" to={dashboardHref} onClick={closeMenu}>ورود به پنل من</Link> : <Link className="public-mobile-login" to={`${AUTH_ROOT}/login`} onClick={closeMenu}>ورود به حساب</Link>}
      </nav>
    </div>
  </header>;
}

export function PublicFooter() {
  return <footer className="public-footer">
    <div className="public-footer-inner">
      <div className="public-footer-brand-block">
        <Link to="/" className="public-brand public-footer-brand">
          <span className="public-brand-mark"><AutoStoriesRounded /></span>
          <span><b>دارالقرآن</b><small>فضایی برای رشد و یادگیری</small></span>
        </Link>
        <p>دوره‌های قرآنی و آموزشی تأییدشده را در یک مسیر روشن پیدا کنید.</p>
      </div>
      <nav className="public-footer-nav" aria-label="پیوندهای عمومی">
        <span>کاوش</span>
        <Link to="/courses">دوره‌ها</Link>
        <Link to="/teachers">مربیان</Link>
        <Link to="/institutions">مؤسسه‌ها</Link>
      </nav>
      <nav className="public-footer-nav public-footer-information" aria-label="اطلاعات و راهنما">
        <span>اطلاعات</span>
        <Link to="/about">دربارهٔ دارالقرآن</Link>
        <Link to="/help">راهنما و پرسش‌ها</Link>
      </nav>
      <nav className="public-footer-account" aria-label="حساب کاربری">
        <Link to={`${AUTH_ROOT}/login`}>ورود</Link>
        <Link to={`${AUTH_ROOT}/signup`}>ساخت حساب</Link>
      </nav>
    </div>
    <div className="public-footer-bottom">
      <small>محتوای عمومی تنها پس از تأیید و فعال‌بودن نمایش داده می‌شود.</small>
      <span>دارالقرآن · یادگیری، با ریشه‌ای روشن</span>
    </div>
  </footer>;
}

export function PublicLayout({ children, metadata }) {
  return <ThemeProvider><div className="al-lms-ui public-experience" dir="rtl" lang="fa">
    <PublicMetadata metadata={metadata} />
    <a className="al-skip-to-content" href="#main-content">رفتن به محتوای اصلی</a>
    <PublicNavbar />
    <main className="public-main" id="main-content" tabIndex="-1">{children}</main>
    <PublicFooter />
  </div></ThemeProvider>;
}
