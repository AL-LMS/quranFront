import { validCourseId } from "../uuidCatalogLocal/uuidCatalogApi";
import { isPilot04CookieSession, localPilotFetch } from "../pilot04Auth/pilot04Session";

const ROOT = "/__demo/m6-management/courses";
const TOKEN_HEADER = "X-AL-LMS-Local-Admin-Token";

export class LessonManagementError extends Error {
  constructor(message, status = 0) { super(message); this.name = "LessonManagementError"; this.status = status; }
}

function validToken(token) {
  if (isPilot04CookieSession(token)) return;
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{24,200}$/.test(token)) {
    throw new LessonManagementError("توکن مدیریت محلی معتبر نیست.", 403);
  }
}

function parsePage(value, courseId) {
  const keys = ["course_id", "course_title", "course_status", "course_version", "items"];
  if (!value || Object.keys(value).length !== keys.length || !keys.every((key) => key in value) ||
      value.course_id !== courseId || typeof value.course_title !== "string" ||
      !["draft", "published", "archived"].includes(value.course_status) ||
      !Number.isSafeInteger(value.course_version) || !Array.isArray(value.items)) {
    throw new LessonManagementError("فهرست درس‌های آزمایشی معتبر نیست.");
  }
  const ids = new Set();
  const items = value.items.map((item, index) => {
    if (!item || Object.keys(item).length !== 4 || !["id", "title", "body", "position"].every((key) => key in item) ||
        !validCourseId(item.id) || typeof item.title !== "string" || typeof item.body !== "string" ||
        item.position !== index + 1 || ids.has(item.id)) throw new LessonManagementError("ساختار درس نامعتبر است.");
    ids.add(item.id);
    return Object.freeze({ ...item });
  });
  return Object.freeze({ ...value, items });
}

async function request(courseId, token, method = "GET", payload, suffix = "") {
  validToken(token);
  if (!validCourseId(courseId)) throw new LessonManagementError("شناسهٔ دوره معتبر نیست.", 404);
  let response;
  try {
    response = await localPilotFetch(token, `${ROOT}/${courseId}/lessons${suffix}`, {
      method, cache: "no-store", redirect: "error",
      headers: { Accept: "application/json",
        ...(payload ? { "Content-Type": "application/json" } : {}) },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    }, TOKEN_HEADER);
  } catch { throw new LessonManagementError("سرویس درس‌های آزمایشی در دسترس نیست."); }
  if (!response.ok) {
    const messages = { 403: "توکن مدیریت پذیرفته نشد.", 404: "دوره یا درس پیدا نشد.", 409: "نسخهٔ دوره تغییر کرده؛ فهرست را تازه کنید.", 422: "اطلاعات درس معتبر نیست." };
    throw new LessonManagementError(messages[response.status] || "عملیات درس ناموفق بود.", response.status);
  }
  if (response.headers.get("X-AL-LMS-Data-Scope") !== "synthetic-only") throw new LessonManagementError("منبع دادهٔ ساختگی تأیید نشد.");
  return parsePage(await response.json(), courseId);
}

export const listManagedLessons = (courseId, token) => request(courseId, token);
export const addManagedLesson = (courseId, token, data) => request(courseId, token, "POST", data);
export const editManagedLesson = (courseId, lessonId, token, data) =>
  request(courseId, token, "PATCH", data, `/${lessonId}`);
export const reorderManagedLessons = (courseId, token, lessonIds, expectedVersion) =>
  request(courseId, token, "PUT", { lesson_ids: lessonIds, expected_version: expectedVersion }, "/order");
