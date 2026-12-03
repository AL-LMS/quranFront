export const syntheticInstitution = {
  id: "demo-institution-01",
  name: "مؤسسهٔ آموزشی قرآن نور",
  code: "noor-demo",
  status: "فعال",
  region: "نمونهٔ محلی",
};

export const syntheticInitialAdministrator = {
  displayName: "مدیر آغازین نمونه",
  accountId: "demo-account-admin-01",
  appointmentStatus: "فعال",
};

const samplePeople = [
  ["کاربر نمونهٔ یک", "مدرس", "فعال"],
  ["کاربر نمونهٔ دو", "هنرجو", "در انتظار بررسی"],
  ["کاربر نمونهٔ سه", "هنرجو", "معلق"],
  ["کاربر نمونهٔ چهار", "مدرس", "فعال"],
  ["کاربر نمونهٔ پنج", "هنرجو", "فعال"],
  ["کاربر نمونهٔ شش", "مدرس", "در انتظار بررسی"],
  ["کاربر نمونهٔ هفت", "هنرجو", "معلق"],
  ["کاربر نمونهٔ هشت", "هنرجو", "فعال"],
  ["کاربر نمونهٔ نه", "مدرس", "فعال"],
  ["کاربر نمونهٔ ده", "هنرجو", "در انتظار بررسی"],
  ["کاربر نمونهٔ یازده", "مدرس", "معلق"],
  ["کاربر نمونهٔ دوازده", "هنرجو", "فعال"],
];

export const syntheticMemberships = samplePeople.map(([displayName, roleLabel, status], index) => ({
  id: `demo-membership-${String(index + 1).padStart(2, "0")}`,
  accountId: `demo-account-${String(index + 2).padStart(2, "0")}`,
  displayName,
  roleLabel,
  status,
}));
