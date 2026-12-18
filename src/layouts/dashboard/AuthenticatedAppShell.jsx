import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import MenuOpenRounded from "@mui/icons-material/MenuOpenRounded";
import ThemeSwitcher from "../../design-system/ThemeSwitcher";
import { Brand } from "../../features/authV2/V2PreviewExperience";
import { CommunicationCenter } from "../../features/communication/CommunicationCenter";
import "./authenticatedAppShell.css";

/** Shared role-neutral authenticated shell. Access remains validated by each route and API. */
export default function AuthenticatedAppShell({
  root, homePath, role, roleLabel, navItems = [], accountLabel = "حساب کاربری", context,
  sidebarContext, headerContext, mobileContext, institutionId, breadcrumbLabel, error,
  logoutBusy = false, onLogout, children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const drawerRef = useRef(null);
  const mobileButtonRef = useRef(null);
  const isItemActive = (item) => location.pathname === item.to ||
    (!item.end && location.pathname.startsWith(`${item.to}/`)) ||
    item.activePaths?.some((path) => location.pathname.startsWith(path));
  const activeItem = navItems.find(isItemActive);
  const crumb = breadcrumbLabel || activeItem?.label || "نمای کلی";
  const closeMobileNavigation = useCallback((restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) window.setTimeout(() => mobileButtonRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    drawerRef.current?.querySelector("a,button")?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") closeMobileNavigation(true);
      if (event.key === "Tab") {
        const focusable = [...(drawerRef.current?.querySelectorAll('a[href],button:not(:disabled),[tabindex="0"]') || [])];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, closeMobileNavigation]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  function navigation(mobile = false) {
    return <nav className={mobile ? "al-shell-mobile-nav" : "al-shell-nav"} aria-label={mobile ? "ناوبری موبایل" : "ناوبری اصلی"}>
      {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.end}
        title={item.label} aria-label={item.label}
        className={({ isActive }) => `al-shell-link${isActive || isItemActive(item) ? " is-active" : ""}`}
        onClick={() => closeMobileNavigation()}>{item.icon}<span>{item.label}</span></NavLink>)}
    </nav>;
  }

  return <div className={`m3-preview m3-dashboard g07-premium-dashboard g08-persistent-layout al-app-shell${collapsed ? " is-collapsed" : ""}`} lang="fa" dir="rtl">
    <a className="al-shell-skip" href="#al-shell-main">رفتن به محتوای اصلی</a>
    {mobileOpen && <button className="g08-mobile-scrim al-shell-scrim" type="button" aria-label="بستن منوی ناوبری" onClick={() => closeMobileNavigation(true)} />}
    <aside className={`m3-dashboard-sidebar g08-persistent-sidebar al-shell-sidebar${mobileOpen ? " is-mobile-open" : ""}`} aria-label="ناوبری سامانه">
      <Link to={homePath || root} className="g08-layout-brand al-shell-brand" aria-label="دارالقرآن؛ صفحهٔ اصلی"><Brand /></Link>
      <div className="m3-sidebar-divider" />
      <div className="m3-sidebar-heading">{roleLabel}</div>
      {navigation()}
      <div className="al-shell-context" role="group" aria-label={`${roleLabel} · ${accountLabel}`} title={`${roleLabel} · ${accountLabel}`}>{sidebarContext || context || <><AccountCircleOutlined aria-hidden="true" /><span>{accountLabel}</span></>}</div>
      <div className="m3-sidebar-bottom"><button className="m3-side-link m3-logout-side al-shell-logout" type="button" aria-label={logoutBusy ? "در حال خروج از حساب" : "خروج از حساب"} title="خروج از حساب" disabled={logoutBusy} onClick={onLogout}>
        <LogoutRounded aria-hidden="true" /><span>{logoutBusy ? "در حال خروج…" : "خروج از حساب"}</span>
      </button></div>
    </aside>
    <div className="m3-dashboard-main g08-persistent-main al-shell-main-wrap">
      <header className="m3-dashboard-header g08-persistent-header al-shell-header">
        <div className="al-shell-header-start">
          <button ref={mobileButtonRef} className="g08-mobile-menu-button al-shell-menu-button" type="button" aria-label="باز کردن ناوبری" aria-controls="al-shell-mobile-nav" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MenuRounded /></button>
          <button className="al-shell-collapse-button" type="button" aria-label={collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"} aria-expanded={!collapsed} onClick={() => setCollapsed((value) => !value)}>
            <MenuOpenRounded aria-hidden="true" /><span>{collapsed ? "بازکردن منو" : "جمع‌کردن منو"}</span>
          </button>
          <div className="m3-dashboard-breadcrumb al-shell-breadcrumb"><Link to={homePath || root}>{roleLabel}</Link><ChevronRightRounded aria-hidden="true" /><strong>{crumb}</strong></div>
        </div>
        <div className="m3-dashboard-header-actions al-shell-actions">
          {(headerContext || context) && <div className="al-shell-header-context">{headerContext || context}</div>}
          <ThemeSwitcher compact />
          <CommunicationCenter role={role} institutionId={institutionId} />
          <details className="g08-profile-menu al-shell-profile"><summary aria-label="منوی حساب"><AccountCircleOutlined /><span>{accountLabel}</span></summary><div role="menu"><p>{roleLabel}</p><button role="menuitem" type="button" disabled={logoutBusy} onClick={onLogout}><LogoutRounded aria-hidden="true" />{logoutBusy ? "در حال خروج…" : "خروج از حساب"}</button></div></details>
        </div>
      </header>
      {mobileOpen && <aside id="al-shell-mobile-nav" ref={drawerRef} className="g08-mobile-drawer al-shell-mobile-drawer" role="dialog" aria-modal="true" aria-label="ناوبری سامانه">
        <div className="al-shell-mobile-drawer-head"><Link to={homePath || root} className="g08-layout-brand al-shell-brand" onClick={() => closeMobileNavigation()}><Brand /></Link><button type="button" aria-label="بستن منو" onClick={() => closeMobileNavigation(true)}><MenuOpenRounded /></button></div>
        <div className="m3-sidebar-heading">{roleLabel}</div>{navigation(true)}
        {mobileContext && <div className="al-shell-mobile-context">{mobileContext}</div>}
        <button className="m3-side-link m3-logout-side al-shell-logout" type="button" disabled={logoutBusy} onClick={onLogout}><LogoutRounded aria-hidden="true" /><span>خروج از حساب</span></button>
      </aside>}
      {error && <p role="alert" className="g08-admin-alert al-shell-error">{error}</p>}
      <a className="al-skip-to-content" href="#al-shell-main">رفتن به محتوای اصلی</a>
      <main id="al-shell-main" tabIndex={-1} className="g08-layout-content al-shell-content">{children}</main>
    </div>
  </div>;
}
