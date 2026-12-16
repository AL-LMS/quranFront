import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformEntityManagementPage from "./PlatformEntityManagementPage";

const api = vi.hoisted(() => ({
  platformInstitutions: vi.fn(), platformInstitution: vi.fn(), platformInstitutionTeachers: vi.fn(),
  platformInstitutionCourses: vi.fn(), platformInstitutionClasses: vi.fn(), platformTeachers: vi.fn(),
  platformTeacher: vi.fn(), platformTeacherInstitutions: vi.fn(), platformTeacherCourses: vi.fn(), platformTeacherClasses: vi.fn(),
}));
vi.mock("../../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "خطای دریافت اطلاعات" }));

const institution = { id: "inst-a", name: "مؤسسه نور", code: "noor", status: "active", created_at: "2026-12-01T10:00:00Z", responsible_account_id: "account-admin", responsible_account_name: "مدیر مؤسسه", application_account_id: "account-admin", teacher_count: 2, course_count: 3, class_count: 4, enrollment_count: 11 };
const teacher = { account_id: "teacher-a", display_name: "مربی نمونه", approval_state: "approved", account_status: "active", created_at: "2026-12-01T10:00:00Z", independent_course_count: 2, institution_affiliation_count: 1 };

describe("platform institution and teacher management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.platformInstitutions.mockResolvedValue({ items: [institution], total: 1, page: 1, page_size: 20, pages: 1, summary: { total: 4, active: 3, suspended: 1, closed: 0 } });
    api.platformInstitution.mockResolvedValue(institution);
    api.platformInstitutionTeachers.mockResolvedValue({ items: [{ account_id: "teacher-a", display_name: "مربی نمونه", approval_state: "approved" }], total: 1, page: 1, page_size: 50, pages: 1 });
    api.platformInstitutionCourses.mockResolvedValue({ items: [], total: 0 });
    api.platformInstitutionClasses.mockResolvedValue({ items: [], total: 0 });
    api.platformTeachers.mockResolvedValue({ items: [teacher], total: 1, page: 1, page_size: 20, pages: 1, summary: { total: 5, approved: 3, pending: 1, rejected: 1, independent: 2, affiliated: 2 } });
    api.platformTeacher.mockResolvedValue({ ...teacher, primary_role: "teacher", application_summary: "معرفی عمومی" });
    api.platformTeacherInstitutions.mockResolvedValue({ items: [{ id: "inst-a", name: "مؤسسه نور", code: "noor" }], total: 1, page: 1, page_size: 50, pages: 1 });
    api.platformTeacherCourses.mockResolvedValue({ owned_courses: { items: [], total: 0 }, institution_courses: { items: [], total: 0 } });
    api.platformTeacherClasses.mockResolvedValue({ items: [], total: 0 });
  });

  it("loads institution KPIs and URL-backed search, opens details and shows relationship tabs", async () => {
    render(<MemoryRouter><PlatformEntityManagementPage entity="institution" /></MemoryRouter>);
    expect((await screen.findAllByText("مؤسسه نور")).length).toBeGreaterThan(0);
    expect(api.platformInstitutions).toHaveBeenCalledWith(expect.objectContaining({ page: "1", page_size: "20" }));
    fireEvent.change(screen.getByLabelText("جست‌وجو"), { target: { value: "نور" } });
    fireEvent.click(screen.getByRole("button", { name: "جست‌وجو" }));
    await waitFor(() => expect(api.platformInstitutions).toHaveBeenLastCalledWith(expect.objectContaining({ search: "نور" })));
    fireEvent.click(screen.getAllByRole("button", { name: "مؤسسه نور" })[0]);
    expect(await screen.findByRole("dialog", { name: "جزئیات مؤسسه" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "مشاهده حساب مرتبط" })).toHaveAttribute("href", "/__integration/g07-auth/platform/accounts?account=account-admin");
    expect((await screen.findAllByText("مربیان")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "مربیان", exact: true }));
    expect((await screen.findAllByText("مربی نمونه")).length).toBeGreaterThan(0);
    expect(api.platformInstitutionTeachers).toHaveBeenCalledWith("inst-a", { page: 1, page_size: 50 });
  });

  it("shows approved teacher activity and keeps independent and assigned course groups distinct", async () => {
    render(<MemoryRouter><PlatformEntityManagementPage entity="teacher" /></MemoryRouter>);
    expect((await screen.findAllByText("مربی نمونه")).length).toBeGreaterThan(0);
    expect(screen.getByText("دارای وابستگی جاری")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "مربی نمونه" })[0]);
    expect(await screen.findByRole("dialog", { name: "جزئیات مربی" })).toBeInTheDocument();
    expect(screen.queryByText("خلاصه درخواست")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "دوره‌ها" }));
    expect(await screen.findByText("دوره‌های مستقل مربی")).toBeInTheDocument();
    expect(screen.getByText("دوره‌های مؤسسه‌ای با تدریس این مربی")).toBeInTheDocument();
    expect(api.platformTeacherCourses).toHaveBeenCalledWith("teacher-a", { page: 1, page_size: 50 });
  });

  it("shows permission and unavailable-data errors instead of fabricating empty results", async () => {
    api.platformInstitutions.mockRejectedValueOnce(new Error("denied"));
    render(<MemoryRouter><PlatformEntityManagementPage entity="institution" /></MemoryRouter>);
    expect(await screen.findByText("دریافت فهرست ممکن نشد")).toBeInTheDocument();
    expect(screen.getByText("خطای دریافت اطلاعات")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تلاش دوباره" })).toBeEnabled();
  });
});
