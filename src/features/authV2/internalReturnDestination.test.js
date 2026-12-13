import { describe, expect, it } from "vitest";
import { authHrefWithReturn, createPublicCourseReturn, readPublicCourseReturn, validatePublicCourseReturn } from "./internalReturnDestination";

const courseId = "6b3e7242-5589-4dec-8816-2113993092d4";
const classId = "c680a3d8-6e91-4df2-9127-4a7604c362ef";

describe("validated public enrollment return destinations", () => {
  it("preserves a selected public course and class through auth routes", () => {
    const destination = createPublicCourseReturn(courseId, classId);
    expect(destination).toBe(`/courses/${courseId}?class=${classId}`);
    const href = authHrefWithReturn("/__integration/g08-admin", "login", destination);
    expect(href.startsWith("/__integration/g08-admin/login?")).toBe(true);
    expect(readPublicCourseReturn(new URL(href, "https://al-lms.invalid").search)).toBe(destination);
  });

  it.each([
    "https://evil.example/",
    "//evil.example/courses",
    "/__integration/g08-admin/platform",
    "/courses/" + courseId + "?class=" + classId + "&next=https://evil.example",
    "/courses/" + courseId + "?class=" + classId + "&class=" + classId,
    "/courses/" + courseId + "?class=not-a-uuid",
    "/courses/" + courseId + "#private",
  ])("rejects unsafe or unsupported return destination %s", (destination) => {
    expect(validatePublicCourseReturn(destination)).toBeNull();
  });

  it("drops duplicated return_to parameters and malformed identifiers", () => {
    const encoded = encodeURIComponent("/courses/" + courseId + "?class=" + classId);
    expect(readPublicCourseReturn(`?return_to=${encoded}&return_to=%2F`)).toBeNull();
    expect(createPublicCourseReturn("not-a-course-uuid", classId)).toBeNull();
    expect(authHrefWithReturn("/auth", "login", "https://evil.example/")).toBe("/auth/login");
  });
});
