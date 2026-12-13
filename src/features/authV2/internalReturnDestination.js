const INTERNAL_ORIGIN = "https://al-lms.invalid";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PUBLIC_COURSE_PATH = /^\/courses\/([0-9a-f-]{36})$/i;

export function createPublicCourseReturn(courseId, classId) {
  if (!UUID_PATTERN.test(String(courseId)) || !UUID_PATTERN.test(String(classId))) return null;
  const query = new URLSearchParams({ class: String(classId).toLowerCase() });
  return `/courses/${String(courseId).toLowerCase()}?${query}`;
}

export function validatePublicCourseReturn(value) {
  if (typeof value !== "string" || value.length > 300 || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  let parsed;
  try { parsed = new URL(value, INTERNAL_ORIGIN); } catch { return null; }
  if (parsed.origin !== INTERNAL_ORIGIN || parsed.hash) return null;
  const path = PUBLIC_COURSE_PATH.exec(parsed.pathname);
  const classes = parsed.searchParams.getAll("class");
  if (!path || classes.length !== 1 || parsed.searchParams.size !== 1 || !UUID_PATTERN.test(classes[0])) return null;
  return createPublicCourseReturn(path[1], classes[0]);
}

export function readPublicCourseReturn(search) {
  const params = new URLSearchParams(search || "");
  const destinations = params.getAll("return_to");
  return destinations.length === 1 ? validatePublicCourseReturn(destinations[0]) : null;
}

export function authHrefWithReturn(authRoot, route, destination) {
  const safeDestination = validatePublicCourseReturn(destination);
  const base = `${authRoot}/${route}`;
  if (!safeDestination) return base;
  const query = new URLSearchParams({ return_to: safeDestination });
  return `${base}?${query}`;
}
