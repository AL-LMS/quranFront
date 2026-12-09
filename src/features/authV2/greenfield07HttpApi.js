const PREFIX = "/api/v2/auth";

export class Greenfield07ApiError extends Error {
  constructor(status, code) {
    super("Authentication request failed");
    this.name = "Greenfield07ApiError";
    this.status = status;
    this.code = code;
  }
}

export function createGreenfield07HttpApi({ fetcher = (...args) => fetch(...args) } = {}) {
  let csrfToken = "";

  async function request(path, { method = "GET", body, basePath = PREFIX } = {}) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") {
      try {
        const csrf = await fetcher(`${PREFIX}/csrf`, {
          method: "GET", credentials: "include", cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!csrf.ok) {
          let code = "csrf_unavailable";
          try { code = (await csrf.json())?.code || code; } catch { /* bounded generic response */ }
          throw new Greenfield07ApiError(csrf.status, code);
        }
        const payload = await csrf.json();
        if (typeof payload?.csrf_token !== "string" || !payload.csrf_token) {
          throw new Greenfield07ApiError(502, "csrf_unavailable");
        }
        csrfToken = payload.csrf_token;
      } catch (error) {
        if (error instanceof Greenfield07ApiError) throw error;
        throw new Greenfield07ApiError(0, "network_error");
      }
      headers["X-CSRF-Token"] = csrfToken;
    }
    let response;
    try {
      response = await fetcher(`${basePath}${path}`, {
        method, credentials: "include", cache: "no-store", headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new Greenfield07ApiError(0, "network_error");
    }
    if (!response.ok) {
      let code = "request_failed";
      try { code = (await response.json())?.code || code; } catch { /* safe generic error */ }
      if (response.status === 401) csrfToken = "";
      throw new Greenfield07ApiError(response.status, code);
    }
    if (response.status === 204) return null;
    try { return await response.json(); } catch { throw new Greenfield07ApiError(502, "invalid_response"); }
  }

  function challenge(payload) {
    if (typeof payload?.challenge_id !== "string" || !payload.challenge_id ||
        typeof payload.expires_in !== "number" || payload.expires_in <= 0) {
      throw new Greenfield07ApiError(502, "invalid_response");
    }
    return { challengeId: payload.challenge_id, expiresIn: payload.expires_in };
  }

  function signedIn(payload) {
    if (payload?.authenticated !== true || typeof payload.csrf_token !== "string" || !payload.csrf_token) {
      throw new Greenfield07ApiError(502, "invalid_response");
    }
    csrfToken = payload.csrf_token;
    return { authenticated: true };
  }

  return Object.freeze({
    async signup({ phone, password }) { return challenge(await request("/signup", { method: "POST", body: { phone, password } })); },
    async verifyPhone(challengeId, code) {
      const payload = await request("/phone/verify", { method: "POST", body: { challenge_id: challengeId, code } });
      if (payload?.phone_verified !== true || typeof payload.account_id !== "string") throw new Greenfield07ApiError(502, "invalid_response");
      return { accountId: payload.account_id };
    },
    async signinPassword(phone, password) { return signedIn(await request("/signin/password", { method: "POST", body: { phone, password } })); },
    async requestSigninOtp(phone) { return challenge(await request("/signin/otp/request", { method: "POST", body: { phone } })); },
    async signinOtp(challengeId, code) { return signedIn(await request("/signin/otp/verify", { method: "POST", body: { challenge_id: challengeId, code } })); },
    async session() { return request("/session"); },
    async profile() { return request("/me"); },
    async institutionAuthority() { return request("/institution-authority"); },
    async adminInstitution() { return request("/institution", { basePath: "/api/v2/admin" }); },
    async adminSummary() { return request("/dashboard-summary", { basePath: "/api/v2/admin" }); },
    async adminMembers({ page = 1, pageSize = 25, status, role, search } = {}) {
      const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (status) query.set("status", status);
      if (role) query.set("role", role);
      if (search) query.set("search", search);
      return request(`/members?${query}`, { basePath: "/api/v2/admin" });
    },
    async adminMember(accountId) {
      if (typeof accountId !== "string" || !/^[0-9a-f-]{36}$/i.test(accountId)) throw new Greenfield07ApiError(400, "invalid_request");
      return request(`/members/${encodeURIComponent(accountId)}`, { basePath: "/api/v2/admin" });
    },
    async csrf() {
      const payload = await request("/csrf");
      if (typeof payload?.csrf_token !== "string" || !payload.csrf_token) throw new Greenfield07ApiError(502, "invalid_response");
      csrfToken = payload.csrf_token;
      return csrfToken;
    },
    async logout() { await request("/logout", { method: "POST" }); csrfToken = ""; },
  });
}

export function selectGreenfield07Transport(mode, transports = {}) {
  if (mode === "http" && transports.http) return transports.http;
  if (mode === "synthetic" && transports.synthetic) return transports.synthetic;
  throw new Error(`Authentication transport '${mode}' is not configured`);
}

export function greenfield07ErrorMessage(error) {
  if (!(error instanceof Greenfield07ApiError)) return "درخواست انجام نشد. دوباره تلاش کنید.";
  if (error.status === 401) return "اطلاعات ورود معتبر نیست یا نشست پایان یافته است.";
  if (error.code === "csrf_rejected") return "درخواست امن تأیید نشد. وضعیت نشست بررسی شده است؛ دوباره خروج را انجام دهید.";
  if (error.status === 403) return "دسترسی به این بخش مجاز نیست.";
  if (error.status === 429) return "درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.";
  if (error.code === "mutation_outcome_unknown") return "نتیجهٔ درخواست مشخص نیست. پیش از تلاش دوباره وضعیت را بررسی کنید.";
  return "سرویس احراز هویت در دسترس نیست. لطفاً بعداً تلاش کنید.";
}
