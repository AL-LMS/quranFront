import { syntheticInitialAdministrator, syntheticInstitution, syntheticMemberships } from "./fixtures";

/**
 * Transport-independent boundary for the gated institution preview.
 *
 * Backend source evidence is detached PERSIST-01A metadata: membership identity
 * is (institution_id, account_id), statuses are active/suspended/removed, and
 * there is no membership role or profile-display-name column. A prospective
 * adapter must surface those profile fields as unavailable until a reviewed
 * read contract exists; this module deliberately defines no HTTP transport.
 */
export const MEMBERSHIP_STATUSES = Object.freeze(["active", "suspended", "removed"]);
export const DISPLAY_CATEGORIES = Object.freeze(["teacher", "student"]);
export const DATA_FIELD_SOURCES = Object.freeze(["synthetic", "unavailable"]);
export const DEFAULT_PAGE_SIZE = 5;

export class RealMvpAdminSourceError extends Error {
  constructor(state, message, { retryable = false } = {}) {
    super(message);
    this.name = "RealMvpAdminSourceError";
    this.state = state;
    this.retryable = retryable;
  }
}

export function membershipKey(membership) {
  return `${membership.institutionId}\u0000${membership.accountId}`;
}

function nonEmptyString(value, field) {
  if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${field} must be a non-empty opaque string`);
  return value;
}

function nullableDisplayField(value, source, field) {
  if (!DATA_FIELD_SOURCES.includes(source)) throw new TypeError(`${field} source must be synthetic or unavailable`);
  if (source === "unavailable" && value !== null) throw new TypeError(`${field} must be null when unavailable`);
  if (source === "synthetic" && (typeof value !== "string" || value.trim() === "")) throw new TypeError(`${field} must contain a synthetic display value`);
}

export function validateInstitutionOverview(value) {
  if (!value || typeof value !== "object") throw new TypeError("institution overview is required");
  const institution = value.institution;
  if (!institution || typeof institution !== "object") throw new TypeError("institution is required");
  nonEmptyString(institution.id, "institution.id");
  nonEmptyString(institution.code, "institution.code");
  nonEmptyString(institution.name, "institution.name");
  if (!["active", "suspended", "closed"].includes(institution.status)) throw new TypeError("institution.status is unsupported");
  nullableDisplayField(institution.region, institution.regionSource, "institution.region");

  const administrator = value.initialAdministrator;
  if (!administrator || typeof administrator !== "object") throw new TypeError("initialAdministrator availability is required");
  if (!["synthetic", "unavailable"].includes(administrator.source)) throw new TypeError("initialAdministrator source is invalid");
  if (administrator.source === "unavailable") {
    if (administrator.accountId !== null || administrator.displayName !== null || administrator.appointmentId !== null) {
      throw new TypeError("unavailable initial administrator fields must be null");
    }
  } else {
    nonEmptyString(administrator.accountId, "initialAdministrator.accountId");
    nonEmptyString(administrator.appointmentId, "initialAdministrator.appointmentId");
    nullableDisplayField(administrator.displayName, administrator.displayNameSource, "initialAdministrator.displayName");
    if (administrator.isInitial !== true) throw new TypeError("administrator fixture must be explicitly initial");
  }
  return value;
}

export function validateMembership(membership, institutionId) {
  if (!membership || typeof membership !== "object") throw new TypeError("membership must be an object");
  nonEmptyString(membership.institutionId, "membership.institutionId");
  nonEmptyString(membership.accountId, "membership.accountId");
  if (membership.institutionId !== institutionId) throw new TypeError("membership institution scope mismatch");
  if (!MEMBERSHIP_STATUSES.includes(membership.status)) throw new TypeError("membership status is outside the accepted contract");
  if (!Number.isSafeInteger(membership.revision) || membership.revision < 1) throw new TypeError("membership revision must be positive");
  nullableDisplayField(membership.displayName, membership.displayNameSource, "membership.displayName");
  if (membership.displayCategorySource === "unavailable") {
    if (membership.displayCategory !== null) throw new TypeError("unavailable display category must be null");
  } else if (membership.displayCategorySource === "synthetic") {
    if (!DISPLAY_CATEGORIES.includes(membership.displayCategory)) throw new TypeError("synthetic display category is unsupported");
  } else {
    throw new TypeError("display category source must be synthetic or unavailable");
  }
  return membership;
}

export function validateMembershipPage(page, institutionId) {
  if (!page || typeof page !== "object" || !Array.isArray(page.items)) throw new TypeError("membership page items are required");
  if (!Number.isSafeInteger(page.page) || page.page < 1 || !Number.isSafeInteger(page.pageSize) || page.pageSize < 1) throw new TypeError("page coordinates must be positive integers");
  if (!Number.isSafeInteger(page.total) || page.total < page.items.length) throw new TypeError("membership total is invalid");
  if (page.items.length > page.pageSize) throw new TypeError("membership page exceeds pageSize");
  const keys = new Set();
  for (const item of page.items) {
    validateMembership(item, institutionId);
    const key = membershipKey(item);
    if (keys.has(key)) throw new TypeError("membership composite identity must be unique within a page");
    keys.add(key);
  }
  const summary = page.summary;
  if (!summary || !["synthetic", "unavailable"].includes(summary.source)) throw new TypeError("membership summary source is required");
  if (summary.source === "unavailable") {
    if (summary.total !== null || !MEMBERSHIP_STATUSES.every((status) => summary.byStatus?.[status] === null)) throw new TypeError("unavailable summary values must be null");
  } else {
    if (!Number.isSafeInteger(summary.total) || summary.total < 0) throw new TypeError("membership summary total is invalid");
    if (!summary.byStatus || !MEMBERSHIP_STATUSES.every((status) => Number.isSafeInteger(summary.byStatus[status]) && summary.byStatus[status] >= 0)) throw new TypeError("membership status summary is invalid");
    if (MEMBERSHIP_STATUSES.reduce((sum, status) => sum + summary.byStatus[status], 0) !== summary.total) throw new TypeError("membership status summary must reconcile with total");
  }
  return page;
}

const SOURCE_METHODS = ["readOverview", "listMemberships", "createMembership", "updateMembership", "changeMembershipStatus", "removeMembership"];
export function assertRealMvpAdminDataSource(source) {
  if (!source || typeof source !== "object") throw new TypeError("administration data source is required");
  for (const method of SOURCE_METHODS) if (typeof source[method] !== "function") throw new TypeError(`data source must implement ${method}()`);
  if (!source.capabilities || typeof source.capabilities.syntheticMutations !== "boolean") throw new TypeError("data source must declare syntheticMutations capability");
  return source;
}

function clone(value) { return JSON.parse(JSON.stringify(value)); }

/** In-memory source for this local preview only; never connects to a service. */
export function createSyntheticRealMvpAdminDataSource({
  institution = syntheticInstitution,
  initialAdministrator = syntheticInitialAdministrator,
  memberships = syntheticMemberships,
} = {}) {
  const overview = {
    institution: { ...clone(institution), regionSource: institution.regionSource || "synthetic" },
    initialAdministrator: {
      ...clone(initialAdministrator), source: initialAdministrator.source || "synthetic", displayNameSource: initialAdministrator.displayNameSource || "synthetic",
    },
  };
  let records = memberships.map((member) => ({
    ...clone(member), displayNameSource: member.displayNameSource || "synthetic", displayCategorySource: member.displayCategorySource || "synthetic",
  }));

  function findIndex(institutionId, accountId) {
    return records.findIndex((row) => row.institutionId === institutionId && row.accountId === accountId);
  }
  function requireSyntheticInstitution(institutionId) {
    if (institutionId !== overview.institution.id) throw new RealMvpAdminSourceError("denied", "Institution scope is outside this synthetic source.");
  }
  function validateInput(input) {
    requireSyntheticInstitution(input.institutionId);
    nonEmptyString(input.accountId, "accountId");
    if (typeof input.displayName !== "string" || input.displayName.trim().length < 2) throw new TypeError("displayName must contain at least two characters");
    if (input.displayCategory !== null && !DISPLAY_CATEGORIES.includes(input.displayCategory)) throw new TypeError("displayCategory is not an accepted synthetic display value");
  }

  const source = {
    kind: "synthetic",
    capabilities: Object.freeze({ syntheticMutations: true }),
    async readOverview() { return validateInstitutionOverview(clone(overview)); },
    async listMemberships({ institutionId, page = 1, pageSize = DEFAULT_PAGE_SIZE, search = "", displayCategory = "all", status = "all" }) {
      requireSyntheticInstitution(institutionId);
      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1) throw new TypeError("invalid page coordinates");
      const normalizedSearch = String(search).trim().toLocaleLowerCase();
      const filtered = records.filter((row) => {
        const searchable = `${row.accountId} ${row.displayName || ""}`.toLocaleLowerCase();
        return (!normalizedSearch || searchable.includes(normalizedSearch))
          && (displayCategory === "all" || (
            displayCategory === "unavailable"
              ? row.displayCategorySource === "unavailable"
              : row.displayCategory === displayCategory
          ))
          && (status === "all" || row.status === status);
      });
      const byStatus = Object.fromEntries(MEMBERSHIP_STATUSES.map((status) => [status, records.filter((row) => row.status === status).length]));
      const result = {
        page, pageSize, total: filtered.length,
        items: clone(filtered.slice((page - 1) * pageSize, page * pageSize)),
        summary: { source: "synthetic", total: records.length, byStatus },
      };
      return validateMembershipPage(result, institutionId);
    },
    async createMembership(input) {
      validateInput(input);
      if (findIndex(input.institutionId, input.accountId) !== -1) throw new RealMvpAdminSourceError("conflict", "Composite membership identity already exists.");
      const member = {
        institutionId: input.institutionId,
        accountId: input.accountId,
        displayName: input.displayName.trim(),
        displayNameSource: "synthetic",
        displayCategory: input.displayCategory ?? null,
        displayCategorySource: input.displayCategory ? "synthetic" : "unavailable",
        status: "active",
        revision: 1,
      };
      records = [member, ...records];
      return clone(validateMembership(member, input.institutionId));
    },
    async updateMembership(input) {
      validateInput(input);
      const index = findIndex(input.institutionId, input.accountId);
      if (index < 0) throw new RealMvpAdminSourceError("unavailable", "Membership is not present in the synthetic source.");
      const current = records[index];
      const next = { ...current, displayName: input.displayName.trim(), displayNameSource: "synthetic", displayCategory: input.displayCategory ?? null, displayCategorySource: input.displayCategory ? "synthetic" : "unavailable", revision: current.revision + 1 };
      records = records.map((row, rowIndex) => rowIndex === index ? next : row);
      return clone(validateMembership(next, input.institutionId));
    },
    async changeMembershipStatus({ institutionId, accountId, status }) {
      requireSyntheticInstitution(institutionId);
      if (!MEMBERSHIP_STATUSES.includes(status)) throw new TypeError("membership status is outside the accepted contract");
      const index = findIndex(institutionId, accountId);
      if (index < 0) throw new RealMvpAdminSourceError("unavailable", "Membership is not present in the synthetic source.");
      const current = records[index];
      if (current.status === "removed" || status === "removed") throw new RealMvpAdminSourceError("conflict", "Removed memberships are terminal in this preview contract.");
      if (!((current.status === "active" && status === "suspended") || (current.status === "suspended" && status === "active"))) throw new RealMvpAdminSourceError("conflict", "Unsupported membership status transition.");
      const next = { ...current, status, revision: current.revision + 1 };
      records = records.map((row, rowIndex) => rowIndex === index ? next : row);
      return clone(validateMembership(next, institutionId));
    },
    async removeMembership({ institutionId, accountId }) {
      requireSyntheticInstitution(institutionId);
      const index = findIndex(institutionId, accountId);
      if (index < 0) throw new RealMvpAdminSourceError("unavailable", "Membership is not present in the synthetic source.");
      const current = records[index];
      if (current.status === "removed") throw new RealMvpAdminSourceError("conflict", "Membership is already removed in the synthetic source.");
      const next = { ...current, status: "removed", revision: current.revision + 1 };
      records = records.map((row, rowIndex) => rowIndex === index ? next : row);
      return clone(validateMembership(next, institutionId));
    },
  };
  return assertRealMvpAdminDataSource(source);
}

export const syntheticRealMvpAdminDataSource = createSyntheticRealMvpAdminDataSource();
