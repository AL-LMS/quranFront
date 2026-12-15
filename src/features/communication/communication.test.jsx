import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommunicationCenter } from "./CommunicationCenter";
import ClassMessagingPanel from "./ClassMessagingPanel";

const api = vi.hoisted(() => ({
  notifications: vi.fn(), notification: vi.fn(), notificationUnreadCount: vi.fn(), markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(), createAnnouncement: vi.fn(), teacherWorkspace: vi.fn(),
  classMessages: vi.fn(), markClassMessagesRead: vi.fn(), sendClassMessage: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "سرویس در دسترس نیست.",
}));

describe("class communication and notification center", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.notifications.mockResolvedValue({ items: [], has_more: false });
    api.notification.mockResolvedValue({ id: "note-a", title: "خبر", body: "متن", created_at: "2026-12-12T10:00:00Z" });
    api.notificationUnreadCount.mockResolvedValue({ unread_count: 0 });
    api.markNotificationRead.mockResolvedValue({ read: true });
    api.markAllNotificationsRead.mockResolvedValue({ marked_read: 0 });
    api.createAnnouncement.mockResolvedValue({ id: "notice" });
    api.teacherWorkspace.mockResolvedValue({ items: [{ class_id: "class-a", class_title: "روخوانی" }] });
    api.classMessages.mockResolvedValue({ items: [], page: 1, has_more: false, unread_count: 0 });
    api.markClassMessagesRead.mockResolvedValue({ marked_read: 1 });
    api.sendClassMessage.mockResolvedValue({ id: "message-a" });
  });

  it("shows persistent unread notifications and marks them read in the API", async () => {
    api.notifications.mockResolvedValue({ items: [{ id: "note-a", kind: "session", title: "جلسهٔ تازه", body: "فردا", created_at: "2026-12-12T10:00:00Z", read_at: null, class_id: "class-a" }] });
    api.notificationUnreadCount.mockResolvedValue({ unread_count: 1 });
    render(<MemoryRouter><CommunicationCenter role="student" /></MemoryRouter>);
    expect(await screen.findByText("جلسهٔ تازه")).toBeInTheDocument();
    expect(screen.getByText("۱")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /خواندن همه/ }));
    await waitFor(() => expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1));
  });

  it("filters categories, opens an authorized notification detail and persists its read state", async () => {
    api.notifications.mockResolvedValue({ items: [{ id: "notice-a", kind: "announcement", title: "آغاز ثبت‌نام", body: "مهلت تا پایان هفته", created_at: "2026-12-12T10:00:00Z", read_at: null }], total: 1, has_more: false });
    api.notification.mockResolvedValue({ id: "notice-a", kind: "announcement", title: "آغاز ثبت‌نام", body: "متن کامل اطلاعیه", created_at: "2026-12-12T10:00:00Z", read_at: null });
    render(<MemoryRouter><CommunicationCenter role="student" /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "اطلاعیه‌ها" }));
    await waitFor(() => expect(api.notifications).toHaveBeenCalledWith({ page: 1, pageSize: 10, category: "announcements" }));
    fireEvent.click(await screen.findByRole("button", { name: /آغاز ثبت‌نام/ }));
    expect(await screen.findByText("متن کامل اطلاعیه")).toBeInTheDocument();
    expect(api.notification).toHaveBeenCalledWith("notice-a");
    expect(api.markNotificationRead).toHaveBeenCalledWith("notice-a");
  });

  it("offers teacher announcements only for classes returned by the real workspace API", async () => {
    render(<MemoryRouter><CommunicationCenter role="teacher" /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "ارسال اطلاعیه" }));
    expect(await screen.findByRole("option", { name: "روخوانی" })).toBeInTheDocument();
    expect(screen.getByLabelText("متن اطلاعیه")).toHaveProperty("maxLength", 1000);
    fireEvent.change(screen.getByLabelText("کلاس"), { target: { value: "class-a" } });
    fireEvent.change(screen.getByLabelText("عنوان"), { target: { value: "زمان جلسه" } });
    fireEvent.change(screen.getByLabelText("متن اطلاعیه"), { target: { value: "جلسه فردا برگزار می‌شود." } });
    fireEvent.click(screen.getByRole("button", { name: "ارسال اطلاعیه" }));
    await waitFor(() => expect(api.createAnnouncement).toHaveBeenCalledWith(expect.objectContaining({ scope_type: "class", scope_id: "class-a", title: "زمان جلسه" })));
  });

  it("keeps institution announcements in the scoped in-app audience on the standalone page", async () => {
    render(<MemoryRouter><CommunicationCenter role="institution" institutionId="institution-a" standalone /></MemoryRouter>);
    expect(await screen.findByText("مرکز اعلان‌ها")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /اعلان‌ها/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ارسال اطلاعیه" }));
    fireEvent.change(await screen.findByLabelText("عنوان"), { target: { value: "اطلاعیهٔ مؤسسه" } });
    fireEvent.change(screen.getByLabelText("متن اطلاعیه"), { target: { value: "متن محلی" } });
    fireEvent.click(screen.getByRole("button", { name: "ارسال اطلاعیه" }));
    await waitFor(() => expect(api.createAnnouncement).toHaveBeenCalledWith(expect.objectContaining({ scope_type: "institution", scope_id: "institution-a", title: "اطلاعیهٔ مؤسسه" })));
    expect(api.teacherWorkspace).not.toHaveBeenCalled();
  });

  it("reuses the in-memory idempotency key after an uncertain announcement response", async () => {
    api.createAnnouncement.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce({ replayed: true, recipient_count: 3 });
    render(<MemoryRouter><CommunicationCenter role="institution" institutionId="institution-a" standalone /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "ارسال اطلاعیه" }));
    fireEvent.change(await screen.findByLabelText("عنوان"), { target: { value: "اطلاعیهٔ تکرارنشدنی" } });
    fireEvent.change(screen.getByLabelText("متن اطلاعیه"), { target: { value: "متن" } });
    fireEvent.click(screen.getByRole("button", { name: "ارسال اطلاعیه" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ارسال اطلاعیه" }));
    expect(await screen.findByText(/۳ دریافت‌کننده/)).toBeInTheDocument();
    const calls = api.createAnnouncement.mock.calls.map(([payload]) => payload);
    expect(calls[0].idempotency_key).toBeTruthy();
    expect(calls[1].idempotency_key).toBe(calls[0].idempotency_key);
  });

  it("sends student messages through the class conversation API", async () => {
    render(<MemoryRouter><ClassMessagingPanel classId="class-a" audience="student" /></MemoryRouter>);
    fireEvent.change(await screen.findByLabelText("متن پیام"), { target: { value: "سلام مربی" } });
    fireEvent.click(screen.getByRole("button", { name: /ارسال/ }));
    await waitFor(() => expect(api.sendClassMessage).toHaveBeenCalledWith("class-a", null, "سلام مربی"));
  });

  it("uses a separate CSRF-protected read action after a read-only history request reports unread messages", async () => {
    api.classMessages
      .mockResolvedValueOnce({ items: [], page: 1, has_more: false, unread_count: 2 })
      .mockResolvedValueOnce({ items: [], page: 1, has_more: false, unread_count: 0 });
    render(<MemoryRouter><ClassMessagingPanel classId="class-a" audience="student" /></MemoryRouter>);
    await waitFor(() => expect(api.markClassMessagesRead).toHaveBeenCalledWith("class-a", null));
    expect(api.classMessages).toHaveBeenCalledTimes(2);
  });
});
