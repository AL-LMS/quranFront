import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TeacherHome, TeacherLayout } from "./TeacherLayout";
import TeacherCourses from "./TeacherCourses";
import { ThemeProvider } from "../../design-system/ThemeProvider";

const api = vi.hoisted(() => ({
  session: vi.fn(), profile: vi.fn(), logout: vi.fn(),
  teacherCourses: vi.fn(), teacherCourse: vi.fn(), teacherCreateCourse: vi.fn(), teacherUpdateCourse: vi.fn(),
  teacherCoursePublication: vi.fn(), submitTeacherCoursePublication: vi.fn(),
  teacherWorkspace: vi.fn(),
  teacherAnalytics: vi.fn(), teacherAnalyticsCsvUrl: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطا در دریافت اطلاعات",
}));
vi.mock("../authV2/V2PreviewExperience", () => ({ Brand: () => <span>دارالقرآن</span> }));

const course = { id: "course-a", owner_type: "teacher", institution_id: null, title: "تفسیر", description: "دورهٔ نمونه", status: "draft", revision: 1 };

function renderAt(path) {
  return render(<ThemeProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/__integration/g07-auth/teacher" element={<TeacherLayout />}>
    <Route index element={<TeacherHome />} /><Route path="courses" element={<TeacherCourses />} /><Route path="courses/:courseId" element={<TeacherCourses />} />
  </Route></Routes></MemoryRouter></ThemeProvider>);
}

describe("approved teacher course workspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.session.mockResolvedValue({ authenticated: true, account_id: "teacher-account" });
    api.profile.mockResolvedValue({ account_id: "teacher-account", primary_role: "teacher", approval_state: "approved" });
    api.teacherCourses.mockResolvedValue({ items: [course] });
    api.teacherCourse.mockResolvedValue(course);
    api.teacherCreateCourse.mockResolvedValue({ ...course, id: "created-course" });
    api.teacherUpdateCourse.mockResolvedValue({ ...course, title: "تفسیر تازه", revision: 2 });
    api.teacherCoursePublication.mockResolvedValue({ event_type: "not_submitted", category: "", public_summary: "" });
    api.submitTeacherCoursePublication.mockResolvedValue({ event_type: "pending" });
    api.teacherWorkspace.mockResolvedValue({ items: [], class_count: 0, enrolled_count: 0 });
    api.teacherAnalytics.mockResolvedValue({ metrics: {}, classes: [], students: [] });
    api.teacherAnalyticsCsvUrl.mockReturnValue("/teacher-analytics.csv");
  });

  it("keeps the purple teacher shell mounted with course navigation", async () => {
    renderAt("/__integration/g07-auth/teacher");
    expect(await screen.findByRole("heading", { name: "خوش آمدید، مربی" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /دوره‌های من/ })[0]).toHaveAttribute("href", expect.stringMatching(/\/teacher\/courses$/));
  });

  it("opens the responsive navigation drawer and keeps authenticated page content inside the shell", async () => {
    renderAt("/__integration/g07-auth/teacher");
    await screen.findByRole("heading", { name: "خوش آمدید، مربی" });
    await screen.findByText("جلسهٔ آینده‌ای ثبت نشده است");
    const menuButton = screen.getByRole("button", { name: "باز کردن ناوبری" });
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const mobileDrawer = await screen.findByRole("dialog", { name: "ناوبری سامانه" });
    fireEvent.click(within(mobileDrawer).getByRole("link", { name: "دوره‌های من" }));
    expect(await screen.findByRole("heading", { name: "دوره‌های من" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
  });

  it("lists own courses and saves an edit with the current revision", async () => {
    renderAt("/__integration/g07-auth/teacher/courses/course-a");
    const title = await screen.findByDisplayValue("تفسیر");
    fireEvent.change(title, { target: { value: "تفسیر تازه" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره تغییرات" }));
    await waitFor(() => expect(api.teacherUpdateCourse).toHaveBeenCalledWith("course-a", {
      title: "تفسیر تازه", description: "دورهٔ نمونه", status: "draft", expectedRevision: 1,
    }));
    expect(await screen.findByText("تغییرات دوره ذخیره شد.")).toBeInTheDocument();
  });

  it("does not render a teacher workspace for an unapproved primary role", async () => {
    api.profile.mockResolvedValue({ account_id: "teacher-account", primary_role: "teacher", approval_state: "pending" });
    renderAt("/__integration/g07-auth/teacher");
    expect(await screen.findByRole("heading", { name: "دسترسی مجاز نیست" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /دوره‌های من/ })).not.toBeInTheDocument();
  });
});
