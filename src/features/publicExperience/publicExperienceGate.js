export function publicExperienceEnabled({ dev, flag }) {
  // Public pages are shipped only through an explicit rollout flag. The flag
  // intentionally works in production builds as well as local development.
  return flag === "true";
}

export function publicIndexingEnabled({ mode, publicFlag, indexingFlag, publicSiteUrl }) {
  if (mode !== "production" || publicFlag !== "true" || indexingFlag !== "true") return false;
  try {
    const url = new URL(publicSiteUrl || "");
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash) return false;
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
        host.endsWith(".test") || host.endsWith(".invalid") || host.endsWith(".example") ||
        host.includes(":") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
    return true;
  } catch { return false; }
}

export function isPublicExperiencePath(pathname) {
  return pathname === "/" || pathname === "/courses" || pathname === "/teachers" ||
    pathname === "/institutions" || pathname === "/about" || pathname === "/help" ||
    /^\/courses\/[0-9a-f-]{36}$/i.test(pathname) ||
    /^\/(?:teachers|institutions)\/[a-z0-9-]+$/i.test(pathname);
}

export function clearPublicMetadata(documentRef = document) {
  documentRef.head.querySelector('link[rel="canonical"]')?.remove();
  documentRef.head.querySelectorAll('meta[property^="og:"]').forEach((node) => node.remove());
}

export function publicAuthRoot({ dev, publicFlag, g07Flag, g08Flag }) {
  if (publicFlag === "true") return "/account";
  if (dev === true) {
    if (g08Flag === "true") return "/__integration/g08-admin";
    if (g07Flag === "true") return "/__integration/g07-auth";
    // Keep the existing local integration destination for tests and existing
    // dev setups; the dedicated G07 route itself still needs its own gate.
    return "/__integration/g07-auth";
  }
  return "";
}

export function publicAccountRoutesEnabled({ dev, publicFlag }) {
  return publicFlag === "true";
}

export function shouldNoindexPath(pathname) {
  if (typeof pathname !== "string") return true;
  return /^\/(?:account|panel|admin|teacher|student|institution|dashboard|login|signup|confirm-phone|send-otp|check-otp|__integration|__preview|__pilot|__pilot04|local-demo)(?:\/|$)/.test(pathname);
}

export function authenticatedRootFromPathname(pathname) {
  if (typeof pathname !== "string") return "/__integration/g07-auth";
  if (pathname === "/account" || pathname.startsWith("/account/")) return "/account";
  return pathname.startsWith("/__integration/g08-admin")
    ? "/__integration/g08-admin"
    : "/__integration/g07-auth";
}
