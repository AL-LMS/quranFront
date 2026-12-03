export function realMvpAdminPreviewEnabled({ dev, flag }) {
  return dev === true && flag === "true";
}

export function isRealMvpAdminPreviewPath({ routeEnabled, pathname }) {
  return routeEnabled === true && pathname === "/__preview/real-mvp-admin";
}

export function getRealMvpAdminPreviewState(search) {
  const requested = new URLSearchParams(search).get("state");
  return ["loading", "empty", "error", "denied"].includes(requested)
    ? requested
    : "ready";
}
