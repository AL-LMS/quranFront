import { describe, expect, it } from "vitest";
import { authenticatedRootFromPathname, publicAccountRoutesEnabled, publicAuthRoot, publicExperienceEnabled } from "./publicExperienceGate";

describe("public experience route gate", () => {
  it("requires explicit rollout opt-in independently of build mode", () => {
    expect(publicExperienceEnabled({ dev: true, flag: "true" })).toBe(true);
    expect(publicExperienceEnabled({ dev: false, flag: "true" })).toBe(true);
    expect(publicExperienceEnabled({ dev: true, flag: "false" })).toBe(false);
  });

  it("keeps dev auth routes and gives production rollout an explicit account route", () => {
    expect(publicAuthRoot({ dev: true, publicFlag: "true", g07Flag: "true", g08Flag: "true" })).toBe("/__integration/g08-admin");
    expect(publicAuthRoot({ dev: true, publicFlag: "true", g07Flag: "true", g08Flag: "false" })).toBe("/__integration/g07-auth");
    expect(publicAuthRoot({ dev: true, publicFlag: "true", g07Flag: "false", g08Flag: "false" })).toBe("/__integration/g07-auth");
    expect(publicAuthRoot({ dev: false, publicFlag: "true", g08Flag: "true" })).toBe("/account");
    expect(publicAuthRoot({ dev: false, publicFlag: "false", g08Flag: "false" })).toBe("");
    expect(publicAccountRoutesEnabled({ dev: false, publicFlag: "true" })).toBe(true);
    expect(publicAccountRoutesEnabled({ dev: true, publicFlag: "true" })).toBe(false);
    expect(publicAccountRoutesEnabled({ dev: false, publicFlag: "false" })).toBe(false);
  });

  it("keeps authenticated shell links within the active public account route", () => {
    expect(authenticatedRootFromPathname("/account/student/classes")).toBe("/account");
    expect(authenticatedRootFromPathname("/__integration/g08-admin/student")).toBe("/__integration/g08-admin");
    expect(authenticatedRootFromPathname("/__integration/g07-auth/student")).toBe("/__integration/g07-auth");
  });
});
