import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InstitutionCourses from "./InstitutionCourses";

const api = vi.hoisted(() => ({ adminCourses: vi.fn(), adminCourse: vi.fn(), adminCourseClasses: vi.fn(), adminCreateCourse: vi.fn(), adminUpdateCourse: vi.fn(), adminCoursePublication: vi.fn(), submitAdminCoursePublication: vi.fn() }));
vi.mock("./InstitutionAdminLayout", () => ({ useInstitutionAdminContext: () => ({ institutionId: "institution-a", query: "?institution=institution-a" }) }));
vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطا در دریافت اطلاعات",
}));

const course = { id: "course-a", institution_id: "institution-a", title: "تفسیر", description: "دورهٔ نمونه", status: "draft", revision: 1 };

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/__integration/g08-admin/courses" element={<InstitutionCourses />} />
    <Route path="/__integration/g08-admin/courses/:courseId/classes" element={<div>کلاس‌های دوره</div>} />
    <Route path="/__integration/g08-admin/courses/:courseId" element={<InstitutionCourses />} />
  </Routes></MemoryRouter>);
}

describe("institution course management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.adminCourses.mockResolvedValue({ items: [course], total: 1, page: 1, page_size: 12 });
    api.adminCourse.mockResolvedValue(course);
    api.adminCourseClasses.mockResolvedValue({ items: [{ id: "class-a", title: "کلاس شنبه", status: "scheduled", capacity: 12, enrollment_count: 7, assigned_teacher_account_id: "abcdef12-0000-4000-8000-000000000001" }] });
    api.adminCreateCourse.mockResolvedValue({ ...course, id: "created-id" });
    api.adminUpdateCourse.mockResolvedValue({ ...course, title: "تفسیر تازه", status: "published", revision: 2 });
    api.adminCoursePublication.mockResolvedValue({ event_type: "not_submitted", category: "", public_summary: "" });
    api.submitAdminCoursePublication.mockResolvedValue({ event_type: "pending" });
  });

  it("loads real institution-scoped rows and exposes draft state", async () => {
    renderAt("/__integration/g08-admin/courses");
    expect(await screen.findByText("تفسیر")).toBeInTheDocument();
    expect(screen.getAllByText("پیش‌نویس آموزشی").length).toBeGreaterThan(0);
    expect(api.adminCourses).toHaveBeenCalledWith("institution-a", expect.objectContaining({ page: 1, pageSize: 12 }));
    expect(screen.getByText("همهٔ دوره‌ها")).toBeInTheDocument();
    expect(screen.getAllByText("فعال در مؤسسه").length).toBeGreaterThan(0);
  });

  it("sends an explicit revision on edit and status changes", async () => {
    renderAt("/__integration/g08-admin/courses/course-a");
    const title = await screen.findByDisplayValue("تفسیر");
    fireEvent.change(title, { target: { value: "تفسیر تازه" } });
    fireEvent.change(screen.getByLabelText("وضعیت چرخهٔ آموزشی"), { target: { value: "published" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره تغییرات" }));
    await waitFor(() => expect(api.adminUpdateCourse).toHaveBeenCalledWith("institution-a", "course-a", {
      title: "تفسیر تازه", description: "دورهٔ نمونه", status: "published", expectedRevision: 1,
    }));
    expect(await screen.findByText("تغییرات دوره ذخیره شد.")).toBeInTheDocument();
  });

  it("shows associated class capacity and registrations separately from publication review", async () => {
    renderAt("/__integration/g08-admin/courses/course-a");
    expect(await screen.findByText("کلاس‌های وابسته")).toBeInTheDocument();
    expect(screen.getByText("ثبت‌نام‌های پذیرفته‌شده")).toBeInTheDocument();
    expect(screen.getByText("۷", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("فعال در مؤسسه")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /مدیریت کلاس‌ها/ })).toHaveAttribute("href", "/__integration/g07-auth/courses/course-a/classes?institution=institution-a");
    expect(screen.getByText("درخواست انتشار دوره")).toBeInTheDocument();
  });

  it("submits bounded searchable course filters to the server API", async () => {
    renderAt("/__integration/g08-admin/courses?institution=institution-a");
    const search = await screen.findByLabelText("جست‌وجوی عنوان دوره");
    fireEvent.change(search, { target: { value: "تجوید" } });
    fireEvent.click(screen.getByRole("button", { name: "جست‌وجو" }));
    await waitFor(() => expect(api.adminCourses).toHaveBeenCalledWith("institution-a", expect.objectContaining({ search: "تجوید", page: 1 })));
  });
});
