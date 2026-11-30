import { afterEach, describe, expect, it, vi } from "vitest";
import { addManagedLesson, listManagedLessons, reorderManagedLessons } from "./lessonManagementApi";

const COURSE = "00000000-0000-0000-0000-00000000a001";
const TOKEN = "pilot-local-manager-capability-test-abcdefghijklmnopqrstuvwxyz";
const LESSON = { id: "00000000-0000-0000-0000-00000000b001", title: "درس نخست", body: "متن درس", position: 1 };
const PAGE = { course_id: COURSE, course_title: "دورهٔ آزمایشی", course_status: "draft", course_version: 2, items: [LESSON] };
function response(body, status = 200) { return { ok: status < 300, status, headers: { get: (key) => key === "X-AL-LMS-Data-Scope" ? "synthetic-only" : null }, json: async () => body }; }
afterEach(() => vi.unstubAllGlobals());

describe("Pilot-02 lesson authoring API", () => {
  it("uses the local manager capability and validates the lesson page", async () => {
    const fetcher = vi.fn(async () => response(PAGE)); vi.stubGlobal("fetch", fetcher);
    await expect(listManagedLessons(COURSE, TOKEN)).resolves.toEqual(PAGE);
    expect(fetcher.mock.calls[0][1].headers["X-AL-LMS-Local-Admin-Token"]).toBe(TOKEN);
    expect(fetcher.mock.calls[0][1].cache).toBe("no-store");
  });

  it("sends versioned plain-text creation and complete ordering requests", async () => {
    const fetcher = vi.fn(async () => response(PAGE, 201)); vi.stubGlobal("fetch", fetcher);
    await addManagedLesson(COURSE, TOKEN, { title: LESSON.title, body: LESSON.body, expected_version: 1 });
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ title: LESSON.title, body: LESSON.body, expected_version: 1 });
    await reorderManagedLessons(COURSE, TOKEN, [LESSON.id], 2);
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ lesson_ids: [LESSON.id], expected_version: 2 });
  });
});
