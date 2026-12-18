import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../design-system/ThemeProvider";
import TeacherTeachingSchedule from "./TeacherTeachingSchedule";

const api = vi.hoisted(() => ({ teacherSchedule: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "خطای برنامه" }));

function renderAt(path = "/__integration/g07-auth/teacher/schedule?from=2026-12-12&scope=owned&view=week") {
  return render(<ThemeProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/__integration/g07-auth/teacher/schedule" element={<TeacherTeachingSchedule />} /></Routes></MemoryRouter></ThemeProvider>);
}

describe("teacher teaching schedule", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherSchedule.mockResolvedValue({
      from_date: "2026-12-12", to_date: "2026-12-18", scope: "owned",
      session_page: 1, session_total: 1, recurring_total: 1,
      sessions: [{ session_id: "session-1", class_id: "class-1", class_title: "کلاس تفسیر", course_title: "تفسیر", owner_type: "teacher", session_title: "جلسهٔ جمعه", starts_at: "2026-12-18T07:00:00Z", ends_at: "2026-12-18T08:00:00Z", session_status: "scheduled" }],
      recurring_schedules: [{ class_id: "class-2", class_title: "کلاس روخوانی", course_id: "course-2", course_title: "روخوانی", owner_type: "institution", institution_name: "نور", start_date: "2026-12-01", end_date: "2027-01-01", weekly_schedule: [{ day_of_week: 6, starts_at: "10:00", ends_at: "11:00" }] }],
    });
  });

  it("loads actual scheduled sessions separately from recurring class schedules", async () => {
    renderAt();
    expect(await screen.findByText("جلسهٔ جمعه")).toBeInTheDocument();
    expect(screen.getByText("تکرار هفتگی")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "فضای کلاس" })).toHaveLength(2);
    expect(api.teacherSchedule).toHaveBeenCalledWith({ from: "2026-12-12", to: "2026-12-18", scope: "owned", page: 1, pageSize: 50 });
  });

  it("updates URL-backed ownership filters and view state", async () => {
    renderAt();
    await screen.findByText("جلسهٔ جمعه");
    fireEvent.change(screen.getByLabelText("منبع کلاس"), { target: { value: "assigned" } });
    await waitFor(() => expect(api.teacherSchedule).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "assigned", page: 1 })));
    fireEvent.click(screen.getByRole("button", { name: "فهرست" }));
    await waitFor(() => expect(api.teacherSchedule).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "assigned" })));
  });

  it("renders legacy weekly schedules that use day/start/end fields", async () => {
    api.teacherSchedule.mockResolvedValueOnce({
      from_date: "2026-12-12", to_date: "2026-12-18", scope: "owned",
      session_total: 0, recurring_total: 1,
      sessions: [],
      recurring_schedules: [{ class_id: "legacy-class", class_title: "کلاس قدیمی", course_id: "legacy-course", course_title: "قرائت", owner_type: "teacher", start_date: "2026-12-01", end_date: "2027-01-01", weekly_schedule: [{ day: "saturday", start: "09:30", end: "10:30" }] }],
    });
    renderAt("/__integration/g07-auth/teacher/schedule?from=2026-12-12&scope=owned&view=agenda");
    expect(await screen.findByText(/۰۹:۳۰ تا ۱۰:۳۰/)).toBeInTheDocument();
    expect(screen.getByText("کلاس قدیمی")).toBeInTheDocument();
  });
});
