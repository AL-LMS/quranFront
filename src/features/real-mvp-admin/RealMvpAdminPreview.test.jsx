/* eslint-disable testing-library/no-node-access -- Tests inspect inert attributes and submit forms directly. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import RealMvpAdminPreview from "./RealMvpAdminPreview";
import { syntheticInstitution } from "./fixtures";

afterEach(cleanup);

describe("isolated synthetic institution administration preview", () => {
  it("shows institution, overview statistics and recent synthetic memberships in Persian RTL", () => {
    render(<RealMvpAdminPreview />);
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("heading", { name: "مدیریت مؤسسه" })).toBeTruthy();
    expect(screen.getByText("مؤسسهٔ آموزشی قرآن نور")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "مدیر آغازین نمونه" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "آمار عضویت‌ها" })).toHaveTextContent("12");
    expect(screen.getByText("بدون اتصال به API")).toBeTruthy();
  });

  it("retains institution identity with an empty list and renders loading, error and denied states", () => {
    const { rerender } = render(<RealMvpAdminPreview memberships={[]} />);
    expect(screen.getByText(syntheticInstitution.name)).toBeTruthy();
    expect(screen.getByRole("status")).toHaveTextContent("هنوز عضوی");
    expect(screen.getByRole("button", { name: /افزودن عضویت نمونه/ })).toBeTruthy();

    rerender(<RealMvpAdminPreview viewState="loading" />);
    expect(screen.getByRole("status", { name: "در حال بارگذاری اطلاعات نمونه" })).toBeTruthy();
    expect(screen.getByText(syntheticInstitution.name)).toBeTruthy();

    const onRetry = vi.fn();
    rerender(<RealMvpAdminPreview viewState="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوبارهٔ نمایشی" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { name: "مدیریت مؤسسه" })).toBeTruthy();

    rerender(<RealMvpAdminPreview viewState="denied" />);
    expect(screen.getByRole("alert")).toHaveTextContent("نقش انتخاب‌شده");
    expect(screen.queryByText("مدیر آغازین نمونه")).toBeNull();
  });

  it("creates the first membership from the empty preview and updates all visible counts", () => {
    render(<RealMvpAdminPreview viewState="empty" />);
    const stats = screen.getByRole("region", { name: "آمار عضویت‌ها" });
    expect([...stats.querySelectorAll("strong")].map((node) => node.textContent)).toEqual(["0", "0", "0", "0"]);
    expect(screen.getByText(syntheticInstitution.name)).toBeTruthy();
    expect(screen.getByText("0", { selector: ".real-mvp-admin__nav-count" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /افزودن عضویت نمونه/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("نام نمایشی"), { target: { value: "عضو نخست" } });
    fireEvent.change(within(dialog).getByLabelText("شناسهٔ حساب نمونه"), { target: { value: "first-member" } });
    fireEvent.submit(dialog.querySelector("form"));
    expect(screen.getByText("عضو نخست")).toBeTruthy();
    expect(document.querySelector(".real-mvp-admin__nav-count")).toHaveTextContent("1");
    expect([...document.querySelectorAll(".real-mvp-admin__stats--compact strong")].map((node) => node.textContent)).toEqual(["1", "1", "0", "0"]);
  });

  it("clamps the displayed page after a status mutation shrinks filtered results", () => {
    render(<RealMvpAdminPreview />);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    fireEvent.change(screen.getByLabelText("وضعیت"), { target: { value: "فعال" } });
    expect(screen.getByText("صفحهٔ 1 از 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "بعدی" }));
    expect(screen.getByText("صفحهٔ 2 از 2")).toBeTruthy();
    const finalActiveMembership = screen.getByTestId("membership-row-demo-membership-12");
    fireEvent.click(within(finalActiveMembership).getByRole("button", { name: "تعلیق" }));
    fireEvent.click(screen.getByRole("button", { name: "تأیید تغییر" }));
    expect(screen.getByText("صفحهٔ 1 از 1")).toBeTruthy();
    expect(screen.getByRole("button", { name: "قبلی" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "بعدی" })).toBeDisabled();
    expect(screen.queryByTestId("membership-row-demo-membership-12")).toBeNull();
    expect(screen.getAllByRole("row")).toHaveLength(6);
  });

  it("clamps the displayed page after editing removes a filtered record", () => {
    render(<RealMvpAdminPreview />);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    fireEvent.change(screen.getByLabelText("وضعیت"), { target: { value: "فعال" } });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "demo-account" } });
    expect(screen.getByText("صفحهٔ 1 از 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "بعدی" }));
    const lastFilteredRow = screen.getByTestId("membership-row-demo-membership-12");
    fireEvent.click(within(lastFilteredRow).getByRole("button", { name: "ویرایش" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("شناسهٔ حساب نمونه"), { target: { value: "outside-search" } });
    fireEvent.submit(dialog.querySelector("form"));
    expect(screen.getByText("صفحهٔ 1 از 1")).toBeTruthy();
    expect(screen.getByRole("button", { name: "قبلی" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "بعدی" })).toBeDisabled();
    expect(screen.queryByTestId("membership-row-demo-membership-12")).toBeNull();
    expect(screen.getAllByRole("row")).toHaveLength(6);
  });

  it("contains modal focus, disables background, cancels on Escape and restores focus", () => {
    render(<RealMvpAdminPreview />);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    const opener = screen.getByRole("button", { name: /افزودن عضویت نمونه/ });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog");
    const background = document.querySelector(".real-mvp-admin__app-shell");
    expect(background).toHaveAttribute("inert");
    expect(background).toHaveAttribute("aria-hidden", "true");
    const close = within(dialog).getByRole("button", { name: "بستن فرم" });
    const cancel = within(dialog).getByRole("button", { name: "انصراف" });
    cancel.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(background).not.toHaveAttribute("inert");
    expect(opener).toHaveFocus();
  });

  it("removes a closed mobile sidebar from keyboard navigation", () => {
    const originalMatchMedia = window.matchMedia;
    const listener = vi.fn();
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: listener, removeEventListener: vi.fn() }));
    const { unmount } = render(<RealMvpAdminPreview />);
    const sidebar = document.querySelector(".real-mvp-admin__sidebar");
    expect(sidebar).toHaveAttribute("inert");
    expect(sidebar).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(screen.getByRole("button", { name: "بازکردن ناوبری" }));
    expect(sidebar).not.toHaveAttribute("inert");
    fireEvent.click(screen.getByRole("button", { name: "بستن ناوبری" }));
    expect(sidebar).toHaveAttribute("inert");
    unmount();
    window.matchMedia = originalMatchMedia;
  });

  it("filters by search, role and status and paginates results", () => {
    render(<RealMvpAdminPreview />);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    expect(screen.getByText("صفحهٔ 1 از 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "بعدی" }));
    expect(screen.getByText("صفحهٔ 2 از 3")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("نقش"), { target: { value: "مدرس" } });
    expect(screen.getByText("صفحهٔ 1 از 1")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("وضعیت"), { target: { value: "در انتظار بررسی" } });
    expect(document.querySelector(".real-mvp-admin__panel-heading p")).toHaveTextContent("1 نتیجه از 12 عضویت نمونه");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "شناسه-ندارد" } });
    expect(screen.getByRole("status")).toHaveTextContent("عضوی با این مشخصات پیدا نشد");
    fireEvent.click(screen.getByRole("button", { name: "پاک‌کردن فیلترها" }));
    expect(document.querySelector(".real-mvp-admin__panel-heading p")).toHaveTextContent("12 نتیجه از 12 عضویت نمونه");
  });

  it("opens membership detail and validates synthetic creation and editing forms", () => {
    render(<RealMvpAdminPreview />);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "جزئیات" })[0]);
    expect(screen.getByLabelText("جزئیات عضویت نمونه")).toHaveTextContent("کاربر نمونهٔ یک");

    fireEvent.click(screen.getByRole("button", { name: /افزودن عضویت نمونه/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("نام نمایشی"), { target: { value: "نمونهٔ تازه" } });
    fireEvent.submit(dialog.querySelector("form"));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("شناسهٔ نمونه");
    fireEvent.change(within(dialog).getByLabelText("شناسهٔ حساب نمونه"), { target: { value: "demo-account-02" } });
    fireEvent.submit(dialog.querySelector("form"));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("قبلاً استفاده شده است");
    fireEvent.change(within(dialog).getByLabelText("شناسهٔ حساب نمونه"), { target: { value: "demo-new-01" } });
    fireEvent.change(within(dialog).getByLabelText("نقش مؤسسه‌ای"), { target: { value: "مدرس" } });
    fireEvent.submit(dialog.querySelector("form"));
    expect(document.querySelector(".real-mvp-admin__panel-heading p")).toHaveTextContent("13 نتیجه از 13 عضویت نمونه");
    expect(screen.getByText("نمونهٔ تازه")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "ویرایش" })[0]);
    const edit = screen.getByRole("dialog");
    fireEvent.change(within(edit).getByLabelText("نام نمایشی"), { target: { value: "نام ویرایش‌شده" } });
    fireEvent.submit(edit.querySelector("form"));
    expect(screen.getByText("نام ویرایش‌شده")).toBeTruthy();
  });

  it("requires explicit confirmation before status mutation", () => {
    const onMembershipAction = vi.fn();
    render(<RealMvpAdminPreview onMembershipAction={onMembershipAction} />);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    const pendingRow = screen.getByTestId("membership-row-demo-membership-02");
    expect(within(pendingRow).queryByRole("button", { name: "فعال‌سازی" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "تعلیق" })[0]);
    expect(screen.getByRole("alertdialog")).toHaveTextContent("تعلیق عضویت؟");
    expect(onMembershipAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "تأیید تغییر" }));
    expect(onMembershipAction).toHaveBeenCalledWith({ membershipId: "demo-membership-01", status: "معلق", synthetic: true });
    expect(screen.getByRole("status")).toHaveTextContent("تغییر کرد؛ داده‌ای ذخیره نشد");
  });

  it("supports keyboard access to navigation and form controls", () => {
    render(<RealMvpAdminPreview />);
    const navButton = screen.getByRole("button", { name: /نمای کلی/ });
    navButton.focus();
    fireEvent.keyDown(navButton, { key: "Tab" });
    const membersButton = screen.getByRole("button", { name: /عضویت‌ها/ });
    membersButton.focus();
    expect(membersButton).toHaveFocus();
    fireEvent.click(membersButton);
    expect(screen.getByRole("heading", { name: "فهرست عضویت‌ها" })).toBeTruthy();
    expect(screen.getByRole("searchbox")).toBeVisible();
  });
});
