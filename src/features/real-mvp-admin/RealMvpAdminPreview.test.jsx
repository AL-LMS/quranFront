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
