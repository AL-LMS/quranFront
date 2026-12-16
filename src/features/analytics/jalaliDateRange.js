import jalaali from "jalaali-js";

const pad = (value) => String(value).padStart(2, "0");

export function isoDateToJalaliDay(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const gregorian = new Date(Date.UTC(year, month - 1, day));
  if (gregorian.getUTCFullYear() !== year || gregorian.getUTCMonth() + 1 !== month || gregorian.getUTCDate() !== day) return null;
  const result = jalaali.toJalaali(year, month, day);
  return { year: result.jy, month: result.jm, day: result.jd };
}

export function jalaliDayToIsoDate(value) {
  if (!value || !jalaali.isValidJalaaliDate(value.year, value.month, value.day)) return null;
  const result = jalaali.toGregorian(value.year, value.month, value.day);
  return `${result.gy}-${pad(result.gm)}-${pad(result.gd)}`;
}

export function formatIsoDatePersian(value, options = { year: "numeric", month: "short", day: "numeric" }) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { ...options, timeZone: "UTC" }).format(date);
}

export function formatIsoDateTimePersian(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: "Asia/Tehran",
  }).format(date);
}
