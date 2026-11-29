import { clearPilot04Csrf, fetchPilot04Csrf, pilot04AuthEnabled, pilot04Fetch } from "./pilot04Session";

const ROOT = "/api/pilot04/auth/v1";
const ROLES = new Set(["manager", "reviewer", "admin", "student"]);

async function json(response) {
  if (!response.ok) throw Object.assign(new Error(response.status === 401 ? "نام کاربری یا گذرواژه پذیرفته نشد." : "سرویس ورود محلی در دسترس نیست."), { status: response.status });
  return response.json();
}

export async function pilot04Login(alias, password) {
  if (!pilot04AuthEnabled()) throw new Error("ورود پایلوت در این ساخت فعال نیست.");
  clearPilot04Csrf();
  const payload = await json(await fetch(ROOT + "/login", {
    method: "POST", credentials: "include", cache: "no-store", redirect: "error",
    headers: { Accept: "application/json", "Content-Type": "application/json", Origin: window.location.origin },
    body: JSON.stringify({ alias, password }),
  }));
  if (!ROLES.has(payload.role) || typeof payload.alias !== "string") throw new Error("پاسخ نشست محلی معتبر نیست.");
  await fetchPilot04Csrf();
  return { alias: payload.alias, role: payload.role };
}

export async function pilot04Me() {
  const payload = await json(await pilot04Fetch(ROOT + "/me"));
  if (!ROLES.has(payload.role) || typeof payload.alias !== "string") throw new Error("نقش نشست محلی معتبر نیست.");
  return { alias: payload.alias, role: payload.role };
}

export async function pilot04Logout() {
  try { await pilot04Fetch(ROOT + "/logout", { method: "POST", headers: { Origin: window.location.origin } }); }
  finally { clearPilot04Csrf(); }
}
