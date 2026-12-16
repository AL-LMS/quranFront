import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import AnalyticsPanel from "./AnalyticsPanel";
import { ThemeProvider } from "../../design-system/ThemeProvider";

const api = vi.hoisted(() => ({
  platformAnalytics: vi.fn(), platformAnalyticsCsvUrl: vi.fn(),
  adminInstitutionAnalytics: vi.fn(), adminInstitutionAnalyticsCsvUrl: vi.fn(),
  teacherAnalytics: vi.fn(), teacherAnalyticsCsvUrl: vi.fn(), studentAnalytics: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "داده در دسترس نیست",
}));
vi.mock("react-apexcharts", () => ({ default: ({ options, series }) => <div data-testid="apex-chart" data-chart-type={options.chart.type} data-series={JSON.stringify(series)} data-labels={JSON.stringify(options.labels || [])} data-colors={JSON.stringify(options.colors || [])} data-legend={String(options.legend?.show ?? false)} /> }));

function renderAnalytics(role, props = {}) {
  const { initialEntries = ["/"], ...panelProps } = props;
  return render(<ThemeProvider><MemoryRouter initialEntries={initialEntries}><AnalyticsPanel role={role} {...panelProps} /></MemoryRouter></ThemeProvider>);
}

describe("role-scoped analytics dashboards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem("al-lms-theme-mode", "light");
    api.platformAnalyticsCsvUrl.mockImplementation(({ dateFrom, dateTo }) => `/api/v2/platform/analytics/export.csv?date_from=${dateFrom}&date_to=${dateTo}`);
    api.platformAnalytics.mockResolvedValue({ scope: "platform", period: { from: "2026-11-15", to: "2026-12-14" }, metrics: { accounts: 12, accounts_in_period: 2, institutions: 0, institutions_in_period: 0, teachers: 1, courses: 2, courses_in_period: 0, classes: 3, classes_in_period: 1, enrollments: 4, enrollments_in_period: 1 }, role_distribution: [{ label: "student", value: 7 }, { label: "platform_admin", value: 1 }], application_status: [{ label: "pending", value: 2 }, { label: "approved", value: 3 }, { label: "rejected", value: 1 }], account_growth: [{ date: "2026-12-10", value: 2 }] });
    api.adminInstitutionAnalytics.mockResolvedValue({ scope: "institution", metrics: { class_count: 0, capacity_percent: null, attendance: {}, assignment_completion: {} }, classes: [], enrollment_trend: [] });
    api.teacherAnalytics.mockResolvedValue({ scope: "teacher", metrics: { class_count: 1, enrolled: 0, attendance: {}, assignment_completion: {}, educational_performance: { assignments: { mean_score_20: "0.00", graded_outcomes: 1 }, exams: { mean_score_20: null, graded_outcomes: 0 } } }, classes: [{ class_id: "class-a", course_id: "course-a", course_title: "قرائت", class_title: "کلاس یک", enrolled: 0, capacity: 10, assignment_completion: {}, educational_performance: {} }], students: [{ class_id: "class-a", class_title: "کلاس یک", display_name: "قرآن‌آموز نمونه", attendance_rate_percent: 100, assignment_completion_percent: 0, assignment_score_20: "0.00", exam_score_20: null }] });
    api.teacherAnalyticsCsvUrl.mockReturnValue("/api/v2/teacher/analytics/export.csv");
    api.studentAnalytics.mockResolvedValue({ scope: "student", metrics: { class_count: 1, academic_score_20: null, attendance: {}, upcoming_assignments: 0, upcoming_exams: 0 }, classes: [{ class_id: "class-a", course_title: "قرائت", class_title: "کلاس یک", academic_score_20: null }], upcoming_assignments: [], upcoming_exams: [] });
  });

  it("renders real platform overview totals including genuine zero values", async () => {
    renderAnalytics("platform_admin");
    await waitFor(() => expect(api.platformAnalytics).toHaveBeenCalled());
    expect(await screen.findByText("همهٔ حساب‌ها")).toBeTruthy();
    expect(screen.getByText("مؤسسه‌های فعال")).toBeTruthy();
    expect(screen.getByRole("link", { name: "دریافت CSV" })).toBeTruthy();
    expect(screen.getByText("درخواست‌های نیازمند بررسی")).toBeTruthy();
    expect(screen.getByRole("link", { name: "رفتن به بررسی درخواست‌ها" }).getAttribute("href")).toBe("/__integration/g07-auth/platform?state=pending");
    expect(screen.getByText("بازهٔ گزارش: ۲۴ آبان ۱۴۰۵ تا ۲۳ آذر ۱۴۰۵")).toBeTruthy();
    expect(screen.getByText("جمع کل: ۸ حساب")).toBeTruthy();
    const charts = screen.getAllByTestId("apex-chart");
    expect(charts.map((chart) => chart.dataset.chartType)).toEqual(["area", "donut", "donut"]);
    expect(JSON.parse(charts[0].dataset.series)[0].data).toEqual([2]);
    expect(JSON.parse(charts[1].dataset.series)).toEqual([7, 1]);
    expect(charts[0].dataset.legend).toBe("true");
    expect(JSON.parse(charts[2].dataset.colors)).toEqual(["#9B641E", "#218C78", "#A83345"]);
    expect(screen.getByText("جمع کل: ۶ درخواست")).toBeTruthy();
    expect(screen.getByText("جمع کل · افزوده در این بازه: ۲")).toBeTruthy();
  });

  it("keeps the selected report tab in view when changing URL-backed sections", async () => {
    const original = HTMLElement.prototype.scrollIntoView;
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    render(<ThemeProvider><MemoryRouter><AnalyticsPanel role="platform_admin" reportMode /></MemoryRouter></ThemeProvider>);
    await screen.findByText("همهٔ حساب‌ها");
    fireEvent.click(screen.getByRole("tab", { name: "اطلاعیه‌ها" }));
    await screen.findByRole("heading", { name: "تحویل اطلاعیه‌ها" });
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(scrollIntoView.mock.calls.at(-1)[0]).toMatchObject({ block: "nearest", inline: "nearest" });
    if (original) HTMLElement.prototype.scrollIntoView = original;
    else delete HTMLElement.prototype.scrollIntoView;
  });

  it("renders aggregate platform reports with explicit definitions and no fabricated zero denominators", async () => {
    api.platformAnalytics.mockResolvedValueOnce({
      scope: "platform", period: { from: "2026-12-01", to: "2026-12-12" },
      metrics: { accounts: 12, accounts_in_period: 2, institutions: 0, teachers: 1, courses: 2, classes: 3, enrollments: 4, capacity_utilization_percent: null, assignment_opportunities_in_period: 0, assignment_submissions_in_period: 0, assignment_participation_percent: null, exam_opportunities_in_period: 0, exam_attempts_in_period: 0, exam_participation_percent: null, attendance_marks_in_period: 0 },
      role_distribution: [{ label: "student", value: 7 }, { label: "platform_admin", value: 1 }],
      application_status: [{ label: "pending", value: 2 }, { label: "approved", value: 3 }, { label: "rejected", value: 1 }],
      account_growth: [{ date: "2026-12-10", value: 2 }], account_status: [{ label: "active", value: 12 }],
      phone_verification: [{ label: "verified", value: 12 }], teacher_affiliation: [{ label: "independent", value: 1 }],
      course_lifecycle: [{ label: "published", value: 2 }], course_publication: [{ label: "approved", value: 1 }],
      class_lifecycle: [{ label: "scheduled", value: 3 }], attendance_status_in_period: [],
      assignment_participation: [{ label: "opportunities", value: 0 }, { label: "submissions", value: 0 }],
      exam_participation: [{ label: "opportunities", value: 0 }, { label: "attempts", value: 0 }],
      announcement_read_state: [], announcement_metrics: { deliveries: 0, unique_recipients: 0, read_deliveries: 0, read_rate_percent: null },
      capacity: { total_capacity: 0, enrolled: 4 }, definitions: { missing_values: "null is unavailable, not zero" },
    });
    function CurrentLocation() { const location = useLocation(); return <output data-testid="report-location">{location.search}</output>; }
    render(<ThemeProvider><MemoryRouter><CurrentLocation /><AnalyticsPanel role="platform_admin" reportMode /></MemoryRouter></ThemeProvider>);
    expect(screen.getByRole("heading", { name: "شاخص‌های سامانه" })).toBeTruthy();
    await screen.findByText("همهٔ حساب‌ها");
    expect(screen.queryByRole("heading", { name: "حساب‌ها، فعال‌سازی و تلفن" })).toBeNull();
    expect(screen.getByText(/بدون درصد رشد برآوردی/)).toBeTruthy();

    const tabs = [
      ["حساب‌ها", "حساب‌ها، فعال‌سازی و تلفن", "accounts"],
      ["مؤسسه‌ها و مربیان", "مؤسسه‌ها و مربیان", "institutions"],
      ["آموزش", "دوره‌ها، کلاس‌ها و ظرفیت", "education"],
      ["عملکرد یادگیری", "مشارکت آموزشی", "learning"],
      ["اطلاعیه‌ها", "تحویل اطلاعیه‌ها", "announcements"],
    ];
    for (const [tabName, heading, key] of tabs) {
      fireEvent.click(screen.getByRole("tab", { name: tabName }));
      expect(await screen.findByRole("heading", { name: heading })).toBeTruthy();
      expect(screen.getByTestId("report-location").textContent).toBe(`?tab=${key}`);
    }
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("charts unique learner-exam participation and reports total attempts separately", async () => {
    api.platformAnalytics.mockResolvedValueOnce({
      scope: "platform", period: { from: "2026-12-01", to: "2026-12-12" },
      metrics: { accounts: 0, accounts_in_period: 0, institutions: 0, teachers: 0, courses: 0, classes: 0, enrollments: 0, exam_opportunities_in_period: 6, exam_participations_in_period: 4, exam_attempts_in_period: 9, exam_participation_percent: 66.7 },
      role_distribution: [], application_status: [], account_growth: [], attendance_status_in_period: [],
    });
    renderAnalytics("platform_admin", { reportMode: true });
    await screen.findByText("همهٔ حساب‌ها");
    fireEvent.click(screen.getByRole("tab", { name: "عملکرد یادگیری" }));
    await screen.findByRole("heading", { name: "مشارکت آموزشی" });
    const chart = screen.getByTestId("apex-chart");
    expect(JSON.parse(chart.dataset.series)[1].name).toBe("مشارکت یکتای قرآن‌آموز-آزمون");
    expect(JSON.parse(chart.dataset.series)[1].data).toEqual([0, 4]);
    expect(screen.getByText("مجموع تلاش‌های آزمون")).toBeInTheDocument();
    expect(screen.getByText("۹")).toBeInTheDocument();
    expect(screen.getByText(/۴ مشارکت یکتای قرآن‌آموز-آزمون از ۶ فرصت/)).toBeInTheDocument();
  });

  it("shows teacher unique exam participation separately from all exam attempts", async () => {
    api.teacherAnalytics.mockResolvedValueOnce({
      scope: "teacher", period: { from: "2026-12-01", to: "2026-12-12" },
      metrics: {
        class_count: 1, enrolled: 2, exam_opportunities_in_period: 6,
        exam_participations_in_period: 4, exam_attempts_in_period: 9,
        exam_participation_percent: 66.7,
        assignment_completion: { expected: 0, completed: 0, graded: 0, completion_percent: null },
        educational_performance: { assignments: { mean_score_20: null, graded_outcomes: 0 }, exams: { mean_score_20: null, graded_outcomes: 0 } },
      }, classes: [], students: [],
    });
    renderAnalytics("teacher", { reportMode: true, initialEntries: ["/?tab=assessments"] });
    await screen.findByRole("heading", { name: "تکلیف‌ها و آزمون‌ها" });
    expect(screen.getByText("مشارکت یکتای قرآن‌آموز-آزمون")).toBeInTheDocument();
    expect(screen.getByText("۴")).toBeInTheDocument();
    expect(screen.getByText("کل تلاش‌های آزمون در بازه")).toBeInTheDocument();
    expect(screen.getByText("۹")).toBeInTheDocument();
    expect(screen.getByText(/۶ فرصت در بازه/)).toBeInTheDocument();
  });

  it("does not substitute total exam attempts when unique participation is missing", async () => {
    api.platformAnalytics.mockResolvedValueOnce({
      scope: "platform", period: { from: "2026-12-01", to: "2026-12-12" },
      metrics: { accounts: 0, accounts_in_period: 0, institutions: 0, teachers: 0, courses: 0, classes: 0, enrollments: 0, exam_opportunities_in_period: 6, exam_participations_in_period: null, exam_attempts_in_period: 9, exam_participation_percent: 88.9 },
      role_distribution: [], application_status: [], account_growth: [], attendance_status_in_period: [],
    });
    renderAnalytics("platform_admin", { reportMode: true });
    await screen.findByText("همهٔ حساب‌ها");
    fireEvent.click(screen.getByRole("tab", { name: "عملکرد یادگیری" }));
    await screen.findByRole("heading", { name: "مشارکت آموزشی" });
    expect(JSON.parse(screen.getByTestId("apex-chart").dataset.series)[1].data).toEqual([0, null]);
    expect(screen.getByText("مجموع تلاش‌های آزمون")).toBeInTheDocument();
    expect(screen.getByText("۹")).toBeInTheDocument();
    expect(screen.getByText(/— مشارکت یکتای قرآن‌آموز-آزمون از ۶ فرصت/)).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.queryByText("۸۸٫۹٪")).toBeNull();
  });

  it("applies a real seven-day range and uses it for the CSV link", async () => {
    renderAnalytics("platform_admin");
    await screen.findByText("شاخص‌های سامانه");
    const rangeButton = screen.getByRole("button", { name: "۷ روز" });
    await waitFor(() => expect(rangeButton).not.toBeDisabled());
    fireEvent.click(rangeButton);
    await waitFor(() => expect(api.platformAnalytics).toHaveBeenLastCalledWith(expect.objectContaining({ dateFrom: expect.any(String), dateTo: expect.any(String) })));
    const [filters] = api.platformAnalytics.mock.calls.at(-1);
    expect((Date.parse(`${filters.dateTo}T00:00:00Z`) - Date.parse(`${filters.dateFrom}T00:00:00Z`)) / 86400000).toBe(6);
    expect(screen.getByRole("link", { name: "دریافت CSV" }).getAttribute("href")).toBe(`/api/v2/platform/analytics/export.csv?date_from=${filters.dateFrom}&date_to=${filters.dateTo}`);
  });

  it.each([7, 30, 90])("keeps the %i-day quick range and CSV dates in sync", async (days) => {
    renderAnalytics("platform_admin");
    const rangeButton = screen.getByRole("button", { name: `${numberFaForTest(days)} روز` });
    await waitFor(() => expect(rangeButton).not.toBeDisabled());
    fireEvent.click(rangeButton);
    await waitFor(() => expect(rangeButton).toHaveAttribute("aria-pressed", "true"));
    const url = new URL(screen.getByRole("link", { name: "دریافت CSV" }).getAttribute("href"), "https://local.test");
    const from = url.searchParams.get("date_from");
    const to = url.searchParams.get("date_to");
    expect((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000).toBe(days - 1);
  });

  it("applies teacher class filters and exposes a scoped CSV export", async () => {
    renderAnalytics("teacher");
    await screen.findByText("شاخص‌های کلاس");
    expect(screen.getByText("میانگین تکلیف‌های نمره‌دار")).toBeTruthy();
    expect(screen.getByText("میانگین نتایج آزمون")).toBeTruthy();
    expect(screen.getAllByText((_, element) => element?.classList.contains("analytics-score-value") && element.textContent === "۰از۲۰")).toHaveLength(2);
    expect(await screen.findByText("قرآن‌آموز نمونه")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("کلاس"), { target: { value: "class-a" } });
    await waitFor(() => expect(api.teacherAnalytics).toHaveBeenLastCalledWith(expect.objectContaining({ classId: "class-a" })));
    expect(screen.getByRole("link", { name: "دریافت CSV" }).getAttribute("href")).toBe("/api/v2/teacher/analytics/export.csv");
  });

  it("keeps owned versus assigned report scope URL-backed and sends it to the API", async () => {
    function CurrentLocation() { const location = useLocation(); return <output data-testid="teacher-report-location">{location.search}</output>; }
    render(<ThemeProvider><MemoryRouter initialEntries={["/?ownership=assigned"]}><CurrentLocation /><AnalyticsPanel role="teacher" reportMode /></MemoryRouter></ThemeProvider>);
    await waitFor(() => expect(api.teacherAnalytics).toHaveBeenLastCalledWith(expect.objectContaining({ ownership: "assigned" })));
    fireEvent.change(screen.getByLabelText("نوع دسترسی"), { target: { value: "owned" } });
    expect(await screen.findByTestId("teacher-report-location")).toHaveTextContent("ownership=owned");
    await waitFor(() => expect(api.teacherAnalytics).toHaveBeenLastCalledWith(expect.objectContaining({ ownership: "owned" })));
    expect(screen.getByRole("link", { name: "دریافت CSV" })).toBeInTheDocument();
  });

  it("keeps missing student grades distinct from zero and omits management CSV", async () => {
    renderAnalytics("student");
    await screen.findByText("هنوز نمره‌ای منتشر نشده است.");
    expect(screen.getByRole("region", { name: "روند نمره‌های منتشرشده به تفکیک کلاس" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "دریافت CSV" })).toBeNull();
    expect(screen.getByText("بدون نتیجهٔ منتشرشده")).toBeTruthy();
  });

  it("loads institution reports only with the server-resolved institution scope", async () => {
    renderAnalytics("institution", { institutionId: "institution-a", reportMode: true });
    await waitFor(() => expect(api.adminInstitutionAnalytics).toHaveBeenCalledWith("institution-a", expect.any(Object)));
    expect(screen.getByRole("tab", { name: "ثبت‌نام" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "عملکرد کلاس‌ها" })).toBeInTheDocument();
    expect(screen.getByText("فیلترهای گزارش")).toBeInTheDocument();
  });

  it("keeps institution report tabs in the URL and shows real attendance semantics", async () => {
    api.adminInstitutionAnalytics.mockResolvedValueOnce({
      scope: "institution",
      metrics: { class_count: 1, active_teacher_count: 1, enrolled: 2, capacity: 4, capacity_percent: 50, attendance: { expected: 4, recorded: 3, unrecorded: 1, present: 2, late: 0, absent: 1, attendance_rate_percent: 66.7 }, assignment_completion: {} },
      classes: [], enrollment_trend: [],
    });
    renderAnalytics("institution", { institutionId: "institution-a", reportMode: true, initialEntries: ["/?tab=attendance"] });
    expect(await screen.findByText("نرخ حضور به‌موقع یا حاضر")).toBeInTheDocument();
    expect(screen.getByText("۶۶٫۷٪")).toBeInTheDocument();
  });

  it("renders a single enrollment datapoint as a compact metric and formats Persian percentages", async () => {
    api.adminInstitutionAnalytics.mockResolvedValueOnce({
      scope: "institution",
      metrics: { class_count: 1, active_teacher_count: 1, enrolled: 2, capacity: 4, capacity_percent: 50, attendance: {}, assignment_completion: {} },
      classes: [], enrollment_trend: [{ date: "2026-12-10", value: 1 }],
    });
    renderAnalytics("institution", { institutionId: "institution-a" });
    expect(await screen.findByText("۵۰٪")).toBeInTheDocument();
    expect(screen.getByText("یک دادهٔ ثبت‌شده در این بازه")).toBeInTheDocument();
    expect(screen.queryByTestId("apex-chart")).not.toBeInTheDocument();
  });

  it("progressively reveals class-performance rows without changing report totals or CSV filters", async () => {
    const classTitles = ["آلفا", "بتا", "گاما", "دلتا", "اپسیلون", "زتا", "اتا"];
    api.adminInstitutionAnalyticsCsvUrl.mockReturnValue("/institution-report.csv");
    api.adminInstitutionAnalytics.mockResolvedValueOnce({
      scope: "institution",
      metrics: { class_count: 7, active_teacher_count: 2, enrolled: 8, capacity: 20, capacity_percent: 40, attendance: {}, assignment_completion: {} },
      classes: Array.from({ length: 7 }, (_, index) => ({
        class_id: `class-${index + 1}`, class_title: classTitles[index], course_title: "قرائت",
        enrolled: index, capacity: 5, attendance: {}, assignment_completion: {}, educational_performance: {},
      })),
      enrollment_trend: [],
    });
    renderAnalytics("institution", { institutionId: "institution-a", reportMode: true, initialEntries: ["/?tab=class-performance"] });
    expect(await screen.findByRole("row", { name: /آلفا/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /اپسیلون/ })).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /زتا/ })).not.toBeInTheDocument();
    expect(screen.getByText("۵ از ۷ کلاس")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /نمایش ۲ کلاس دیگر/ }));
    expect(await screen.findByRole("row", { name: /زتا/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /اتا/ })).toBeInTheDocument();
    expect(screen.getByText("۷ از ۷ کلاس")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "دریافت CSV" })).toBeInTheDocument();
    expect(api.adminInstitutionAnalyticsCsvUrl).toHaveBeenCalledWith("institution-a", expect.any(Object));
  });

  it("keeps missing trend values distinct from a recorded zero", async () => {
    api.adminInstitutionAnalytics.mockResolvedValueOnce({
      scope: "institution", metrics: { class_count: 0, active_teacher_count: 0, enrolled: 0, capacity: 0, capacity_percent: null, attendance: {}, assignment_completion: {} },
      classes: [], enrollment_trend: [{ date: "2026-12-10", value: null }, { date: "2026-12-11", value: 0 }],
    });
    renderAnalytics("institution", { institutionId: "institution-a" });
    expect(await screen.findByRole("button", { name: /داده ثبت نشده/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /2026-12-11: ۰/ })).toBeInTheDocument();
  });
});

function numberFaForTest(value) { return new Intl.NumberFormat("fa-IR").format(value); }
