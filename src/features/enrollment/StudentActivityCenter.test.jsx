import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StudentActivityCenter from "./StudentActivityCenter";

const api = vi.hoisted(() => ({ studentActivities: vi.fn(), studentClasses: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: (error) => error.message,
}));

function renderAt(path = "/__integration/g08-admin/student/activities") {
  return render(<MemoryRouter initialEntries={[path]}><StudentActivityCenter /></MemoryRouter>);
}

describe("StudentActivityCenter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.studentClasses.mockResolvedValue({ items: [{ class_id: "class-a", course_title: "روخوانی", class_title: "کلاس یک" }] });
    api.studentActivities.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20, summary: { actionable_assignments: 1, actionable_exams: 0, released_results: 0 } });
  });

  it("keeps view and class filters in the request and opens only the authorized class activity tab", async () => {
    api.studentActivities.mockResolvedValue({ items: [{ activity_id: "a1", kind: "assignment", class_id: "class-a", course_title: "قرائت", class_title: "کلاس یک", title: "تمرین اول", instructions: "آیه را بخوانید", due_at: "2027-01-03T10:00:00Z", state: "needs_revision" }], total: 21, page: 1, page_size: 20, summary: { actionable_assignments: 1, actionable_exams: 1, released_results: 0 } });
    renderAt();
    expect(await screen.findByRole("heading", { name: "تمرین اول" })).toBeInTheDocument();
    expect(api.studentClasses).toHaveBeenCalledWith({ limit: 36, offset: 0 });
    expect(api.studentActivities).toHaveBeenCalledWith({ view: "actionable", search: "", class_id: "", page: 1, page_size: 20 });
    expect(screen.getByRole("link", { name: "اصلاح پاسخ" })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-a?tab=assignments&assignment=a1");
    fireEvent.click(screen.getByRole("button", { name: "نتایج منتشرشده" }));
    await waitFor(() => expect(api.studentActivities).toHaveBeenLastCalledWith(expect.objectContaining({ view: "released" })));
  });

  it("shows honest empty states and retries failed activity requests", async () => {
    api.studentActivities.mockRejectedValueOnce(new Error("فعالیت در دسترس نیست"));
    renderAt();
    expect(await screen.findByText("فعالیت در دسترس نیست")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(await screen.findByText("فعالیتی در این بخش نیست")).toBeInTheDocument();
  });

  it("does not offer an expired exam as an actionable entry", async () => {
    api.studentActivities.mockResolvedValue({ items: [{ activity_id: "exam-1", kind: "exam", class_id: "class-a", course_title: "روخوانی", class_title: "کلاس یک", title: "آزمون پایان دوره", closes_at: "2026-01-03T10:00:00Z", state: "expired" }], total: 1, page: 1, page_size: 20, summary: { actionable_assignments: 0, actionable_exams: 0, released_results: 0 } });
    renderAt("/__integration/g08-admin/student/activities?view=exams");
    expect(await screen.findByRole("link", { name: "مشاهدهٔ جزئیات" })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-a?tab=exams&exam=exam-1");
  });
});
