import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "../../design-system/ThemeProvider";
import { StudentEnrollmentLayout, StudentEnrollmentPage } from "./StudentEnrollment";

const api = vi.hoisted(() => ({
  session: vi.fn(), profile: vi.fn(), studentClasses: vi.fn(), studentEnrollmentRequests: vi.fn(),
  logout: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطا در دریافت اطلاعات",
}));

describe("Student enrollment workspace", () => {
  beforeEach(() => {
    api.session.mockResolvedValue({ authenticated: true, account_id: "student-id" });
    api.profile.mockResolvedValue({ account_id: "student-id", primary_role: "student", approval_state: "not_required", display_name: "قرآن‌آموز نمونه" });
    api.studentClasses.mockResolvedValue({ items: [{ enrollment_id: "e1", class_id: "c1", class_title: "کلاس تجوید", course_title: "تجوید", start_date: "2027-01-01", end_date: "2027-02-01" }] });
    api.studentEnrollmentRequests.mockResolvedValue({ items: [{ id: "r1", class_id: "c2", class_title: "کلاس روخوانی", course_title: "روخوانی", status: "pending", start_date: "2027-01-01", end_date: "2027-02-01" }] });
  });

  it("keeps the authenticated student shell and displays My Classes from the API", async () => {
    render(<ThemeProvider><MemoryRouter initialEntries={["/student/classes"]}><Routes><Route path="/student" element={<StudentEnrollmentLayout />}>
      <Route path="classes" element={<StudentEnrollmentPage kind="classes" />} />
    </Route></Routes></MemoryRouter></ThemeProvider>);
    expect(await screen.findByRole("heading", { name: "کلاس‌های من" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "کلاس تجوید" })).toBeTruthy();
    expect(screen.getAllByText("قرآن‌آموز نمونه").length).toBeGreaterThan(0);
  });

  it("shows enrollment request status and returns an explicit empty state", async () => {
    const { unmount } = render(<MemoryRouter><StudentEnrollmentPage kind="requests" /></MemoryRouter>);
    expect(await screen.findByText("در انتظار بررسی")).toBeTruthy();
    api.studentEnrollmentRequests.mockResolvedValueOnce({ items: [] });
    unmount();
    render(<MemoryRouter><StudentEnrollmentPage kind="requests" /></MemoryRouter>);
    expect(await screen.findByText("درخواستی ثبت نشده است")).toBeTruthy();
  });

  it("shows rejection feedback only when supplied and links accepted requests to the authorized workspace", async () => {
    api.studentEnrollmentRequests.mockResolvedValue({ items: [
      { id: "r1", class_id: "class-rejected", course_id: "course-r", class_title: "کلاس ردشده", course_title: "روخوانی", status: "rejected", rejection_reason: "ظرفیت تکمیل شد", start_date: "2027-01-01", end_date: "2027-02-01" },
      { id: "r2", class_id: "class-accepted", course_id: "course-a", class_title: "کلاس پذیرفته‌شده", course_title: "تجوید", status: "approved", start_date: "2027-01-01", end_date: "2027-02-01" },
    ] });
    render(<MemoryRouter><StudentEnrollmentPage kind="requests" /></MemoryRouter>);
    expect(await screen.findByText("دلیل رد: ظرفیت تکمیل شد")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ورود به کلاس" })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-accepted");
  });

  it("formats legacy weekly schedules without exposing undefined fields", async () => {
    api.studentEnrollmentRequests.mockResolvedValue({ items: [{
      id: "legacy-request", class_id: "legacy-class", course_id: "legacy-course", class_title: "کلاس نمونه",
      status: "pending", start_date: "2027-01-01", end_date: "2027-02-01",
      weekly_schedule: [{ day: "saturday", start: "10:00", end: "11:00" }],
    }] });
    render(<MemoryRouter><StudentEnrollmentPage kind="requests" /></MemoryRouter>);
    expect(await screen.findByText(/شنبه · ۱۰:۰۰ تا ۱۱:۰۰/)).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  });
});
