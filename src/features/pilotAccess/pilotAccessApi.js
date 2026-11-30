import { validCourseId } from "../uuidCatalogLocal/uuidCatalogApi";
import { isPilot04CookieSession, localPilotFetch } from "../pilot04Auth/pilot04Session";

const ROOT = "/__demo/pilot-access";
const FIELDS = ["id", "course_id", "title", "status", "access_active"];
const STATUSES = new Set(["pending", "approved", "rejected", "withdrawn", "revoked"]);

export class PilotAccessError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "PilotAccessError";
    this.status = status;
  }
}

export function parsePilotAccessRequest(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).length !== FIELDS.length ||
      !FIELDS.every((key) => Object.prototype.hasOwnProperty.call(value, key)) ||
      !Number.isSafeInteger(value.id) || value.id < 1 ||
      !validCourseId(value.course_id) || typeof value.title !== "string" ||
      value.title.trim() !== value.title || value.title.length < 1 || value.title.length > 160 ||
      !STATUSES.has(value.status) || typeof value.access_active !== "boolean") {
    throw new PilotAccessError("پاسخ دسترسی آزمایشی معتبر نیست.");
  }
  return Object.freeze({
    id: value.id, course_id: value.course_id, title: value.title,
    status: value.status, access_active: value.access_active,
  });
}

function validToken(token) {
  if (isPilot04CookieSession(token)) return;
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{24,200}$/.test(token)) {
    throw new PilotAccessError("توکن موقت محلی معتبر نیست.", 403);
  }
}

async function send(path, { role, token, method = "GET" } = {}) {
  validToken(token);
  if (!["student", "admin"].includes(role)) throw new PilotAccessError("نقش آزمایشی معتبر نیست.");
  let response;
  try {
    response = await localPilotFetch(token, ROOT + path, {
      method,
      cache: "no-store",
      redirect: "error",
      headers: {
        Accept: "application/json",
      },
    }, `X-AL-LMS-Pilot-${role[0].toUpperCase()}${role.slice(1)}-Token`);
  } catch {
    throw new PilotAccessError("سرویس دسترسی آزمایشی محلی در دسترس نیست.");
  }
  if (!response.ok) {
    const messages = {
      403: "توکن نقش محلی پذیرفته نشد.",
      404: "دوره یا درخواست پیدا نشد یا دوره برای درخواست دسترسی واجد شرایط نیست.",
      409: "این درخواست قبلاً ثبت یا بررسی شده است.",
    };
    throw new PilotAccessError(messages[response.status] || "عملیات دسترسی آزمایشی ناموفق بود.", response.status);
  }
  if (response.headers?.get("X-AL-LMS-Data-Scope") !== "synthetic-only") {
    throw new PilotAccessError("منبع دادهٔ ساختگی تأیید نشد.");
  }
  try { return await response.json(); } catch {
    throw new PilotAccessError("پاسخ سرویس دسترسی آزمایشی قابل خواندن نیست.");
  }
}

async function list(path, options) {
  const result = await send(path, options);
  if (!Array.isArray(result)) throw new PilotAccessError("فهرست درخواست‌ها معتبر نیست.");
  return result.map(parsePilotAccessRequest);
}

export function listStudentAccessRequests(token) {
  return list("/student/requests", { role: "student", token });
}

export function listAdminAccessRequests(token) {
  return list("/admin/requests", { role: "admin", token });
}

export async function listStudentGrants(token) {
  const result = await send("/student/grants", { role: "student", token });
  if (!result || typeof result !== "object" || Object.keys(result).length !== 1 ||
      !Array.isArray(result.course_ids) || !result.course_ids.every(validCourseId)) {
    throw new PilotAccessError("فهرست دسترسی‌های آزمایشی معتبر نیست.");
  }
  return result.course_ids;
}

export async function requestCourseAccess(courseId, token) {
  if (!validCourseId(courseId)) throw new PilotAccessError("شناسهٔ دوره معتبر نیست.", 404);
  return parsePilotAccessRequest(await send("/requests/" + courseId, {
    role: "student", token, method: "POST",
  }));
}

export async function decideCourseAccess(requestId, decision, token) {
  if (!Number.isSafeInteger(requestId) || requestId < 1 || !["approve", "reject"].includes(decision)) {
    throw new PilotAccessError("تصمیم دسترسی آزمایشی معتبر نیست.");
  }
  return parsePilotAccessRequest(await send(`/admin/requests/${requestId}/${decision}`, {
    role: "admin", token, method: "POST",
  }));
}

export async function changeCourseAccess(requestId, action, token) {
  if (!Number.isSafeInteger(requestId) || requestId < 1 || !["withdraw", "revoke"].includes(action)) {
    throw new PilotAccessError("درخواست دسترسی معتبر نیست.");
  }
  const role = action === "withdraw" ? "student" : "admin";
  return parsePilotAccessRequest(await send(`/${role}/requests/${requestId}/${action}`, {
    role, token, method: "POST",
  }));
}
