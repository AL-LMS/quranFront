import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InstitutionDashboard from "./InstitutionDashboard";

const api = vi.hoisted(() => ({
  adminInstitutionAnalytics: vi.fn(),
  adminCourses: vi.fn(),
  adminInstitutionAttendanceSummary: vi.fn(),
  adminInstitutionGradebookSummary: vi.fn(),
}));
vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "داده در دسترس نیست",
}));
vi.mock("./InstitutionAdminLayout", () => ({
  useInstitutionAdminContext: () => ({
    authority: { institution_name: "مؤسسهٔ نمونه" },
    summary: { institution: { name: "مؤسسهٔ نمونه", code: "sample", status: "active" }, total: 3, members: { active: 2, suspended: 1, removed: 0 } },
    institutionId: "institution-a",
    query: "?institution=institution-a",
    coursesEnabled: true,
  }),
}));
vi.mock("../../analytics/AnalyticsPanel", () => ({ default: ({ role, institutionId }) => <output data-testid="institution-analytics">{role}:{institutionId}</output> }));

function renderDashboard() {
  return render(<MemoryRouter><InstitutionDashboard /></MemoryRouter>);
}

describe("institution dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.adminInstitutionAnalytics.mockResolvedValue({ metrics: { class_count: 7, active_teacher_count: 3, enrolled: 12 }, classes: [], enrollment_trend: [] });
    api.adminCourses.mockResolvedValue({ items: [{ id: "course-a" }, { id: "course-b" }], total: 2 });
    api.adminInstitutionAttendanceSummary.mockResolvedValue({ sessions: [{ session_id: "session-a", class_title: "کلاس نمونه", title: "جلسهٔ اول", starts_at: "2026-12-15T08:30:00Z", present: 2, absent: 0, enrolled: 3, recorded: 2 }] });
    api.adminInstitutionGradebookSummary.mockResolvedValue({ classes: [{ class_id: "class-a", class_title: "کلاس نمونه", graded_count: 1, student_count: 3, mean_score_20: "18.50" }] });
  });

  it("renders concise, accurately labeled scoped educational metrics and real summaries", async () => {
    renderDashboard();
    expect(await screen.findByText("مربیان فعال در کلاس‌ها")).toBeInTheDocument();
    expect(screen.getByText("کلاس‌های مؤسسه")).toBeInTheDocument();
    expect(screen.getByText("ثبت‌نام فعال در کلاس‌ها")).toBeInTheDocument();
    expect(screen.getByText("جمع ثبت‌نام‌ها؛ شمار افراد یکتا نیست")).toBeInTheDocument();
    expect(screen.getByText("دوره‌های مؤسسه")).toBeInTheDocument();
    expect(screen.getByText("مؤسسهٔ نمونه")).toBeInTheDocument();
    expect(await screen.findAllByText("کلاس نمونه")).toHaveLength(2);
    expect(screen.getByText(/حاضر ۲ · غایب ۰ · ثبت‌نشده ۱/)).toBeInTheDocument();
    expect(screen.getByText("۱۸٫۵ از ۲۰")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /مدیریت اعضا/ })).toHaveAttribute("href", "/__integration/g07-auth/members?institution=institution-a");
    expect(screen.getByRole("link", { name: /دوره‌ها و کلاس‌ها/ })).toHaveAttribute("href", "/__integration/g07-auth/courses?institution=institution-a");
    expect(screen.getByRole("link", { name: /گزارش‌های آموزشی/ })).toHaveAttribute("href", "/__integration/g07-auth/reports?institution=institution-a");
    expect(api.adminInstitutionAnalytics).toHaveBeenCalledWith("institution-a");
    expect(api.adminCourses).toHaveBeenCalledWith("institution-a");
    expect(api.adminInstitutionAttendanceSummary).toHaveBeenCalledWith("institution-a");
    expect(api.adminInstitutionGradebookSummary).toHaveBeenCalledWith("institution-a");
  });

  it("shows retryable errors rather than substituting dashboard data", async () => {
    api.adminInstitutionAttendanceSummary.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce({ sessions: [] });
    renderDashboard();
    expect(await screen.findByRole("heading", { name: "گزارش حضور در دسترس نیست" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    await waitFor(() => expect(api.adminInstitutionAttendanceSummary).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("هنوز گزارشی برای جلسه‌ها ثبت نشده است")).toBeInTheDocument();
  });

  it("uses the complete server total instead of treating a bounded page as the full directory", async () => {
    api.adminCourses.mockResolvedValue({ items: Array.from({ length: 100 }, (_, index) => ({ id: `course-${index}` })), total: 145 });
    renderDashboard();
    expect(await screen.findByText("۱۴۵")).toBeInTheDocument();
    expect(screen.getByText("تعداد کامل دوره‌ها در محدودهٔ مؤسسه")).toBeInTheDocument();
  });

  it("does not report a course-list failure as a zero count", async () => {
    api.adminCourses.mockRejectedValueOnce({ status: 503 });
    renderDashboard();
    expect(await screen.findByRole("heading", { name: "فهرست دوره‌ها در دسترس نیست" })).toBeInTheDocument();
    expect(screen.getByText("فهرست دوره‌ها در دسترس نیست؛ نتیجه صفر فرض نشده است.")).toBeInTheDocument();
  });
});
