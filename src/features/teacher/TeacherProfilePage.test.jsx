import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TeacherProfilePage from "./TeacherProfilePage";

const api = vi.hoisted(() => ({
  teacherProfile: vi.fn(), securityProfile: vi.fn(), teacherWorkspace: vi.fn(), ownSessions: vi.fn(),
  revokeOwnSession: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "اطلاعات در دسترس نیست",
}));

describe("TeacherProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherProfile.mockResolvedValue({
      account_id: "teacher-a", primary_role: "teacher", account_status: "active", approval_state: "approved",
      display_name: "مربی نمونه", professional_summary: "معرفی ثبت‌شده", phone_verified: true,
      masked_phone: "+98••••••۱۲۳۴", affiliations: [{ institution_id: "institution-a", institution_name: "آموزشگاه نمونه", assigned_class_count: 1 }],
    });
    api.securityProfile.mockResolvedValue({ display_name: "مربی نمونه" });
    api.teacherWorkspace.mockResolvedValue({ items: [
      { class_id: "owned-class", course_title: "دوره مستقل", class_title: "کلاس مستقل", teaching_relationship: "independent_owner" },
      { class_id: "assigned-class", course_title: "دوره واگذارشده", class_title: "کلاس مؤسسه", institution_name: "آموزشگاه نمونه", teaching_relationship: "institution_assignment" },
    ] });
    api.ownSessions.mockResolvedValue({ items: [{ session_id: "current-session", current: true, last_seen_at: "2026-12-15T10:00:00Z" }], total: 1, pages: 1 });
  });

  it("shows self-scoped approval, verified-phone and owned/assigned relationships", async () => {
    render(<MemoryRouter><TeacherProfilePage /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "پروفایل و وابستگی‌ها" })).toBeInTheDocument();
    expect(await screen.findByText("معرفی ثبت‌شده")).toBeInTheDocument();
    expect(screen.getAllByText("تأییدشده")).toHaveLength(2);
    expect(screen.getByText("آموزشگاه نمونه")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /کلاس مستقل/ })).toHaveAttribute("href", expect.stringContaining("owned-class"));
    expect(screen.getByRole("link", { name: /کلاس مؤسسه/ })).toHaveAttribute("href", expect.stringContaining("assigned-class"));
    expect(screen.getByText("ویرایش اطلاعات حرفه‌ای مربی در API فعلی پشتیبانی نمی‌شود.")).toBeInTheDocument();
    expect(screen.getByText("نشست جاری")).toHaveClass("teacher-current-session");
    expect(api.teacherProfile).toHaveBeenCalledTimes(1);
  });
});
