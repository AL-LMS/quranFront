import { describe, expect, it } from "vitest";
import { formatPersianDate, formatPersianNumber, formatTehranTime } from "./publicFormatting";

describe("public course schedule formatting", () => {
  it("formats ISO calendar dates with the Persian calendar", () => {
    expect(formatPersianDate("2027-03-21")).toMatch(/۱۴۰۶/);
    expect(formatPersianDate("2027-99-42")).toBe("تاریخ نامشخص");
    expect(formatPersianDate("2027-13-01")).toBe("تاریخ نامشخص");
  });

  it("formats local schedule clock values in Persian digits without shifting the wall time", () => {
    expect(formatTehranTime("09:30:00")).toBe("۰۹:۳۰");
    expect(formatTehranTime("10:00")).toBe("۱۰:۰۰");
    expect(formatTehranTime("25:70")).toBe("زمان نامشخص");
  });

  it("localizes authoritative integer counts only", () => {
    expect(formatPersianNumber(12)).toBe("۱۲");
    expect(formatPersianNumber(Number.NaN)).toBe("—");
  });
});
