import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StudentCommunicationPage from "./StudentCommunicationPage";

const api = vi.hoisted(() => ({ studentWorkspace: vi.fn(), notifications: vi.fn(), notificationUnreadCount: vi.fn(), notification: vi.fn(), markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "داده دریافت نشد" }));

beforeEach(() => {
  vi.clearAllMocks();
  api.studentWorkspace.mockResolvedValue({ items: [{ class_id: "class-a", class_title: "کلاس تجوید", course_title: "تجوید" }] });
  api.notifications.mockResolvedValue({ items: [{ id: "notice-a", kind: "assignment", title: "بازخورد تازه", body: "نتیجهٔ تکلیف منتشر شد", created_at: "2026-12-17T10:00:00Z", read_at: null }], total: 1, has_more: false });
  api.notificationUnreadCount.mockResolvedValue({ unread_count: 1 });
});

describe("Student communication page", () => {
  it("links to enrolled class communication and displays the account-scoped notification center", async () => {
    render(<MemoryRouter><StudentCommunicationPage /></MemoryRouter>);
    expect(await screen.findByRole("link", { name: /کلاس تجوید/ })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-a?tab=communication");
    expect(await screen.findByText("بازخورد تازه")).toBeTruthy();
    expect(api.notifications).toHaveBeenCalled();
    expect(api.notificationUnreadCount).toHaveBeenCalled();
  });
});
