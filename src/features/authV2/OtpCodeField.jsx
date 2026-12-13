import { useId } from "react";
import { toAsciiDigits } from "./phoneEntry";

export function normalizeOtpCode(value, maxLength = 6) {
  return toAsciiDigits(value).replace(/[^0-9]/g, "").slice(0, maxLength);
}

export default function OtpCodeField({ value, onChange, error = "", disabled = false, label = "کد تأیید" }) {
  const generatedId = useId().replace(/:/g, "");
  const inputId = `auth-otp-${generatedId}`;
  const errorId = `${inputId}-error`;
  function update(raw) { onChange(normalizeOtpCode(raw)); }
  return <div className={`m3-field m3-otp-field ${error ? "m3-field-error" : ""}`}>
    <label htmlFor={inputId}>{label}</label>
    <input
      id={inputId}
      className="m3-otp-code-input"
      name="one-time-code"
      type="text"
      dir="ltr"
      value={value}
      disabled={disabled}
      inputMode="numeric"
      autoComplete="one-time-code"
      autoCapitalize="off"
      spellCheck="false"
      maxLength={6}
      pattern="[0-9]*"
      placeholder="• • • • • •"
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
      onChange={(event) => update(event.target.value)}
      onPaste={(event) => {
        const pasted = event.clipboardData?.getData("text");
        if (pasted) { event.preventDefault(); update(pasted); }
      }}
    />
    {error && <span id={errorId} className="m3-field-message" role="alert">{error}</span>}
  </div>;
}
