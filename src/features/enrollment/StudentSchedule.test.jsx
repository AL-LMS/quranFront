import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StudentSchedule from "./StudentSchedule";

const api = vi.hoisted(() => ({ studentSchedule: vi.fn(), studentClasses: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: (error) => error.message,
}));

function renderAt(path = "/__integration/g08-admin/student/schedule?from=2026-12-12&view=agenda") {
  return render(<MemoryRouter initialEntries={[path]}><StudentSchedule /></MemoryRouter>);
}

describe("StudentSchedule", () => {
  beforeEach(() => {
    api.studentClasses.mockResolvedValue({ items: [{ class_id: "class-a", course_title: "روخوانی", class_title: "گروه یک" }] });
    api.studentSchedule.mockResolvedValue({ sessions: [], session_total: 0, recurring_schedules: [], recurring_total: 0 });
  });

  it("loads a bounded authenticated schedule and offers a class filter and agenda view", async () => {
    api.studentSchedule.mockResolvedValue({
      from_date: "2026-12-12", to_date: "2026-12-18", session_total: 1, recurring_total: 1,
      sessions: [{ session_id: "s-1", class_id: "class-a", course_title: "روخوانی", class_title: "گروه یک", session_title: "جلسهٔ واقعی", starts_at: "2026-12-13T10:00:00Z", ends_at: "2026-12-13T11:00:00Z", session_status: "scheduled" }],
      recurring_schedules: [{ class_id: "class-a", class_title: "گروه یک", course_title: "روخوانی", start_date: "2026-12-01", end_date: "2027-01-01", weekly_schedule: [{ day: "sunday", start: "12:00", end: "13:00" }] }],
    });
    renderAt();
    expect(await screen.findByText("جلسهٔ واقعی")).toBeInTheDocument();
    expect(api.studentSchedule).toHaveBeenCalledWith({ from: "2026-12-12", to: "2026-12-18", classId: undefined, page: 1, pageSize: 50 });
    fireEvent.change(screen.getByLabelText("کلاس"), { target: { value: "class-a" } });
    await waitFor(() => expect(api.studentSchedule).toHaveBeenLastCalledWith(expect.objectContaining({ classId: "class-a" })));
    fireEvent.click(screen.getByRole("button", { name: "فهرست" }));
    expect(await screen.findByRole("heading", { name: "برنامهٔ هفتگی تکرارشونده" })).toBeInTheDocument();
    expect(screen.getByText(/۱۲:۰۰ تا ۱۳:۰۰/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "فضای کلاس" })[0]).toHaveAttribute("href", expect.stringContaining("student/classes/class-a?tab=sessions"));
  });

  it("shows a clear empty state and allows retry after an API error", async () => {
    api.studentSchedule.mockRejectedValueOnce(new Error("خطای برنامه"));
    renderAt();
    expect(await screen.findByText("خطای برنامه")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(await screen.findByText("جلسه‌ای در این بازه ثبت نشده است")).toBeInTheDocument();
  });
});
