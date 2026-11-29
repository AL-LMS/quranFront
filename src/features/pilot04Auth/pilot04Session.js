const PREFIX = "/api/pilot04/auth/v1";
export const PILOT04_COOKIE_SESSION = Object.freeze({ mode: "pilot04-cookie-session" });

let csrfToken = "";
let csrfRequest = null;

export function pilot04AuthEnabled() {
  return import.meta.env.DEV === true && import.meta.env.VITE_ENABLE_PILOT04_AUTH === "true";
}

export function isPilot04CookieSession(value) {
  return value === PILOT04_COOKIE_SESSION;
}

export function clearPilot04Csrf() {
  csrfToken = "";
  csrfRequest = null;
}

export async function fetchPilot04Csrf() {
  if (!pilot04AuthEnabled()) throw new Error("Pilot-04 is disabled in this build.");
  if (csrfToken) return csrfToken;
  if (!csrfRequest) {
    csrfRequest = fetch(`${PREFIX}/csrf`, {
      method: "GET", credentials: "include", cache: "no-store", redirect: "error",
      headers: { Accept: "application/json" },
    }).then(async (response) => {
      if (!response.ok) {
        if (response.status === 401) window.dispatchEvent(new Event("pilot04-session-expired"));
        throw Object.assign(new Error("نشست پایان یافته است. دوباره وارد شوید."), { status: response.status });
      }
      const payload = await response.json();
      if (typeof payload?.csrf_token !== "string" || payload.csrf_token.length < 24) {
        throw new Error("پاسخ امنیتی محلی معتبر نیست.");
      }
      csrfToken = payload.csrf_token;
      return csrfToken;
    }).finally(() => { csrfRequest = null; });
  }
  return csrfRequest;
}

export async function pilot04Fetch(url, options = {}) {
  if (!pilot04AuthEnabled()) throw new Error("Pilot-04 is disabled in this build.");
  const method = (options.method || "GET").toUpperCase();
  const headers = { Accept: "application/json", ...(options.headers || {}) };
  if (!new Set(["GET", "HEAD", "OPTIONS"]).has(method)) {
    headers["X-AL-LMS-Pilot04-CSRF"] = await fetchPilot04Csrf();
  }
  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
    redirect: "error",
  });
  if (response.status === 401) {
    clearPilot04Csrf();
    window.dispatchEvent(new Event("pilot04-session-expired"));
  }
  return response;
}

export async function localPilotFetch(token, url, options = {}, tokenHeader) {
  if (isPilot04CookieSession(token)) return pilot04Fetch(url, options);
  return fetch(url, {
    ...options,
    credentials: "omit",
    headers: { ...(options.headers || {}), [tokenHeader]: token },
  });
}
