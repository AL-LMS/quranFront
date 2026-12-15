import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformSettingsPage from "./PlatformSettingsPage";
import PlatformActivityPage from "./PlatformActivityPage";

const api = vi.hoisted(() => ({
  securityProfile: vi.fn(), ownSessions: vi.fn(), revokeOwnSession: vi.fn(),
  platformActivity: vi.fn(), platformActivityCsvUrl: vi.fn(),
}));
vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "دریافت اطلاعات ممکن نشد",
}));
function renderPage(path, element) {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/platform/settings" element={element} /><Route path="/platform/activity" element={element} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  api.securityProfile.mockResolvedValue({ account_id: "account-a", account_status: "active", primary_role: "platform_admin", approval_state: "approved", display_name: "مدیر نمونه", phone_verified: true, masked_phone: "+98••••••۱۲۳۴" });
  api.ownSessions.mockResolvedValue({ items: [{ session_id: "session-a", issued_at: "2026-12-10T10:00:00Z", last_seen_at: "2026-12-15T10:00:00Z", absolute_expires_at: "2026-12-16T10:00:00Z", current: true }], total: 11, page: 1, page_size: 5, pages: 3 });
  api.revokeOwnSession.mockResolvedValue({ revoked: true, current_session: false });
  api.platformActivity.mockResolvedValue({ items: [{ id: "event-a", source: "identity", actor_id: "account-a", target_id: null, event_type: "session_revoked", outcome: "success", occurred_at: "2026-12-15T10:00:00Z" }], total: 1, page: 1, pages: 1, coverage: "partial", coverage_note: "بخشی از رخدادهای سامانه ثبت نشده‌اند." });
  api.platformActivityCsvUrl.mockImplementation((filters) => `/api/v2/platform/activity/export.csv?${new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ""))).toString()}`);
});

describe("Platform administrator Phase 9 pages", () => {
  it("shows allowlisted self profile and revokes only the selected account session", async () => {
    renderPage("/platform/settings", <PlatformSettingsPage />);
    expect(await screen.findByText("مدیر نمونه")).toBeTruthy();
    expect(screen.getByText("+98••••••۱۲۳۴")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "تنظیمات سامانه" })).toBeTruthy();
    expect(screen.getByText("تنظیم قابل تغییری وجود ندارد")).toBeTruthy();
    expect(screen.queryByText(/token|secret|digest/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "لغو نشست" }));
    expect(await screen.findByRole("heading", { name: "لغو نشست" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "لغو نشست" }).at(-1));
    await waitFor(() => expect(api.revokeOwnSession).toHaveBeenCalledWith("session-a"));
    expect(await screen.findByText("نشست انتخاب‌شده لغو شد.")).toBeTruthy();
    expect(api.ownSessions).toHaveBeenLastCalledWith({ page: 1, page_size: 5 });
    fireEvent.click(screen.getByRole("button", { name: "صفحهٔ بعد" }));
    await waitFor(() => expect(api.ownSessions).toHaveBeenLastCalledWith({ page: 2, page_size: 5 }));
    expect(await screen.findByText(/۱۱ نشست/)).toBeTruthy();
  });

  it("loads and filters activity, renders the safe detail projection, and exports the same filters", async () => {
    renderPage("/platform/activity", <PlatformActivityPage />);
    expect(await screen.findByText("لغو نشست")).toBeTruthy();
    expect(screen.getByText("بخشی از رخدادهای سامانه ثبت نشده‌اند.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "جزئیات رویداد" }));
    expect((await screen.findAllByText("account-a")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "بستن" }));
    const search = screen.getByPlaceholderText("شناسهٔ حساب یا رویداد");
    fireEvent.change(search, { target: { value: "account-a" } });
    fireEvent.click(screen.getByRole("button", { name: "اعمال فیلتر" }));
    await waitFor(() => expect(api.platformActivity).toHaveBeenLastCalledWith(expect.objectContaining({ q: "account-a" })));
    expect(screen.getByRole("link", { name: "دریافت CSV" })).toHaveAttribute("href", expect.stringContaining("q=account-a"));
  });

  it("keeps activity search visible while advanced mobile filters can be collapsed", async () => {
    renderPage("/platform/activity", <PlatformActivityPage />);
    await screen.findByText("لغو نشست");
    const search = screen.getByPlaceholderText("شناسهٔ حساب یا رویداد");
    const toggle = screen.getByRole("button", { name: "فیلترهای پیشرفته" });
    expect(search).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(search).toBeTruthy();
  });
});
