import { validCourseId } from "../uuidCatalogLocal/uuidCatalogApi";
import { isPilot04CookieSession, localPilotFetch } from "../pilot04Auth/pilot04Session";

const ROOT = "/__demo/pilot-access/courses";
export class PilotLearningError extends Error {
  constructor(message, status = 0) { super(message); this.name = "PilotLearningError"; this.status = status; }
}
function validateToken(token) {
  if (isPilot04CookieSession(token)) return;
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{24,200}$/.test(token)) throw new PilotLearningError("توکن هنرجوی محلی معتبر نیست.", 403);
}
async function get(path, token) {
  validateToken(token);
  let response;
  try { response = await localPilotFetch(token, ROOT + path, { cache: "no-store", redirect: "error", headers: { Accept: "application/json" } }, "X-AL-LMS-Pilot-Student-Token"); }
  catch { throw new PilotLearningError("سرویس آموزش آزمایشی در دسترس نیست."); }
  if (!response.ok) throw new PilotLearningError(response.status === 403 ? "توکن هنرجو پذیرفته نشد." : response.status === 404 ? "دوره یا درس در دسترس نیست؛ دسترسی یا انتشار ممکن است لغو شده باشد." : "دریافت درس ناموفق بود.", response.status);
  if (response.headers.get("X-AL-LMS-Data-Scope") !== "synthetic-only") throw new PilotLearningError("منبع دادهٔ ساختگی تأیید نشد.");
  try { return await response.json(); } catch { throw new PilotLearningError("پاسخ آموزش آزمایشی معتبر نیست."); }
}
export async function listPilotLessons(courseId, token) {
  if (!validCourseId(courseId)) throw new PilotLearningError("شناسهٔ دوره معتبر نیست.", 404);
  const page = await get(`/${courseId}/lessons`, token);
  if (!page || Object.keys(page).length !== 2 || !page.course || Object.keys(page.course).length !== 2 ||
      page.course.id !== courseId || typeof page.course.title !== "string" || !Array.isArray(page.items)) throw new PilotLearningError("فهرست درس‌ها معتبر نیست.");
  const ids = new Set();
  page.items.forEach((item, index) => {
    if (!item || Object.keys(item).length !== 3 || typeof item.id !== "string" || typeof item.title !== "string" || item.position !== index + 1 || ids.has(item.id)) throw new PilotLearningError("ساختار فهرست درس‌ها معتبر نیست.");
    ids.add(item.id);
  });
  return page;
}
export async function getPilotLesson(courseId, lessonId, token) {
  if (!validCourseId(courseId) || typeof lessonId !== "string") throw new PilotLearningError("شناسهٔ درس معتبر نیست.", 404);
  const lesson = await get(`/${courseId}/lessons/${lessonId}`, token);
  if (!lesson || lesson.course_id !== courseId || lesson.id !== lessonId || typeof lesson.course_title !== "string" || typeof lesson.title !== "string" || typeof lesson.body !== "string" || !Number.isSafeInteger(lesson.position)) throw new PilotLearningError("محتوای درس معتبر نیست.");
  return lesson;
}
