import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import PlatformAdminPages, { applicationApprovalEligibility } from "./PlatformAdminPages";

const api = vi.hoisted(() => ({
  platformApplications: vi.fn(),
  platformApplication: vi.fn(),
  approvePlatformApplication: vi.fn(),
  rejectPlatformApplication: vi.fn(),
  platformAnalytics: vi.fn(), platformAnalyticsCsvUrl: vi.fn(),
}));

vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطای درخواست",
}));

const teacher = {
  account_id: "teacher-id", primary_role: "teacher", approval_state: "pending",
  display_name: "مربی نمونه", summary: "معرفی کوتاه مربی", organization_name: "نباید نمایش داده شود",
  organization_code: "hidden-school", requested_at: "2026-12-11T00:00:00Z",
};

describe("platform application eligibility and role-specific details", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.platformApplications.mockResolvedValue({ items: [teacher] });
    api.platformApplication.mockResolvedValue(teacher);
    api.approvePlatformApplication.mockResolvedValue({ ...teacher, approval_state: "approved" });
    api.platformAnalytics.mockResolvedValue({ metrics: {}, role_distribution: [], application_status: [], account_growth: [] });
    api.platformAnalyticsCsvUrl.mockReturnValue("/platform-analytics.csv");
  });

  it("does not render institution-only fields for a teacher applicant", async () => {
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /مربی نمونه/ }));
    expect(await screen.findByRole("heading", { name: "مربی نمونه" })).toBeInTheDocument();
    expect(screen.queryByText("نام مؤسسه")).not.toBeInTheDocument();
    expect(screen.queryByText("کد پیشنهادی")).not.toBeInTheDocument();
    expect(screen.queryByText("نباید نمایش داده شود")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تأیید مربی" })).toBeEnabled();
  });

  it("disables approval for incomplete teacher profiles and whitespace-only content", async () => {
    const incomplete = { ...teacher, display_name: "  ", summary: "" };
    api.platformApplications.mockResolvedValue({ items: [incomplete] });
    api.platformApplication.mockResolvedValue(incomplete);
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /پروفایل تکمیل‌نشده/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("نام نمایشی، معرفی کوتاه");
    expect(screen.getByRole("button", { name: "تأیید مربی" })).toBeDisabled();
  });

  it("requires institution fields only for institution approval", () => {
    expect(applicationApprovalEligibility({
      primary_role: "institution", approval_state: "pending", display_name: "نماینده",
      summary: "معرفی کوتاه", organization_name: "مدرسه", organization_code: "",
    }).eligible).toBe(false);
    expect(applicationApprovalEligibility({
      primary_role: "teacher", approval_state: "pending", display_name: "مربی",
      summary: "معرفی کوتاه",
    }).eligible).toBe(true);
  });
});
