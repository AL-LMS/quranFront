import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import AnalyticsPanel from "./AnalyticsPanel";

const api = vi.hoisted(() => ({
  platformAnalytics: vi.fn(), platformAnalyticsCsvUrl: vi.fn(),
  adminInstitutionAnalytics: vi.fn(), adminInstitutionAnalyticsCsvUrl: vi.fn(),
  teacherAnalytics: vi.fn(), teacherAnalyticsCsvUrl: vi.fn(), studentAnalytics: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "داده در دسترس نیست",
}));

describe("role-scoped analytics dashboards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.platformAnalyticsCsvUrl.mockReturnValue("/api/v2/platform/analytics/export.csv");
    api.platformAnalytics.mockResolvedValue({ scope: "platform", period: { from: "2026-11-15", to: "2026-12-14" }, metrics: { accounts: 12, accounts_in_period: 2, institutions: 0, institutions_in_period: 0, teachers: 1, courses: 2, courses_in_period: 0, classes: 3, classes_in_period: 1, enrollments: 4, enrollments_in_period: 1 }, role_distribution: [{ label: "student", value: 7 }, { label: "platform_admin", value: 1 }], application_status: [{ label: "pending", value: 2 }, { label: "approved", value: 3 }], account_growth: [{ date: "2026-12-10", value: 2 }] });
    api.adminInstitutionAnalytics.mockResolvedValue({ scope: "institution", metrics: { class_count: 0, capacity_percent: null, attendance: {}, assignment_completion: {} }, classes: [], enrollment_trend: [] });
    api.teacherAnalytics.mockResolvedValue({ scope: "teacher", metrics: { class_count: 1, enrolled: 0, attendance: {}, assignment_completion: {}, educational_performance: { assignments: { mean_score_20: "0.00", graded_outcomes: 1 }, exams: { mean_score_20: null, graded_outcomes: 0 } } }, classes: [{ class_id: "class-a", course_id: "course-a", course_title: "قرائت", class_title: "کلاس یک", enrolled: 0, capacity: 10, assignment_completion: {}, educational_performance: {} }], students: [{ class_id: "class-a", class_title: "کلاس یک", display_name: "قرآن‌آموز نمونه", attendance_rate_percent: 100, assignment_completion_percent: 0, assignment_score_20: "0.00", exam_score_20: null }] });
    api.teacherAnalyticsCsvUrl.mockReturnValue("/api/v2/teacher/analytics/export.csv");
    api.studentAnalytics.mockResolvedValue({ scope: "student", metrics: { class_count: 1, academic_score_20: null, attendance: {}, upcoming_assignments: 0, upcoming_exams: 0 }, classes: [{ class_id: "class-a", course_title: "قرائت", class_title: "کلاس یک", academic_score_20: null }], upcoming_assignments: [], upcoming_exams: [] });
  });

  it("renders real platform overview totals including genuine zero values", async () => {
    render(<MemoryRouter><AnalyticsPanel role="platform_admin" /></MemoryRouter>);
    await waitFor(() => expect(api.platformAnalytics).toHaveBeenCalled());
    expect(await screen.findByText("همهٔ حساب‌ها")).toBeTruthy();
    expect(screen.getByText("مؤسسه‌های فعال")).toBeTruthy();
    expect(screen.getByRole("link", { name: "دریافت CSV" })).toBeTruthy();
    expect(screen.getByText("درخواست‌های نیازمند بررسی")).toBeTruthy();
    expect(screen.getByRole("link", { name: "رفتن به بررسی درخواست‌ها" }).getAttribute("href")).toBe("/__integration/g07-auth/platform?state=pending");
    expect(screen.getByText("بازهٔ گزارش: ۲۴ آبان ۱۴۰۵ تا ۲۳ آذر ۱۴۰۵")).toBeTruthy();
    expect(screen.getByText("از مجموع ۸ نقش ثبت‌شده")).toBeTruthy();
  });

  it("applies teacher class filters and exposes a scoped CSV export", async () => {
    render(<AnalyticsPanel role="teacher" />);
    await screen.findByText("شاخص‌های کلاس");
    expect(screen.getByText("میانگین تکلیف‌های نمره‌دار")).toBeTruthy();
    expect(screen.getByText("میانگین نتایج آزمون")).toBeTruthy();
    expect(screen.getAllByText("۰/۲۰").length).toBe(2);
    expect(await screen.findByText("قرآن‌آموز نمونه")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("کلاس"), { target: { value: "class-a" } });
    await waitFor(() => expect(api.teacherAnalytics).toHaveBeenLastCalledWith(expect.objectContaining({ classId: "class-a" })));
    expect(screen.getByRole("link", { name: "دریافت CSV" }).getAttribute("href")).toBe("/api/v2/teacher/analytics/export.csv");
  });

  it("keeps missing student grades distinct from zero and omits management CSV", async () => {
    render(<AnalyticsPanel role="student" />);
    await screen.findByText("هنوز نمره‌ای منتشر نشده است.");
    expect(screen.getByRole("region", { name: "روند نمره‌های منتشرشده به تفکیک کلاس" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "دریافت CSV" })).toBeNull();
    expect(screen.getByText("بدون نتیجهٔ منتشرشده")).toBeTruthy();
  });

  it("loads institution reports only with the server-resolved institution scope", async () => {
    render(<AnalyticsPanel role="institution" institutionId="institution-a" />);
    await waitFor(() => expect(api.adminInstitutionAnalytics).toHaveBeenCalledWith("institution-a", expect.any(Object)));
  });
});
