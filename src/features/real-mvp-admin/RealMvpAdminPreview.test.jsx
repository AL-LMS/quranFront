import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import RealMvpAdminPreview from "./RealMvpAdminPreview";

afterEach(cleanup);

describe("isolated synthetic institution administration preview", () => {
  it("shows institution, initial administrator, accounts and membership statuses in Persian RTL", () => {
    render(<RealMvpAdminPreview />);

    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("heading", { name: "مدیریت مؤسسه" })).toBeTruthy();
    expect(screen.getByText("مؤسسهٔ آموزشی قرآن نور")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "مدیر آغازین" })).toBeTruthy();
    expect(screen.getByText("مدیر آغازین نمونه")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "حساب‌ها و عضویت‌ها" })).toBeTruthy();
    expect(screen.getByText("در انتظار بررسی")).toBeTruthy();
    expect(screen.getByText("معلق")).toBeTruthy();
    expect(screen.getByText(/فقط دادهٔ ساختگی/)).toBeTruthy();
    expect(screen.getByText("بدون اتصال به API")).toBeTruthy();
  });

  it("shows loading, empty, error and denied states without rendering administration data", () => {
    const { rerender } = render(<RealMvpAdminPreview viewState="loading" />);
    expect(screen.getByRole("status")).toHaveTextContent("در حال بارگذاری");
    expect(screen.queryByText("مدیر آغازین نمونه")).toBeNull();

    rerender(<RealMvpAdminPreview viewState="empty" />);
    expect(screen.getByRole("status")).toHaveTextContent("هنوز عضوی");

    const onRetry = vi.fn();
    rerender(<RealMvpAdminPreview viewState="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوبارهٔ نمایشی" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.queryByText("مدیر آغازین نمونه")).toBeNull();

    rerender(<RealMvpAdminPreview viewState="denied" />);
    expect(screen.getByRole("alert")).toHaveTextContent("دسترسی به پیش‌نمایش مدیریت");
    expect(screen.queryByText("مدیر آغازین نمونه")).toBeNull();
  });

  it("provides mocked membership detail and status interactions without an API", () => {
    const onMembershipAction = vi.fn();
    render(<RealMvpAdminPreview onMembershipAction={onMembershipAction} />);

    fireEvent.click(screen.getAllByRole("button", { name: "جزئیات نمایشی" })[0]);
    expect(screen.getByLabelText("جزئیات عضویت نمونه")).toHaveTextContent("کاربر نمونهٔ یک");

    fireEvent.click(screen.getAllByRole("button", { name: "تعلیق نمایشی" })[0]);
    expect(screen.getByRole("status")).toHaveTextContent("تغییر کرد؛ داده‌ای ذخیره نشد");
    expect(onMembershipAction).toHaveBeenCalledWith({
      membershipId: "demo-membership-01",
      status: "معلق",
      synthetic: true,
    });
    expect(screen.getAllByText("معلق").length).toBeGreaterThan(1);
  });
});
