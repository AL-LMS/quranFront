import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StudentProgressPage from "./StudentProgressPage";

const api = vi.hoisted(() => ({ studentAnalytics: vi.fn(), studentWorkspace: vi.fn(), studentAttendance: vi.fn(), studentActivities: vi.fn(), studentReportCards: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "داده دریافت نشد" }));
const analytics = { metrics: { class_count: 1, academic_score_20: null, graded_outcomes: 0, attendance: { present: 2, late: 1 }, upcoming_assignments: 1, upcoming_exams: 0 }, classes: [{ class_id: "class-a", class_title: "کلاس تجوید", academic_score_20: null, grade_status: "incomplete", graded_outcomes: 0 }] };
function renderAt(path = "/student/progress") { return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/student/progress" element={<><StudentProgressPage /><LocationView /></>} /></Routes></MemoryRouter>); }
function LocationView() { const location = useLocation(); return <output data-testid="location">{location.search}</output>; }

beforeEach(() => {
  vi.clearAllMocks();
  api.studentAnalytics.mockResolvedValue(analytics);
  api.studentWorkspace.mockResolvedValue({ items: [{ class_id: "class-a", class_title: "کلاس تجوید", course_title: "تجوید" }] });
  api.studentAttendance.mockResolvedValue({ summary: { present: 2, late: 1, absent: 0, excused: 0, unrecorded: 1 }, items: [{ session_id: "session-a", class_id: "class-a", session_title: "جلسهٔ اول", class_title: "کلاس تجوید", starts_at: "2026-12-18T07:00:00Z", attendance_status: "unrecorded" }] });
  api.studentActivities.mockResolvedValue({ items: [{ kind: "assignment", activity_id: "assignment-a", class_id: "class-a", title: "تمرین منتشرشده", course_title: "تجوید", class_title: "کلاس تجوید", state: "graded", released: true }], total: 1, summary: { released_results: 1 } });
  api.studentReportCards.mockResolvedValue({ items: [{ id: "report-a", class_id: "class-a", version: 2, published_at: "2026-12-17T10:00:00Z", snapshot: { academic_score_20: "18.50", academic: [{ category: "assignment", mean_20: "18.50", items: [{ source_id: "a1", title: "تمرین اول", score_20: "18.50" }] }], skills: [{ skill: "tajweed", score_20: "19", feedback: "آفرین" }] } }] });
});

describe("Student progress and released learning evidence", () => {
  it("shows real aggregate progress and distinguishes missing from a zero grade", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { name: "پیشرفت من" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "کلاس تجوید" })).toBeTruthy();
    expect(screen.getAllByText(/هنوز نمرهٔ منتشرشده‌ای نیست/).length).toBeGreaterThan(0);
    expect(screen.getByText(/حضور و تأخیر ثبت‌شده/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "بررسی تکلیف‌ها و آزمون‌های پیش‌رو" })).toHaveAttribute("href", "/__integration/g07-auth/student/activities?view=actionable");
  });

  it("isolates released 20-point scores in Persian reading order", async () => {
    api.studentAnalytics.mockResolvedValue({ ...analytics, metrics: { ...analytics.metrics, academic_score_20: "17.4" }, classes: [{ ...analytics.classes[0], academic_score_20: "17.4", grade_status: "graded" }] });
    renderAt();
    const scores = await screen.findAllByText(/۱۷٫۴ از ۲۰/);
    expect(scores.length).toBeGreaterThan(0);
    expect(scores[0]).toHaveAttribute("dir", "rtl");
  });

  it("loads only released activity records and deep-links to the authorized class feedback", async () => {
    renderAt("/student/progress?tab=results&class_id=class-a");
    expect(await screen.findByRole("heading", { name: "نتیجه‌ها و بازخوردها" })).toBeTruthy();
    await screen.findByText("تمرین منتشرشده");
    expect(api.studentActivities).toHaveBeenCalledWith({ view: "released", class_id: "class-a", page: 1, page_size: 20 });
    expect(screen.getByRole("link", { name: "دیدن نمره و بازخورد" })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-a?tab=assignments&assignment=assignment-a");
    expect(screen.queryByText(/answer_key|correct_answer|grading_rule/i)).toBeNull();
  });

  it("shows student attendance with unrecorded distinct from absence", async () => {
    renderAt("/student/progress?tab=attendance&class_id=class-a");
    expect(await screen.findByRole("heading", { name: "تاریخچهٔ حضور من" })).toBeTruthy();
    expect((await screen.findAllByText("ثبت‌نشده")).length).toBeGreaterThan(1);
    expect(screen.getByText("غایب")).toBeTruthy();
    expect(screen.getByText(/جلسه بدون ثبت وضعیت؛ غیبت محسوب نمی‌شود/)).toBeTruthy();
  });

  it("opens an accessible immutable report-card detail with published skill feedback", async () => {
    renderAt("/student/progress?tab=reports");
    await screen.findByRole("heading", { name: "کارنامه‌های منتشرشده" });
    fireEvent.click(await screen.findByRole("button", { name: "مشاهدهٔ جزئیات" }));
    expect(await screen.findByRole("dialog", { name: "کارنامهٔ ۲" })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: "بستن جزئیات کارنامه" })).toHaveFocus());
    expect(screen.getAllByText(/۱۸٫۵ از ۲۰/).length).toBeGreaterThan(0);
    expect(screen.getByText("آفرین")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps class scope in the URL and reports a useful empty result state", async () => {
    api.studentActivities.mockResolvedValue({ items: [], total: 0, summary: { released_results: 0 } });
    renderAt("/student/progress?tab=results");
    expect(await screen.findByText("نتیجهٔ منتشرشده‌ای ندارید")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("فیلتر کلاس پیشرفت"), { target: { value: "class-a" } });
    await waitFor(() => expect(screen.getByTestId("location").textContent).toContain("class_id=class-a"));
  });
});
