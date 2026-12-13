const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::\d{2})?$/;
const persianDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  calendar: "persian",
  timeZone: "Asia/Tehran",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const persianDigits = new Intl.NumberFormat("fa-IR", { useGrouping: false });

export function formatPersianDate(value) {
  if (typeof value !== "string") return "تاریخ نامشخص";
  const match = DATE_PATTERN.exec(value);
  if (!match) return "تاریخ نامشخص";
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return "تاریخ نامشخص";
  return persianDateFormatter.format(date);
}

export function formatTehranTime(value) {
  if (typeof value !== "string") return "زمان نامشخص";
  const match = TIME_PATTERN.exec(value);
  if (!match) return "زمان نامشخص";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return "زمان نامشخص";
  return `${persianDigits.format(hour).padStart(2, "۰")}:${persianDigits.format(minute).padStart(2, "۰")}`;
}

export function formatPersianNumber(value) {
  return Number.isFinite(value) ? new Intl.NumberFormat("fa-IR").format(value) : "—";
}
