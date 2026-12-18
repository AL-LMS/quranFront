export function publicExperienceEnabled({ dev, flag }) {
  // Public pages are shipped only through an explicit rollout flag. The flag
  // intentionally works in production builds as well as local development.
  return flag === "true";
}

export function publicAuthRoot({ dev, publicFlag, g07Flag, g08Flag }) {
  if (dev === true) {
    if (g08Flag === "true") return "/__integration/g08-admin";
    if (g07Flag === "true") return "/__integration/g07-auth";
    // Keep the existing local integration destination for tests and existing
    // dev setups; the dedicated G07 route itself still needs its own gate.
    return "/__integration/g07-auth";
  }
  return publicFlag === "true" ? "/account" : "";
}

export function publicAccountRoutesEnabled({ dev, publicFlag }) {
  return dev !== true && publicFlag === "true";
}

export function authenticatedRootFromPathname(pathname) {
  if (typeof pathname !== "string") return "/__integration/g07-auth";
  if (pathname === "/account" || pathname.startsWith("/account/")) return "/account";
  return pathname.startsWith("/__integration/g08-admin")
    ? "/__integration/g08-admin"
    : "/__integration/g07-auth";
}
