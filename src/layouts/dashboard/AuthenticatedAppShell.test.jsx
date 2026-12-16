import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import AuthenticatedAppShell from "./AuthenticatedAppShell";

vi.mock("../../design-system/ThemeSwitcher", () => ({ default: () => <button type="button">تم</button> }));
vi.mock("../../features/communication/CommunicationCenter", () => ({ CommunicationCenter: () => <button type="button">اعلان‌ها</button> }));

function renderShell(role = "platform_admin", roleLabel = "مدیر سامانه") {
  return render(<MemoryRouter initialEntries={["/platform/overview"]}><Routes><Route path="*" element={<AuthenticatedAppShell
    root="/integration" homePath="/platform/overview" role={role} roleLabel={roleLabel} accountLabel={roleLabel}
    navItems={[{ to: "/platform/overview", label: "نمای کلی", icon: <span aria-hidden="true">◈</span>, end: true }, { to: "/platform/applications", label: "درخواست‌ها", icon: <span aria-hidden="true">✓</span>, end: true }, { to: "/platform/accounts", label: "مدیریت کاربران", icon: <span aria-hidden="true">♙</span>, end: false }]}
    onLogout={() => {}}><h1>محتوای فعلی</h1></AuthenticatedAppShell>} /></Routes></MemoryRouter>);
}

describe("shared authenticated AppShell", () => {
  it("keeps role-configured navigation active and allows desktop sidebar collapse", () => {
    renderShell("institution", "مؤسسه");
    expect(screen.getByRole("heading", { name: "محتوای فعلی" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "نمای کلی" })).toHaveClass("is-active");
    expect(screen.getByRole("link", { name: "مدیریت کاربران" })).toHaveAttribute("href", "/platform/accounts");
    const collapse = screen.getByRole("button", { name: "جمع کردن نوار کناری" });
    fireEvent.click(collapse);
    expect(screen.getByRole("button", { name: "باز کردن نوار کناری" })).toHaveAttribute("aria-expanded", "false");
  });

  it("supports role-specific workspace paths in active navigation", () => {
    render(<MemoryRouter initialEntries={["/teacher/workspace/classes/class-a"]}><Routes><Route path="*" element={<AuthenticatedAppShell
      root="/teacher" homePath="/teacher" role="teacher" roleLabel="فضای مربی" accountLabel="مربی"
      navItems={[{ to: "/teacher/classes", label: "کلاس‌های من", icon: <span aria-hidden="true">◈</span>, end: false, activePaths: ["/teacher/workspace/classes/"] }]}
      onLogout={() => {}}><h1>فضای کلاس</h1></AuthenticatedAppShell>} /></Routes></MemoryRouter>);
    expect(screen.getByRole("link", { name: "کلاس‌های من" })).toHaveClass("is-active");
  });

  it("provides a keyboard-dismissible mobile drawer and restores focus", async () => {
    renderShell();
    const trigger = screen.getByRole("button", { name: "باز کردن ناوبری" });
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "ناوبری سامانه" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "درخواست‌ها" }).length).toBeGreaterThan(0);
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "ناوبری سامانه" })).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("keeps the mobile drawer open until the user dismisses it or navigates", async () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "باز کردن ناوبری" }));
    expect(screen.getByRole("dialog", { name: "ناوبری سامانه" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "باز کردن ناوبری" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getAllByRole("link", { name: "درخواست‌ها" }).at(-1));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "ناوبری سامانه" })).not.toBeInTheDocument());
  });
});
