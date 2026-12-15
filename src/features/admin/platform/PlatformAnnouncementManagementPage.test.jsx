import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformAnnouncementManagementPage from "./PlatformAnnouncementManagementPage";

const api = vi.hoisted(() => ({
  platformAnnouncements: vi.fn(), platformAnnouncement: vi.fn(), platformAnnouncementCandidates: vi.fn(),
  createPlatformAnnouncement: vi.fn(), updatePlatformAnnouncement: vi.fn(), previewPlatformAnnouncement: vi.fn(),
  publishPlatformAnnouncement: vi.fn(), archivePlatformAnnouncement: vi.fn(),
}));
vi.mock("../../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "دریافت اطلاعات ناموفق بود." }));
const draft = { id: "notice-a", title: "آغاز ثبت‌نام", body: "مهلت تا پایان هفته", status: "draft", category: "education", priority: "normal", audience_type: "roles", role_targets: ["student"], account_targets: [], recipient_count: 0, stats: { recipient_count: 0, read_count: 0, unread_count: 0 }, created_at: "2026-12-12T10:00:00Z" };

describe("platform announcement management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.platformAnnouncements.mockResolvedValue({ items: [draft], total: 1, pages: 1, summary: { total: 5, drafts: 1, published: 3, archived: 1, deliveries: 30, unique_recipients: 26, read_count: 21, unread_count: 9 } });
    api.platformAnnouncement.mockResolvedValue(draft);
    api.platformAnnouncementCandidates.mockResolvedValue({ items: [{ account_id: "student-a", primary_role: "student", display_name: "قرآن‌آموز الف" }], total: 1, pages: 1 });
    api.createPlatformAnnouncement.mockResolvedValue({ id: "notice-a", status: "draft" });
    api.updatePlatformAnnouncement.mockResolvedValue({ id: "notice-a", status: "draft" });
    api.previewPlatformAnnouncement.mockResolvedValue({ recipient_count: 12, by_role: { student: 12 } });
    api.publishPlatformAnnouncement.mockResolvedValue({ id: "notice-a", status: "published", recipient_count: 12 });
    api.archivePlatformAnnouncement.mockResolvedValue({ id: "notice-a", status: "archived" });
  });

  it("renders real list filters, summary and a role-targeted draft workflow", async () => {
    render(<MemoryRouter initialEntries={["/__integration/g08-admin/platform/announcements?search=ثبت"]}><PlatformAnnouncementManagementPage /></MemoryRouter>);
    expect((await screen.findAllByText("آغاز ثبت‌نام")).length).toBeGreaterThan(0);
    expect(api.platformAnnouncements).toHaveBeenCalledWith(expect.objectContaining({ search: "ثبت", page: 1, page_size: 20 }));
    fireEvent.click(screen.getByRole("button", { name: "اطلاعیهٔ تازه" }));
    fireEvent.change(screen.getByLabelText("عنوان"), { target: { value: "خبر تازه" } });
    fireEvent.change(screen.getByLabelText(/متن ساده/), { target: { value: "متن اطلاعیه" } });
    fireEvent.change(screen.getByLabelText("مخاطبان"), { target: { value: "roles" } });
    fireEvent.click(screen.getByLabelText("قرآن‌آموز"));
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ پیش‌نویس" }));
    await waitFor(() => expect(api.createPlatformAnnouncement).toHaveBeenCalledWith(expect.objectContaining({ title: "خبر تازه", audience_type: "roles", roles: ["student"] })));
  });

  it("previews recipients before publishing and refreshes authoritative list state", async () => {
    render(<MemoryRouter initialEntries={["/__integration/g08-admin/platform/announcements?announcement=notice-a"]}><PlatformAnnouncementManagementPage /></MemoryRouter>);
    expect(await screen.findByLabelText("عنوان")).toHaveValue("آغاز ثبت‌نام");
    fireEvent.click(screen.getByRole("button", { name: "پیش‌نمایش گیرندگان" }));
    await waitFor(() => expect(api.previewPlatformAnnouncement).toHaveBeenCalledWith("notice-a"));
    expect(await screen.findByText(/۱۲ گیرنده/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "انتشار و ثبت گیرندگان" }));
    fireEvent.click(screen.getByRole("button", { name: "انتشار", exact: true }));
    await waitFor(() => expect(api.publishPlatformAnnouncement).toHaveBeenCalledWith("notice-a"));
    expect(await screen.findByRole("status")).toHaveTextContent("اطلاعیه برای ۱۲ گیرنده منتشر شد.");
  });

  it("distinguishes announcement priority, deliveries, unique recipients and read percentage", async () => {
    api.platformAnnouncements.mockResolvedValueOnce({
      items: [{ ...draft, status: "published", priority: "important", recipient_count: 4, delivery_count: 4, unique_recipient_count: 3, read_count: 2, unread_count: 2, read_percent: 50 }],
      total: 1, pages: 1, summary: { total: 1, drafts: 0, published: 1, archived: 0, deliveries: 4, unique_recipients: 3, read_count: 2, unread_count: 2 },
    });
    render(<MemoryRouter><PlatformAnnouncementManagementPage /></MemoryRouter>);
    expect(await screen.findAllByText("مهم")).not.toHaveLength(0);
    expect(screen.getAllByText("۵۰٪").length).toBeGreaterThan(0);
    expect(screen.getByText("کل ارسال‌ها")).toBeTruthy();
    expect(screen.getByText("گیرندگان یکتا")).toBeTruthy();
    expect(screen.getByText("۳ گیرندهٔ یکتا")).toBeTruthy();
  });
});
