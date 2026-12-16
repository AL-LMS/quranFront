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
  account_status: "pending_verification", phone_verification_state: "verified", profile_complete: true, approval_eligible: true,
};

describe("platform application eligibility and role-specific details", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.platformApplications.mockResolvedValue({ items: [teacher], total: 1, page: 1, page_size: 20, pages: 1,
      summary: { total: 4, pending: 2, rejected: 1, approved: 1, teacher: 3, institution: 1 } });
    api.platformApplication.mockResolvedValue(teacher);
    api.approvePlatformApplication.mockResolvedValue({ ...teacher, approval_state: "approved" });
    api.platformAnalytics.mockResolvedValue({ metrics: {}, role_distribution: [], application_status: [], account_growth: [] });
    api.platformAnalyticsCsvUrl.mockReturnValue("/platform-analytics.csv");
  });

  it("does not render institution-only fields for a teacher applicant", async () => {
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button", { name: /مربی نمونه/ }))[0]);
    expect(await screen.findByRole("heading", { name: "مربی نمونه" })).toBeInTheDocument();
    expect(screen.queryByText("نام مؤسسه")).not.toBeInTheDocument();
    expect(screen.queryByText("کد پیشنهادی")).not.toBeInTheDocument();
    expect(screen.queryByText("نباید نمایش داده شود")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تأیید مربی" })).toBeEnabled();
  });

  it("disables approval for incomplete teacher profiles and whitespace-only content", async () => {
    const incomplete = { ...teacher, display_name: "  ", summary: "", profile_complete: false, approval_eligible: false };
    api.platformApplications.mockResolvedValue({ items: [incomplete] });
    api.platformApplication.mockResolvedValue(incomplete);
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button", { name: /پروفایل تکمیل‌نشده/ }))[0]);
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

  it("displays authoritative phone and profile eligibility separately from account lifecycle", async () => {
    const phonePending = { ...teacher, phone_verification_state: "pending", approval_eligible: false };
    api.platformApplications.mockResolvedValue({ items: [phonePending], total: 1, pages: 1,
      summary: { total: 1, pending: 1, rejected: 0, approved: 0, teacher: 1, institution: 0 } });
    api.platformApplication.mockResolvedValue(phonePending);
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button", { name: /مربی نمونه/ }))[0]);
    expect(await screen.findByText("تأیید تلفن برای بررسی درخواست لازم است.")).toBeInTheDocument();
    expect(screen.getAllByText("تکمیل‌شده").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "تأیید مربی" })).toBeDisabled();
  });

  it("shows server-projected profile completeness in rows and exposes an accessible mobile filter toggle", async () => {
    api.platformApplications.mockResolvedValue({ items: [teacher], total: 1, page: 1, page_size: 20, pages: 1,
      summary: { total: 1, pending: 1, rejected: 0, approved: 0, teacher: 1, institution: 0 } });
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    expect(await screen.findByText("تکمیل‌شده")).toBeInTheDocument();
    expect(screen.getByText("پروفایل کامل")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "نمایش فیلترها" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "بستن فیلترها" })).toHaveAttribute("aria-expanded", "true");
  });

  it("supports search, role, sort, page parameters and direct account-detail links", async () => {
    render(<MemoryRouter initialEntries={["/platform?state=pending&role=teacher&page=2&application=teacher-id"]}><PlatformAdminPages /></MemoryRouter>);
    expect(await screen.findByRole("dialog", { name: "جزئیات درخواست" })).toBeInTheDocument();
    expect(api.platformApplication).toHaveBeenCalledWith("teacher-id");
    expect(api.platformApplications).toHaveBeenCalledWith(expect.objectContaining({ state: "pending", role: "teacher", page: "2" }));
    expect(screen.getByText("همهٔ درخواست‌ها")).toBeInTheDocument();
  });

  it("requires a rejection reason and confirms rejection before calling the API", async () => {
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button", { name: /مربی نمونه/ }))[0]);
    await screen.findByRole("textbox", { name: "دلیل رد درخواست" });
    expect(screen.getByRole("button", { name: "رد با بازخورد" })).toBeDisabled();
    expect(api.rejectPlatformApplication).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "دلیل رد درخواست" }), { target: { value: "مدارک ناقص است" } });
    fireEvent.click(screen.getByRole("button", { name: "رد با بازخورد" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("مدارک ناقص است");
    fireEvent.click(screen.getByRole("button", { name: "ثبت رد درخواست" }));
    expect(api.rejectPlatformApplication).toHaveBeenCalledWith("teacher-id", "مدارک ناقص است");
  });

  it("confirms approval before calling the API", async () => {
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button", { name: /مربی نمونه/ }))[0]);
    await screen.findByRole("textbox", { name: "دلیل رد درخواست" });
    fireEvent.click(screen.getByRole("button", { name: "تأیید مربی" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("دسترسی آموزشی مربی پس از تأیید فعال می‌شود");
    expect(api.approvePlatformApplication).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "تأیید درخواست" }));
    expect(await screen.findByRole("status")).toHaveTextContent("درخواست تأیید شد");
    expect(api.approvePlatformApplication).toHaveBeenCalledWith("teacher-id");
  });

  it("refreshes the selected detail after a concurrent-review conflict without retrying the mutation", async () => {
    api.approvePlatformApplication.mockRejectedValueOnce({ status: 409, code: "application_conflict" });
    render(<MemoryRouter><PlatformAdminPages /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button", { name: /مربی نمونه/ }))[0]);
    await screen.findByRole("textbox", { name: "دلیل رد درخواست" });
    fireEvent.click(screen.getByRole("button", { name: "تأیید مربی" }));
    fireEvent.click(await screen.findByRole("button", { name: "تأیید درخواست" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("وضعیت درخواست هم‌زمان تغییر کرده است");
    expect(api.approvePlatformApplication).toHaveBeenCalledTimes(1);
    expect(api.platformApplication).toHaveBeenCalledTimes(2);
  });
});
