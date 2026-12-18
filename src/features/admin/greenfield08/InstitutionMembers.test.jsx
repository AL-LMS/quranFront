import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InstitutionMembers, { InstitutionDetails, InstitutionInvitations, InstitutionRoleManagement, adminIntegrationRoot, adminMutationErrorMessage, canChangeMembership, invitationAcceptancePath, isG08AdminMutationModeEnabled, isG08AdministratorSuccessionEnabled } from "./InstitutionMembers";
import { InstitutionAdminLayout } from "./InstitutionAdminLayout";
import adminContract from "./greenfield08-admin-api-v1.json";
import adminMutationContract from "./greenfield08-admin-api-v2.json";
import { selectInstitutionAdminScope } from "../../authV2/Greenfield07AuthRoutes";
import { ThemeProvider } from "../../../design-system/ThemeProvider";

const api = vi.hoisted(() => ({
  session: vi.fn(), profile: vi.fn(), institutionAuthority: vi.fn(), adminSummary: vi.fn(),
  adminMembers: vi.fn(), adminMember: vi.fn(), adminInstitution: vi.fn(), adminScopedInstitution: vi.fn(),
  adminUpdateInstitution: vi.fn(), adminScopedMembers: vi.fn(), adminScopedMember: vi.fn(), adminInstitutions: vi.fn(), adminScopedSummary: vi.fn(),
  adminSetMembership: vi.fn(), adminAssignRole: vi.fn(), adminRevokeRole: vi.fn(), adminCreateInvitation: vi.fn(), adminAcceptInvitation: vi.fn(),
}));
const MEMBER_ID = "00000000-0000-0000-0000-000000000022";
vi.mock("../../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "سرویس در دسترس نیست.",
}));

function renderAt(path) {
  return render(<ThemeProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/__integration/g07-auth/*" element={<Routes><Route element={<InstitutionAdminLayout />}><Route path="members" element={<InstitutionMembers />} /><Route path="members/invitations" element={<InstitutionInvitations />} /><Route path="members/roles" element={<InstitutionRoleManagement />} /><Route path="members/:accountId" element={<InstitutionMembers />} /><Route path="institution" element={<InstitutionDetails />} /></Route></Routes>} /></Routes></MemoryRouter></ThemeProvider>);
}

describe("GREENFIELD-08 institution member screens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.session.mockResolvedValue({ authenticated: true, account_id: "admin-account" });
    api.profile.mockResolvedValue({ account_id: "admin-account" });
    api.institutionAuthority.mockResolvedValue({ account_id: "admin-account", scope: "institution", institution_id: "institution-a", institution_code: "A", institution_name: "مؤسسه A", appointment_revision: 3 });
    api.adminSummary.mockResolvedValue({ institution: { institution_id: "institution-a", code: "A", name: "مؤسسه A", status: "active" }, members: { active: 1, suspended: 0, removed: 0 }, total: 1 });
    api.adminMembers.mockResolvedValue({ items: [
      { account_id: MEMBER_ID, account_status: "active", membership_status: "active", institution_role: "member", joined_at: "2026-01-01T00:00:00Z" },
    ], page: 1, page_size: 25, total: 1 });
    api.adminMember.mockResolvedValue({ account_id: MEMBER_ID, account_status: "active", membership_status: "active", institution_role: "member", joined_at: "2026-01-01T00:00:00Z" });
  });

  it("keeps the mirrored v1 contract read-only and institution-scoped", () => {
    expect(adminContract.version).toBe(1);
    expect(adminContract.base_path).toBe("/api/v2/admin");
    expect(adminContract.endpoints.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(adminContract.authentication).toContain("never accepted from the request");
  });

  it("documents the multi-institution contract without trusting a client-selected scope", () => {
    expect(adminMutationContract.version).toBe(2);
    expect(adminMutationContract.scope_selection.path).toBe("/institutions");
    expect(adminMutationContract.mutations.some((operation) => operation.path.includes("appointments/succeed"))).toBe(true);
    expect(adminMutationContract.optional_gates.administrator_succession.default).toBe("disabled");
    const scopes = [
      { account_id: "account-a", institution_id: "institution-a" },
      { account_id: "account-a", institution_id: "institution-b" },
      { account_id: "account-b", institution_id: "institution-c" },
    ];
    expect(selectInstitutionAdminScope(scopes, "account-a", "institution-b")).toEqual(scopes[1]);
    expect(selectInstitutionAdminScope(scopes, "account-a", "institution-c")).toBeNull();
    expect(selectInstitutionAdminScope(scopes, "account-a", null)).toBeNull();
  });

  it("keeps navigation inside the selected G07 or G08 integration mount", () => {
    expect(adminIntegrationRoot("/__integration/g08-admin/members")).toBe("/__integration/g08-admin");
    expect(adminIntegrationRoot("/__integration/g07-auth/members")).toBe("/__integration/g07-auth");
    expect(adminIntegrationRoot("/account/dashboard")).toBe("/account");
  });

  it("enables mutation controls only in the explicitly opted-in G08 development transport", () => {
    expect(isG08AdminMutationModeEnabled({ DEV: true, VITE_ENABLE_G08_ADMIN_HTTP: "true", VITE_ENABLE_G08_ADMIN_MUTATIONS: "true" })).toBe(true);
    expect(isG08AdminMutationModeEnabled({ DEV: true, VITE_ENABLE_G08_ADMIN_HTTP: "true" })).toBe(false);
    expect(isG08AdminMutationModeEnabled({ DEV: false, VITE_ENABLE_G08_ADMIN_HTTP: "true", VITE_ENABLE_G08_ADMIN_MUTATIONS: "true" })).toBe(false);
  });

  it("keeps administrator succession behind its own development opt-in", () => {
    const mutations = { DEV: true, VITE_ENABLE_G08_ADMIN_HTTP: "true", VITE_ENABLE_G08_ADMIN_MUTATIONS: "true" };
    expect(isG08AdministratorSuccessionEnabled(mutations)).toBe(false);
    expect(isG08AdministratorSuccessionEnabled({ ...mutations, VITE_ENABLE_G08_ADMIN_SUCCESSION: "true" })).toBe(true);
    expect(isG08AdministratorSuccessionEnabled({ ...mutations, VITE_ENABLE_G08_ADMIN_SUCCESSION: "true", DEV: false })).toBe(false);
  });

  it("does not render succession for an eligible member when the separate opt-in is absent", async () => {
    api.adminMember.mockResolvedValue({ account_id: MEMBER_ID, account_status: "active", membership_status: "active", institution_role: "member", appointment_revision: 3, joined_at: "2026-01-01T00:00:00Z" });
    renderAt(`/__integration/g07-auth/members/${MEMBER_ID}`);
    expect(await screen.findByRole("heading", { name: "اطلاعات عضو" })).toBeInTheDocument();
    expect(await screen.findAllByText("وضعیت عضویت")).not.toHaveLength(0);
    expect(await screen.findByText("تغییر وضعیت عضویت و وابستگی‌های آموزشی در این حالت غیرفعال است.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "انتقال مسئولیت مدیریت به این عضو" })).not.toBeInTheDocument();
  });

  it("builds an invitation acceptance path without placing the one-time token in the URL", () => {
    expect(invitationAcceptancePath("institution/id", "invitation id", "/__integration/g08-admin"))
      .toBe("/__integration/g08-admin/invitation/institution%2Fid/invitation%20id");
  });

  it("keeps removed, inactive-account, and administrator memberships out of suspend/reactivate actions", () => {
    expect(canChangeMembership({ account_status: "active", membership_status: "active", institution_role: "member" })).toBe(true);
    expect(canChangeMembership({ account_status: "active", membership_status: "removed", institution_role: "member" })).toBe(false);
    expect(canChangeMembership({ account_status: "suspended", membership_status: "active", institution_role: "member" })).toBe(false);
    expect(canChangeMembership({ account_status: "active", membership_status: "active", institution_role: "institution_administrator" })).toBe(false);
  });

  it("reports a mutation conflict as a stale request, not an unavailable service", () => {
    expect(adminMutationErrorMessage({ status: 409, code: "conflict" })).toBe(
      "وضعیت تغییر کرده یا با درخواست قبلی ناسازگار است؛ اطلاعات را تازه‌سازی کنید.",
    );
    expect(adminMutationErrorMessage({ status: 503, code: "mutation_outcome_unknown" })).toContain(
      "درخواست را دوباره ارسال نکنید",
    );
  });

  it("loads server-scoped members and hides account UUIDs from ordinary rows", async () => {
    renderAt("/__integration/g07-auth/members");
    expect(await screen.findByText("اعضای مؤسسه")).toBeInTheDocument();
    expect((await screen.findAllByRole("row")).length).toBe(2);
    expect(screen.getByRole("row", { name: /فعال/ })).toBeInTheDocument();
    expect(screen.queryByText(MEMBER_ID)).not.toBeInTheDocument();
    expect(api.adminMembers).toHaveBeenCalledWith({ page: 1, pageSize: 25, status: undefined, role: undefined, search: undefined, sort: "joined_at", direction: "desc" });
    fireEvent.click(screen.getByRole("link", { name: "جزئیات", exact: true }));
    expect(await screen.findByText("تغییر وضعیت عضویت و وابستگی‌های آموزشی در این حالت غیرفعال است.")).toBeInTheDocument();
  });

  it("applies bounded search and status filters and pages through server results", async () => {
    renderAt("/__integration/g07-auth/members");
    expect(await screen.findAllByText("عضو ۱")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("جست‌وجوی کد حساب"), { target: { value: "abcd" } });
    fireEvent.change(screen.getByLabelText("وضعیت عضویت"), { target: { value: "suspended" } });
    fireEvent.change(screen.getByLabelText("نقش مؤسسه"), { target: { value: "member" } });
    fireEvent.click(screen.getByRole("button", { name: "اعمال فیلترها" }));
    await waitFor(() => expect(api.adminMembers).toHaveBeenLastCalledWith({ page: 1, pageSize: 25, status: "suspended", role: "member", search: "abcd", sort: "joined_at", direction: "desc" }));
  });

  it("keeps member tabs, filters and sorting in the URL", async () => {
    renderAt("/__integration/g07-auth/members?view=teachers&status=active&sort=status&direction=asc");
    expect(await screen.findByRole("heading", { name: "مربیان مؤسسه" })).toBeInTheDocument();
    await waitFor(() => expect(api.adminMembers).toHaveBeenLastCalledWith({ page: 1, pageSize: 25, status: "active", role: "teacher", search: undefined, sort: "status", direction: "asc" }));
    expect(screen.getByRole("tab", { name: "مربیان" })).toHaveAttribute("aria-selected", "true");
  });

  it("makes the lack of invitation delivery explicit", async () => {
    renderAt("/__integration/g07-auth/members/invitations");
    expect(await screen.findByRole("heading", { name: "دعوت عضو موجود" })).toBeInTheDocument();
    expect(screen.getByText(/سامانه برای دعوت، پیامک یا ایمیل ارسال نمی‌کند/)).toBeInTheDocument();
  });

  it("does not present unsupported institution fields for editing", async () => {
    api.adminInstitution.mockResolvedValue({ institution_id: "institution-a", name: "مؤسسه A", code: "A", status: "active", updated_at: "2026-01-01T00:00:00Z" });
    renderAt("/__integration/g07-auth/institution");
    expect(await screen.findByRole("heading", { name: "اطلاعات مؤسسه" })).toBeInTheDocument();
    expect(await screen.findByText("ویرایش نام فقط در محیط توسعهٔ صریحاً مجاز فعال است.")).toBeInTheDocument();
    expect(screen.queryByLabelText("کد مؤسسه")).not.toBeInTheDocument();
  });

  it("loads a member detail only after session and authority verification", async () => {
    renderAt(`/__integration/g07-auth/members/${MEMBER_ID}`);
    expect(await screen.findByRole("heading", { name: "اطلاعات عضو" })).toBeInTheDocument();
    expect(api.adminMember).toHaveBeenCalledWith(MEMBER_ID);
    expect(screen.getAllByText("وضعیت عضویت").length).toBeGreaterThan(0);
  });

  it("does not request member data when institution authority is denied", async () => {
    api.institutionAuthority.mockRejectedValue({ status: 403 });
    renderAt("/__integration/g07-auth/members");
    expect(await screen.findByText("دسترسی جاری مدیریت مؤسسه تأیید نشد.")).toBeInTheDocument();
    expect(api.adminMembers).not.toHaveBeenCalled();
  });
});
