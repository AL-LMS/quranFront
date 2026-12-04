import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import RealMvpAdminPreview from "./RealMvpAdminPreview";
import { syntheticInstitution } from "./fixtures";
import {
  assertRealMvpAdminDataSource,
  createSyntheticRealMvpAdminDataSource,
  membershipKey,
  RealMvpAdminSourceError,
  validateMembership,
  validateMembershipPage,
} from "./realMvpAdminDataSource";

afterEach(cleanup);

function deferredSource(state) {
  const base = createSyntheticRealMvpAdminDataSource();
  return {
    ...base,
    kind: "read-only",
    capabilities: { syntheticMutations: false },
    listMemberships: vi.fn(async () => { throw new RealMvpAdminSourceError(state, `${state} source`); }),
  };
}

async function flushReact(action) {
  await act(async () => {
    action();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("transport-independent real MVP administration data source contract", () => {
  it("uses institution plus account as the composite membership identity", () => {
    expect(membershipKey({ institutionId: "institution-a", accountId: "account-1" })).not.toBe(
      membershipKey({ institutionId: "institution-b", accountId: "account-1" }),
    );
    expect(membershipKey({ institutionId: "institution-a", accountId: "account-1" })).toBe("institution-a\u0000account-1");
  });

  it("accepts only active, suspended and removed membership states, with display-only categories", () => {
    const valid = { institutionId: "inst", accountId: "acct", status: "active", revision: 1, displayName: null, displayNameSource: "unavailable", displayCategory: null, displayCategorySource: "unavailable" };
    expect(validateMembership(valid, "inst")).toBe(valid);
    expect(() => validateMembership({ ...valid, status: "pending" }, "inst")).toThrow("outside the accepted contract");
    expect(() => validateMembership({ ...valid, institutionId: "other" }, "inst")).toThrow("scope mismatch");
    expect(() => validateMembership({ ...valid, displayCategory: "teacher", displayCategorySource: "unavailable" }, "inst")).toThrow("must be null");
    expect(() => validateMembership({ ...valid, displayCategory: "admin", displayCategorySource: "synthetic" }, "inst")).toThrow("unsupported");
  });

  it("validates paginated projections and source capabilities without transport assumptions", () => {
    const source = createSyntheticRealMvpAdminDataSource();
    expect(assertRealMvpAdminDataSource(source)).toBe(source);
    return source.listMemberships({ institutionId: syntheticInstitution.id, page: 1, pageSize: 2 }).then((result) => {
      expect(validateMembershipPage(result, syntheticInstitution.id)).toBe(result);
      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(12);
      expect(result.summary.byStatus).toEqual({ active: 6, suspended: 3, removed: 3 });
    });
  });

  it("keeps all mutations in the in-memory synthetic source and preserves terminal removal", async () => {
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("network access is forbidden"); }));
    const source = createSyntheticRealMvpAdminDataSource();
    const created = await source.createMembership({ institutionId: syntheticInstitution.id, accountId: "demo-created-01", displayName: "کاربر ساختگی", displayCategory: "teacher" });
    expect(created.status).toBe("active");
    const edited = await source.updateMembership({ institutionId: created.institutionId, accountId: created.accountId, displayName: "نام تازه", displayCategory: null });
    expect(edited.accountId).toBe(created.accountId);
    expect(edited.displayCategory).toBeNull();
    const suspended = await source.changeMembershipStatus({ institutionId: edited.institutionId, accountId: edited.accountId, status: "suspended" });
    expect(suspended.status).toBe("suspended");
    const active = await source.changeMembershipStatus({ institutionId: edited.institutionId, accountId: edited.accountId, status: "active" });
    expect(active.status).toBe("active");
    const removed = await source.removeMembership({ institutionId: active.institutionId, accountId: active.accountId });
    expect(removed.status).toBe("removed");
    await expect(source.changeMembershipStatus({ institutionId: removed.institutionId, accountId: removed.accountId, status: "active" })).rejects.toMatchObject({ state: "conflict" });
    expect(global.fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("administration preview consumes the injected data source", () => {
  it("loads an overview and first membership page without assigning authority to display categories", async () => {
    render(<RealMvpAdminPreview />);
    expect(await screen.findByText(syntheticInstitution.name)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "مدیریت مؤسسه" })).toBeTruthy();
    expect(await within(await screen.findByRole("region", { name: "آمار عضویت‌ها" })).findByText("12")).toBeTruthy();
    expect(screen.getByText(/مجوز/)).toBeTruthy();
    expect(screen.queryByText("در انتظار بررسی")).toBeNull();
    expect(screen.getByRole("heading", { name: "مدیر آغازین نمونه" })).toBeTruthy();
  });

  it("renders loading and preserves institution details for an empty list", async () => {
    const loading = render(<RealMvpAdminPreview viewState="loading" />);
    expect(screen.getByRole("status", { name: "در حال بارگذاری اطلاعات نمونه" })).toBeTruthy();
    loading.unmount();
    render(<RealMvpAdminPreview viewState="empty" />);
    expect(await screen.findByText("هنوز عضوی برای نمایش وجود ندارد")).toBeTruthy();
    expect(screen.getByText(syntheticInstitution.name)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "آمار عضویت‌ها" })).getAllByText("0").length).toBeGreaterThan(0);
  });

  it("distinguishes unavailable and denied source outcomes without fixture fallback", async () => {
    const unavailable = deferredSource("unavailable");
    render(<RealMvpAdminPreview dataSource={unavailable} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("در دسترس نیست");
    expect(screen.getByText(syntheticInstitution.name)).toBeTruthy();
    expect(unavailable.listMemberships).toHaveBeenCalledOnce();
    cleanup();
    render(<RealMvpAdminPreview dataSource={deferredSource("denied")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/برای این محدوده دسترسی خواندن ارائه نکرده است/);
    expect(screen.queryByText(syntheticInstitution.name)).toBeNull();
  });

  it("rejects malformed injected source projections without rendering fixture fallback", async () => {
    const invalidOverview = createSyntheticRealMvpAdminDataSource();
    invalidOverview.kind = "read-only";
    invalidOverview.capabilities = { syntheticMutations: false };
    invalidOverview.readOverview = async () => ({
      institution: { ...syntheticInstitution, status: "unknown" },
      initialAdministrator: { source: "unavailable", accountId: null, displayName: null, appointmentId: null },
    });
    render(<RealMvpAdminPreview dataSource={invalidOverview} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("در دسترس نیست");
    expect(screen.queryByText(syntheticInstitution.name)).toBeNull();

    cleanup();
    const invalidMemberships = createSyntheticRealMvpAdminDataSource();
    invalidMemberships.kind = "read-only";
    invalidMemberships.capabilities = { syntheticMutations: false };
    const validListMemberships = invalidMemberships.listMemberships.bind(invalidMemberships);
    invalidMemberships.listMemberships = async (options) => {
      const page = await validListMemberships(options);
      return {
        ...page,
        items: page.items.map((item) => ({ ...item, institutionId: "other-institution" })),
      };
    };
    render(<RealMvpAdminPreview dataSource={invalidMemberships} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("در دسترس نیست");
    expect(screen.queryByText("کاربر نمونهٔ یک")).toBeNull();
  });

  it("searches, filters and paginates through the source boundary", async () => {
    render(<RealMvpAdminPreview />);
    await screen.findByText(syntheticInstitution.name);
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    expect(await screen.findByText("صفحهٔ 1 از 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "بعدی" }));
    expect(await screen.findByText("صفحهٔ 2 از 3")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("ردهٔ نمایشی"), { target: { value: "teacher" } });
    expect(await screen.findByText("صفحهٔ 1 از 1")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("وضعیت عضویت"), { target: { value: "suspended" } });
    expect(await screen.findByTestId("membership-row-demo-account-07")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no-such-account" } });
    expect(await screen.findByText("عضوی با این مشخصات پیدا نشد")).toBeTruthy();
  });

  it("creates, edits, suspends, reactivates and removes only through source methods", async () => {
    const source = createSyntheticRealMvpAdminDataSource();
    const create = vi.spyOn(source, "createMembership");
    const update = vi.spyOn(source, "updateMembership");
    const changeStatus = vi.spyOn(source, "changeMembershipStatus");
    const remove = vi.spyOn(source, "removeMembership");
    render(<RealMvpAdminPreview dataSource={source} />);
    fireEvent.click(await screen.findByRole("button", { name: /عضویت‌ها/ }));
    fireEvent.click(await screen.findByRole("button", { name: /افزودن عضویت نمونه/ }));
    let dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("نام نمایشی نمونه"), { target: { value: "عضو افزوده" } });
    fireEvent.change(within(dialog).getByLabelText("شناسهٔ حساب"), { target: { value: "new-account-01" } });
    fireEvent.change(within(dialog).getByLabelText(/برچسب نمایشی/), { target: { value: "student" } });
    await flushReact(() => fireEvent.submit(dialog.querySelector("form")));
    expect(await screen.findByText("عضو افزوده")).toBeTruthy();
    expect(create).toHaveBeenCalledWith({ institutionId: syntheticInstitution.id, accountId: "new-account-01", displayName: "عضو افزوده", displayCategory: "student" });

    const newRow = screen.getByTestId("membership-row-new-account-01");
    fireEvent.click(within(newRow).getByRole("button", { name: "ویرایش نمونه" }));
    dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("شناسهٔ حساب")).toHaveAttribute("readonly");
    fireEvent.change(within(dialog).getByLabelText("نام نمایشی نمونه"), { target: { value: "عضو ویرایش‌شده" } });
    await flushReact(() => fireEvent.submit(dialog.querySelector("form")));
    expect(await screen.findByText("عضو ویرایش‌شده")).toBeTruthy();
    expect(update).toHaveBeenCalledWith({ institutionId: syntheticInstitution.id, accountId: "new-account-01", displayName: "عضو ویرایش‌شده", displayCategory: "student" });

    const updatedRow = screen.getByTestId("membership-row-new-account-01");
    fireEvent.click(within(updatedRow).getByRole("button", { name: "تعلیق نمایشی" }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    await flushReact(() => fireEvent.click(screen.getByRole("button", { name: "تأیید تغییر" })));
    await waitFor(() => expect(changeStatus).toHaveBeenCalledWith({ institutionId: syntheticInstitution.id, accountId: "new-account-01", status: "suspended" }));
    const suspendedRow = await screen.findByTestId("membership-row-new-account-01");
    fireEvent.click(within(suspendedRow).getByRole("button", { name: "فعال‌سازی نمایشی" }));
    await flushReact(() => fireEvent.click(screen.getByRole("button", { name: "تأیید تغییر" })));
    await waitFor(() => expect(changeStatus).toHaveBeenCalledWith({ institutionId: syntheticInstitution.id, accountId: "new-account-01", status: "active" }));
    const activeRow = await screen.findByTestId("membership-row-new-account-01");
    fireEvent.click(within(activeRow).getByRole("button", { name: "حذف نمایشی" }));
    await flushReact(() => fireEvent.click(screen.getByRole("button", { name: "تأیید تغییر" })));
    await waitFor(() => expect(remove).toHaveBeenCalledWith({ institutionId: syntheticInstitution.id, accountId: "new-account-01" }));
    expect(await within(await screen.findByTestId("membership-row-new-account-01")).findByText("حذف‌شده")).toBeTruthy();
  });

  it("keeps unsupported profile and appointment read data explicitly unavailable", async () => {
    const source = createSyntheticRealMvpAdminDataSource({
      institution: { ...syntheticInstitution, region: null, regionSource: "unavailable" },
      initialAdministrator: { appointmentId: null, accountId: null, displayName: null, isInitial: false, status: null, source: "unavailable" },
      memberships: [{ institutionId: syntheticInstitution.id, accountId: "acct-unknown", displayName: null, displayNameSource: "unavailable", displayCategory: null, displayCategorySource: "unavailable", status: "active", revision: 1 }],
    });
    render(<RealMvpAdminPreview dataSource={source} />);
    expect(await screen.findByText("در منبع داده موجود نیست")).toBeTruthy();
    expect(screen.getByText("اطلاعات انتصاب در منبع تأییدشده موجود نیست")).toBeTruthy();
    expect(screen.getByText("در metadata موجود نیست")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /عضویت‌ها/ }));
    fireEvent.change(screen.getByLabelText("ردهٔ نمایشی"), { target: { value: "unavailable" } });
    expect(await screen.findByTestId("membership-row-acct-unknown")).toBeTruthy();
  });
});
