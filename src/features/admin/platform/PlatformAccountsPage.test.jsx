import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformAccountsPage from "./PlatformAccountsPage";

const api = vi.hoisted(() => ({ platformAccounts: vi.fn(), platformAccount: vi.fn() }));
vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطای دریافت اطلاعات",
}));

const row = { account_id: "account-one", primary_role: "teacher", account_status: "pending_verification",
  phone_verification_state: "verified", approval_state: "pending", display_name: "مربی نمونه",
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z" };

describe("platform account directory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.platformAccounts.mockResolvedValue({ items: [row], total: 1, page: 1, page_size: 20, pages: 1,
      summary: { total_accounts: 10, active_accounts: 7, pending_verification_accounts: 1, pending_applications: 2 } });
    api.platformAccount.mockResolvedValue(row);
  });

  it("loads real account rows with distinct activation, phone and application states", async () => {
    render(<MemoryRouter><PlatformAccountsPage /></MemoryRouter>);
    expect((await screen.findAllByText("مربی نمونه")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("در انتظار تأیید تلفن").length).toBeGreaterThan(0);
    expect(screen.getAllByText("تأییدشده").length).toBeGreaterThan(0);
    expect(screen.getAllByText("در انتظار بررسی").length).toBeGreaterThan(0);
    expect(screen.getAllByText("۱۰").length).toBeGreaterThan(0);
  });

  it("opens account detail and links an applicant to its existing review queue", async () => {
    render(<MemoryRouter><PlatformAccountsPage /></MemoryRouter>);
    const buttons = await screen.findAllByRole("button", { name: /مربی نمونه/ });
    fireEvent.click(buttons[0]);
    expect(await screen.findByRole("dialog", { name: "جزئیات حساب" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "رفتن به بررسی درخواست‌ها" })).toHaveAttribute("href", "/__integration/g07-auth/platform?state=pending");
    expect(screen.getAllByText("account-one").length).toBeGreaterThan(0);
  });

  it("preserves search and filter state in query parameters", async () => {
    render(<MemoryRouter initialEntries={["/platform/accounts?role=teacher&page=2&page_size=10"]}><PlatformAccountsPage /></MemoryRouter>);
    await screen.findAllByText("مربی نمونه");
    expect(api.platformAccounts).toHaveBeenCalledWith(expect.objectContaining({ role: "teacher", page: "2", page_size: "10" }));
    fireEvent.change(screen.getByLabelText("وضعیت حساب"), { target: { value: "active" } });
    await waitFor(() => expect(api.platformAccounts).toHaveBeenLastCalledWith(expect.objectContaining({ role: "teacher", status: "active", page: "1" })));
  });

  it("recovers an out-of-range URL page to the last available result page", async () => {
    api.platformAccounts.mockResolvedValueOnce({ items: [], total: 1, page: 9, page_size: 20, pages: 1, summary: {} })
      .mockResolvedValueOnce({ items: [row], total: 1, page: 1, page_size: 20, pages: 1, summary: {} });
    render(<MemoryRouter initialEntries={["/platform/accounts?page=9"]}><PlatformAccountsPage /></MemoryRouter>);
    expect((await screen.findAllByText("مربی نمونه")).length).toBeGreaterThan(0);
    expect(api.platformAccounts).toHaveBeenLastCalledWith(expect.objectContaining({ page: "1" }));
  });

  it("shows clear loading, empty and retry states", async () => {
    api.platformAccounts.mockRejectedValueOnce(new Error("offline"));
    render(<MemoryRouter><PlatformAccountsPage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("دریافت فهرست حساب‌ها ممکن نشد");
    api.platformAccounts.mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 20, pages: 0, summary: {} });
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(await screen.findByText("حسابی پیدا نشد")).toBeInTheDocument();
  });
});
