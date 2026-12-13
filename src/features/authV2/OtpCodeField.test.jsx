import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import OtpCodeField, { normalizeOtpCode } from "./OtpCodeField";

describe("accessible OTP code field", () => {
  it("normalizes Persian and Arabic-Indic digits and bounds the code", () => {
    expect(normalizeOtpCode("۱۲۳٤۵۶۷")).toBe("123456");
    expect(normalizeOtpCode("12a-34")).toBe("1234");
  });

  it("exposes numeric keyboard and one-time-code autofill and handles pasted Arabic digits", () => {
    const onChange = vi.fn();
    render(<OtpCodeField value="" onChange={onChange} />);
    const input = screen.getByRole("textbox", { name: "کد تأیید" });
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
    expect(input).toHaveAttribute("maxlength", "6");
    const clipboardData = { getData: () => "١٢٣٤٥٦" };
    fireEvent.paste(input, { clipboardData });
    expect(onChange).toHaveBeenCalledWith("123456");
  });
});
