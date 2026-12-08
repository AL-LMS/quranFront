import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  signup: vi.fn(), verifyPhone: vi.fn(), signinPassword: vi.fn(), requestSigninOtp: vi.fn(),
  signinOtp: vi.fn(), session: vi.fn(), profile: vi.fn(), institutionAuthority: vi.fn(), logout: vi.fn(),
}));
vi.mock("./greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: (error) => error?.status === 401 ? "نشست پایان یافته" : "درخواست ناموفق",
}));
import Greenfield07AuthRoutes from "./Greenfield07AuthRoutes";

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/__integration/g07-auth/*" element={<Greenfield07AuthRoutes />} /></Routes></MemoryRouter>);
}

describe("GREENFIELD-07 integrated browser flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.signup.mockResolvedValue({ challengeId: "reg-1", expiresIn: 300 });
    api.verifyPhone.mockResolvedValue({ accountId: "acct" });
    api.signinPassword.mockResolvedValue({ authenticated: true });
    api.requestSigninOtp.mockResolvedValue({ challengeId: "otp-1", expiresIn: 300 });
    api.signinOtp.mockResolvedValue({ authenticated: true });
    api.session.mockResolvedValue({ authenticated: true, account_id: "account-1" });
    api.profile.mockResolvedValue({ account_id: "account-1" });
    api.institutionAuthority.mockResolvedValue({ account_id: "account-1", scope: "institution", institution_name: "مؤسسه" });
    api.logout.mockResolvedValue(undefined);
  });

  it("submits password login then initializes protected dashboard from server session", async () => {
    renderAt("/__integration/g07-auth/login");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود" }));
    await screen.findByText("مؤسسه");
    expect(api.signinPassword).toHaveBeenCalledWith("09120000001", "synthetic-password");
    expect(api.session).toHaveBeenCalledTimes(1);
    expect(api.institutionAuthority).toHaveBeenCalledTimes(1);
  });

  it("starts registration, verifies phone, and returns to login without auto-signin", async () => {
    renderAt("/__integration/g07-auth/signup");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.change(screen.getByLabelText("رمز عبور"), { target: { value: "synthetic-password-12" } });
    fireEvent.click(screen.getByRole("button", { name: "دریافت کد تأیید" }));
    await screen.findByText(/کد شش‌رقمی/);
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "۱۲۳۴۵۶" } });
    fireEvent.click(screen.getByRole("button", { name: "تأیید و ادامه به ورود" }));
    await screen.findByRole("heading", { name: "ورود به حساب" });
    expect(api.verifyPhone).toHaveBeenCalledWith("reg-1", "123456");
    expect(api.signinPassword).not.toHaveBeenCalled();
  });

  it("supports OTP request and verification without sending continuity claims from the browser", async () => {
    renderAt("/__integration/g07-auth/send-otp");
    fireEvent.change(screen.getByLabelText("شمارهٔ همراه"), { target: { value: "09120000001" } });
    fireEvent.click(screen.getByRole("button", { name: "ادامه" }));
    await screen.findByText(/کد شش‌رقمی/);
    fireEvent.change(screen.getByLabelText("کد تأیید"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "ورود" }));
    await screen.findByText("مؤسسه");
    expect(api.requestSigninOtp).toHaveBeenCalledWith("09120000001");
    expect(api.signinOtp).toHaveBeenCalledWith("otp-1", "123456");
    expect(api.session).toHaveBeenCalledTimes(1);
  });

  it("denies missing institution authority and supports logout", async () => {
    api.institutionAuthority.mockRejectedValue({ status: 403 });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByText("برای مدیریت مؤسسه، مجوز جاری و معتبر لازم است.");
    fireEvent.click(screen.getByRole("button", { name: "خروج" }));
    await waitFor(() => expect(api.logout).toHaveBeenCalledTimes(1));
  });

  it("handles expired session and failed HTTP without synthetic fallback", async () => {
    api.session.mockRejectedValue({ status: 401 });
    renderAt("/__integration/g07-auth/dashboard");
    await screen.findByText("نشست پایان یافته");
    expect(api.signinPassword).not.toHaveBeenCalled();
    expect(api.signup).not.toHaveBeenCalled();
  });
});
