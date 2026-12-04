export const syntheticInstitution = Object.freeze({
  id: "demo-institution-01",
  code: "noor-demo",
  name: "مؤسسهٔ آموزشی قرآن نور",
  status: "active",
  region: "نمونهٔ محلی",
});

export const syntheticInitialAdministrator = Object.freeze({
  appointmentId: "demo-appointment-01",
  accountId: "demo-account-admin-01",
  displayName: "مدیر آغازین نمونه",
  isInitial: true,
});

const samplePeople = [
  ["کاربر نمونهٔ یک", "teacher", "active"],
  ["کاربر نمونهٔ دو", "student", "suspended"],
  ["کاربر نمونهٔ سه", "student", "removed"],
  ["کاربر نمونهٔ چهار", "teacher", "active"],
  ["کاربر نمونهٔ پنج", "student", "active"],
  ["کاربر نمونهٔ شش", "teacher", "suspended"],
  ["کاربر نمونهٔ هفت", "student", "removed"],
  ["کاربر نمونهٔ هشت", "student", "active"],
  ["کاربر نمونهٔ نه", "teacher", "active"],
  ["کاربر نمونهٔ ده", "student", "suspended"],
  ["کاربر نمونهٔ یازده", "teacher", "removed"],
  ["کاربر نمونهٔ دوازده", "student", "active"],
];

export const syntheticMemberships = Object.freeze(samplePeople.map(([displayName, displayCategory, status], index) => Object.freeze({
  institutionId: syntheticInstitution.id,
  accountId: `demo-account-${String(index + 2).padStart(2, "0")}`,
  displayName,
  displayCategory,
  status,
  revision: 1,
})));
