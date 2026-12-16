import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog, DataTable, EmptyState, ErrorState, FormField, PageHeader, Skeleton, StatCard, StatusBadge } from "./adminComponents";

describe("shared authenticated administration primitives", () => {
  it("renders reusable page and metric content with accessible semantics", () => {
    render(<><PageHeader eyebrow="مدیریت سامانه" title="نمای کلی" description="شاخص‌های واقعی" /><StatCard label="همهٔ حساب‌ها" value="۱۲" note="جمع فعلی" /><StatusBadge tone="warning">در انتظار</StatusBadge></>);
    expect(screen.getByRole("heading", { level: 1, name: "نمای کلی" })).toBeInTheDocument();
    expect(screen.getByText("۱۲")).toBeInTheDocument();
    expect(screen.getByText("در انتظار")).toHaveClass("al-status-warning");
  });

  it("renders data tables, form fields and empty/error/loading states", () => {
    render(<><DataTable columns={[{ key: "name", label: "نام" }]} rows={[{ name: "قرآن‌آموز" }]} />
      <FormField id="search" label="جست‌وجو" hint="نام را وارد کنید"><input id="search" /></FormField>
      <EmptyState title="داده‌ای نیست" /><ErrorState title="گزارش آماده نیست" description="بعداً دوباره تلاش کنید." />
      <Skeleton lines={2} label="در حال بارگذاری جدول" /></>);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "قرآن‌آموز" })).toBeInTheDocument();
    expect(screen.getByLabelText("جست‌وجو")).toBeInTheDocument();
    expect(screen.getByText("داده‌ای نیست")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("بعداً دوباره تلاش کنید");
    expect(screen.getByRole("status", { name: "در حال بارگذاری جدول" })).toHaveAttribute("aria-busy", "true");
  });

  it("requires a deliberate accessible confirmation action", () => {
    const onConfirm = vi.fn();
    render(<ConfirmDialog open title="تأیید تصمیم" description="عملیات ثبت می‌شود." confirmLabel="ادامه" onConfirm={onConfirm} onCancel={() => {}} />);
    expect(screen.getByRole("alertdialog", { name: "تأیید تصمیم" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ادامه" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
