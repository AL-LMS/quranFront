import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TeacherLearningDashboard from "./TeacherLearningDashboard";

const api = vi.hoisted(() => ({ teacherWorkspace: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "دریافت برنامه با خطا روبه‌رو شد.",
}));

const workspace = {
  teacher_name: "مربی نمونه",
  class_count: 2,
  independently_owned_class_count: 1,
  institution_assigned_class_count: 1,
  scheduled_class_count: 1,
  class_registration_count: 9,
  pending_assignment_reviews: 2,
  pending_exam_reviews: 1,
  items: [
    { class_id: "owned-a", course_title: "روخوانی", class_title: "گروه یک", owner_type: "teacher", teaching_relationship: "independent_owner", class_status: "scheduled", enrolled_count: 4, pending_assignment_reviews: 2, pending_exam_reviews: 0 },
    { class_id: "assigned-b", course_title: "تجوید", class_title: "گروه دو", owner_type: "institution", teaching_relationship: "institution_assignment", institution_name: "مؤسسهٔ نمونه", class_status: "draft", enrolled_count: 5, pending_assignment_reviews: 0, pending_exam_reviews: 1 },
  ],
  upcoming_sessions: [{ session_id: "session-a", class_id: "owned-a", session_title: "جلسهٔ آینده", course_title: "روخوانی", class_title: "گروه یک", starts_at: "2027-01-03T08:30:00Z", ends_at: "2027-01-03T09:30:00Z", owner_type: "teacher" }],
};

describe("Teacher daily overview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherWorkspace.mockResolvedValue(workspace);
  });

  it("separates owned and assigned teaching, registrations, schedule and actionable reviews", async () => {
    render(<MemoryRouter><TeacherLearningDashboard /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "خوش آمدید، مربی نمونه" })).toBeInTheDocument();
    await screen.findByText("جلسهٔ آینده");
    expect(screen.getByText("کلاس‌های مستقل")).toBeInTheDocument();
    expect(screen.getByText("کلاس‌های مؤسسه‌ای")).toBeInTheDocument();
    expect(screen.getByText("جمع ثبت‌نام‌های هر کلاس؛ نه تعداد قرآن‌آموزان یکتا")).toBeInTheDocument();
    expect(screen.getByText("جلسهٔ آینده")).toBeInTheDocument();
    expect(screen.getByText("صف بازبینی")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /بازبینی تکلیف/ })).toHaveAttribute("href", expect.stringContaining("owned-a"));
    expect(screen.getByRole("link", { name: /تصحیح آزمون/ })).toHaveAttribute("href", expect.stringContaining("assigned-b"));
    expect(screen.getByText("مؤسسهٔ نمونه")).toBeInTheDocument();
    expect(api.teacherWorkspace).toHaveBeenCalledTimes(1);
  });

  it("shows an honest empty schedule while keeping retry available after an API error", async () => {
    api.teacherWorkspace.mockRejectedValueOnce(new Error("unavailable"));
    render(<MemoryRouter><TeacherLearningDashboard /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("دریافت برنامه با خطا روبه‌رو شد.");
    api.teacherWorkspace.mockResolvedValueOnce({ ...workspace, upcoming_sessions: [], items: [] });
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(await screen.findByText("جلسهٔ آینده‌ای ثبت نشده است")).toBeInTheDocument();
    await waitFor(() => expect(api.teacherWorkspace).toHaveBeenCalledTimes(2));
  });
});
