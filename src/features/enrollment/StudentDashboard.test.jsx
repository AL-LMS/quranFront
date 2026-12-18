import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../design-system/ThemeProvider";
import StudentDashboard from "./StudentDashboard";

const api = vi.hoisted(() => ({
  studentWorkspace: vi.fn(), studentAssignmentSummary: vi.fn(), studentExamSummary: vi.fn(), studentAttendance: vi.fn(), notifications: vi.fn(), studentEnrollmentRequests: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "اطلاعات آموزشی دریافت نشد.",
}));

function renderDashboard() {
  return render(<ThemeProvider><MemoryRouter initialEntries={["/student"]}><Routes>
    <Route path="/student" element={<Outlet context={{ profile: { display_name: "آوا" } }} />}>
      <Route index element={<StudentDashboard />} />
    </Route>
  </Routes></MemoryRouter></ThemeProvider>);
}

describe("Student learning dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.studentWorkspace.mockResolvedValue({
      class_count: 1,
      items: [{ class_id: "class-1", class_title: "روخوانی", course_title: "قرآن", owner_type: "teacher", teacher_name: "مربی نمونه" }],
      upcoming_sessions: [{ session_id: "session-1", class_id: "class-1", course_title: "قرآن", class_title: "روخوانی", session_title: "جلسهٔ آینده", starts_at: "2027-01-03T08:30:00Z" }],
      recent_report_cards: [{ report_card_id: "report-1", class_id: "class-1", class_title: "روخوانی", course_title: "قرآن", version: 2, academic_score_20: "18.50", published_at: "2026-12-15T10:00:00Z" }],
    });
    api.studentAssignmentSummary.mockResolvedValue({ available: 2, needs_work: 1 });
    api.studentExamSummary.mockResolvedValue({ available: 1, upcoming: 2, results: 1 });
    api.studentAttendance.mockResolvedValue({ summary: { present: 2, late: 1, absent: 0, unrecorded: 3 } });
    api.notifications.mockResolvedValue({ items: [{ id: "notice-1", class_id: "class-1", title: "محتوای تازه", body: "یک منبع آموزشی منتشر شد.", created_at: "2026-12-15T10:00:00Z" }] });
    api.studentEnrollmentRequests.mockResolvedValue({ items: [] });
  });

  it("renders real student-scoped actions, upcoming sessions and published report cards", async () => {
    renderDashboard();
    expect(await screen.findByRole("heading", { name: "خوش آمدید، آوا" })).toBeInTheDocument();
    expect(await screen.findByText("جلسهٔ آینده")).toBeInTheDocument();
    expect(screen.getByText("۱۸٫۵ از ۲۰")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ادامهٔ یادگیری/ })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1");
    expect(screen.getByRole("link", { name: "برنامهٔ کامل کلاس‌ها" })).toHaveAttribute("href", "/__integration/g07-auth/student/schedule");
    const classesHeading = screen.getByRole("heading", { name: "کلاس‌های من" });
    const sessionsHeading = screen.getByRole("heading", { name: "جلسه‌های پیش‌رو" });
    expect(Boolean(classesHeading.compareDocumentPosition(sessionsHeading) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(screen.getByRole("link", { name: /جلسهٔ آینده/ })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1?tab=sessions");
    expect(screen.getByRole("link", { name: /کارنامهٔ نسخهٔ ۲/ })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1?tab=gradebook");
    expect(screen.getByRole("link", { name: /محتوای تازه/ })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1");
    expect(screen.getByRole("link", { name: "محتوای آموزشی" })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1?tab=materials");
    expect(screen.getByRole("link", { name: "تکلیف‌ها", exact: true })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1?tab=assignments");
    expect(screen.getByRole("link", { name: "آزمون‌ها", exact: true })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-1?tab=exams");
    expect(screen.getByText("آزمون پیش‌رو")).toBeInTheDocument();
    expect(screen.getAllByText("۲").length).toBeGreaterThan(0);
    expect(screen.getByText(/پیشرفت ذخیره‌شدهٔ مطالعه/)).toBeInTheDocument();
  });

  it("shows focused onboarding for a zero-enrollment student without irrelevant zero summaries", async () => {
    api.studentWorkspace.mockResolvedValue({ class_count: 0, items: [], upcoming_sessions: [], recent_report_cards: [] });
    api.studentAssignmentSummary.mockResolvedValue({ available: 0, needs_work: 0 });
    api.studentExamSummary.mockResolvedValue({ available: 0, upcoming: 0, results: 0 });
    api.studentAttendance.mockResolvedValue({ summary: { present: 0, late: 0, absent: 0, unrecorded: 0 } });
    api.notifications.mockResolvedValue({ items: [] });
    renderDashboard();
    expect(await screen.findByRole("heading", { name: "برای آغاز، یک دورهٔ مناسب پیدا کنید" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "جست‌وجوی دوره‌ها" })).toHaveAttribute("href", "/__integration/g07-auth/student/discovery");
    expect(screen.queryByRole("region", { name: "خلاصهٔ یادگیری" })).not.toBeInTheDocument();
    expect(screen.queryByText("جلسهٔ آینده‌ای ثبت نشده است")).not.toBeInTheDocument();
    expect(screen.queryByText("کارنامهٔ منتشرشده‌ای ندارید")).not.toBeInTheDocument();
    expect(screen.getByText("اعلان تازه‌ای ندارید")).toBeInTheDocument();
    expect(screen.queryByText(/درصد پیشرفت/)).not.toBeInTheDocument();
  });

  it("offers retry when the authorized dashboard request fails", async () => {
    api.studentWorkspace.mockRejectedValueOnce(new Error("temporary failure"));
    renderDashboard();
    expect(await screen.findByRole("heading", { name: "فضای یادگیری در دسترس نیست" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    await waitFor(() => expect(api.studentWorkspace).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("جلسهٔ آینده")).toBeInTheDocument();
  });

  it("keeps notification failures separate and offers a bounded retry", async () => {
    api.notifications.mockRejectedValueOnce(new Error("temporary failure"));
    renderDashboard();
    expect(await screen.findByText("اعلان‌ها بارگذاری نشدند")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    await waitFor(() => expect(api.notifications).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("محتوای تازه")).toBeInTheDocument();
  });
});
