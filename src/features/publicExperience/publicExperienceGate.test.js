import { describe, expect, it } from "vitest";
import { authenticatedRootFromPathname, clearPublicMetadata, publicAccountRoutesEnabled, publicAuthRoot, publicExperienceEnabled, shouldNoindexPath } from "./publicExperienceGate";

describe("public experience route gate", () => {
  it("requires explicit rollout opt-in independently of build mode", () => {
    expect(publicExperienceEnabled({ dev: true, flag: "true" })).toBe(true);
    expect(publicExperienceEnabled({ dev: false, flag: "true" })).toBe(true);
    expect(publicExperienceEnabled({ dev: true, flag: "false" })).toBe(false);
  });

  it("gives the explicit public rollout one standard account route in every build mode", () => {
    expect(publicAuthRoot({ dev: true, publicFlag: "true", g07Flag: "true", g08Flag: "true" })).toBe("/account");
    expect(publicAuthRoot({ dev: true, publicFlag: "true", g07Flag: "true", g08Flag: "false" })).toBe("/account");
    expect(publicAuthRoot({ dev: true, publicFlag: "true", g07Flag: "false", g08Flag: "false" })).toBe("/account");
    expect(publicAuthRoot({ dev: false, publicFlag: "true", g08Flag: "true" })).toBe("/account");
    expect(publicAuthRoot({ dev: false, publicFlag: "false", g08Flag: "false" })).toBe("");
    expect(publicAccountRoutesEnabled({ dev: false, publicFlag: "true" })).toBe(true);
    expect(publicAccountRoutesEnabled({ dev: true, publicFlag: "true" })).toBe(true);
    expect(publicAccountRoutesEnabled({ dev: true, publicFlag: "true" })).toBe(true);
    expect(publicAccountRoutesEnabled({ dev: false, publicFlag: "false" })).toBe(false);
  });

  it("keeps authenticated shell links within the active public account route", () => {
    expect(authenticatedRootFromPathname("/account/student/classes")).toBe("/account");
    expect(authenticatedRootFromPathname("/__integration/g08-admin/student")).toBe("/__integration/g08-admin");
    expect(authenticatedRootFromPathname("/__integration/g07-auth/student")).toBe("/__integration/g07-auth");
  });

  it("marks private, legacy-account, and local preview routes noindex", () => {
    for (const path of ["/account/login", "/panel/dashboard", "/dashboard", "/login", "/__integration/g08-admin/student", "/__preview/m3-auth", "/local-demo/verify"]) {
      expect(shouldNoindexPath(path)).toBe(true);
    }
    for (const path of ["/", "/courses", "/courses/abc", "/teachers/slug", "/institutions/slug", "/about", "/help"]) {
      expect(shouldNoindexPath(path)).toBe(false);
    }
  });

  it("clears stale canonical and Open Graph metadata when entering a private route", () => {
    document.head.innerHTML = '<link rel="canonical" href="https://public.example/courses/one"><meta property="og:title" content="Public course"><meta property="og:url" content="https://public.example/courses/one"><meta name="description" content="Private route description">';
    clearPublicMetadata(document);
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.head.querySelectorAll('meta[property^="og:"]')).toHaveLength(0);
  });
});
