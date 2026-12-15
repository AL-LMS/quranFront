import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InstitutionCourses from "./InstitutionCourses";

const api = vi.hoisted(() => ({ adminCourses: vi.fn(), adminCourse: vi.fn(), adminCreateCourse: vi.fn(), adminUpdateCourse: vi.fn(), adminCoursePublication: vi.fn(), submitAdminCoursePublication: vi.fn() }));
vi.mock("./InstitutionAdminLayout", () => ({ useInstitutionAdminContext: () => ({ institutionId: "institution-a", query: "?institution=institution-a" }) }));
vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطا در دریافت اطلاعات",
}));

const course = { id: "course-a", institution_id: "institution-a", title: "تفسیر", description: "دورهٔ نمونه", status: "draft", revision: 1 };

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/__integration/g08-admin/courses" element={<InstitutionCourses />} />
    <Route path="/__integration/g08-admin/courses/:courseId" element={<InstitutionCourses />} />
  </Routes></MemoryRouter>);
}

describe("institution course management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.adminCourses.mockResolvedValue({ items: [course] });
    api.adminCourse.mockResolvedValue(course);
    api.adminCreateCourse.mockResolvedValue({ ...course, id: "created-id" });
    api.adminUpdateCourse.mockResolvedValue({ ...course, title: "تفسیر تازه", status: "published", revision: 2 });
    api.adminCoursePublication.mockResolvedValue({ event_type: "not_submitted", category: "", public_summary: "" });
    api.submitAdminCoursePublication.mockResolvedValue({ event_type: "pending" });
  });

  it("loads real institution-scoped rows and exposes draft state", async () => {
    renderAt("/__integration/g08-admin/courses");
    expect(await screen.findByText("تفسیر")).toBeInTheDocument();
    expect(screen.getByText("پیش‌نویس")).toBeInTheDocument();
    expect(api.adminCourses).toHaveBeenCalledWith("institution-a");
  });

  it("sends an explicit revision on edit and status changes", async () => {
    renderAt("/__integration/g08-admin/courses/course-a");
    const title = await screen.findByDisplayValue("تفسیر");
    fireEvent.change(title, { target: { value: "تفسیر تازه" } });
    fireEvent.change(screen.getByLabelText("وضعیت دوره"), { target: { value: "published" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره تغییرات" }));
    await waitFor(() => expect(api.adminUpdateCourse).toHaveBeenCalledWith("institution-a", "course-a", {
      title: "تفسیر تازه", description: "دورهٔ نمونه", status: "published", expectedRevision: 1,
    }));
    expect(await screen.findByText("تغییرات دوره ذخیره شد.")).toBeInTheDocument();
  });
});
