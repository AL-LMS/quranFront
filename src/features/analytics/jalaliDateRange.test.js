import { describe, expect, it } from "vitest";
import { formatIsoDatePersian, isoDateToJalaliDay, jalaliDayToIsoDate } from "./jalaliDateRange";

describe("Persian reporting date conversion", () => {
  it("converts Gregorian API dates to Jalali picker values and back without changing the date", () => {
    const pickerValue = isoDateToJalaliDay("2026-03-21");
    expect(pickerValue).toEqual({ year: 1405, month: 1, day: 1 });
    expect(jalaliDayToIsoDate(pickerValue)).toBe("2026-03-21");
  });

  it("rejects malformed or invalid Jalali days", () => {
    expect(isoDateToJalaliDay("2026-02-31")).toBeNull();
    expect(jalaliDayToIsoDate({ year: 1405, month: 12, day: 31 })).toBeNull();
    expect(jalaliDayToIsoDate(null)).toBeNull();
    expect(isoDateToJalaliDay("not-a-date")).toBeNull();
  });

  it("presents periods in the Persian calendar", () => {
    const label = formatIsoDatePersian("2026-03-21");
    expect(label).toContain("۱۴۰۵");
    expect(label).toContain("۱");
  });
});
