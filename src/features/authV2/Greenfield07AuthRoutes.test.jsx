import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Greenfield07AuthRoutes, { secondsUntilChallengeExpiry, selectInstitutionAdminScope } from "./Greenfield07AuthRoutes";

const api = vi.hoisted(() => ({
  signup: vi.fn(), requestRegistrationOtp: vi.fn(), verifyPhone: vi.fn(), signinPassword: vi.fn(), requestSigninOtp: vi.fn(),
  requestPasswordRecovery: vi.fn(), resetPassword: vi.fn(),
  signinOtp: vi.fn(), session: vi.fn(), profile: vi.fn(), institutionAuthority: vi.fn(), logout: vi.fn(),
  securityProfile: vi.fn(), ownSessions: vi.fn(), revokeOwnSession: vi.fn(),
  adminSummary: vi.fn(), adminMembers: vi.fn(), adminMember: vi.fn(),
  studentClasses: vi.fn(), studentEnrollmentRequests: vi.fn(),
  teacherWorkspace: vi.fn(), teacherWorkspaceClass: vi.fn(), teacherWorkspaceRoster: vi.fn(), teacherWorkspaceSessions: vi.fn(),
  teacherCreateSession: vi.fn(), teacherUpdateSession: vi.fn(), teacherSetSessionStatus: vi.fn(),
  studentWorkspace: vi.fn(), studentWorkspaceClass: vi.fn(), studentDisplayName: vi.fn(), updateStudentDisplayName: vi.fn(),
  adminInstitution: vi.fn(), adminScopedInstitution: vi.fn(),
  adminInstitutionAttendanceSummary: vi.fn(),
  adminInstitutionGradebookSummary: vi.fn(),
  adminCourses: vi.fn(),
  platformAnalytics: vi.fn(), platformAnalyticsCsvUrl: vi.fn(),
  adminInstitutionAnalytics: vi.fn(), adminInstitutionAnalyticsCsvUrl: vi.fn(),
  teacherAnalytics: vi.fn(), teacherAnalyticsCsvUrl: vi.fn(), studentAnalytics: vi.fn(),
  myApplication: vi.fn(), updateMyApplication: vi.fn(), platformApplications: vi.fn(),
  platformApplication: vi.fn(), approvePlatformApplication: vi.fn(), rejectPlatformApplication: vi.fn(),
}));
vi.mock("./greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: (error) => error?.code === "mutation_outcome_unknown"
    ? "سرویس احراز هویت در دسترس نیست. لطفاً بعداً تلاش کنید."
    : error?.status === 401 ? "نشست پایان یافته" : "درخواست ناموفق",
}));
function renderAt(path) {
  function PublicReturnProbe() { const location = useLocation(); return <output data-testid="public-return-location">{location.pathname + location.search}</output>; }
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/__integration/g07-auth/*" element={<Greenfield07AuthRoutes />} />
    <Route path="/courses/:courseId" element={<PublicReturnProbe />} />
  </Routes></MemoryRouter>);
}

describe("GREENFIELD-07 integrated browser flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.signup.mockResolvedValue({ challengeId: "reg-1", expiresIn: 300 });
    api.requestRegistrationOtp.mockResolvedValue({ challengeId: "reg-resend-1", expiresIn: 240 });
    api.verifyPhone.mockResolvedValue({ accountId: "acct", primaryRole: "student", approvalState: "not_required" });
    api.signinPassword.mockResolvedValue({ authenticated: true });
    api.requestSigninOtp.mockResolvedValue({ challengeId: "otp-1", expiresIn: 300 });
    api.requestPasswordRecovery.mockResolvedValue({ challengeId: "recovery-1", expiresIn: 300 });
    api.resetPassword.mockResolvedValue({ passwordReset: true });
    api.signinOtp.mockResolvedValue({ authenticated: true });
    api.session.mockResolvedValue({ authenticated: true, account_id: "account-1" });
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "institution", approval_state: "approved" });
    api.securityProfile.mockResolvedValue({ account_id: "account-1", account_status: "active", primary_role: "student", approval_state: "not_required", display_name: "قرآن‌آموز نمونه", phone_verified: true, masked_phone: "۰۹۱۲***۱۲۳۴" });
    api.ownSessions.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 5, pages: 0 });
    api.revokeOwnSession.mockResolvedValue({ revoked: true, current_session: false });
    api.institutionAuthority.mockResolvedValue({ account_id: "account-1", institution_id: "institution-1", institution_code: "DEMO-1", scope: "institution", institution_name: "مؤسسه" });
    api.studentClasses.mockResolvedValue({ items: [] });
    api.studentEnrollmentRequests.mockResolvedValue({ items: [] });
    api.teacherWorkspace.mockResolvedValue({ items: [], class_count: 0, enrolled_count: 0 });
    api.studentWorkspace.mockResolvedValue({ items: [], class_count: 0 });
    api.studentDisplayName.mockResolvedValue({ display_name: "" });
    api.updateStudentDisplayName.mockImplementation(async (display_name) => ({ display_name }));
    api.adminSummary.mockResolvedValue({ institution: { institution_id: "institution-1", name: "مؤسسه", code: "DEMO-1", status: "active" }, members: { active: 3, suspended: 1, removed: 0 }, total: 4 });
    api.adminInstitution.mockResolvedValue({ institution_id: "institution-1", name: "مؤسسه", code: "DEMO-1", status: "active", updated_at: "2026-01-01T00:00:00Z" });
    api.adminScopedInstitution.mockResolvedValue({ institution_id: "institution-1", name: "مؤسسه", code: "DEMO-1", status: "active", updated_at: "2026-01-01T00:00:00Z" });
    api.adminInstitutionAttendanceSummary.mockResolvedValue({ sessions: [] });
    api.adminInstitutionGradebookSummary.mockResolvedValue({ classes: [] });
    api.platformAnalytics.mockResolvedValue({ metrics: {}, role_distribution: [], application_status: [], account_growth: [] });
    api.adminInstitutionAnalytics.mockResolvedValue({ metrics: { class_count: 7, active_teacher_count: 3, enrolled: 12 }, classes: [], enrollment_trend: [] });
    api.adminCourses.mockResolvedValue({ items: [{ id: "course-1" }] });
    api.teacherAnalytics.mockResolvedValue({ metrics: {}, classes: [], students: [] });
    api.studentAnalytics.mockResolvedValue({ metrics: {}, classes: [], upcoming_assignments: [], upcoming_exams: [] });
    api.platformAnalyticsCsvUrl.mockReturnValue("/platform-analytics.csv");
    api.adminInstitutionAnalyticsCsvUrl.mockReturnValue("/institution-analytics.csv");
    api.teacherAnalyticsCsvUrl.mockReturnValue("/teacher-analytics.csv");
    api.adminMembers.mockResolvedValue({ items: [], page: 1, page_size: 25, total: 0 });
    api.myApplication.mockResolvedValue({ account_id: "account-1", primary_role: "teacher", approval_state: "pending", display_name: "مربی آزمایشی", summary: "معرفی کوتاه آزمایشی", review_reason: null });
    api.updateMyApplication.mockImplementation(async (fields) => ({ account_id: "account-1", primary_role: "teacher", approval_state: "pending", ...fields }));
    api.platformApplications.mockResolvedValue({ items: [] });
    api.platformApplication.mockResolvedValue({ account_id: "applicant-1", primary_role: "teacher", approval_state: "pending", display_name: "مربی آزمایشی", summary: "معرفی کوتاه" });
    api.approvePlatformApplication.mockResolvedValue({ account_id: "applicant-1", approval_state: "approved" });
    api.rejectPlatformApplication.mockResolvedValue({ account_id: "applicant-1", approval_state: "rejected" });
    api.logout.mockResolvedValue(undefined);
  });

  it("uses the server-provided lifetime for visible expiry and resend state", () => {
    const challenge = { requestedAt: 1_000_000, expiresIn: 240 };
    expect(secondsUntilChallengeExpiry(challenge, 1_001_000)).toBe(239);
    expect(secondsUntilChallengeExpiry(challenge, 1_240_000)).toBe(0);
    expect(secondsUntilChallengeExpiry({ challengeId: "missing" }, 1_000_000)).toBeNull();
  });

  it("selects only a server-returned institution scope bound to the authenticated account", () => {
    const scopes = [
      { account_id: "account-a", institution_id: "institution-a" },
      { account_id: "account-a", institution_id: "institution-b" },
      { account_id: "account-b", institution_id: "institution-c" },
    ];
    expect(selectInstitutionAdminScope(scopes, "account-a", "institution-b")).toEqual(scopes[1]);
    expect(selectInstitutionAdminScope(scopes, "account-a", "institution-c")).toBeNull();
    expect(selectInstitutionAdminScope(scopes, "account-a", null)).toBeNull();
  });

  it("routes a verified pending teacher into the application workspace instead of teaching access", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "teacher", approval_state: "pending" });
    renderAt("/__integration/g07-auth/login");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    await screen.findByRole("heading", { name: "تکمیل پروفایل درخواست" });
    expect(api.myApplication).toHaveBeenCalledTimes(1);
    expect(api.adminSummary).not.toHaveBeenCalled();
  });

  it("requests recovery without exposing account details and completes one-time reset", async () => {
    renderAt("/__integration/g07-auth/login");
    fireEvent.click(screen.getByRole("link", { name: "رمز عبور را فراموش کرده‌اید؟" }));
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.click(screen.getByRole("button", { name: "درخواست کد بازیابی" }));
    await screen.findByRole("heading", { name: "رمز تازه انتخاب کنید" });
    expect(api.requestPasswordRecovery).toHaveBeenCalledWith("09120000001");
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "۱۲۳۴۵۶" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "new-password-123" } });
    fireEvent.change(screen.getByLabelText("تکرار رمز تازه"), { target: { value: "new-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ رمز تازه" }));
    await screen.findByRole("heading", { name: "رمز عبور به‌روز شد" });
    expect(api.resetPassword).toHaveBeenCalledWith({ challengeId: "recovery-1", code: "123456", password: "new-password-123", passwordConfirmation: "new-password-123" });
  });

  it("shows a generic verification error for an expired or reused recovery code", async () => {
    api.resetPassword.mockRejectedValue({ status: 401, code: "invalid_credentials" });
    renderAt("/__integration/g07-auth/password-recovery/verify");
    fireEvent.click(screen.getByRole("link", { name: "درخواست کد تازه" }));
    await screen.findByRole("heading", { name: "تنظیم دوبارهٔ رمز عبور" });
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.click(screen.getByRole("button", { name: "درخواست کد بازیابی" }));
    await screen.findByRole("heading", { name: "رمز تازه انتخاب کنید" });
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "123456" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "new-password-123" } });
    fireEvent.change(screen.getByLabelText("تکرار رمز تازه"), { target: { value: "new-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ رمز تازه" }));
    await screen.findByText("کد معتبر نیست، منقضی شده یا قبلاً استفاده شده است. می‌توانید کد تازه‌ای درخواست کنید.");
  });

  it("lets applicants complete a rejected profile and submit it for renewed review", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "teacher", approval_state: "rejected" });
    api.myApplication.mockResolvedValue({ account_id: "account-1", primary_role: "teacher", approval_state: "rejected", display_name: "مربی آزمایشی", summary: "معرفی کوتاه", review_reason: "اطلاعات تکمیلی لازم است" });
    renderAt("/__integration/g07-auth/application");
    await screen.findByText("اطلاعات تکمیلی لازم است");
    fireEvent.change(screen.getByLabelText(/معرفی کوتاه/), { target: { value: "معرفی تکمیل‌شدهٔ آزمایشی" } });
    fireEvent.click(screen.getByRole("button", { name: "اصلاح و ارسال دوباره" }));
    await screen.findByText("اطلاعات درخواست ذخیره شد.");
    expect(api.updateMyApplication).toHaveBeenCalledWith({ display_name: "مربی آزمایشی", summary: "معرفی تکمیل‌شدهٔ آزمایشی" });
    expect(screen.queryByLabelText(/نام مؤسسه/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/کد پیشنهادی مؤسسه/)).not.toBeInTheDocument();
  });

  it("shows institution-only application fields and submission progress", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "institution", approval_state: "pending" });
    api.myApplication.mockResolvedValue({ account_id: "account-1", primary_role: "institution", approval_state: "pending", display_name: "نمایندهٔ آموزشگاه", organization_name: "آموزشگاه مهر", organization_code: "amoozesh-mehr", summary: "مرکز آموزش روخوانی و حفظ قرآن" });
    renderAt("/__integration/g07-auth/application");
    await screen.findByRole("heading", { name: "تکمیل پروفایل درخواست" });
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
    expect(screen.getByLabelText(/نام مؤسسه/)).toHaveValue("آموزشگاه مهر");
    expect(screen.getByLabelText(/کد پیشنهادی مؤسسه/)).toHaveValue("amoozesh-mehr");
    expect(screen.getByText("فقط حروف کوچک انگلیسی، عدد و خط تیره.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/دلیل بازبینی/)).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "تکمیل اطلاعات پروفایل" })).toHaveAttribute("aria-valuenow", "100");
  });

  it("keeps incomplete institution details unsent and shows the existing required-field errors", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "institution", approval_state: "pending" });
    api.myApplication.mockResolvedValue({ account_id: "account-1", primary_role: "institution", approval_state: "pending", display_name: "", organization_name: null, organization_code: null, summary: "" });
    renderAt("/__integration/g07-auth/application");
    await screen.findByRole("heading", { name: "تکمیل پروفایل درخواست" });
    expect(screen.getByText("در انتظار بررسی")).toBeInTheDocument();
    expect(screen.getByText(/وضعیت بررسی از میزان تکمیل اطلاعات جداست/)).toBeInTheDocument();
    expect(screen.getByText("فیلدهای لازم را تکمیل کنید")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ذخیره و ارسال برای بررسی" }));
    expect(await screen.findByText("موارد مشخص‌شده را کامل کنید تا درخواست برای بررسی فرستاده شود.")).toBeInTheDocument();
    expect(api.updateMyApplication).not.toHaveBeenCalled();
  });

  it("saves an active student display name in the shared student profile page", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "student", approval_state: "not_required", display_name: "قرآن‌آموز نمونه" });
    api.studentDisplayName.mockResolvedValue({ display_name: "قرآن‌آموز نمونه" });
    renderAt("/__integration/g07-auth/student/profile");
    await screen.findByRole("heading", { name: "پروفایل من" });
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
    expect(screen.getByLabelText("نام نمایشی (اختیاری)")).toHaveValue("قرآن‌آموز نمونه");
    fireEvent.change(screen.getByLabelText("نام نمایشی (اختیاری)"), { target: { value: "قرآن‌آموز تازه" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ پروفایل" }));
    await screen.findByText("نام نمایشی شما ذخیره شد.");
    expect(api.updateStudentDisplayName).toHaveBeenCalledWith("قرآن‌آموز تازه");
    expect(api.profile).toHaveBeenCalled();
  });

  it("keeps the student display name optional and does not report it as incomplete account setup", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "student", approval_state: "not_required" });
    api.studentDisplayName.mockResolvedValue({ display_name: "" });
    renderAt("/__integration/g07-auth/student/profile");
    await screen.findByRole("heading", { name: "پروفایل من" });
    expect(screen.getByLabelText("نام نمایشی (اختیاری)")).toHaveValue("");
    expect(screen.getByText("ثبت نشده · اختیاری")).toBeInTheDocument();
    expect(screen.getByText(/بر فعال‌بودن حساب یا دسترسی شما اثری ندارد/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ذخیرهٔ پروفایل" })).toBeDisabled();
    expect(api.updateStudentDisplayName).not.toHaveBeenCalled();
  });

  it("shows verified phone and revokes only the selected account session", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "student", approval_state: "not_required", display_name: "قرآن‌آموز نمونه" });
    api.studentDisplayName.mockResolvedValue({ display_name: "قرآن‌آموز نمونه" });
    const activeSession = { session_id: "session-other", current: false, last_seen_at: "2026-12-17T10:00:00Z" };
    api.ownSessions.mockResolvedValueOnce({ items: [activeSession], total: 1, page: 1, page_size: 5, pages: 1 }).mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 5, pages: 0 });
    renderAt("/__integration/g07-auth/student/profile");
    expect(await screen.findByText("شمارهٔ همراه")).toBeInTheDocument();
    expect(screen.getByText("۰۹۱۲***۱۲۳۴")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "لغو نشست" }));
    const confirmation = await screen.findByRole("alertdialog", { name: "لغو نشست حساب" });
    fireEvent.click(within(confirmation).getByRole("button", { name: "لغو نشست" }));
    await screen.findByText("نشست انتخاب‌شده لغو شد.");
    expect(api.revokeOwnSession).toHaveBeenCalledWith("session-other");
    expect(screen.getByRole("heading", { name: "پروفایل من" })).toBeInTheDocument();
  });

  it("opens the student profile from the dashboard without leaving the shared authenticated shell", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "student", approval_state: "not_required", display_name: "قرآن‌آموز نمونه" });
    api.studentDisplayName.mockResolvedValue({ display_name: "" });
    renderAt("/__integration/g07-auth/login");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    await screen.findByRole("heading", { name: /خوش آمدید/ });
    fireEvent.click(await screen.findByRole("link", { name: "پروفایل من" }));
    await screen.findByRole("heading", { name: "پروفایل من" });
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
  });

  it("renders real platform application operations inside a separate purple shell", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "platform_admin", approval_state: "approved" });
    api.platformApplication.mockResolvedValue({ account_id: "applicant-1", primary_role: "institution", approval_state: "pending", display_name: "نمایندهٔ آموزشگاه", organization_name: "آموزشگاه آزمایشی", organization_code: "demo-school", summary: "معرفی" });
    api.platformApplications.mockResolvedValue({ items: [{ account_id: "applicant-1", primary_role: "institution", approval_state: "pending", display_name: "نمایندهٔ آموزشگاه", organization_name: "آموزشگاه آزمایشی", organization_code: "demo-school", summary: "معرفی" }] });
    renderAt("/__integration/g07-auth/platform");
    await screen.findByRole("heading", { name: "بررسی درخواست‌ها" });
    expect(screen.getAllByText("مدیر سامانه").length).toBeGreaterThanOrEqual(2);
    fireEvent.click((await screen.findAllByRole("button", { name: /نمایندهٔ آموزشگاه/ }))[0]);
    await screen.findByRole("heading", { name: "نمایندهٔ آموزشگاه" });
    fireEvent.click(screen.getByRole("button", { name: "تأیید و ایجاد مؤسسه" }));
    await screen.findByRole("heading", { name: "تأیید این درخواست؟" });
    fireEvent.click(screen.getByRole("button", { name: "تأیید درخواست" }));
    await waitFor(() => expect(api.approvePlatformApplication).toHaveBeenCalledWith("applicant-1"));
  });

  it("does not render platform review for an institution administrator", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "institution", approval_state: "approved" });
    renderAt("/__integration/g07-auth/platform");
    await screen.findByRole("heading", { name: "خوشحالیم دوباره می‌بینیمت!" });
    expect(api.platformApplications).not.toHaveBeenCalled();
  });

  it("submits password login then initializes protected dashboard from server session", async () => {
    renderAt("/__integration/g07-auth/login");
    expect(screen.getByRole("complementary", { name: "معرفی سامانه دارالقرآن" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    await screen.findByRole("heading", { name: "مؤسسه" });
    expect(screen.getByRole("heading", { name: "خوش آمدید؛ مؤسسه" })).toBeInTheDocument();
    expect(screen.getAllByText("DEMO-1").some((node) => node.getAttribute("dir") === "ltr")).toBe(true);
    expect(screen.queryByText("institution-1")).not.toBeInTheDocument();
    expect(screen.queryByText("account-1")).not.toBeInTheDocument();
    expect(screen.getByText("مربیان فعال در کلاس‌ها")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /مشاهدهٔ اعضا/ })).toHaveAttribute("href", "/__integration/g07-auth/members");
    expect(api.signinPassword).toHaveBeenCalledWith("09120000001", "synthetic-password");
    expect(api.session).toHaveBeenCalledTimes(1);
    expect(api.institutionAuthority).toHaveBeenCalledTimes(1);
  });

  it("returns an active student to the validated selected public class after password login", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "student", approval_state: "not_required" });
    const destination = "/courses/6b3e7242-5589-4dec-8816-2113993092d4?class=c680a3d8-6e91-4df2-9127-4a7604c362ef";
    renderAt("/__integration/g07-auth/login?return_to=" + encodeURIComponent(destination));
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    expect(await screen.findByTestId("public-return-location")).toHaveTextContent(destination);
    expect(api.signinPassword).toHaveBeenCalledTimes(1);
  });

  it("starts registration, verifies phone, and shows the server-approved student activation state", async () => {
    renderAt("/__integration/g07-auth/signup");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password-12" } });
    fireEvent.click(screen.getByRole("button", { name: "دریافت کد تأیید" }));
    await screen.findByRole("heading", { name: "تأیید شمارهٔ همراه" });
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "۱۲۳۴۵۶" } });
    fireEvent.click(screen.getByRole("button", { name: "تأیید شمارهٔ همراه" }));
    await screen.findByRole("heading", { name: "شمارهٔ همراه تأیید شد" });
    expect(api.verifyPhone).toHaveBeenCalledWith("reg-1", "123456");
    expect(api.signinPassword).not.toHaveBeenCalled();
    expect(api.signup).toHaveBeenCalledWith({ phone: "09120000001", password: "synthetic-password-12", requestedRole: "student" });
    const stored = JSON.stringify({ ...window.localStorage, ...window.sessionStorage });
    expect(stored).not.toContain("synthetic-password-12");
    expect(stored).not.toContain("123456");
  });

  it("shows pending approval after teacher phone verification without activating login", async () => {
    api.verifyPhone.mockResolvedValue({ accountId: "acct", primaryRole: "teacher", approvalState: "pending" });
    renderAt("/__integration/g07-auth/signup");
    fireEvent.click(screen.getByRole("radio", { name: /مربی/ }));
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password-12" } });
    fireEvent.click(screen.getByRole("button", { name: "دریافت کد تأیید" }));
    await screen.findByRole("heading", { name: "تأیید شمارهٔ همراه" });
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "تأیید شمارهٔ همراه" }));
    await screen.findByRole("heading", { name: "درخواست شما ثبت شد" });
    expect(screen.getByText(/در انتظار تأیید/)).toBeInTheDocument();
    expect(api.signup).toHaveBeenCalledWith({ phone: "09120000001", password: "synthetic-password-12", requestedRole: "teacher" });
    expect(api.signinPassword).not.toHaveBeenCalled();
  });

  it("routes an authenticated student into the persistent student workspace", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "student", approval_state: "not_required" });
    renderAt("/__integration/g07-auth/login");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    await screen.findByRole("heading", { name: /خوش آمدید/ });
    expect(api.profile).toHaveBeenCalled();
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
    expect(api.studentWorkspace).toHaveBeenCalled();
    expect(api.studentDisplayName).not.toHaveBeenCalled();
  });

  it("routes an approved independent teacher without exposing subordinate-teacher management", async () => {
    api.profile.mockResolvedValue({ account_id: "account-1", primary_role: "teacher", approval_state: "approved" });
    renderAt("/__integration/g07-auth/login");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    await screen.findByRole("heading", { name: /خوش آمدید/ });
    expect(api.teacherWorkspace).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /مدیریت مربیان/ })).not.toBeInTheDocument();
  });

  it("does not claim registration activation when confirmation context is absent", async () => {
    renderAt("/__integration/g07-auth/registration-complete");
    await screen.findByText(/نتیجهٔ ثبت‌نام در مرورگر ذخیره نمی‌شود/);
    expect(screen.queryByText(/حساب قرآن‌آموزی شما فعال است/)).not.toBeInTheDocument();
  });

  it("offers exactly three accessible primary-role cards and keeps the signup fields unchanged", () => {
    renderAt("/__integration/g07-auth/signup");
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByLabelText("رمز عبور")).toBeInTheDocument();
    const roles = within(screen.getByRole("radiogroup", { name: "انتخاب نوع حساب" })).getAllByRole("radio");
    expect(roles).toHaveLength(3);
    expect(roles.map((role) => role.textContent)).toEqual(expect.arrayContaining(["قرآن‌آموز", "مربی", "مؤسسه"]));
    expect(roles.map((role) => role.getAttribute("aria-checked"))).toEqual(["true", "false", "false"]);
    expect(screen.queryByRole("radio", { name: /مدیر سامانه|platform_admin/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /مربی/ }));
    expect(screen.getByText(/مدیر سامانه/)).toBeInTheDocument();
    expect(screen.getByText(/ثبت‌نام، دسترسی مدیریتی ایجاد نمی‌کند/)).toBeInTheDocument();
  });

  it("supports keyboard role selection and sends only the selected requested role", async () => {
    renderAt("/__integration/g07-auth/signup");
    const student = screen.getByRole("radio", { name: /قرآن‌آموز/ });
    fireEvent.keyDown(student, { key: "ArrowLeft" });
    const teacher = screen.getByRole("radio", { name: /مربی/ });
    expect(teacher).toHaveAttribute("aria-checked", "true");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password-12" } });
    fireEvent.click(screen.getByRole("button", { name: "دریافت کد تأیید" }));
    await waitFor(() => expect(api.signup).toHaveBeenCalledWith({ phone: "09120000001", password: "synthetic-password-12", requestedRole: "teacher" }));
  });

  it("shows field-level Persian validation and preserves password visibility controls", () => {
    renderAt("/__integration/g07-auth/signup");
    fireEvent.click(screen.getByRole("button", { name: "دریافت کد تأیید" }));
    expect(screen.getByText("شمارهٔ همراه را به‌درستی وارد کنید.")).toBeInTheDocument();
    expect(screen.getByText("رمز عبور باید دست‌کم ۱۲ نویسه داشته باشد.")).toBeInTheDocument();
    expect(api.signup).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "long-enough-password" } });
    fireEvent.click(screen.getByRole("button", { name: "نمایش رمز عبور" }));
    expect(screen.getByLabelText("رمز عبور")).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "مخفی کردن رمز عبور" }));
    expect(screen.getByLabelText("رمز عبور")).toHaveAttribute("type", "password");
  });

  it("supports OTP request and verification without sending continuity claims from the browser", async () => {
    renderAt("/__integration/g07-auth/send-otp");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.click(screen.getByRole("button", { name: "ادامه" }));
    await screen.findByRole("heading", { name: "تأیید کد ورود" });
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود" }));
    await screen.findByRole("heading", { name: "مؤسسه" });
    expect(api.requestSigninOtp).toHaveBeenCalledWith("09120000001");
    expect(api.signinOtp).toHaveBeenCalledWith("otp-1", "123456");
    expect(api.session).toHaveBeenCalledTimes(1);
  });

  it("shows registration steps and safely resumes a pending registration by phone only", async () => {
    renderAt("/__integration/g07-auth/signup?return_to=" + encodeURIComponent("/courses/6b3e7242-5589-4dec-8816-2113993092d4"));
    expect(screen.getByRole("list", { name: "مراحل ثبت‌نام" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "۰۹۱۲۳۴۵۶۷۸۹" } });
    fireEvent.click(screen.getByRole("button", { name: "درخواست دوبارهٔ کد تأیید" }));
    await screen.findByRole("heading", { name: "تأیید شمارهٔ همراه" });
    expect(api.requestRegistrationOtp).toHaveBeenCalledWith("09123456789");
    expect(api.signup).not.toHaveBeenCalled();
    expect(screen.getByText(/زمان باقی‌مانده/)).toBeInTheDocument();
  });

  it("provides a password and SMS method selector with validated return destination", () => {
    const destination = "/courses/6b3e7242-5589-4dec-8816-2113993092d4";
    const selected = `${destination}?class=c680a3d8-6e91-4df2-9127-4a7604c362ef`;
    renderAt("/__integration/g07-auth/login?return_to=" + encodeURIComponent(selected));
    expect(screen.getByRole("group", { name: "انتخاب روش ورود" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ورود با رمز عبور" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "ورود با پیامک" })).toHaveAttribute("href", expect.stringContaining("send-otp?return_to="));
  });

  it("does not repeat an uncertain password mutation and checks session read-only", async () => {
    api.signinPassword.mockRejectedValue({ status: 503, code: "mutation_outcome_unknown" });
    api.session.mockResolvedValue({ authenticated: true, account_id: "account-1" });
    renderAt("/__integration/g07-auth/login");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود به حساب" }));
    await screen.findByRole("heading", { name: "مؤسسه" });
    expect(api.signinPassword).toHaveBeenCalledTimes(1);
    expect(api.session).toHaveBeenCalledTimes(2);
  });

  it("denies missing institution authority and supports logout", async () => {
    api.institutionAuthority.mockRejectedValue({ status: 403 });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByText("دسترسی جاری مدیریت مؤسسه تأیید نشد.");
    fireEvent.click(screen.getByRole("button", { name: "خروج امن" }));
    await waitFor(() => expect(api.logout).toHaveBeenCalledTimes(1));
  });

  it("denies incomplete server authority instead of filling unsupported institution fields", async () => {
    api.institutionAuthority.mockResolvedValue({ account_id: "account-1", scope: "institution", institution_name: "مؤسسه" });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByText("دسترسی جاری مدیریت مؤسسه تأیید نشد.");
    expect(screen.getByRole("heading", { name: "دسترسی مجاز نیست" })).toBeInTheDocument();
  });

  it("uses premium completion and exposes the working password recovery route", () => {
    renderAt("/__integration/g07-auth/login");
    expect(within(screen.getByRole("complementary", { name: "معرفی سامانه دارالقرآن" })).getByText("اقرأ")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "رمز عبور را فراموش کرده‌اید؟" })).toHaveAttribute("href", "/__integration/g07-auth/password-recovery");
  });

  it("keeps the authoritative dashboard visible when logout has an unknown failure", async () => {
    api.logout.mockRejectedValue({ status: 503, code: "mutation_outcome_unknown" });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByRole("heading", { name: "خوش آمدید؛ مؤسسه" });
    fireEvent.click(screen.getByRole("menuitem", { name: "خروج از حساب" }));
    await screen.findByText("سرویس احراز هویت در دسترس نیست. لطفاً بعداً تلاش کنید.");
    expect(screen.getByRole("heading", { name: "خوش آمدید؛ مؤسسه" })).toBeInTheDocument();
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.session).toHaveBeenCalledTimes(2);
  });

  it("clears account and institution content when the authoritative read confirms an expired session", async () => {
    api.logout.mockRejectedValue({ status: 401, code: "unauthenticated" });
    api.session.mockResolvedValueOnce({ authenticated: true, account_id: "account-1" })
      .mockRejectedValueOnce({ status: 401, code: "unauthenticated" });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByRole("heading", { name: "خوش آمدید؛ مؤسسه" });
    fireEvent.click(screen.getByRole("menuitem", { name: "خروج از حساب" }));
    await screen.findByRole("heading", { name: "خوشحالیم دوباره می‌بینیمت!" });
    expect(screen.queryByText("institution-1")).not.toBeInTheDocument();
    expect(screen.queryByText("account-1")).not.toBeInTheDocument();
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.session).toHaveBeenCalledTimes(2);
  });

  it("treats a CSRF rejection as an active session error, not a successful logout", async () => {
    api.logout.mockRejectedValue({ status: 403, code: "csrf_rejected" });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByRole("heading", { name: "خوش آمدید؛ مؤسسه" });
    fireEvent.click(screen.getByRole("menuitem", { name: "خروج از حساب" }));
    await screen.findByText("درخواست ناموفق");
    expect(screen.getByRole("heading", { name: "خوش آمدید؛ مؤسسه" })).toBeInTheDocument();
    expect(screen.getAllByText("DEMO-1").length).toBeGreaterThan(0);
    expect(api.session).toHaveBeenCalledTimes(2);
    expect(api.logout).toHaveBeenCalledTimes(1);
  });

  it("renders logout errors on the forbidden-account screen", async () => {
    api.institutionAuthority.mockRejectedValue({ status: 403 });
    api.logout.mockRejectedValue({ status: 403, code: "csrf_rejected" });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByText("دسترسی جاری مدیریت مؤسسه تأیید نشد.");
    fireEvent.click(screen.getByRole("button", { name: "خروج امن" }));
    await screen.findByText("درخواست ناموفق");
    expect(screen.getByText("دسترسی جاری مدیریت مؤسسه تأیید نشد.")).toBeInTheDocument();
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.session).toHaveBeenCalledTimes(2);
  });

  it("handles expired session and failed HTTP without synthetic fallback", async () => {
    api.session.mockRejectedValue({ status: 401 });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByRole("heading", { name: "نشست در دسترس نیست" });
    expect(api.signinPassword).not.toHaveBeenCalled();
    expect(api.signup).not.toHaveBeenCalled();
  });

  it("keeps the authenticated shell mounted while navigating between administration pages", async () => {
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByRole("heading", { name: "خوش آمدید؛ مؤسسه" });
    const sidebar = screen.getByRole("navigation", { name: "ناوبری اصلی" });
    fireEvent.click(within(sidebar).getByRole("link", { name: /اطلاعات مؤسسه/ }));
    await screen.findByRole("heading", { name: "اطلاعات مؤسسه" });
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBe(sidebar);
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toHaveTextContent("نمای کلی");
    expect(screen.getByText("اطلاعات مؤسسه", { selector: "strong" })).toBeInTheDocument();
  });

  it("opens the responsive navigation drawer and retains route context", async () => {
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByRole("heading", { name: "خوش آمدید؛ مؤسسه" });
    fireEvent.click(screen.getByRole("button", { name: "باز کردن ناوبری" }));
    const mobileNav = screen.getByRole("navigation", { name: "ناوبری موبایل" });
    fireEvent.click(within(mobileNav).getByRole("link", { name: /اعضا/ }));
    await screen.findByRole("heading", { name: "اعضای مؤسسه" });
    expect(screen.queryByRole("navigation", { name: "ناوبری موبایل" })).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
  });
});
