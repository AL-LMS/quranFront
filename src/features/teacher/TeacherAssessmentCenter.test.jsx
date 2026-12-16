import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TeacherAssessmentCenter from "./TeacherAssessmentCenter";

const api = vi.hoisted(() => ({ teacherAssessmentCenter: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: (error) => error?.message || "خطا",
}));

const assignment = {
  kind: "assignment", activity_id: "assignment-a", class_id: "class-a", class_title: "روخوانی مقدماتی",
  course_id: "course-a", course_title: "قرآن کریم", owner_type: "teacher", institution_name: null,
  title: "تمرین سوره", lifecycle_status: "published", due_at: "2027-01-05T10:00:00Z",
  max_score: "20", submission_count: 2, attempt_count: 3, pending_review_count: 1,
  reviewed_count: 1, results_published: false, question_count: 0,
  pending_submission_id: "submission-a", pending_attempt_id: null, pending_attempt_number: 2,
  result_status: "needs_review",
};
const exam = {
  ...assignment, kind: "exam", activity_id: "exam-a", title: "آزمون تجوید", lifecycle_status: "published",
  due_at: null, opens_at: "2027-01-05T10:00:00Z", closes_at: "2027-01-06T10:00:00Z",
  max_score: null, submission_count: 0, attempt_count: 4, pending_review_count: 1,
  reviewed_count: 2, results_published: false, question_count: 5,
  pending_submission_id: null, pending_attempt_id: "attempt-a", pending_attempt_number: null,
  result_status: "needs_review",
};
function payload(items = [assignment], total = items.length) {
  return { items, total, page: 1, page_size: 20, summary: {
    assignment_count: 3, exam_count: 2, draft_assignments: 1, published_assignments: 2,
    draft_exams: 0, published_exams: 2, pending_assignment_reviews: 2,
    pending_exam_reviews: 1, released_exam_results: 1,
  } };
}
function LocationView() { const location = useLocation(); return <output data-testid="route-search">{location.search}</output>; }
function renderPage(path = "/__integration/g07-auth/teacher/assessments?view=queue") {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/__integration/g07-auth/teacher/assessments" element={<><TeacherAssessmentCenter /><LocationView /></>} /></Routes></MemoryRouter>);
}

beforeEach(() => { vi.clearAllMocks(); api.teacherAssessmentCenter.mockResolvedValue(payload()); });

describe("TeacherAssessmentCenter", () => {
  it("shows server counts and distinguishes assignment attempts from exam attempts", async () => {
    api.teacherAssessmentCenter.mockResolvedValue(payload([assignment, exam]));
    renderPage();
    expect((await screen.findAllByText("صف بازبینی")).length).toBe(2);
    await screen.findByText("تمرین سوره");
    expect(document.querySelectorAll(".teacher-assessment-summary .al-stat-card")[0].textContent).toContain("۳");
    expect(screen.getByText("تلاش یکتا برای این آزمون").parentElement.textContent).toContain("۴");
    expect(screen.getByText("ارسال").parentElement.textContent).toContain("۲");
  });

  it("keeps view and ownership filters in the URL and sends bounded filters to the API", async () => {
    renderPage();
    await screen.findByText("تمرین سوره");
    fireEvent.click(screen.getByRole("button", { name: "آزمون‌ها" }));
    await waitFor(() => expect(screen.getByTestId("route-search").textContent).toContain("view=exams"));
    fireEvent.change(screen.getByLabelText("نوع کلاس"), { target: { value: "assigned" } });
    await waitFor(() => expect(screen.getByTestId("route-search").textContent).toContain("ownership=assigned"));
    expect(api.teacherAssessmentCenter).toHaveBeenLastCalledWith(expect.objectContaining({ view: "exams", ownership: "assigned" }));
  });

  it("deep-links a pending assignment to its class, activity, submission and attempt", async () => {
    renderPage();
    await screen.findByText("تمرین سوره");
    const link = screen.getByRole("link", { name: "رفتن به بازبینی" });
    expect(link.getAttribute("href")).toContain("/teacher/workspace/classes/class-a?");
    expect(link.getAttribute("href")).toContain("tab=assignments");
    expect(link.getAttribute("href")).toContain("assignment=assignment-a");
    expect(link.getAttribute("href")).toContain("submission=submission-a");
    expect(link.getAttribute("href")).toContain("attempt=2");
  });

  it("shows honest empty and retryable error states without mock data", async () => {
    api.teacherAssessmentCenter.mockRejectedValueOnce(new Error("عدم دسترسی به مرکز"));
    renderPage();
    expect(await screen.findByText("عدم دسترسی به مرکز")).toBeTruthy();
    api.teacherAssessmentCenter.mockResolvedValueOnce(payload([], 0));
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(await screen.findByText("موردی برای بازبینی ندارید")).toBeTruthy();
  });
});
